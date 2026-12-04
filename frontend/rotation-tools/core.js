import { isFftPlan } from '../rotations.js'
import { optimizeRotations } from './optimizer.js'

export const clone = value => JSON.parse(JSON.stringify(value))
export const isMort = player => /^mort(?:\s|$)/i.test(player?.nom || '')
export const signature = rotations => JSON.stringify(Object.values(rotations || {}).map(tables => tables.map(t => [t.table, t.joueurs.map(p => p.nom)])))

// IDs are local to the complete plan, independent of seat numbers and display names.
export function identify (rotations) {
  const names = [...new Set(Object.values(rotations).flatMap(ts => ts.flatMap(t => t.joueurs.filter(p => !isMort(p)).map(p => p.nom))))].sort()
  const ids = new Map(names.map((name, i) => [name, i + 1]))
  const result = clone(rotations)
  for (const tables of Object.values(result)) for (const table of tables) for (const player of table.joueurs) player.id = isMort(player) ? null : ids.get(player.nom)
  return { rotations: result, count: names.length, names }
}

export function optimizePlan (rotations, fixedRounds = 1, protectedRounds = 0) {
  if (!Object.keys(rotations || {}).length) return rotations
  if (isFftPlan(rotations) && !Object.values(rotations).some(tables => tables.some(table => table.joueurs.some(isMort)))) return clone(rotations)
  const { rotations: plan, count } = identify(rotations)
  // Repair duplicate morts before optimization, without moving any real player twice.
  for (const tables of Object.values(plan).slice(protectedRounds)) for (const table of tables) {
    const morts = table.joueurs.flatMap((p, i) => p.id === null ? [i] : [])
    for (const index of morts.slice(1)) {
      const target = tables.find(t => t.joueurs.every(p => p.id !== null))
      if (!target) return rotations
      ;[table.joueurs[index], target.joueurs[0]] = [target.joueurs[0], table.joueurs[index]]
    }
    const index = table.joueurs.findIndex(p => p.id === null)
    if (index > 0) [table.joueurs[0], table.joueurs[index]] = [table.joueurs[index], table.joueurs[0]]
  }
  // The optimizer requires a constant table structure and player set.
  const first = Object.values(plan)[0]
  const active = first.flatMap(t => t.joueurs).filter(p => p.id !== null).map(p => p.id).sort((a, b) => a - b).join(',')
  const types = tables => tables.map(t => t.joueurs.filter(p => p.id !== null).length).sort((a, b) => a - b).join(',')
  if (Object.values(plan).some(tables => types(tables) !== types(first) || tables.flatMap(t => t.joueurs).filter(p => p.id !== null).map(p => p.id).sort((a, b) => a - b).join(',') !== active)) return rotations
  const optimized = optimizeRotations(plan, count, fixedRounds, true)
  return Object.fromEntries(Object.keys(rotations).map((key, i) => [key, Object.values(optimized)[i]]))
}

export function exchange (rotations, round, firstName, secondName) {
  const result = clone(rotations), rounds = Object.values(result)
  if (!Number.isInteger(round) || !rounds[round] || firstName === secondName) throw new Error('Choisissez deux joueurs différents dans la même manche.')
  const positions = rounds[round].flatMap(t => t.joueurs.map((p, i) => ({ t, i, p })))
  const a = positions.find(x => x.p.nom === firstName), b = positions.find(x => x.p.nom === secondName)
  if (!a || !b || isMort(a.p) || isMort(b.p)) throw new Error('Les places des morts ne peuvent pas être échangées.')
  ;[a.t.joueurs[a.i], b.t.joueurs[b.i]] = [b.p, a.p]
  for (const tables of rounds.slice(round + 1)) for (const table of tables) table.joueurs = table.joueurs.map(p => p.nom === firstName ? { ...b.p } : p.nom === secondName ? { ...a.p } : p)
  return round > 0 && (!isFftPlan(rotations) || Object.values(rotations).some(tables => tables.some(table => table.joueurs.some(isMort)))) ? optimizePlan(result, round + 1) : result
}

// A serpentin round is identified by its configured round number. It may
// not have been generated yet, so never remove the last existing round blindly.
export function encounterPlan (rotations, serpentinRound = null) {
  return Object.fromEntries(Object.entries(rotations || {}).filter(([key]) =>
    serpentinRound === null || Number(key.match(/\d+/)?.[0]) !== serpentinRound
  ))
}

export function encounters (rotations) {
  const stats = new Map(), totals = [], pairs = new Map()
  for (const tables of Object.values(rotations)) {
    for (const table of tables) {
      const players = table.joueurs.filter(p => !isMort(p))
      for (const player of players) {
        if (!stats.has(player.nom)) stats.set(player.nom, { pairs: new Map(), mort: 0, five: 0, three: 0 })
        const row = stats.get(player.nom)
        if (table.joueurs.some(isMort)) row.mort++
        if (players.length === 5) row.five++
        if (players.length === 3) row.three++
        for (const other of players) if (other.nom !== player.nom) row.pairs.set(other.nom, (row.pairs.get(other.nom) || 0) + 1)
      }
      for (let a = 0;a < players.length;a++) for (let b = a + 1;b < players.length;b++) {
        const key = JSON.stringify([players[a].nom, players[b].nom].sort())
        pairs.set(key, (pairs.get(key) || 0) + 1)
      }
    }
    totals.push([...pairs.values()].reduce((sum, n) => sum + Math.max(0, n - 1), 0))
  }
  return { stats, totals, repeatedPairs: [...pairs].filter(([, n]) => n > 1) }
}

export function itinerary (rotations, name, exclusions = []) {
  return Object.entries(rotations).map(([key, tables], index) => {
    for (const table of tables) {
      const seat = table.joueurs.findIndex(p => p.nom === name)
      if (seat >= 0) return { round: key, table: table.table, seat: ['Nord', 'Sud', 'Est', 'Ouest', 'Exempt 1', 'Exempt 2'][seat], short: ['N', 'S', 'E', 'O', 'X1', 'X2'][seat] }
    }
    return { round: key, excluded: exclusions[index] === name, pending: exclusions[index] !== name }
  })
}

export function constrainNorth (players, tables, assignments) {
  const result = clone(players), selected = Object.values(assignments).filter(Boolean)
  if (new Set(selected).size !== selected.length) throw new Error('Un joueur ne peut être imposé au Nord de plusieurs tables.')
  for (const [tableNumber, name] of Object.entries(assignments)) {
    if (!name) continue
    const table = tables.find(t => String(t.table) === tableNumber)
    if (!table || isMort(table.joueurs[0])) throw new Error('Cette place Nord est réservée à un mort.')
    const from = result.findIndex(p => p.nom === name), to = result.findIndex(p => p.nom === table.joueurs[0].nom)
    if (from < 0 || to < 0) throw new Error('Joueur Nord indisponible.')
    // Track earlier swaps in the preview as well, so two constraints stay independent.
    const old = result[to].nom
    ;[result[from], result[to]] = [result[to], result[from]]
    for (const t of tables) t.joueurs = t.joueurs.map(p => p.nom === name ? { ...p, nom: old } : p.nom === old ? { ...p, nom: name } : p)
  }
  return result.map((p, i) => ({ ...p, numero: i + 1 }))
}
