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
      const helpRows=document.querySelectorAll('#aide-prize-rows tr');assert(helpRows.length===15,'Prize help table missing rows');assert(helpRows[0].querySelector('td:last-child').textContent.includes('13,50'),'Help table differs from approved prizes');assert(document.querySelectorAll('#aide-thursday-rows tr').length===14,'Thursday help table missing rows')
      const snapshot=()=>Object.fromEntries([...document.querySelectorAll('#tbody-soiree tr')].map(row=>[row.querySelector('.col-joueur').textContent.trim(),[row.querySelector('.col-gain').textContent.trim(),row.querySelector('.col-rang').textContent.trim()]]))
      for(const date of ['2026-12-03','2026-12-04']){
        const field=document.getElementById('date-tournoi');field.value=date;field.dispatchEvent(new Event('change'));await wait()
        const expected=snapshot()
        assert(expected['Test 8'][0]===(date==='2026-12-03'?'5€':'4€'),'Top player has wrong gain')
        for(const column of ['nom','total','gain','1','2'])for(let direction=0;direction<2;direction++){
          document.querySelector('#thead-soiree [data-sort="'+column+'"]').click();await wait()
          const actual=snapshot()
          for(const name of Object.keys(expected))assert(JSON.stringify(actual[name])===JSON.stringify(expected[name]),'Gain/rank changed for '+name+' after sorting '+column)
        }
      }
      document.getElementById('cb-manual-entry').checked=true;document.getElementById('cb-manual-entry').dispatchEvent(new Event('change'));await wait()
      const manual=snapshot()
      assert(manual['Test 8'][0]==='4€' && manual['Test 1'][0]==='','Manual gains do not follow total-score rank')
      document.getElementById('cb-manual-entry').checked=false;document.getElementById('cb-manual-entry').dispatchEvent(new Event('change'));await wait()
      const api=await import('./api.js'),ui=await import(document.querySelector('script[type=module][src^="app.js"]').src),engine=await import('./rotations.js')
      document.getElementById('date-tournoi').value='2026-12-05';document.getElementById('date-tournoi').dispatchEvent(new Event('change'));await wait()
      for(const count of [28,32,36,40,14]){
        const names=Array.from({length:count},(_,i)=>'Gain '+(i+1)),players=names.map((nom,i)=>({nom,numero:i+1}))
        ui.setListeTournoiForTests(names);await api.saveJoueursTournoi(names);await api.setScoresTournoi(names.map((name,i)=>[name,count-i,count-i]))
        ui.setDernierDictRotations(engine.calculRotationsRainbow(players,2))
        document.querySelector('[data-screen=joueurs]').click();await wait();document.querySelector('[data-screen=soiree]').click();await wait()
        const values=snapshot(),gains=Object.values(values).filter(value=>value[0]!=='')
        const tables=count===14?3:count/4
        assert(gains.length===tables,'Wrong number of gains for '+count+' players: '+JSON.stringify(values))
        const firstPrize={3:5,7:9,8:13.5,9:14,10:19.5}[tables]
        assert(values['Gain 1'][0]===firstPrize+'€','First prize does not follow new scale')
      }
      document.getElementById('btn-fin-tournoi').click();await new Promise(r=>setTimeout(r,500))
      const saved=(await api.getRecap()).find(t=>t.date==='2026-12-05');assert(saved?.tableCount===3,'Actual number of tables not saved in recap')
      const nextPlayers=Array.from({length:40},(_,i)=>({nom:'Suivant '+i,numero:i+1}))
      ui.setDernierDictRotations(engine.calculRotationsRainbow(nextPlayers,2))
      document.querySelector('[data-screen=recap]').click();await wait()
      document.querySelector('.btn-show-recap[data-date="2026-12-05"]').click();await new Promise(r=>setTimeout(r,400))
      const recapGains=[...document.querySelectorAll('.recap-detail-row td.col-gain')].map(cell=>cell.textContent.trim()).filter(Boolean)
      assert(JSON.stringify(recapGains)===JSON.stringify(['5€','3€','2.5€']),'Saved recap used new tournament table count: '+JSON.stringify(recapGains))


    })()`)
    console.log('PASS: player gains and ranks remain consistent for name, total, gain and round sorts in both directions, on Thursday and other days; corrected scales, mixed table counts and historical recap gains remain consistent.')
    app.exit(0)
  } catch (error) { console.error(error);app.exit(1) }
})
