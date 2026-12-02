import test from 'node:test'
import assert from 'node:assert/strict'
import { trackingPlan } from '../frontend/lib/tracking-plan.js'
import { calculRotationsRainbow } from '../frontend/rotations.js'
import { itinerary } from '../frontend/rotation-tools/core.js'
import { createTrackingSheetsPdf } from '../frontend/rotation-tools/print-pdf.js'
import { PDFDocument } from '../frontend/rotation-tools/vendor/pdf-lib.esm.min.js'
const players = Array.from({ length: 12 }, (_, i) => ({ nom: `Joueur ${i + 1}`, numero: i + 1 }))

test('12 players / 3 rounds with serpentin: regular round 2 remains on all tracking sheets', async () => {
  const regular = calculRotationsRainbow(players, 2)
  const visible = trackingPlan(regular, { serpentinRound: 3 })
  assert.equal(Object.keys(visible).length, 3)
  for (const player of players) {
    const positions = itinerary(visible, player.nom)
    assert.equal(positions.length, 3)
    assert.ok(positions[0].table)
    assert.ok(positions[1].table)
    assert.ok(positions[1].seat)
    assert.equal(positions[2].pending, true)
  }
  const bytes = await createTrackingSheetsPdf({ rotations: visible, names: players.map(p=>p.nom), count: 12, rounds: 3, exclusions: [] })
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 3)
  assert.deepEqual(visible['Manche 2'], regular['Manche 2'])
})
test('only the configured serpentin remains pending until the preceding round is validated', () => {
  const plan = { ...calculRotationsRainbow(players, 2), 'Rotation 3': calculRotationsRainbow(players, 1)['Manche 1'] }
  const early = trackingPlan(plan, { serpentinRound: 3 })
  assert.deepEqual(early['Manche 2'], plan['Manche 2'])
  assert.deepEqual(early['Rotation 3'], [])
  const ready = trackingPlan(plan, { serpentinRound: 3, validated: (key, i)=>key === 'Manche 2' && i === 1 })
  assert.deepEqual(ready, plan)
  assert.equal(Object.keys(ready).length, 3)
})
test('regular plans and exclusion-mode visibility retain their previous behavior', () => {
  const plan = calculRotationsRainbow(players, 3)
  assert.deepEqual(trackingPlan(plan), plan)
  assert.equal(trackingPlan(null), null)
  const visible = trackingPlan(plan, { excluded: true, current: 1, validated: ()=>false })
  assert.deepEqual(visible['Manche 1'], [])
  assert.deepEqual(visible['Manche 2'], plan['Manche 2'])
  assert.deepEqual(visible['Manche 3'], [])
})
