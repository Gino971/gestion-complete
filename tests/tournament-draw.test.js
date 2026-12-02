import test from 'node:test'
import assert from 'node:assert/strict'
import { tirageAuSort } from '../frontend/coreTournoi.js'

test('valid draws keep every player and put morts at North of the final tables', () => {
  const names = ['Anne', 'Paul', 'Marie', 'Luc', 'Jean', 'Emma', 'Mort 1', 'Mort 2']
  const draw = tirageAuSort(names)
  assert.deepEqual(draw.map(p=>p.nom).sort(), names.slice().sort())
  assert.equal(draw[0].nom, 'Mort 1')
  assert.equal(draw[4].nom, 'Mort 2')
})

test('invalid excess morts report a domain error instead of using unrelated score variables', () => {
  assert.throws(()=>tirageAuSort(['Mort 1', 'Mort 2', 'Mort 3', 'Anne', 'Paul', 'Marie', 'Luc', 'Jean']), /nombre de morts/)
})
