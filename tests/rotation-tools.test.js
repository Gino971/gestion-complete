import test from 'node:test'
import assert from 'node:assert/strict'
import { calculRotationsRainbow, getMovementInfo } from '../frontend/rotations.js'
import { optimizePlan, exchange, encounters, itinerary, constrainNorth, clone, signature } from '../frontend/rotation-tools/core.js'
import { createTrackingSheetsPdf } from '../frontend/rotation-tools/print-pdf.js'
import { PDFDocument } from '../frontend/rotation-tools/vendor/pdf-lib.esm.min.js'

const players = n => Array.from({ length: n }, (_, i)=>({ nom: `Joueur ${i + 1}`, numero: i + 1 }))
function validate (plan, n) {
  for (const tables of Object.values(plan)) {
    const names = tables.flatMap(t=>t.joueurs).filter(p=>!/^Mort/.test(p.nom)).map(p=>p.nom)
    assert.equal(names.length, n)
    assert.equal(new Set(names).size, n)
  }
}
test('optimization preserves the first round, every player and its stable prefix', ()=>{
  for (const count of [9, 10, 14, 15, 17, 18, 19, 21, 30]) {
    const source = calculRotationsRainbow(players(count), 4)
    const result = optimizePlan(source)
    assert.equal(signature({ 'Manche 1': result['Manche 1'] }), signature({ 'Manche 1': source['Manche 1'] }))
    validate(result, count)
    const shorter = optimizePlan(calculRotationsRainbow(players(count), 3))
    assert.equal(signature(Object.fromEntries(Object.entries(result).slice(0, 3))), signature(shorter))
  }
})
test('mort visits stay balanced and morts stay North', ()=>{
  for (const count of [10, 14, 18, 22]) {
    const base = players(count)
    for (let i = 0;i < 4 - count % 4;i++)base.push({ nom: `Mort ${i + 1}`, numero: base.length + 1 })
    const source = calculRotationsRainbow(base, 4)
    const result = optimizePlan(source)
    validate(result, count)
    for (const tables of Object.values(result).slice(1)) for (const table of tables) for (const [index, p] of table.joueurs.entries()) if (/^Mort/.test(p.nom))assert.equal(index, 0)
    const stats = encounters(result)
    const visits = [...stats.stats.values()].map(s=>s.mort)
    assert.ok(Math.max(...visits) - Math.min(...visits) <= 1)
  }
})
test('exchange preserves past and current orders while recalculating the suffix', ()=>{
  const source = optimizePlan(calculRotationsRainbow(players(14), 4)), before = clone(source)
  const a = source['Manche 2'][0].joueurs[0].nom, b = source['Manche 2'][1].joueurs[0].nom
  const result = exchange(source, 1, a, b)
  assert.deepEqual(source, before)
  assert.equal(signature({ 'Manche 1': result['Manche 1'] }), signature({ 'Manche 1': source['Manche 1'] }))
  assert.equal(result['Manche 2'][0].joueurs[0].nom, b)
  assert.equal(result['Manche 2'][1].joueurs[0].nom, a)
  validate(result, 14)
})
test('encounters include exempts, omit morts and count each pair once', ()=>{
  const round = [{ table: 1, joueurs: players(5) }, { table: 2, joueurs: [{ nom: 'Mort 1' }, ...players(3).map(p=>({ ...p, nom: `Autre ${p.numero}` }))] }]
  const result = encounters({ 'Manche 1': round, 'Manche 2': round })
  assert.equal(result.stats.size, 8)
  assert.equal(result.stats.get('Joueur 1').pairs.get('Joueur 5'), 2)
  assert.deepEqual(result.totals, [0, 13])
  assert.equal(result.stats.get('Autre 1').mort, 2)
})
test('North constraints can cross-swap without losing any player', ()=>{
  const base = players(12), tables = calculRotationsRainbow(base, 1)['Manche 1']
  const result = constrainNorth(base, clone(tables), { 1: 'Joueur 5', 2: 'Joueur 1', 3: 'Joueur 10' })
  const plan = calculRotationsRainbow(result, 1)
  assert.deepEqual(plan['Manche 1'].map(t=>t.joueurs[0].nom), ['Joueur 5', 'Joueur 1', 'Joueur 10'])
  validate(plan, 12)
  assert.throws(()=>constrainNorth(base, clone(tables), { 1: 'Joueur 5', 2: 'Joueur 5' }))
})
test('itinerary handles excluded and pending rounds', ()=>{
  assert.deepEqual(itinerary({ 'Manche 1': [], 'Manche 2': [] }, 'A', ['A']), [{ round: 'Manche 1', excluded: true, pending: false }, { round: 'Manche 2', excluded: false, pending: true }])
})
test('PDF has four sheets per A4 page and one sheet for a selected player', async ()=>{
  const rotations = calculRotationsRainbow(players(12), 4), names = players(12).map(p=>p.nom)
  const plan = { count: 12, names, rounds: 4, rotations, exclusions: [] }
  const all = await PDFDocument.load(await createTrackingSheetsPdf(plan))
  assert.equal(all.getPageCount(), 3)
  assert.ok(Math.abs(all.getPage(0).getWidth() - 595.276) < 0.01)
  const one = await PDFDocument.load(await createTrackingSheetsPdf(plan, 2))
  assert.equal(one.getPageCount(), 1)
})

test('eight players have six repetitions in the full two-round plan', async ()=>{
  const { encounterPlan } = await import('../frontend/rotation-tools/core.js')
  const plan = calculRotationsRainbow(players(8), 2)
  assert.deepEqual(encounters(encounterPlan(plan)).totals, [0, 6])
})
test('exclude serpentin only once it is present, preserving all scheduled regular rounds', async ()=>{
  const { encounterPlan } = await import('../frontend/rotation-tools/core.js')
  const plan = calculRotationsRainbow(players(8), 2)
  assert.deepEqual(encounters(encounterPlan(plan, 3)).totals, [0, 6])
  const withSerpentin = { ...plan, 'Rotation 3': clone(plan['Manche 1']) }
  assert.deepEqual(encounters(encounterPlan(withSerpentin, 3)).totals, [0, 6])
  assert.equal(Object.keys(encounterPlan(withSerpentin)).length, 3)
})

test('Howell header does not promise constant shifts or fixed North seats', () => {
  for (const count of [12, 16]) {
    const plan = calculRotationsRainbow(players(count), 5)
    validate(plan, count)
    const info = getMovementInfo(count / 4)
    assert.match(info.label, /Howell/)
    assert.match(info.comment, /chaque manche/)
    assert.doesNotMatch(info.comment, /fixe|[+−-]\d/)
  }
  assert.match(getMovementInfo(6).comment, /S \+1/)
})
