import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { getNonThursdayPlaces, getPlacesFromDefaults, getThursdayPlaces } from '../frontend/redistrib-helper.js'
const defaults = JSON.parse(fs.readFileSync(new URL('../frontend/build/defaults/redistributions.json', import.meta.url)))
const supplied = [[3], [4, 2.5], [5, 3, 2.5], [6, 4, 3, 2.5], [7, 5, 4, 3, 2.5], [8, 6, 5, 4, 3, 2.5], [9, 7, 5, 4, 3, 2.5, 2.5]]
const accepted = [
  [13.5, 7.5, 4.5, 3.5, 3, 3, 2.5, 2.5],
  [14, 8, 5, 4, 3, 3, 3, 2.5, 2.5],
  [19.5, 11.5, 7, 4.5, 3.5, 3, 3, 3, 2.5, 2.5],
  [19.5, 12, 8, 5, 4, 3.5, 3, 3, 3, 2.5, 2.5],
  [19.5, 13, 8.5, 6, 4.5, 3.5, 3, 3, 3, 3, 2.5, 2.5],
  [20, 13.5, 9, 6.5, 4.5, 4, 3.5, 3, 3, 3, 3, 2.5, 2.5],
  [20, 14, 10, 7, 5.5, 4, 3.5, 3, 3, 3, 3, 3, 2.5, 2.5],
  [20, 14.5, 10.5, 7.5, 5.5, 4.5, 4, 3.5, 3, 3, 3, 3, 3, 2.5, 2.5],
  [20, 15, 11, 8, 6, 5, 4, 3.5, 3.5, 3, 3, 3, 3, 3, 2.5, 2.5],
  [20, 15, 11.5, 8.5, 6.5, 5.5, 4.5, 4, 3.5, 3, 3, 3, 3, 3, 3, 2.5, 2.5],
  [20.5, 15.5, 12, 9, 7, 5.5, 4.5, 4, 3.5, 3.5, 3, 3, 3, 3, 3, 3, 2.5, 2.5],
  [20.5, 16, 12.5, 9.5, 7.5, 6, 5, 4, 3.5, 3.5, 3, 3, 3, 3, 3, 3, 3, 2.5, 2.5],
  [20.5, 16, 12.5, 10, 8, 6.5, 5, 4.5, 4, 3.5, 3.5, 3, 3, 3, 3, 3, 3, 3, 2.5, 2.5],
  [26, 20.5, 16, 13, 10, 8, 6.5, 5.5, 4.5, 4, 3.5, 3.5, 3, 3, 3, 3, 3, 3, 3, 2.5, 2.5],
  [26, 21, 16.5, 13.5, 10.5, 8.5, 7, 5.5, 5, 4, 3.5, 3.5, 3.5, 3, 3, 3, 3, 3, 3, 3, 2.5, 2.5]
]
test('historical scale stays exact before eight tables and obsolete user copies are ignored', () => {
  supplied.forEach((places, index) => {
    assert.deepEqual(getNonThursdayPlaces(index + 1), places)
    assert.deepEqual(getPlacesFromDefaults({ NonJeudi: { [`${index + 1} tables`]: [999] } }, '2026-12-05', (index + 1) * 4), places)
  })
})
test('revenue-based allocation reproduces every approved row from eight to twenty-two tables', () => {
  accepted.forEach((prizes, index) => assert.deepEqual(getNonThursdayPlaces(index + 8), prizes))
  for (let count = 8; count <= 200; count++) {
    for (const players of [count * 3, count * 4 - 1, count * 4, count * 5]) {
      const places = getNonThursdayPlaces(count, players)
      const rate = count < 10 ? .5 : count <= 20 ? .6 : .7
      const budget = Math.floor(players * 5 * rate + 1e-8) / 2
      assert.equal(places.length, count)
      assert.equal(places.reduce((a, b) => a + b, 0), budget)
      assert.equal(places.filter(v => v === 2.5).length, 2)
      assert.ok(places.every((v, i) => Number.isInteger(v * 2) && v >= 2.5 && (!i || v <= places[i - 1])))
    }
  }
  for (const invalid of [0, -1, 1.5, NaN, Infinity]) assert.deepEqual(getNonThursdayPlaces(invalid), [])
})
test('actual table count overrides the rounded player count, including mixed tables and excluded players', () => {
  assert.deepEqual(getPlacesFromDefaults(defaults, '2026-12-05', 14, 3), [5, 3, 2.5])
  assert.deepEqual(getPlacesFromDefaults(defaults, '2026-12-05', 13, 3), [5, 3, 2.5])
  assert.deepEqual(getPlacesFromDefaults(defaults, '2026-12-05', 13, 4), [6, 4, 3, 2.5])
  assert.deepEqual(getPlacesFromDefaults(defaults, '2026-12-05', 0), [])
})
test('new Thursday scale matches the supplied table and overrides stale user copies', () => {
  const expected = {
    "3": [
      3.5,
      2.5
    ],
    "4": [
      4,
      2.5,
      1.5
    ],
    "5": [
      4.5,
      3,
      2.5
    ],
    "6": [
      4.5,
      3.5,
      2.5,
      1.5
    ],
    "7": [
      5,
      3.5,
      3,
      2.5
    ],
    "8": [
      5,
      4,
      3,
      2.5,
      1.5
    ],
    "9": [
      6,
      4.5,
      3,
      2.5,
      2
    ],
    "10": [
      6,
      4.5,
      3,
      2.5,
      2.5,
      1.5
    ],
    "11": [
      6.5,
      5,
      3.5,
      3,
      2.5,
      1.5
    ],
    "12": [
      6.5,
      5,
      3.5,
      3,
      2.5,
      2,
      1.5
    ],
    "13": [
      7,
      5.5,
      4,
      3.5,
      2.5,
      2,
      1.5
    ],
    "14": [
      7,
      5.5,
      4,
      3.5,
      3,
      2,
      1.5,
      1.5
    ],
    "15": [
      7.5,
      6,
      4.5,
      4,
      3,
      2,
      1.5,
      1.5
    ],
    "16": [
      7.5,
      6,
      4.5,
      4,
      3,
      2.5,
      1.5,
      1.5,
      1.5
    ]
  }
  for (const [key, places] of Object.entries(expected)) {
    const count = Number(key)
    assert.deepEqual(getThursdayPlaces(count), places)
    assert.deepEqual(getPlacesFromDefaults({ Jeudi: { [`${count} joueurs`]: [999] } }, '2026-12-03', count, 99), places)
    assert.equal(places.reduce((a, b) => a + b, 0), count * 2)
    assert.equal(count * 2.5 - count * .5, count * 2)
  }
  assert.deepEqual(getPlacesFromDefaults(defaults, '2026-12-03', 17), [])
})
