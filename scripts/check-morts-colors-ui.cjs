// Verify special plans never inherit the standard FFT movement color markers.
const { app, BrowserWindow } = require('electron')
const path = require('node:path'), fs = require('node:fs'), os = require('node:os')
require('../display-runtime.cjs').configureDisplay(app)
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'gestion-morts-colors-')))
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1400, height: 950, webPreferences: { backgroundThrottling: false } })
  try {
    await win.loadFile(path.resolve('frontend/index.html'))
    await new Promise(resolve => setTimeout(resolve, 700))
    await win.webContents.executeJavaScript(`(async()=>{
      const app=await import(document.querySelector('script[type=module][src^="app.js"]').src),api=await import('./api.js'),engine=await import('./rotations.js')
      const core=await import('./rotation-tools/core.js'),assert=(ok,message)=>{if(!ok)throw Error(message)}
      for(const [count,morts] of [[38,2],[40,2],[40,0]]){
        const names=[...Array.from({length:count},(_,i)=>'Test '+(i+1)),...Array.from({length:morts},(_,i)=>'Mort '+(i+1))]
        const players=names.map((nom,i)=>({nom,numero:i+1}))
        await api.saveJoueursTournoi(names);api.saveTirage(players)
        localStorage.setItem('tarot_mode',morts?'morts':'normal');localStorage.removeItem('tarot_serpentin')
        document.getElementById('nb-parties').value='6'
        app.setDernierDictRotations(engine.calculRotationsRainbow(players,6))
        await app.mettreAJourSelectRotationsEtTables();await app.updateRotationsDisplay()
        const plan=app.dernierDictRotations,signature=core.signature(plan)
        const counts=document.querySelector('#plan-heading .plan-counts')?.textContent || ''
        assert(counts.includes(count+' joueurs') && counts.includes(Object.values(plan)[0].length+' tables'),'Wrong player/table counts; morts must not count as players')
        for(const tables of Object.values(plan)){
          const real=tables.flatMap(t=>t.joueurs).filter(p=>!core.isMort(p)).map(p=>p.nom)
          assert(real.length===count && new Set(real).size===count,'A real player is missing or duplicated')
        }
        const toggle=document.getElementById('plan-view-toggle')
        toggle.checked=false;await app.updateRotationsDisplay()
        const sixth=document.querySelectorAll('#rotations-result .rotation-block')[5]
        assert(sixth.querySelectorAll('.plan-seat-irregular').length===(morts?0:20),'Incorrect name highlighting in round 6')
        assert(!sixth.querySelector('.exclu-inline'),'Unexpected excluded player')
        toggle.checked=true;await app.updateRotationsDisplay()
        const marks=document.querySelectorAll('#rotations-result .plan-cell-irregular')
        assert(marks.length===(morts?0:20),'Incorrect table-view movement highlighting')
        assert(!document.querySelector('#rotations-result .plan-cell-exclu'),'Unexpected excluded cell')
        assert(core.signature(app.dernierDictRotations)===signature,'Changing views altered placements')
      }
      for(const tables of [5,6,7,8,9,10,11]){
        const players=Array.from({length:tables*4},(_,i)=>({nom:i%4===0 && i/4>=tables-2?'Mort '+(i/4-tables+3):'FFT Test '+(i+1),numero:i+1}))
        await api.saveJoueursTournoi(players.map(p=>p.nom));api.saveTirage(players);localStorage.setItem('tarot_mode','morts')
        const source=engine.calculRotationsRainbow(players,6)
        app.setDernierDictRotations(source);await app.mettreAJourSelectRotationsEtTables();await app.updateRotationsDisplay()
        assert(core.signature({'Manche 1':app.dernierDictRotations['Manche 1']})===core.signature({'Manche 1':source['Manche 1']}),'First round changed at '+tables+' tables')
        const stats=[...core.encounters(app.dernierDictRotations).stats.values()].map(row=>row.three)
        assert(Math.max(...stats)-Math.min(...stats)<=1,'Mort visits unbalanced at '+tables+' tables')
        const balanced=core.signature(app.dernierDictRotations)
        const heading=document.getElementById('plan-heading').textContent
        assert(heading.includes(engine.getMovementInfo(tables,{rotations:app.dernierDictRotations}).label),'Wrong movement heading at '+tables+' tables')
        for(const view of [false,true]){
          document.getElementById('plan-view-toggle').checked=view;await app.updateRotationsDisplay()
          assert(core.signature(app.dernierDictRotations)===balanced,'View change altered placements')
        }
      }

      const {initRotationTools}=await import('./rotation-tools/ui.js')
      const players=Array.from({length:28},(_,i)=>({nom:i===20||i===24?'Mort '+i:'Protégé '+i,numero:i+1}))
      const source=engine.calculRotationsRainbow(players,6),store='gestion_rotation_tools_v1',modified=core.clone(source)
      ;[modified['Manche 3'][0].joueurs[1],modified['Manche 3'][1].joueurs[1]]=[modified['Manche 3'][1].joueurs[1],modified['Manche 3'][0].joueurs[1]]
      const legacy={key:'protected-test',source,original:modified,current:modified,undo:[],redo:[],mortBalanceVersion:1}
      localStorage.setItem(store,JSON.stringify(legacy))
      const tools=initRotationTools({context:()=>legacy.key,fixedPrefix:()=>2,mode:()=> 'morts',serpentinRound:()=>null})
      const protectedPlan=tools.prepare(modified)
      assert(core.signature({'Manche 1':protectedPlan['Manche 1'],'Manche 2':protectedPlan['Manche 2']})===core.signature({'Manche 1':modified['Manche 1'],'Manche 2':modified['Manche 2']}),'Scored placements changed')
      localStorage.setItem(store,JSON.stringify(legacy))
      const fresh=initRotationTools({context:()=>legacy.key,fixedPrefix:()=>0,mode:()=> 'morts',serpentinRound:()=>null})
      const restored=fresh.prepare(modified)
      assert(core.signature(restored)===core.signature(core.optimizePlan(modified)),'Unplayed plan did not adopt visit-first optimization')
      assert(core.signature(fresh.prepare(restored))===core.signature(restored),'Optimized plan changed during repeated rendering')
      localStorage.setItem(store,JSON.stringify({...legacy,undo:[source]}))
      const manual=initRotationTools({context:()=>legacy.key,fixedPrefix:()=>0,mode:()=> 'morts',serpentinRound:()=>null})
      assert(core.signature(manual.prepare(modified))===core.signature(modified),'Manual placements changed automatically')
      localStorage.removeItem(store)
      const serpentin=initRotationTools({context:()=> 'serpentin-test',fixedPrefix:()=>0,mode:()=> 'morts',serpentinRound:()=>6})
      const withSerpentin=serpentin.prepare(source)
      assert(JSON.stringify(withSerpentin['Manche 6'])===JSON.stringify(source['Manche 6']),'Serpentin placements changed')
      localStorage.removeItem(store)
      const changing=initRotationTools({context:()=> 'changing-rounds-test',fixedPrefix:()=>0,mode:()=> 'morts',serpentinRound:()=>null})
      changing.prepare(source)
      const shorterSource=engine.calculRotationsRainbow(players,4),shorter=changing.prepare(shorterSource)
      const shortStats=[...core.encounters(shorter).stats.values()].map(row=>row.three)
      assert(Math.max(...shortStats)-Math.min(...shortStats)<=1,'Changing round count left unbalanced mort visits')

    })()`)
    console.log('PASS: morts retain all players without false markers; visit-first optimization works at 5–11 tables; scored rounds, manual edits and serpentin are preserved.')
    app.exit(0)
  } catch (error) { console.error(error);app.exit(1) }
})
