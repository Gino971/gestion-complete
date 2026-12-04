import test from 'node:test'
import assert from 'node:assert/strict'
import { distributionChoices } from '../frontend/lib/distribution-choices.js'
import { calculRotationsRainbow } from '../frontend/rotations.js'

test('13 players show actual table counts for each distribution', () => {
  assert.deepEqual(distributionChoices(13), {
    morts: ['1 table à 4 et 3 tables à 3 (X3)', '1 table à 4 et 3 tables à 3 (X2)'],
    five: '2 tables à 4 et 1 table à 5', excluded: '3 tables à 4 et un exclu'
  })
})
test('unavailable four/five distributions are not offered and generated tables never exceed five players', () => {
  for (const n of [6, 7, 11]) assert.equal(distributionChoices(n).five, null)
  for (let n = 5; n <= 100; n++) {
    const players = Array.from({ length: n }, (_, i) => ({ nom: `Joueur ${i}`, numero: i + 1 }))
    const plan = calculRotationsRainbow(players, 3)
    for (const tables of Object.values(plan)) {
      assert.equal(tables.flatMap(t => t.joueurs).length, n)
      assert.ok(tables.every(t => t.joueurs.length <= 5), `${n} players created an oversized table`)
    }
  }
})
