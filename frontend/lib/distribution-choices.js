function tablesLabel (count, size) { return `${count} table${count === 1 ? '' : 's'} à ${size}` }

export function distributionChoices (count) {
  const missing = (4 - count % 4) % 4
  const full = Math.ceil(count / 4) - missing
  const five = count % 4
  const four = (count - five * 5) / 4
  return {
    morts: [3, 2].map(divisor => `${tablesLabel(full, 4)} et ${tablesLabel(missing, 3)} (X${divisor})`),
    five: four >= 0 ? `${tablesLabel(four, 4)} et ${tablesLabel(five, 5)}` : null,
    excluded: count % 4 === 1 ? `${tablesLabel(Math.floor(count / 4), 4)} et un exclu` : null
  }
}
