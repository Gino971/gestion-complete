const { app, BrowserWindow } = require('electron')
const fs = require('node:fs'), path = require('node:path'), os = require('node:os')
require('../display-runtime.cjs').configureDisplay(app)
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'gestion-pdf-library-')))
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1200, height: 900, webPreferences: { backgroundThrottling: false } })
  try {
    const { PDFDocument } = await import('../frontend/rotation-tools/vendor/pdf-lib.esm.min.js')
    const pdf = await PDFDocument.create();pdf.addPage([300, 400]).drawText('Document de test');pdf.addPage([300, 400]).drawText('Deuxieme page')
    const bytes = Array.from(await pdf.save())
    if (process.argv.includes('--web')) {
      const http = require('node:http')
      const root = path.resolve('frontend')
      const server = http.createServer((request, response) => {
        const filename = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname).replace(/\/$/, '/index.html'))
        if (!filename.startsWith(root + path.sep)) { response.writeHead(403);response.end();return }
        const type = filename.endsWith('.wasm') ? 'application/wasm' : /\.m?js$/.test(filename) ? 'text/javascript' : filename.endsWith('.css') ? 'text/css' : filename.endsWith('.html') ? 'text/html' : 'application/octet-stream'
        fs.readFile(filename, (error, content) => { response.writeHead(error ? 404 : 200, { 'Content-Type': type });response.end(error ? '' : content) })
      })
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
      await win.loadURL('http://127.0.0.1:' + server.address().port + '/')
      app.on('before-quit', () => server.close())
    } else await win.loadFile(path.resolve('frontend/index.html'))
    await new Promise(r => setTimeout(r, 800))
    await win.webContents.executeJavaScript(`(async()=>{
      const store=await import('./lib/print-documents-store.js'),assert=(ok,message)=>{if(!ok)throw Error(message)},wait=()=>new Promise(r=>setTimeout(r,350))
      const original=new Uint8Array(${JSON.stringify(bytes)})
      await store.addPrintDocument(new File([original],'Feuille.pdf',{type:'application/pdf'}))
      try{await store.addPrintDocument(new File(['bad'],'invalide.pdf',{type:'application/pdf'}));throw Error('Invalid PDF accepted')}catch(error){assert(error.message!=='Invalid PDF accepted','Invalid PDF accepted')}
      assert((await store.listPrintDocuments()).length===1,'Invalid import changed library')
      document.querySelector('[data-screen=impressions]').click();await wait()
      let card=document.querySelector('.print-doc-row');assert(card,'Imported PDF missing from screen');assert(card.querySelectorAll('button').length===1,'Expected only the delete icon');assert(card.closest('table'),'Expected a document table')
      await store.renamePrintDocument((await store.listPrintDocuments())[0].id,'Document renommé')
      const exported=await store.exportPrintDocuments();await store.restorePrintDocuments([]);await store.restorePrintDocuments(exported)
      assert((await store.listPrintDocuments())[0].title==='Document renommé','Backup restore lost title')
      document.querySelector('[data-screen=impressions]').click();await wait()
      const id=(await store.listPrintDocuments())[0].id
      const link=document.querySelector('.print-doc-link'),hover=document.getElementById('print-doc-hover')
      link.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}))
      const deadline=Date.now()+15000
      while((hover.hidden || !hover.querySelector('img').naturalWidth) && Date.now()<deadline)await wait()
      assert(!hover.hidden && hover.querySelector('img').naturalWidth>0,'Hover preview missing')
      const previewImage=hover.querySelector('img'),previewCanvas=document.createElement('canvas');previewCanvas.width=previewImage.naturalWidth;previewCanvas.height=previewImage.naturalHeight;previewCanvas.getContext('2d').drawImage(previewImage,0,0)
      const pixels=previewCanvas.getContext('2d').getImageData(0,0,previewCanvas.width,previewCanvas.height).data
      let ink=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i+3] && Math.min(pixels[i],pixels[i+1],pixels[i+2])<180)ink++
      assert(ink>100,'Hover image is blank')
      const bounds=hover.getBoundingClientRect();assert(bounds.left>=0 && bounds.right<=innerWidth && bounds.top>=0 && bounds.bottom<=innerHeight,'Hover preview outside viewport')
      link.dispatchEvent(new PointerEvent('pointerout',{bubbles:true,pointerType:'mouse',relatedTarget:document.body}));assert(hover.hidden,'Hover preview did not close')
      link.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));link.dispatchEvent(new PointerEvent('pointerout',{bubbles:true,pointerType:'mouse',relatedTarget:document.body}));await wait();assert(hover.hidden,'Cancelled hover reopened preview')

      for(const platform of ['darwin','win32']){
        window.__openedPdf=null
        window.electronAPI={platform,printDocuments:async(action,payload)=>{if(action!=='open')throw Error('Unexpected document action');window.__openedPdf=payload},printTrackingPDF:()=>{throw Error('Direct printing must not be used')}}
        card=document.querySelector('.print-doc-row');card.querySelector('.print-doc-link').click();await wait()
        assert(window.__openedPdf===id,'PDF did not open externally on '+platform)
        assert(!document.getElementById('print-doc-dialog'),'Internal print dialog still present')
        window.electronAPI=undefined
      }
      let openedUrl=null,opened=0
      window.open=()=>{opened++;return{opener:window,location:{replace:url=>{openedUrl=url}},close:()=>{}}}
      card=document.querySelector('.print-doc-row');card.querySelector('.print-doc-link').click();await wait()
      assert(opened===1 && openedUrl?.startsWith('blob:'),'Browser PDF did not open in a new tab')
      assert(JSON.stringify(Array.from(new Uint8Array(await(await fetch(openedUrl)).arrayBuffer())))===JSON.stringify(Array.from(original)),'Opening changed the original PDF')
      const query=document.getElementById('print-doc-search');query.value='absent';query.dispatchEvent(new Event('input'));await wait();assert(!document.querySelector('.print-doc-row'),'Search does not filter documents')
      query.value='';query.dispatchEvent(new Event('input'));await wait()
    })()`)
    await win.reload();await new Promise(r => setTimeout(r, 800))
    const retained = await win.webContents.executeJavaScript("(async()=>{const store=await import('./lib/print-documents-store.js');const docs=await store.listPrintDocuments();return docs.length===1 && docs[0].title==='Document renommé'})()")
    if (!retained) throw Error('Documents lost after reload')
    await win.webContents.executeJavaScript("document.querySelector('[data-screen=impressions]').click()")
    await new Promise(resolve => setTimeout(resolve, 300))
    fs.writeFileSync('/private/tmp/gestion-print-documents-ui.png', (await win.webContents.capturePage()).toPNG())
    console.log('PASS: PDF import, invalid-file rejection, rename, backup/restore, search, hover thumbnail pixels and dismissal, external PDF opening on Mac/Windows, original-byte browser opening, reload persistence. No physical print sent.')
    app.exit(0)
  } catch (error) { console.error(error);app.exit(1) }
})
