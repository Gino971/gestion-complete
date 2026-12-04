const { app, BrowserWindow, ipcMain } = require('electron')
const fs = require('node:fs'), path = require('node:path'), os = require('node:os')
require('../display-runtime.cjs').configureDisplay(app)
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'gestion-gains-')))
const names = Array.from({ length: 8 }, (_, i) => `Test ${i + 1}`)
const data = new Map([['liste-joueurs', names], ['joueurs-tournoi', names], ['scores_tournoi', names.map((name, i) => [name, 80 - i, i * 12, 80 + i * 11])]])
for (const type of ['read-data', 'write-data', 'show-alert-dialog', 'show-confirm-dialog']) ipcMain.handle(type, (_, argument) => {
  if (type === 'read-data') return data.get(argument) || []
  if (type === 'write-data') { data.set(argument.key, argument.data);return true }
  return true
})
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { preload: path.resolve('preload.js'), contextIsolation: true, backgroundThrottling: false } })
  try {
    await win.loadFile(path.resolve('frontend/index.html'))
    await new Promise(resolve => setTimeout(resolve, 1200))
    await win.webContents.executeJavaScript(`(async()=>{
      const wait=()=>new Promise(r=>setTimeout(r,150)),assert=(ok,message)=>{if(!ok)throw Error(message)}
      document.querySelector('[data-screen=soiree]').click();await wait()
      const snapshot=()=>Object.fromEntries([...document.querySelectorAll('#tbody-soiree tr')].map(row=>[row.querySelector('.col-joueur').textContent.trim(),[row.querySelector('.col-gain').textContent.trim(),row.querySelector('.col-rang').textContent.trim()]]))
      for(const date of ['2026-12-03','2026-12-04']){
        const field=document.getElementById('date-tournoi');field.value=date;field.dispatchEvent(new Event('change'));await wait()
        const expected=snapshot()
        assert(expected['Test 8'][0]===(date==='2026-12-03'?'6€':'4€'),'Top player has wrong gain')
        for(const column of ['nom','total','gain','1','2'])for(let direction=0;direction<2;direction++){
          document.querySelector('#thead-soiree [data-sort="'+column+'"]').click();await wait()
          const actual=snapshot()
          for(const name of Object.keys(expected))assert(JSON.stringify(actual[name])===JSON.stringify(expected[name]),'Gain/rank changed for '+name+' after sorting '+column)
        }
      }
      document.getElementById('cb-manual-entry').checked=true;document.getElementById('cb-manual-entry').dispatchEvent(new Event('change'));await wait()
      const manual=snapshot()
      assert(manual['Test 8'][0]==='4€' && manual['Test 1'][0]==='','Manual gains do not follow total-score rank')
    })()`)
    console.log('PASS: player gains and ranks remain consistent for name, total, gain and round sorts in both directions, on Thursday and other days; manual gains follow totals.')
    app.exit(0)
  } catch (error) { console.error(error);app.exit(1) }
})
