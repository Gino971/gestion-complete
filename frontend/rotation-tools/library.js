import { normalizeSearchText, findSearchMatches, highlightSearchText } from './search-text.js'
import defaults from './arbitrage-data.js'

const MAX_FILE = 10 * 1024 * 1024
let dbPromise
function database () {
  if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open('gestion-arbitrage', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('library')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('La bibliothèque ne peut pas être ouverte.'))
  })
  return dbPromise
}
export async function readLibrary () {
  const db = await database()
  return new Promise((resolve, reject) => {
    const request = db.transaction('library').objectStore('library').get('current')
    request.onsuccess = () => resolve(request.result || { documents: defaults.map((d, i) => ({ ...d, id: `fft-${i + 1}` })), archives: [] })
    request.onerror = () => reject(request.error)
  })
}
export async function writeLibrary (state) {
  if (!state || !Array.isArray(state.documents) || !Array.isArray(state.archives) || state.documents.some(d => typeof d.id !== 'string' || typeof d.title !== 'string' || !Array.isArray(d.pages) || d.pages.some(p => typeof p !== 'string'))) throw new Error('Bibliothèque invalide.')
  const db = await database()
  await new Promise((resolve, reject) => {
    const tx = db.transaction('library', 'readwrite')
    tx.objectStore('library').put(state, 'current')
    tx.oncomplete = resolve
    tx.onabort = tx.onerror = () => reject(new Error('Enregistrement impossible. La bibliothèque précédente est conservée.'))
  })
}
export async function extractDocument (file) {
  if (!file || file.size > MAX_FILE) throw new Error('Choisissez un fichier PDF ou TXT de 10 Mo maximum.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  let pages
  if (/\.txt$/i.test(file.name)) pages = new TextDecoder('utf-8', { fatal: true }).decode(bytes).split('\f')
  else if (/\.pdf$/i.test(file.name)) {
    const pdfjs = await import('./vendor/pdf.mjs')
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.mjs', import.meta.url).href
    const task = pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true, isEvalSupported: false })
    try {
      const pdf = await task.promise
      pages = []
      for (let i = 1;i <= pdf.numPages;i++) {
        const page = await pdf.getPage(i), content = await page.getTextContent()
        let lastY = null
        pages.push(content.items.map(item => {
          if (!('str' in item)) return ''
          const y = item.transform?.[5], newline = lastY !== null && Math.abs(y - lastY) > 3
          lastY = y
          return `${newline ? '\n' : ''}${item.str}${item.hasEOL ? '\n' : ' '}`
        }).join(''))
        page.cleanup()
      }
    } finally { await task.destroy() }
  } else throw new Error('Le document doit être un fichier PDF ou TXT.')
  if (!pages.some(p => p.trim())) throw new Error('Ce document ne contient pas de texte lisible. Pour un PDF scanné, effectuez d’abord une reconnaissance de caractères.')
  let binary = ''
  for (let i = 0;i < bytes.length;i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return { pages, filename: file.name, source: btoa(binary) }
}

