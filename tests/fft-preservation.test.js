import test from 'node:test'
import assert from 'node:assert/strict'
import { calculRotationsRainbow, getMovementInfo, isFftPlan } from '../frontend/rotations.js'
import { optimizePlan, exchange, signature, isMort } from '../frontend/rotation-tools/core.js'

function draw (tables, morts = 2) {
  return Array.from({ length: tables * 4 }, (_, i) => ({
    nom: i % 4 === 0 && i / 4 >= tables - morts ? `Mort ${i / 4 - tables + morts + 1}` : `Joueur ${i + 1}`,
    numero: i + 1
  }))
}

test('standard FFT plans stay unchanged without morts and special plans balance visits', () => {
  for (const tables of [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 18, 20]) {
    for (const morts of [0, 1, 2, 3]) {
      const plan = calculRotationsRainbow(draw(tables, morts), 6)
      // Some small Howell configurations put two morts together; these need a repaired plan.
      if (Object.values(plan).some(round => round.some(table => table.joueurs.filter(isMort).length > 1))) {
        assert.equal(isFftPlan(plan), false)
        continue
      }
      assert.equal(isFftPlan(plan), true, `${tables} tables, ${morts} morts`)
      const optimized = optimizePlan(plan)
      if (!morts) assert.deepEqual(optimized, plan)
      else {
        const stats = new Map(Object.values(optimized)[0].flatMap(t => t.joueurs.filter(p => !isMort(p)).map(p => [p.nom, 0])))
        for (const round of Object.values(optimized)) for (const table of round) if (table.joueurs.some(isMort)) {
          for (const player of table.joueurs.filter(p => !isMort(p))) stats.set(player.nom, stats.get(player.nom) + 1)
        }
        assert.ok(Math.max(...stats.values()) - Math.min(...stats.values()) <= 1, `${tables} tables, ${morts} morts`)
      }
      const info = getMovementInfo(tables, { rotations: plan })
      assert.match(info.label, /FFT/)
      for (const round of Object.values(plan)) {
        assert.equal(round.flatMap(t => t.joueurs).filter(isMort).length, morts)
        assert.ok(round.every(t => !t.joueurs.slice(1).some(isMort)))
      }
    }
  }
})

test('seven tables without morts retain the exact normal movement through six rounds', () => {
  const plan = calculRotationsRainbow(draw(7, 0), 6)
  const starts = new Map(Object.values(plan)[0].flatMap(t => t.joueurs.map((p, seat) => [p.nom, { table: t.table, seat }])))
  Object.values(optimizePlan(plan)).forEach((round, index) => {
    for (const table of round) table.joueurs.forEach((p, seat) => {
      const start = starts.get(p.nom)
      assert.equal(seat, start.seat)
      assert.equal(table.table, ((start.table - 1 + [0, 1, 2, -2][seat] * index) % 7 + 7) % 7 + 1)
    })
  })
  assert.match(getMovementInfo(7, { rotations: plan }).comment, /N fixe, S \+1, E \+2, O -2/)
})

test('an explicit exchange in a FFT plan only propagates the requested player swap', () => {
  const source = calculRotationsRainbow(draw(7, 0), 6), original = signature(source)
  const first = source['Manche 2'][0].joueurs[1].nom, second = source['Manche 2'][1].joueurs[1].nom
  const changed = exchange(source, 1, first, second)
  assert.deepEqual(changed['Manche 1'], source['Manche 1'])
  for (const key of Object.keys(source).slice(1)) {
    for (let table = 0; table < source[key].length; table++) {
      assert.deepEqual(changed[key][table].joueurs.map(p => p.nom), source[key][table].joueurs.map(p => p.nom === first ? second : p.nom === second ? first : p.nom))
    }
  }
  assert.equal(signature(source), original)
})

test('legacy adapted plans and mixed-size tables do not advertise fixed FFT movements', () => {
  const plan = calculRotationsRainbow(draw(7), 6)
  const [a, b] = [plan['Manche 2'][0].joueurs, plan['Manche 2'][1].joueurs]
  ;[a[0], b[1]] = [b[1], a[0]]
  assert.equal(isFftPlan(plan), false)
  assert.match(getMovementInfo(7, { rotations: plan }).label, /adapté avec morts/)
  assert.doesNotMatch(getMovementInfo(7, { rotations: plan }).comment, /N fixe/)
  const mixed = calculRotationsRainbow(draw(5, 0).slice(0, 19), 4)
  assert.equal(isFftPlan(mixed), false)
  assert.match(getMovementInfo(4, { rotations: mixed }).label, /tailles différentes/)
})
