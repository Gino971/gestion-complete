import test from 'node:test'
import assert from 'node:assert/strict'
import { calculRotationsRainbow } from '../frontend/rotations.js'
import { optimizePlan, encounters, signature, isMort } from '../frontend/rotation-tools/core.js'

const players = count => Array.from({ length: count }, (_, i) => ({ nom: `Joueur ${i + 1}`, numero: i + 1 }))
function visitCounts (plan, size) {
  const counts = new Map(Object.values(plan)[0].flatMap(t => t.joueurs.filter(p => !isMort(p)).map(p => [p.nom, 0])))
  for (const tables of Object.values(plan)) for (const table of tables) {
    const group = table.joueurs.filter(p => !isMort(p))
    if (group.length === size) for (const player of group) counts.set(player.nom, counts.get(player.nom) + 1)
  }
  return [...counts.values()]
}
function assertFairPrefixes (plan, size) {
  for (let length = 1; length <= Object.keys(plan).length; length++) {
    const prefix = Object.fromEntries(Object.entries(plan).slice(0, length)), counts = visitCounts(prefix, size)
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `${size}-player tables, round ${length}: ${counts}`)
  }
}

test('table-of-five visits stay balanced at every round for small and large plans', () => {
  for (const count of [9, 10, 11, 13, 14, 15, 17, 18, 19, 21, 22, 23, 29, 30, 31, 41]) {
    const source = calculRotationsRainbow(players(count), 7), original = signature(source), result = optimizePlan(source)
    assertFairPrefixes(result, 5)
    assert.equal(signature(source), original)
    for (const round of Object.values(result)) {
      const names = round.flatMap(t => t.joueurs.map(p => p.nom))
      assert.equal(names.length, count);assert.equal(new Set(names).size, count)
    }
  }
})

test('two and three morts at seven and ten tables balance visits before repeat reduction', () => {
  for (const tables of [7, 10]) for (const morts of [2, 3]) {
    const draw = players(tables * 4)
    for (let i = 0; i < morts; i++) draw[(tables - 1 - i) * 4].nom = `Mort ${i + 1}`
    const source = calculRotationsRainbow(draw, 6), result = optimizePlan(source)
    assertFairPrefixes(result, 3)
    assert.equal(signature({ first: result['Manche 1'] }), signature({ first: source['Manche 1'] }))
    for (const round of Object.values(result)) for (const table of round) assert.ok(!table.joueurs.slice(1).some(isMort))
    const visits = visitCounts(result, 3)
    assert.ok(Math.max(...visits) - Math.min(...visits) <= 1)
  }
})

test('nine-player exhaustive choices minimize visits first and repeats second', () => {
  const plan = optimizePlan(calculRotationsRainbow(players(9), 7)), rounds = Object.values(plan)
  const visits = new Map(players(9).map(p => [p.nom, 0])), meetings = new Map()
  const pairKey = (a, b) => [a.nom, b.nom].sort().join('|')
  const objective = groups => {
    const next = new Map(visits)
    for (const p of groups.find(group => group.length === 5)) next.set(p.nom, next.get(p.nom) + 1)
    let repeats = 0, frequency = 0
    for (const group of groups) for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
      const previous = meetings.get(pairKey(group[i], group[j])) || 0
      if (previous) repeats++
      frequency += previous
    }
    return [[...next.values()].reduce((sum, n) => sum + n * n, 0), repeats, frequency]
  }
  const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
  rounds.forEach((tables, round) => {
    const chosen = tables.map(t => t.joueurs), score = objective(chosen)
    if (round > 0) for (let mask = 0; mask < 512; mask++) {
      const five = players(9).filter((_, i) => mask & (1 << i))
      if (five.length !== 5) continue
      const four = players(9).filter((_, i) => !(mask & (1 << i)))
      assert.ok(compare(score, objective([four, five])) <= 0, 'A better visit/repeat priority choice was ignored')
    }
    for (const p of chosen.find(group => group.length === 5)) visits.set(p.nom, visits.get(p.nom) + 1)
    for (const group of chosen) for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
      const key = pairKey(group[i], group[j]);meetings.set(key, (meetings.get(key) || 0) + 1)
    }
  })
})

test('when visits are equivalent, repeated encounters are reduced and scored rounds stay fixed', () => {
  const source = calculRotationsRainbow(players(14), 6), result = optimizePlan(source)
  const baseline = encounters(source).totals.at(-1), reduced = encounters(result).totals.at(-1)
  assert.ok(reduced < baseline, `${reduced} repeats instead of ${baseline}`)
  const protectedResult = optimizePlan(source, 3, 3)
  for (const key of Object.keys(source).slice(0, 3)) assert.equal(signature({ round: protectedResult[key] }), signature({ round: source[key] }))
})
