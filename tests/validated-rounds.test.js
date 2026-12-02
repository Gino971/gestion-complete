import test from 'node:test'
import assert from 'node:assert/strict'
import { saveValidatedMancheSnapshot, loadValidatedMancheSnapshot, hasValidatedMancheSnapshot, clearAllValidatedMancheSnapshots, extractMancheNumber } from '../frontend/lib/validated-rounds.js'

function withStorage (run) {
  const previous = globalThis.localStorage
  const data = new Map()
  globalThis.localStorage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  }
  try { run(data) } finally { globalThis.localStorage = previous }
}

test('validated placements retain the legacy storage key and independent snapshots', () => withStorage(data => {
  const tables = [{ table: 1, players: ['Anne', 'Paul'], parties: [{ scores: [12, -12], locked: true }] }]
  saveValidatedMancheSnapshot('Manche 2', tables)
  tables[0].players[0] = 'Changed outside storage'
  assert.equal(loadValidatedMancheSnapshot('Manche 2')[0].players[0], 'Anne')
  const loaded = loadValidatedMancheSnapshot('Manche 2')
  loaded[0].parties[0].scores[0] = 999
  assert.equal(loadValidatedMancheSnapshot('Manche 2')[0].parties[0].scores[0], 12)
  assert.ok(data.has('validated_manches_data'))
}))

test('legacy Rotation and Manche names identify the same validated round', () => withStorage(() => {
  saveValidatedMancheSnapshot('Manche 2', [])
  assert.equal(hasValidatedMancheSnapshot('Rotation 2', 1), true)
  assert.equal(hasValidatedMancheSnapshot('Rotation 3', 2), false)
  assert.equal(extractMancheNumber('Rotation 12'), 12)
  clearAllValidatedMancheSnapshots()
  assert.equal(hasValidatedMancheSnapshot('Manche 2', 1), false)
}))

test('malformed legacy snapshot storage fails safely', () => withStorage(data => {
  data.set('validated_manches_data', 'invalid JSON')
  assert.equal(loadValidatedMancheSnapshot('Manche 1'), null)
  assert.equal(hasValidatedMancheSnapshot('Manche 1', 0), false)
}))
