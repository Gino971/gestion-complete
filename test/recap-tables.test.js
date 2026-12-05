import test from 'node:test'
import assert from 'node:assert/strict'
import { tableComposition, recapTableLabel } from '../frontend/lib/recap-tables.js'
test('recap preserves actual table sizes and recognizes excluded mode and historical counts', () => {
  const table = names => ({ joueurs: names.map(nom => ({ nom })) })
  const composition = tableComposition({ Manche1: [table(['A', 'B', 'C', 'Mort 1']), table(['D', 'E', 'F', 'G']), table(['H', 'I', 'J', 'K', 'L'])] })
  assert.equal(recapTableLabel({ tableComposition: composition }), '1 table à 4 · 1 table à 3 · 1 table à 5')
  assert.equal(recapTableLabel({ tableComposition: { excluded: true } }), 'Jeu avec un joueur exclu')
  assert.equal(recapTableLabel({ exclusions: ['A'] }), 'Jeu avec un joueur exclu')
  assert.equal(recapTableLabel({ tableCount: 3, scores: Array.from({ length: 14 }, (_, i)=>['J' + i]) }), '1 table à 4 · 2 tables à 5')
  assert.equal(recapTableLabel({ scores: [['A'], ['B'], ['C']] }), '')
})
