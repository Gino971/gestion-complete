export function isExcludedScore (name, roundIndex, score, exclusions = [], serpentinRound = null) {
  const excluded = exclusions[roundIndex]
  return Number(score) === 180 && !!excluded && roundIndex + 1 !== serpentinRound &&
    String(name).trim().toLocaleLowerCase('fr') === String(excluded).trim().toLocaleLowerCase('fr')
}
