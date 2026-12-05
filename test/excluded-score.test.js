import test from 'node:test'
import assert from 'node:assert/strict'
import { isExcludedScore } from '../frontend/lib/excluded-score.js'
test('yellow score identifies the excluded player and round, not every legitimate 180', () => {
  assert.ok(isExcludedScore('Exclu', 0, 180, ['Exclu']))
  assert.ok(isExcludedScore(' exclu ', 1, '180', [null, 'Exclu']))
  assert.ok(!isExcludedScore('Autre joueur', 0, 180, ['Exclu']))
  assert.ok(!isExcludedScore('Exclu', 0, 170, ['Exclu']))
  assert.ok(!isExcludedScore('Exclu', 2, 180, ['Exclu', 'Exclu', 'Exclu'], 3))
  assert.ok(!isExcludedScore('Exclu', 0, 180))
})
