const { app, BrowserWindow, ipcMain } = require('electron')
const fs = require('node:fs'), path = require('node:path'), os = require('node:os')
require('../display-runtime.cjs').configureDisplay(app)
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'gestion-draw-gains-')))
const data = new Map()
for (const name of ['read-data', 'write-data', 'show-alert-dialog', 'show-confirm-dialog', 'show-choice-dialog']) ipcMain.handle(name, (_, payload) => {
  if (name === 'read-data') return data.get(payload) || []
  if (name === 'write-data') { data.set(payload.key, payload.data);return true }
  if (name === 'show-alert-dialog') throw Error(String(payload))
  if (name === 'show-choice-dialog') return 2 // Choose four/five-player tables.
  return true
})
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { preload: path.resolve('preload.js'), contextIsolation: true, backgroundThrottling: false } })
  try {
    await win.loadFile(path.resolve('frontend/index.html'));await new Promise(r => setTimeout(r, 900))
    await win.webContents.executeJavaScript(`(async()=>{
      const ui=await import(document.querySelector('script[type=module][src^="app.js"]').src),api=await import('./api.js'),engine=await import('./rotations.js')
      const assert=(ok,message)=>{if(!ok)throw Error(message)},wait=ms=>new Promise(r=>setTimeout(r,ms))
      window.AudioContext=undefined;window.webkitAudioContext=undefined;window.setTodayOverride('2026-12-05')
      document.getElementById('cb-serpentin').checked=false;document.getElementById('nb-parties').value='2'
      const old=Array.from({length:8},(_,i)=>({nom:'Ancien '+i,numero:i+1}));ui.setDernierDictRotations(engine.calculRotationsRainbow(old,2))
      for(const [count,tables,first] of [[32,8,13.5],[28,7,9],[14,3,5]]){
        const names=Array.from({length:count},(_,i)=>'Nouveau '+count+' '+i)
        ui.setListeTournoiForTests(names);await api.saveJoueursTournoi(names);await api.saveListeJoueurs(names)
        document.getElementById('btn-tirage').click()
        if(count%4){
          for(let attempt=0;attempt<30 && !document.querySelector('.choice-vertical-item');attempt++)await wait(50)
          const choice=document.querySelectorAll('.choice-vertical-item')[2];assert(choice,'Distribution choice not displayed');choice.click()
        }
        const deadline=Date.now()+20000
        while(Date.now()<deadline){
          const counts=document.querySelector('.plan-counts')?.textContent || ''
          if(counts.includes(count+' joueur') && counts.includes(tables+' table'))break
          await wait(100)
        }
        await wait(200)
        const gains=[...document.querySelectorAll('#tbody-soiree td.col-gain')].map(cell=>cell.textContent.trim()).filter(Boolean)
        assert(gains.length===tables,'First draw kept old gains for '+count+' players: '+JSON.stringify(gains))
        assert(gains[0]===first+'€','First prize stale after single draw: '+JSON.stringify(gains))
        const banner=document.getElementById('feuille-redistrib-banner-joueurs').textContent
        assert(banner.includes(tables+' tables') && banner.includes(first+'€'),'Prize banner kept previous table count: '+banner)
      }
    })()`)
    console.log('PASS: a single actual draw updates gains and the prize banner when increasing, decreasing or choosing mixed table sizes.')
    app.exit(0)
  } catch (error) { console.error(error);app.exit(1) }
})
