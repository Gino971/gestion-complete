// Preserve the actual regular-round composition, independently of later draws.
export function tableComposition (rotations, excluded = false) {
  const tables = Object.values(rotations || {}).find(round => Array.isArray(round) && round.length)
  if (!tables) return excluded ? { excluded: true } : null
  const counts = { 3: 0, 4: 0, 5: 0, excluded }
  for (const table of tables) {
    const size = (table.joueurs || []).filter(p => p && !/^mort(?:\s|$)/i.test(String(p.nom || '').trim())).length
    if (size in counts) counts[size]++
  }
  return counts
}

export function recapTableLabel (tour) {
  if (tour.tableComposition?.excluded || tour.exclusions?.some(Boolean)) return 'Jeu avec un joueur exclu'
  let counts = tour.tableComposition
  if (!counts) {
    const players = (tour.scores || []).filter(row => !/^mort(?:\s|$)/i.test(String(row[0] || '').trim())).length
    const tables = Number(tour.tableCount)
    if (tables > 0) {
      const difference = players - 4 * tables
      if (Math.abs(difference) <= tables) counts = { 3: Math.max(0, -difference), 4: tables - Math.abs(difference), 5: Math.max(0, difference) }
    } else if (players > 0 && players % 4 === 0) counts = { 4: players / 4 }
  }
  if (!counts) return ''
  return [4, 3, 5].filter(size => counts[size] > 0).map(size => `${counts[size]} table${counts[size] > 1 ? 's' : ''} à ${size}`).join(' · ')
}
