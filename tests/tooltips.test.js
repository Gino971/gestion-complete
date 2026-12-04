import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { initTooltips } from '../frontend/lib/tooltips.js'

test('hover hints cover dynamically rendered controls and preserve existing explanations', () => {
  const dom = new JSDOM('<button title="Explication précise">Action</button><label>Date<input type="date"></label>')
  const document = dom.window.document
  initTooltips(document)
  const hover = element => element.dispatchEvent(new dom.window.Event('pointerover', { bubbles: true }))
  hover(document.querySelector('button'))
  assert.equal(document.querySelector('button').title, 'Explication précise')
  hover(document.querySelector('input'))
  assert.equal(document.querySelector('input').title, 'Date')
  document.body.insertAdjacentHTML('beforeend', '<button aria-label="Effacer les scores"><svg></svg></button><span data-sort="total">Total ▼</span>')
  hover(document.querySelector('svg'))
  assert.equal(document.querySelector('svg').parentElement.title, 'Effacer les scores')
  hover(document.querySelector('[data-sort]'))
  assert.match(document.querySelector('[data-sort]').title, /Trier par Total.*inverser/)
})
