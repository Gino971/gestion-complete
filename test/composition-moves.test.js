import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { initComposition } from '../frontend/lib/composition.js'

test('manual composition auto-adds last player and moves players without removing them', async () => {
  const dom = new JSDOM('<div id="composition-overlay"></div><div id="comp-available-list"></div><div id="comp-arranged-list"></div><input id="nb-parties" value="1">')
  const previous = globalThis.document
  globalThis.document = dom.window.document
  let full = [], plan = {}
  const names = ['Alice', 'Bob', 'Chloé', 'Daniel']
  const api = {
    getListeTournoi: () => names, getExclusTournoi: async () => [], getMode: () => 'normal',
    getDernierFullTirage: () => full, getDernierDictRotations: () => plan,
    setDernierFullTirage: value => { full = value }, setDernierDictRotations: value => { plan = value },
    buildDictRotationsWithExclus: players => ({ 'Manche 1': [{ joueurs: players }] }), updateRotationsDisplay: async () => {}
  }
  try {
    await initComposition(api).openCompositionModal()
    const available = document.getElementById('comp-available-list'), arranged = document.getElementById('comp-arranged-list')
    const order = () => [...arranged.children].map(el => decodeURIComponent(el.dataset.nom))
    available.firstElementChild.click();available.firstElementChild.click()
    assert.equal(arranged.children.length, 2)
    available.firstElementChild.click()
    assert.equal(available.children.length, 0)
    assert.deepEqual(order(), names)
    arranged.lastElementChild.click()
    assert.ok(arranged.lastElementChild.classList.contains('comp-selected'))
    arranged.children[1].click()
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.deepEqual(order(), ['Alice', 'Daniel', 'Bob', 'Chloé'])
    assert.deepEqual(full.map(p => p.nom), order())
    assert.deepEqual([...arranged.querySelectorAll('.comp-place')].map(el => el.textContent), ['N1', 'S1', 'E1', 'O1'])
    assert.equal(arranged.children[1].querySelector('span').textContent, 'Daniel')
    assert.equal(arranged.querySelectorAll('.comp-selected').length, 0)
    const source = arranged.children[1], target = arranged
    const transfer = { setData () {} }
    const drag = (element, type) => {
      const event = new dom.window.Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'dataTransfer', { value: transfer })
      element.dispatchEvent(event)
    }
    drag(source, 'dragstart');drag(target, 'dragover');drag(target, 'drop');drag(source, 'dragend')
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.deepEqual(order(), names)
    assert.deepEqual(plan['Manche 1'][0].joueurs.map(p => p.nom), names)
    arranged.firstElementChild.click();arranged.firstElementChild.click()
    assert.equal(arranged.querySelectorAll('.comp-selected').length, 0)
    assert.equal(arranged.querySelectorAll('button').length, 0)
    assert.equal(available.children.length, 0)
    assert.deepEqual(order(), names)
  } finally {
    globalThis.document = previous
    dom.window.close()
  }
})
