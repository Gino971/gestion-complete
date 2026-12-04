const { app, BrowserWindow } = require('electron')
const fs = require('node:fs'), path = require('node:path'), os = require('node:os')
require('../display-runtime.cjs').configureDisplay(app)
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'gestion-five-parties-')))
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1440, height: 900, webPreferences: { backgroundThrottling: false } })
  try {
    await win.loadFile(path.resolve('frontend/index.html'))
    await new Promise(resolve => setTimeout(resolve, 800))
    await win.webContents.executeJavaScript(`(async()=>{
      const api=await import('./api.js'),ui=await import(document.querySelector('script[type=module][src^="app.js"]').src)
      const assert=(ok,message)=>{if(!ok)throw Error(message)},wait=()=>new Promise(r=>setTimeout(r,400))
      const players=Array.from({length:14},(_,i)=>({nom:'Test '+(i+1),numero:i+1}))
      const tables=[{table:1,joueurs:players.slice(0,5)},{table:2,joueurs:players.slice(5,9)},{table:3,joueurs:players.slice(9)}]
      await api.saveListeJoueurs(players.map(p=>p.nom));await api.saveJoueursTournoi(players.map(p=>p.nom));await api.saveTirage(players)
      document.getElementById('nb-parties').value='2';document.getElementById('cb-serpentin').checked=false
      ui.setDernierDictRotations({'Manche 1':tables,'Manche 2':tables})
      await ui.mettreAJourSelectRotationsEtTables();await wait()
      document.getElementById('select-rotation').selectedIndex=0;document.getElementById('select-rotation').dispatchEvent(new Event('change'));await wait()
      document.querySelector('[data-screen=feuille]').click();await wait()
      document.getElementById('select-rotation').selectedIndex=0;document.getElementById('select-rotation').dispatchEvent(new Event('change'));await wait()
      const rows=()=>[...document.querySelectorAll('#container-saisie .saisie-card')].map(card=>card.querySelectorAll('tbody tr:has(input)').length)
      const change=async value=>{const select=document.getElementById('five-player-extra');select.value=String(value);select.dispatchEvent(new Event('change'));await wait()}
      assert(JSON.stringify(rows())==='[5,5,5]','Initial party counts incorrect')
      for(const extra of [1,2,3]){await change(extra);assert(JSON.stringify(rows())===JSON.stringify([5+extra,5,5+extra]),'Extra parties applied to wrong tables')}
      const input=document.querySelector('[data-table="1"] input[data-part-idx="7"]:not(:disabled)')
      input.value='30';input.dispatchEvent(new Event('change'));await wait()
      await change(2)
      assert(rows()[0]===8 && document.getElementById('five-player-extra').value==='3','Shrinking removed a scored party')
      const alert=document.querySelector('#custom-dialog-overlay');if(alert){const b=alert.querySelector('button');if(b)b.click()}
      const rotation=document.getElementById('select-rotation');rotation.selectedIndex=1;rotation.dispatchEvent(new Event('change'));await wait()
      assert(JSON.stringify(rows())==='[5,5,5]' && document.getElementById('five-player-extra').value==='0','Extra count leaked into another round: '+JSON.stringify({rows:rows(),selected:rotation.value,extra:document.getElementById('five-player-extra').value,settings:localStorage.getItem('five_player_extra_parties'),diagnostics:window.__renderSaisieDiagnostics}))
      rotation.selectedIndex=0;rotation.dispatchEvent(new Event('change'));await wait()
      assert(rows()[0]===8 && document.getElementById('five-player-extra').value==='3','Extra count lost when returning to round')
      // All input rows, including the eighth, must enter validation and tournament totals.
      const card=document.querySelector('[data-table="1"]'),last=card.querySelector('input[data-part-idx="7"]:not(:disabled)')
      last.value='30';last.dispatchEvent(new Event('change'));await wait()
      await ui.validateAndPersistTable({table:1,players:players.slice(0,5).map(p=>p.nom)},card.querySelector('table'),0)
      const saved=(await api.getScoresParTable()).find(t=>t.table===1)
      assert(saved.parties.length===8 && saved.totals.some(n=>n===30),'Validation ignored extra party scores')
      const scores=await api.getScoresTournoi();assert(scores.some(row=>row.slice(1).includes(30)),'Tournament totals omitted extra parties')
      localStorage.setItem('validated_manches_data',JSON.stringify({'Manche 1':await api.getScoresParTable()}))
      await ui.renderSaisieParTable();assert(rows()[0]===8,'Validated snapshot lost extra rows')
    })()`)
    await win.reload()
    await new Promise(resolve => setTimeout(resolve, 800))
    const retained = await win.webContents.executeJavaScript("JSON.parse(localStorage.getItem('five_player_extra_parties') || '{}')['1'] === 3")
    if (!retained) throw Error('Extra count lost after reload')
    console.log('PASS: shared selector affects five-player tables only, round settings survive navigation, scored rows cannot be removed, eighth-party scores enter validation and totals.')
    app.exit(0)
  } catch (error) { console.error(error);app.exit(1) }
})
