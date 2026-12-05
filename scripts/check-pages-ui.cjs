const { app, BrowserWindow } = require('electron')
require('../display-runtime.cjs').configureDisplay(app)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os')
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'gestion-pages-test-')))
const root = path.resolve(process.env.GESTION_WEB_ROOT || 'dist-web'), prefix = '/gestion-tournoi-tarot/', missing = []
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' }
const server = http.createServer((request, response)=>{
  const url = new URL(request.url, 'http://localhost')
  if (!url.pathname.startsWith(prefix)){
    if (process.env.GESTION_STATIC_FALLBACK === '1'){response.writeHead(200, { 'Content-Type': 'text/html' });response.end(fs.readFileSync(path.join(root, 'index.html')));return}
    response.writeHead(404, { 'Content-Type': 'application/json' });response.end('{}');return
  }
  const relative = decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html', file = path.resolve(root, relative)
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()){missing.push(relative);response.writeHead(404);response.end();return}
  response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });fs.createReadStream(file).pipe(response)
})
app.whenReady().then(async ()=>{
  const errors = [], downloaded = []
  const win = new BrowserWindow({ show: false, width: 1400, height: 1000, webPreferences: { backgroundThrottling: false } })
  win.webContents.session.on('will-download', (_event, item)=>{downloaded.push(item.getFilename());item.cancel()})
  win.webContents.on('console-message', event=>{if (event.level === 'error' && !event.message.includes('404') && !event.message.includes('Failed to fetch'))errors.push(event.message)})
  try {
    await new Promise(resolve=>server.listen(0, '127.0.0.1', resolve))
    const base = `http://127.0.0.1:${server.address().port}${prefix}`
    await win.loadURL(base);await new Promise(r=>setTimeout(r, 1500))
    await win.webContents.executeJavaScript(`(async()=>{
      const api=await import('./api.js'),players=Array.from({length:14},(_,i)=>'Test '+(i+1))
      const transfer=new DataTransfer()
      transfer.items.add(new File([JSON.stringify({joueurs:players,joueursTournoi:players,recap:[],classement:[]})],'fixture.json',{type:'application/json'}))
      const input=document.getElementById('input-backup-file');input.files=transfer.files;input.dispatchEvent(new Event('change'))
      await new Promise(r=>setTimeout(r,150));document.querySelector('#custom-dialog-buttons button').click()
      await new Promise(r=>setTimeout(r,500))
      const assert=(ok,text)=>{if(!ok)throw new Error(text)}
      const blobs=[],createObjectURL=URL.createObjectURL.bind(URL)
      URL.createObjectURL=blob=>{if(blob.type==='application/json')blobs.push(blob);return createObjectURL(blob)}
      const choose=index=>document.querySelectorAll('#custom-dialog-buttons button')[index].click()
      document.getElementById('btn-sauvegarde').click();choose(2)
      await new Promise(r=>setTimeout(r,50));assert(blobs.length===0,'cancel produced a backup')
      document.getElementById('btn-sauvegarde').click();choose(1)
      await new Promise(r=>setTimeout(r,400))
      const exportedPlayers=JSON.parse(await blobs[0].text())
      assert(exportedPlayers.backupType==='players','player export type missing')
      assert(exportedPlayers.joueurs.length===14,'player export roster missing')
      assert(!('recap' in exportedPlayers) && !('joueursTournoi' in exportedPlayers) && !('rotationTools' in exportedPlayers),'player export leaked tournament data')
      await new Promise(r=>setTimeout(r,1300))
      document.getElementById('btn-sauvegarde').click();choose(0)
      await new Promise(r=>setTimeout(r,400))
      const exportedFull=JSON.parse(await blobs[1].text())
      assert(exportedFull.backupType==='general' && exportedFull.rotationTools && exportedFull.joueursTournoi.length===14,'general export is incomplete')
      await new Promise(r=>setTimeout(r,1300))
      const before=JSON.stringify([await api.getRecap(),await api.getClassement(),await api.loadJoueursTournoi(),await api.getScoresTournoi(),localStorage.getItem('validated_manches_data')])
      input.click=()=>{} // The test supplies a File instead of opening the system picker.
      document.getElementById('btn-restauration').click();choose(1)
      await new Promise(r=>setTimeout(r,200))
      const selective=new DataTransfer()
      selective.items.add(new File([JSON.stringify({joueurs:['Import seul'],joueursTournoi:[],recap:[{wrong:true}],classement:[],rotationTools:{}})],'ancien.json',{type:'application/json'}))
      input.files=selective.files;input.dispatchEvent(new Event('change'))
      await new Promise(r=>setTimeout(r,100))
      assert(document.getElementById('custom-dialog-message').textContent.includes('uniquement la liste générale'),'wrong restore warning')
      choose(0);await new Promise(r=>setTimeout(r,400))
      assert(JSON.stringify(await api.loadListeJoueurs())===JSON.stringify(['Import seul']),'selective restore did not replace roster')
      assert(JSON.stringify([await api.getRecap(),await api.getClassement(),await api.loadJoueursTournoi(),await api.getScoresTournoi(),localStorage.getItem('validated_manches_data')])===before,'selective restore changed tournament data')
      await api.saveListeJoueurs(players)
      document.getElementById('btn-restauration').click();choose(0)
      await new Promise(r=>setTimeout(r,200))
      await api.setRecap([{date:'2026-12-05',scores:players.map((name,i)=>[name,100-i,100-i]),tableCount:4}])
      URL.createObjectURL=createObjectURL
      api.saveTirage(players.map((nom,i)=>({nom,numero:i+1})));localStorage.setItem('tarot_mode','tables56')
    })()`)
    win.webContents.reload();await new Promise(r=>setTimeout(r, 1500))
    await win.webContents.executeJavaScript(`(async()=>{
      const assert=(ok,text)=>{if(!ok)throw new Error(text)}
      assert(!window.electronAPI,'desktop API leaked into browser')
      const app=await import(document.querySelector('script[type="module"][src^="app.js"]').src),api=await import('./api.js')
      assert((await api.loadJoueursTournoi()).length===14,'browser persistence failed')
      await app.updateRotationsDisplay()
      document.querySelector('[data-screen="rencontres"]').click();await new Promise(r=>setTimeout(r,150))
      assert(document.querySelectorAll('#rt-encounters article').length===2,'browser encounters missing')
      document.querySelector('[data-screen="parcours"]').click();await new Promise(r=>setTimeout(r,150))
      const originalOpen=window.open
      let url='',opened=false
      window.open=()=>{opened=true;return {opener:null,location:{replace:value=>{url=value}},close(){}}}
      document.getElementById('rt-pdf').click()
      assert(opened,'PDF tab must be reserved during the user click')
      await new Promise(r=>setTimeout(r,500))
      window.open=originalOpen
      assert((await (await fetch(url)).arrayBuffer()).byteLength>1000,'browser PDF not generated')
      assert(!document.getElementById('rt-pdf-dialog'),'Printing dialog must be removed')
      document.querySelector('[data-screen="arbitrage"]').click();await new Promise(r=>setTimeout(r,300))
      assert(document.querySelectorAll('#arb-list .arb-library-row').length===6,'six fascicules missing on Pages')
      const query=document.getElementById('arb-query');query.value='poignee';query.dispatchEvent(new Event('input'))
      assert(document.querySelectorAll('#arb-results button').length>0,'browser arbitration search failed')
      document.querySelector('#arb-results .arb-result').click();await new Promise(r=>setTimeout(r,150))
      const match=document.querySelector('#arb-text mark')
      assert(match,'arbitration document search terms not highlighted')
      assert(document.activeElement===match,'arbitration search match did not receive focus')
      assert(match.getBoundingClientRect().top>=document.querySelector('body > header').getBoundingClientRect().bottom,'arbitration match hidden behind navigation')

      const library=await import('./rotation-tools/library.js')
      const parsed=await library.extractDocument(new File(['Test bibliothèque\\fPage 2'],'test.txt'))
      assert(parsed.pages.length===2,'browser TXT import failed')
      const pdf=await library.extractDocument(new File([await (await fetch(url)).arrayBuffer()],'fiches.pdf'))
      assert(pdf.pages.length>0,'browser PDF import failed')
      for(const [screen,selector] of [['classement','#btn-export-pdf-classement'],['cognin','#btn-export-pdf-cognin'],['recap','.btn-export-recap-pdf']]){
        document.querySelector('[data-screen="'+screen+'"]').click();await new Promise(r=>setTimeout(r,150))
        document.getElementById('confirmation-overlay').classList.add('hidden')
        document.querySelector(selector).click();await new Promise(r=>setTimeout(r,450))
        assert(!document.getElementById('confirmation-overlay').classList.contains('hidden'),screen+' export must show thumb')
        assert(document.getElementById('custom-dialog-overlay').classList.contains('hidden'),screen+' export must not show a dialog')
        assert(document.getElementById('print-container').innerHTML==='',screen+' export must clean up print contents')
      }
      document.getElementById('btn-sauvegarde').click();document.querySelector('#custom-dialog-buttons button').click();await new Promise(r=>setTimeout(r,500))

    })()`)
    if (!downloaded.some(name=>/^liste_joueurs_.*\.json$/.test(name))) throw new Error('Player-only download missing')
    if (!downloaded.some(name=>/^sauvegarde_tarot_.*\.json$/.test(name))) throw new Error('Browser backup download missing')
    if (downloaded.filter(name=>name.endsWith('.pdf')).length !== 3) throw new Error('All three PDF exports must download directly: ' + JSON.stringify(downloaded))
    if (missing.length) throw new Error('Missing published assets: ' + missing.join(', '))
    if (errors.length) throw new Error(errors.join('\n'))
    console.log('PASS: Pages subdirectory, local browser storage, encounters, PDF, six fascicules, TXT/PDF imports, backup, no desktop-only API.')
    server.close();app.exit(0)
  } catch (error){console.error(error);console.error(errors);server.close();app.exit(1)}
})
