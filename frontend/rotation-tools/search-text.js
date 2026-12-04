// Search ignores accents and case while preserving offsets in the original text.
export function normalizeSearchText (text) {
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export function findSearchMatches (text, terms) {
  let normalized = '', offset = 0
  const starts = [], ends = []
  for (const character of text) {
    const value = normalizeSearchText(character)
    if (!value && ends.length) ends[ends.length - 1] = offset + character.length
    for (let i = 0; i < value.length; i++) {
      starts.push(offset)
      ends.push(offset + character.length)
    }
    normalized += value
    offset += character.length
  }
  const matches = []
  for (const term of new Set(terms.map(normalizeSearchText).filter(Boolean))) {
    let index = normalized.indexOf(term)
    while (index >= 0) {
      matches.push({ start: starts[index], end: ends[index + term.length - 1] })
      index = normalized.indexOf(term, index + 1)
    }
  }
  matches.sort((a, b) => a.start - b.start || b.end - a.end)
  const merged = []
  for (const match of matches) {
    const previous = merged[merged.length - 1]
    if (previous && match.start <= previous.end) previous.end = Math.max(previous.end, match.end)
    else merged.push({ ...match })
  }
  return merged
}

export function highlightSearchText (container, text, terms) {
  const document = container.ownerDocument
  const fragment = document.createDocumentFragment()
  let offset = 0
  for (const match of findSearchMatches(text, terms)) {
    fragment.append(document.createTextNode(text.slice(offset, match.start)))
    const mark = document.createElement('mark')
    mark.textContent = text.slice(match.start, match.end)
    mark.tabIndex = -1
    fragment.append(mark)
    offset = match.end
  }
  fragment.append(document.createTextNode(text.slice(offset)))
  container.replaceChildren(fragment)
}
