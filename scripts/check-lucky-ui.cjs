const { app, BrowserWindow, ipcMain } = require('electron')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
require('../display-runtime.cjs').configureDisplay(app)
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'gestion-lucky-test-')))
const players = Array.from({ length: 8 }, (_, i) => `Test chanceux ${i + 1}`)
const data = new Map([
  ['liste-joueurs', players],
  ['joueurs-tournoi', players],
  ['scores_tournoi', players.map((name, i) => [name, 80 - i * 10, 80 - i * 10])]
])
for (const name of ['read-data', 'write-data', 'show-confirm-dialog', 'show-alert-dialog']) {
  ipcMain.handle(name, (_, argument) => {
    if (name === 'read-data') return data.get(argument) || []
    if (name === 'write-data') { data.set(argument.key, argument.data); return true }
    if (name === 'show-alert-dialog') throw new Error(String(argument))
    return true
  })
}
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { preload: path.resolve('preload.js'), contextIsolation: true, backgroundThrottling: false } })
  try {
    await win.loadFile(path.resolve('frontend/index.html'))
    await new Promise(resolve => setTimeout(resolve, 1200))
    await win.webContents.executeJavaScript(`(async () => {
      const assert = (condition, message) => { if (!condition) throw new Error(message) }
      const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
      const nav = screen => document.querySelector('[data-screen="' + screen + '"]').click()
      window.AudioContext = undefined
      window.webkitAudioContext = undefined
      const date = document.getElementById('date-tournoi')
      date.value = '2026-01-15'; date.dispatchEvent(new Event('change'))
      nav('soiree'); await sleep(200)
      const button = document.getElementById('btn-lucky-draw')
      async function draw() {
        const started=Date.now()
        const widths=()=>[...document.querySelectorAll('#thead-soiree th')].map(cell=>cell.getBoundingClientRect().width)
        const before=widths();let maxChange=0,monitoring=true
        const monitor=()=>{const current=widths();current.forEach((value,i)=>{maxChange=Math.max(maxChange,Math.abs(value-before[i]))});if(monitoring)requestAnimationFrame(monitor)}
        requestAnimationFrame(monitor)
        button.click()
        const deadline = Date.now() + 30000
        while ((!document.querySelector('#tbody-soiree .gain-lucky') || button.disabled) && Date.now() < deadline) await sleep(50)
        const gain = document.querySelector('#tbody-soiree .gain-lucky')
        assert(gain, 'Tirage chanceux did not produce a winner')
        assert(gain.textContent.includes('2.5'), 'Winner amount missing')
        assert(!button.disabled, 'Lucky animation did not finish')
        monitoring=false
        assert(maxChange<0.6,'Columns changed width during lucky animation: '+maxChange)
        assert(Date.now()-started<5000, 'Lucky animation exceeds five seconds')
        const name=gain.closest('tr').querySelector('.col-joueur').textContent.trim()
        const dialog=document.getElementById('lucky-result-dialog'),title=document.getElementById('lucky-result-name')
        assert(dialog.open && title.textContent===name,'Fullscreen result missing or wrong winner')
        const bounds=dialog.getBoundingClientRect()
        assert(bounds.left===0 && bounds.top===0 && Math.abs(bounds.width-innerWidth)<1 && Math.abs(bounds.height-innerHeight)<1,'Winner result does not fill the window')
        assert(parseFloat(getComputedStyle(title).fontSize)>=60,'Winner name is not large enough')
        title.textContent='Un nom de joueur particulièrement long '.repeat(5);window.dispatchEvent(new Event('resize'))
        const nameRect=title.getBoundingClientRect(),space=dialog.querySelector('.lucky-result-content').getBoundingClientRect()
        assert(nameRect.top>=space.top && nameRect.bottom<=space.bottom && title.scrollWidth<=space.width+1,'Long winner name overflows fullscreen result')
        title.textContent=name;window.dispatchEvent(new Event('resize'))
        document.getElementById('lucky-result-close').click()
        assert(!dialog.open && gain.isConnected,'Closing result lost the prize')
        return name
      }
      const winner = await draw()
      for (const screen of ['joueurs', 'classement', 'plan']) {
        nav(screen); await sleep(150)
        nav('soiree'); await sleep(200)
        const gain = document.querySelector('#tbody-soiree .gain-lucky')
        assert(gain, 'Lucky result disappeared after visiting ' + screen)
        assert(gain.closest('tr').querySelector('.col-joueur').textContent.trim() === winner, 'Winner changed after navigation')
      }
      for (const nextDate of ['2026-01-16', '2026-01-15']) {
        date.value = nextDate; date.dispatchEvent(new Event('change')); await sleep(250)
        const gain = document.querySelector('#tbody-soiree .gain-lucky')
        assert(gain && gain.closest('tr').querySelector('.col-joueur').textContent.trim() === winner, 'Changing the save date lost the lucky reward')
        nav('joueurs'); await sleep(100); nav('soiree'); await sleep(200)
        assert(document.querySelectorAll('#tbody-soiree .gain-lucky').length === 1, 'Date change duplicated or lost the reward after navigation')
      }
      await draw()
      assert(document.querySelectorAll('#tbody-soiree .gain-lucky, #tbody-soiree .gain-rewarded').length === 1, 'Redraw kept multiple lucky rewards')
      date.value='2026-01-16';date.dispatchEvent(new Event('change'));await sleep(250)
      document.getElementById('btn-fin-tournoi').click();await sleep(500)
      const api=await import('./api.js'),saved=(await api.getRecap()).find(entry=>entry.date==='2026-01-16')
      assert(saved && saved.rewards && saved.rewards.length===1 && saved.rewards[0].amount===2.5, 'Saving after a date change lost or duplicated the lucky gain')
      document.getElementById('btn-effacer-soiree').click(); await sleep(300)
      assert(!document.querySelector('#tbody-soiree .gain-lucky'), 'Clearing scores did not reset the lucky result')
    })()`)
    console.log('PASS: real lucky draw survives navigation, explicit redraw replaces the reward, clearing scores resets it. Test data isolated.')
    app.exit(0)
  } catch (error) {
    console.error(error)
    app.exit(1)
  }
})
