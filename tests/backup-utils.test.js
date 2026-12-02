import test from 'node:test'
import assert from 'node:assert/strict'
import { selectRestoreData } from '../frontend/lib/backup-utils.js'

test('player-only restoration extracts only the general roster from a full legacy backup', () => {
  const legacy = { joueurs: ['Anne'], joueursTournoi: ['Paul'], recap: [{ score: 90 }], classement: [], rotationTools: { tournament: {} } }
  assert.deepEqual(selectRestoreData(legacy, 'players'), { joueurs: ['Anne'] })
  assert.equal(selectRestoreData(legacy), legacy)
})
test('accept old raw player arrays and new player exports, including empty rosters', () => {
  assert.deepEqual(selectRestoreData(['Anne'], 'players'), { joueurs: ['Anne'] })
  assert.deepEqual(selectRestoreData({ backupType: 'players', joueurs: [] }, 'players'), { joueurs: [] })
  assert.throws(() => selectRestoreData({ recap: [] }, 'players'), /liste de joueurs/)
})
test('prevent player-only files from being mistaken for a full restoration', () => {
  for (const data of [['Anne'], { joueurs: ['Anne'] }, { backupType: 'players', joueurs: [] }]) {
    assert.throws(() => selectRestoreData(data), /Liste des joueurs/)
  }
  assert.throws(() => selectRestoreData(null), /Liste des joueurs/)
})
