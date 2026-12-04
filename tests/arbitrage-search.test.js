import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { findSearchMatches, highlightSearchText } from '../frontend/rotation-tools/search-text.js'

const highlighted = (text, terms) => findSearchMatches(text, terms).map(range => text.slice(range.start, range.end))

test('search highlights original accented words regardless of case', () => {
  assert.deepEqual(highlighted('Une POIGNÉE, poignée et poignée.', ['poignee']), ['POIGNÉE', 'poignée', 'poignée'])
})
test('offsets remain correct after emoji and decomposed accents', () => {
  assert.deepEqual(highlighted('🎴 Avant e\u0301cart : ÉCART.', ['écart']), ['e\u0301cart', 'ÉCART'])
})
test('multiple and overlapping terms produce safe merged highlights', () => {
  assert.deepEqual(highlighted('Une renonce et un écart.', ['ren', 'renonce', 'ecart']), ['renonce', 'écart'])
  assert.deepEqual(findSearchMatches('Texte intact', []), [])
})
test('rendering preserves text and never treats document contents as HTML', () => {
  const dom = new JSDOM('<pre></pre>')
  const container = dom.window.document.querySelector('pre')
  const text = '<img src=x onerror=alert(1)>\nUne poignée et un écart.'
  highlightSearchText(container, text, ['poignee', 'ecart'])
  assert.equal(container.textContent, text)
  assert.equal(container.querySelector('img'), null)
  assert.deepEqual([...container.querySelectorAll('mark')].map(mark => mark.textContent), ['poignée', 'écart'])
  highlightSearchText(container, text, [])
  assert.equal(container.querySelector('mark'), null)
  assert.equal(container.textContent, text)
  dom.window.close()
})
