// Stockage des placements validés. La clé reste compatible avec les anciennes sauvegardes.

export function saveValidatedMancheSnapshot (rotationName, tablesData) {
  try {
    const all = JSON.parse(localStorage.getItem('validated_manches_data') || '{}')
    all[rotationName] = JSON.parse(JSON.stringify(tablesData))
    localStorage.setItem('validated_manches_data', JSON.stringify(all))
  } catch (_e) { /* ignore */ }
}

export function loadValidatedMancheSnapshot (rotationName) {
  try {
    const all = JSON.parse(localStorage.getItem('validated_manches_data') || '{}')
    if (!all || !Object.prototype.hasOwnProperty.call(all, rotationName)) return null
    // Return a deep copy so callers may modify without mutating storage
    return JSON.parse(JSON.stringify(all[rotationName]))
  } catch (_e) { return null }
}

export function extractMancheNumber (rotationName) {
  const m = String(rotationName || '').match(/(\d+)/)
  if (!m) return null
  const n = Number(m[1])
  return Number.isNaN(n) ? null : n
}

export function hasValidatedMancheSnapshot (rotationName, mancheIndex = null) {
  try {
    if (loadValidatedMancheSnapshot(rotationName)) return true

    const all = JSON.parse(localStorage.getItem('validated_manches_data') || '{}')
    if (!all || typeof all !== 'object') return false

    const targetNumFromName = extractMancheNumber(rotationName)
    const targetNum = targetNumFromName || ((typeof mancheIndex === 'number' && mancheIndex >= 0) ? (mancheIndex + 1) : null)
    if (!targetNum) return false

    return Object.entries(all).some(([key, value]) => {
      if (!value) return false
      const num = extractMancheNumber(key)
      return num === targetNum
    })
  } catch (_e) {
    return false
  }
}

export function clearAllValidatedMancheSnapshots () {
  try { localStorage.removeItem('validated_manches_data') } catch (_e) { /* ignore */ }
}
