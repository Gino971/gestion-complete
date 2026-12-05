export function normalizePlacesEntry (entry) {
  if (!entry) return []
  if (Array.isArray(entry)) return entry
  if (entry.places && Array.isArray(entry.places)) return entry.places
  return []
}

// Le barème historique reste utilisé avant huit tables, hors jeudis.
const SMALL_TABLE_PRIZES = [
  [], [3], [4, 2.5], [5, 3, 2.5], [6, 4, 3, 2.5],
  [7, 5, 4, 3, 2.5], [8, 6, 5, 4, 3, 2.5],
  [9, 7, 5, 4, 3, 2.5, 2.5]
]
export function getRedistributionRate (nbTables) {
  return nbTables < 8 ? null : nbTables < 10 ? 50 : nbTables <= 20 ? 60 : 70
}

export function getNonThursdayPlaces (nbTables, nbPlayers = nbTables * 4) {
  if (!Number.isSafeInteger(nbTables) || nbTables < 1 || !Number.isSafeInteger(nbPlayers) || nbPlayers < 1) return []
  if (nbTables < 8) return SMALL_TABLE_PRIZES[nbTables].slice()
  // Work in half-euros. Round the envelope down so the percentage is not exceeded.
  const budgetUnits = Math.floor(nbPlayers * 5 * getRedistributionRate(nbTables) / 100)
  const baseUnits = (nbTables - 2) * 6 + 10
  if (budgetUnits < baseUnits) return []
  const extraUnits = BigInt(budgetUnits - baseUnits)
  // Validated progression: two last prizes at 2.50, others >= 3,
  // with a fifth-power weighting that increases the gaps at the top.
  const weights = Array.from({ length: nbTables - 2 }, (_, rank) => BigInt(nbTables - 2 - rank) ** 5n)
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0n)
  const units = weights.map(weight => Number(extraUnits * weight / totalWeight))
  const remainders = weights.map((weight, rank) => ({ rank, remainder: extraUnits * weight % totalWeight }))
  remainders.sort((a, b) => a.remainder === b.remainder ? a.rank - b.rank : a.remainder > b.remainder ? -1 : 1)
  const remaining = Number(extraUnits) - units.reduce((sum, value) => sum + value, 0)
  for (let i = 0; i < remaining; i++) units[remainders[i].rank]++
  return [...units.map(value => 3 + value / 2), 2.5, 2.5]
}

// Barème du jeudi fourni par le club : 0,50 € au club et 2 € redistribués par joueur.
const THURSDAY_PRIZES = {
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
export function getThursdayPlaces (nbPlayers) {
  return THURSDAY_PRIZES[nbPlayers]?.slice() || []
}

export function getPlacesFromDefaults (data, isoDate, nbPlayers, tableCount = null) {
  if (typeof isoDate !== 'string' || !Number.isInteger(nbPlayers) || nbPlayers < 1) return []
  const [y, m, d] = isoDate.split('-').map(Number)
  const isJeudi = new Date(y, m - 1, d).getDay() === 4
  if (isJeudi) {
    const updated = getThursdayPlaces(nbPlayers)
    if (updated.length) return updated
    if (data?.Jeudi) {
      const keys = [String(nbPlayers), `${nbPlayers} joueur`, `${nbPlayers} joueurs`]
      for (const k of keys) {
        if (data.Jeudi[k]) return normalizePlacesEntry(data.Jeudi[k])
      }
    }
    return []
  }
  // Ignore obsolete NonJeudi copies retained in old user-data folders.
  const nbTables = Number.isSafeInteger(tableCount) && tableCount > 0 ? tableCount : Math.ceil(nbPlayers / 4)
  return getNonThursdayPlaces(nbTables, nbPlayers)
}

export function countActivePlayersFromNames (list) {
  if (!Array.isArray(list)) return 0
  return list.filter(n => !String(n || '').toUpperCase().startsWith('MORT')).length
}
