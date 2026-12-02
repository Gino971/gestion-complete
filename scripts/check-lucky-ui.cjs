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
        button.click()
        const deadline = Date.now() + 30000
        while ((!document.querySelector('#tbody-soiree .gain-lucky') || button.disabled) && Date.now() < deadline) await sleep(50)
        const gain = document.querySelector('#tbody-soiree .gain-lucky')
        assert(gain, 'Tirage chanceux did not produce a winner')
        assert(gain.textContent.includes('2.5'), 'Winner amount missing')
        assert(!button.disabled, 'Lucky animation did not finish')
        return gain.closest('tr').querySelector('.col-joueur').textContent.trim()
      }
      const winner = await draw()
      for (const screen of ['joueurs', 'classement', 'plan']) {
        nav(screen); await sleep(150)
        nav('soiree'); await sleep(200)
        const gain = document.querySelector('#tbody-soiree .gain-lucky')
        assert(gain, 'Lucky result disappeared after visiting ' + screen)
        assert(gain.closest('tr').querySelector('.col-joueur').textContent.trim() === winner, 'Winner changed after navigation')
      }
      await draw()
      assert(document.querySelectorAll('#tbody-soiree .gain-lucky, #tbody-soiree .gain-rewarded').length === 1, 'Redraw kept multiple lucky rewards')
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
