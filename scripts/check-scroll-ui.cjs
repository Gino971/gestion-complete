// Exercise actual tables and dialogs with fictitious data in an isolated profile.
const { app, BrowserWindow, ipcMain } = require('electron')
const fs = require('node:fs'), path = require('node:path'), os = require('node:os')
require('../display-runtime.cjs').configureDisplay(app)
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'gestion-scroll-')))
const players = Array.from({ length: 60 }, (_, i) => `Joueur test ${i + 1}`)
const scores = players.map((name, i) => [name, ...Array.from({ length: 7 }, (_, j) => 100 - i + j), 700 - i * 7])
const recap = Array.from({ length: 28 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, scores }))
const data = new Map([['liste-joueurs', players], ['joueurs-tournoi', players], ['scores_tournoi', scores], ['recap', recap]])
for (const name of ['read-data', 'write-data', 'show-confirm-dialog', 'show-alert-dialog']) {
  ipcMain.handle(name, (_, argument) => {
    if (name === 'read-data') return data.get(argument) || []
    if (name === 'write-data') { data.set(argument.key, argument.data);return true }
    if (name === 'show-alert-dialog') throw new Error(String(argument))
    return true
  })
}
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1200, height: 900, webPreferences: { preload: path.resolve('preload.js'), contextIsolation: true, backgroundThrottling: false } })
  try {
    await win.loadFile(path.resolve('frontend/index.html'))
    await new Promise(resolve => setTimeout(resolve, 1000))
    const failures = []
    for (const width of [1440, 794, 390]) {
      win.setSize(width, 900)
      for (const screen of ['soiree', 'classement', 'cognin', 'recap']) {
        const result = await win.webContents.executeJavaScript(`(async()=>{
          const issues=[],screen=${JSON.stringify(screen)}
          const wait=()=>new Promise(r=>setTimeout(r,140))
          document.querySelector('[data-screen="'+screen+'"]').click();scrollTo(0,0);await wait()
          const root=document.getElementById('screen-'+screen)
          const wrap=root.querySelector('.table-scroll-container,.soiree-scroll-wrapper,.recap-scroll-wrapper')
          if(wrap.getBoundingClientRect().bottom>innerHeight+1)issues.push('Result scroller extends below window, requiring a second vertical scroll')
          wrap.style.height='300px';wrap.style.maxWidth='100%'
          const mainTable=wrap.querySelector('table'),heads=[...mainTable.querySelector('thead').querySelectorAll('th')]
          if(mainTable.querySelectorAll('tbody tr').length<25)issues.push('Missing populated table fixture')
          wrap.scrollTop=180;wrap.scrollLeft=0;await wait()
          const wr=wrap.getBoundingClientRect()
          function checkHeading(th,label){
            const r=th.getBoundingClientRect()
            const fixed=wrap.querySelector('table')
            const frozen=th.closest('.classement-scroll-wrapper') && getComputedStyle(fixed).position==='sticky' ? fixed.getBoundingClientRect().right : 0
            const left=Math.max(wr.left+wrap.clientLeft,r.left,frozen),right=Math.min(wr.left+wrap.clientLeft+wrap.clientWidth-16,r.right)
            if(right-left<2)return
            const x=(left+right)/2,y=r.top+r.height/2
            if(r.top<wr.top-1 || r.bottom>wr.bottom+1)issues.push(label+' moved out of scroll area')
            const at=document.elementFromPoint(x,y)
            if(!th.contains(at))issues.push(label+' covered by '+(at?.tagName||'nothing'))
          }
          heads.forEach(th=>checkHeading(th,screen+' heading '+th.textContent.trim()))
          if(screen==='classement'||screen==='cognin'){
            const fixed=wrap.querySelector('table'),before=fixed.getBoundingClientRect().left
            wrap.scrollLeft=500;await wait()
            if(getComputedStyle(fixed).position==='sticky' && Math.abs(fixed.getBoundingClientRect().left-before)>2)issues.push('Fixed score columns drift horizontally')
            heads.forEach(th=>checkHeading(th,screen+' fixed heading '+th.textContent.trim()))
            const dateHeads=[...wrap.querySelectorAll('.classement-scroll-wrapper thead th')]
            dateHeads.forEach(th=>checkHeading(th,screen+' date heading'))
            wrap.scrollLeft=wrap.scrollWidth;await wait()
            const last=dateHeads[dateHeads.length-1],r=last.getBoundingClientRect()
            const at=document.elementFromPoint(Math.min(r.right-20,wr.right-24),r.top+r.height/2)
            if(!last.contains(at))issues.push(screen+' last date inaccessible after horizontal scrolling')
          }else if(screen==='recap'){
            wrap.scrollTop=0;wrap.querySelector('.btn-show-recap').click();await wait()
            const detail=wrap.querySelector('.table-recap-tournoi')
            if(!detail)issues.push('Recap details missing')
            else{
              wrap.scrollTop=180;await wait()
              detail.querySelectorAll('thead th').forEach(th=>checkHeading(th,'Recap detail '+th.textContent.trim()))
              heads.forEach(th=>checkHeading(th,'Recap main heading'))
            }
          }else{
            wrap.scrollLeft=wrap.scrollWidth;await wait()
            heads.forEach(th=>checkHeading(th,'Tournament heading after horizontal scroll'))
          }
          wrap.style.removeProperty('height');wrap.style.removeProperty('max-width');wrap.scrollTop=0;wrap.scrollLeft=0
          return issues
        })()`)
        failures.push(...result.map(message => `${width}px: ${message}`))
      }
      console.log(`Checked populated result tables and both scroll axes at ${width}px`)
    }
    win.setSize(794, 650)
    const otherIssues = await win.webContents.executeJavaScript(`(async()=>{
      const issues=[],wait=()=>new Promise(r=>setTimeout(r,150))
      document.querySelector('[data-screen="joueurs"]').click();scrollTo(0,0);await wait()
      for(const id of ['liste-joueurs','liste-joueurs-tournoi']){
        const list=document.getElementById(id);list.scrollLeft=list.scrollWidth;await wait()
        const last=list.lastElementChild,r=last.getBoundingClientRect(),box=list.getBoundingClientRect()
        if(r.right>box.right+1 || r.left<box.left-1)issues.push(id+' last player inaccessible')
        list.scrollLeft=0
      }
      for(const id of ['rt-pdf-dialog','rt-north-dialog']){
        const dialog=document.getElementById(id),filler=document.createElement('div');filler.style.height='1400px'
        if(id==='rt-pdf-dialog')dialog.append(filler)
        else document.getElementById('rt-north-fields').append(filler)
        dialog.showModal();await wait()
        for(const offset of [0,350]){
          dialog.scrollTop=offset;await wait()
          const button=dialog.querySelector(id==='rt-pdf-dialog'?'#rt-pdf-close':'#rt-north-cancel')
          const r=button.getBoundingClientRect(),box=dialog.getBoundingClientRect(),at=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
          if(r.top<box.top || r.bottom>box.bottom || !button.contains(at))issues.push(id+' commands not visible at scroll '+offset)
        }
        dialog.close();filler.remove()
      }
      document.getElementById('btn-manual-composition-joueurs').click();await wait()
      const overlay=document.getElementById('composition-overlay'),card=overlay.querySelector('.modal-card')
      if(overlay.classList.contains('hidden'))issues.push('Composition dialog failed to open')
      else{
        for(const offset of [0,250]){
          card.scrollTop=offset;await wait()
          const button=document.getElementById('comp-validate'),r=button.getBoundingClientRect(),box=card.getBoundingClientRect()
          if(r.top<box.top || r.bottom>box.bottom)issues.push('Composition commands outside dialog at scroll '+offset)
        }
        document.getElementById('comp-cancel').click()
      }
      return issues
    })()`)
    failures.push(...otherIssues)
    if (failures.length) throw new Error([...new Set(failures)].join('\n'))
    console.log('PASS: result tables, recap details, player lists and PDF, North and composition dialog commands remain accessible during scrolling.')
    app.exit(0)
  } catch (error) { console.error(error);app.exit(1) }
})
