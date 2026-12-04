// A round shares one extra-party count across all of its five-player tables.
export function extraPartyCount (value) {
  const n = Number(value)
  return Number.isInteger(n) && n >= 0 && n <= 3 ? n : 0
}

export function resizeTableParties (table, baseCount, extra) {
  const size = table.players.length
  const count = baseCount + (size === 5 ? extraPartyCount(extra) : 0)
  const parties = (table.parties || []).map(p => ({ ...p, scores: p.scores.slice() }))
  // Dealer zeroes do not mean a party has been played.
  if (parties.slice(count).some((p, index) => p.scores.some((v, seat) => {
    const dealer = size === 5 ? [0, 3, 1, 2, 4][(count + index) % 5] : -1
    return seat !== dealer && v !== null && v !== undefined && v !== ''
  }))) {
    throw new Error('Effacez les scores des parties supplémentaires avant de réduire leur nombre.')
  }
  while (parties.length < count) parties.push({ partie: parties.length + 1, scores: Array(size).fill(null) })
  const resized = parties.slice(0, count)
  const totals = Array(size).fill(0)
  for (const p of resized) p.scores.forEach((v, i) => { totals[i] += Number(v || 0) })
  return { ...table, parties: resized, totals }
}