export function initLibrary ({ button, panel, notify, confirm }) {
  let state, busy = false, currentPage = null
  const $ = id => panel.querySelector(`#${id}`)
  const status = text => { $('arb-status').textContent = text }
  const normalize = normalizeSearchText
  const searchTerms = () => normalize($('arb-query').value).split(/\s+/).filter(Boolean)
  function openPage (doc, index, focus = true) {
    currentPage = { doc, index }
    $('arb-reader').hidden = false
    $('arb-reader-title').textContent = `${doc.title} — page ${index + 1} / ${doc.pages.length}`
    const text = $('arb-text')
    highlightSearchText(text, doc.pages[index], searchTerms())
    $('arb-prev').disabled = index === 0
    $('arb-next').disabled = index + 1 === doc.pages.length
    if (focus) {
      const target = text.querySelector('mark') || text
      requestAnimationFrame(() => {
        if (!target.isConnected || $('arb-reader').hidden) return
        target.focus({ preventScroll: true })
        target.scrollIntoView({ block: 'center', inline: 'nearest' })
        requestAnimationFrame(() => {
          if (!target.isConnected || $('arb-reader').hidden) return
          const bands = document.querySelectorAll('body > header, #screen-arbitrage > .screen-command-bar, #arb-reader .secondary-command-bar')
          const top = Math.max(0, ...Array.from(bands, band => band.getBoundingClientRect().bottom)) + 12
          const rect = target.getBoundingClientRect()
          if (rect.top < top) window.scrollBy(0, rect.top - top)
        })
      })
    }
  }
  function search () {
    const query = searchTerms(), filter = $('arb-filter').value
    const container = $('arb-results'); container.replaceChildren()
    let total = 0
    for (const doc of state.documents) {
      if (filter && doc.id !== filter) continue
      doc.pages.forEach((page, index) => {
        if (!query.length && index > 0) return
        if (query.length && !query.every(term => normalize(page).includes(term))) return
        total++
        // Bound DOM work while still reporting the full result count.
        if (total > 100) return
        const item = document.createElement('button'); item.className = 'arb-result'
        const title = document.createElement('strong'); title.textContent = `${doc.title} — page ${index + 1}`
        const snippet = document.createElement('span')
        const firstMatch = findSearchMatches(page, query)[0]
        const first = firstMatch ? Math.max(0, firstMatch.start - 80) : 0
        highlightSearchText(snippet, page.slice(first, first + 260).replace(/\s+/g, ' '), query)
        item.append(title, snippet);item.onclick = ()=>openPage(doc, index);container.append(item)
      })
    }
    if (currentPage) openPage(currentPage.doc, currentPage.index, false)
    status(query.length ? `${total} page(s) trouvée(s)${total > 100 ? ' — 100 premiers résultats affichés' : ''}.` : `${state.documents.length} document(s) disponibles hors ligne.`)
  }
  function edit (doc = null) {
    $('arb-form').hidden = false; $('arb-form').reset(); $('arb-target').value = doc?.id || ''; $('arb-title').value = doc?.title || ''; $('arb-title').focus()
  }
  function render () {
    const previous = $('arb-filter').value
    $('arb-filter').replaceChildren(new Option('Tous les documents', ''))
    $('arb-list').replaceChildren()
    for (const doc of state.documents) {
      $('arb-filter').append(new Option(doc.title, doc.id))
      const row = document.createElement('div');row.className = 'arb-library-row'
      const label = document.createElement('span');label.textContent = `${doc.title} · ${doc.pages.length} pages`
      const replace = document.createElement('button');replace.textContent = 'Remplacer';replace.onclick = ()=>edit(doc)
      const remove = document.createElement('button');remove.textContent = 'Retirer'
      remove.onclick = ()=>run(async ()=>{
        if (!await confirm(`Retirer « ${doc.title} » ? Une copie sera conservée dans les archives.`)) return
        const next = structuredClone(state)
        next.archives.push({ ...doc, archivedAt: new Date().toISOString(), reason: 'Retrait' })
        next.documents = next.documents.filter(d=>d.id !== doc.id)
        await writeLibrary(next);state = next;currentPage = null;render();$('arb-reader').hidden = true
      })
      row.append(label, replace, remove);$('arb-list').append(row)
    }
    if ([...$('arb-filter').options].some(o=>o.value === previous)) $('arb-filter').value = previous
    $('arb-archives').replaceChildren()
    for (const archived of [...state.archives].reverse()) {
      const row = document.createElement('div');row.className = 'arb-library-row'
      const label = document.createElement('span');label.textContent = `${archived.title} · ${new Date(archived.archivedAt).toLocaleString('fr-FR')}`
      const restore = document.createElement('button');restore.textContent = 'Restaurer une copie'
      restore.onclick = ()=>run(async ()=>{
        const next = structuredClone(state)
        next.documents.push({ ...archived, id: crypto.randomUUID(), title: `${archived.title} (restauré)` })
        await writeLibrary(next);state = next;render()
      })
      row.append(label, restore);$('arb-archives').append(row)
    }
    search()
  }
  async function run (action) {
    if (busy) return
    busy = true
    panel.querySelectorAll('button,input,select').forEach(el=>el.disabled = true)
    try { await action() } catch (error) { await notify(error.message) }
    finally {busy = false;panel.querySelectorAll('button,input,select').forEach(el=>el.disabled = false);if (currentPage)openPage(currentPage.doc, currentPage.index, false)}
  }
  button.addEventListener('click', ()=>run(async ()=>{state = await readLibrary();render()}))
  $('arb-query').oninput = ()=>{if (state)search()}
  $('arb-filter').onchange = ()=>{if (state)search()}
  $('arb-prev').onclick = ()=>openPage(currentPage.doc, currentPage.index - 1)
  $('arb-next').onclick = ()=>openPage(currentPage.doc, currentPage.index + 1)
  $('arb-add').onclick = ()=>edit()
  $('arb-cancel').onclick = ()=>{$('arb-form').hidden = true}
  $('arb-form').onsubmit = event=>{event.preventDefault();void run(async ()=>{
    const file = $('arb-file').files[0], title = $('arb-title').value.trim(), target = $('arb-target').value
    if (!title) throw new Error('Indiquez le titre du document.')
    status('Lecture du document…')
    const imported = await extractDocument(file), next = structuredClone(state)
    const doc = { ...imported, title, id: target || crypto.randomUUID() }
    const index = next.documents.findIndex(d=>d.id === target)
    if (target && index < 0) throw new Error('Document introuvable. Rechargez la bibliothèque.')
    if (index >= 0) {next.archives.push({ ...next.documents[index], archivedAt: new Date().toISOString(), reason: 'Remplacement' });next.documents[index] = doc}
    else next.documents.push(doc)
    await writeLibrary(next);state = next;$('arb-form').hidden = true;$('arb-reader').hidden = true;currentPage = null;render()
  })}
}
