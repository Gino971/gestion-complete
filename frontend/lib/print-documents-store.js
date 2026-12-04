const MAX_FILE = 20 * 1024 * 1024
let dbPromise
function database () {
  if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open('gestion-print-documents', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('documents', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('Impossible d’ouvrir les documents à imprimer.'))
  })
  return dbPromise
}
async function webAction (mode, action) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('documents', mode)
    const request = action(tx.objectStore('documents'))
    tx.oncomplete = () => resolve(request?.result)
    tx.onerror = tx.onabort = () => reject(new Error('Enregistrement impossible. Les documents précédents sont conservés.'))
  })
}
export function validatePdfBytes (bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 5 || bytes.length > MAX_FILE || new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') throw new Error('Choisissez un PDF de 20 Mo maximum.')
  return bytes
}
function titleOf (title) {
  if (typeof title !== 'string' || !title.trim() || title.length > 200) throw new Error('Choisissez un nom de 1 à 200 caractères.')
  return title.trim()
}
export function encodePdf (bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary)
}
function decodePdf (source) {
  if (typeof source !== 'string' || source.length > MAX_FILE * 1.4) throw new Error('PDF sauvegardé invalide.')
  return validatePdfBytes(Uint8Array.from(atob(source), char => char.charCodeAt(0)))
}
const desktop = () => window.electronAPI?.printDocuments
const metadata = ({ source, ...document }) => document
export async function listPrintDocuments () {
  return desktop() ? window.electronAPI.printDocuments('list') : (await webAction('readonly', store => store.getAll())).map(metadata)
}
export async function addPrintDocument (file) {
  if (!/\.pdf$/i.test(file.name)) throw new Error('Choisissez un fichier PDF.')
  if (file.size > MAX_FILE) throw new Error('Choisissez un PDF de 20 Mo maximum.')
  const bytes = validatePdfBytes(new Uint8Array(await file.arrayBuffer()))
  const document = { title: titleOf(file.name.replace(/\.pdf$/i, '')), filename: file.name }
  if (desktop()) return window.electronAPI.printDocuments('add', { ...document, bytes })
  const saved = { ...document, id: crypto.randomUUID(), size: bytes.length, added: new Date().toISOString(), source: encodePdf(bytes) }
  await webAction('readwrite', store => store.add(saved))
  return metadata(saved)
}
export async function readPrintDocument (id) {
  if (desktop()) return validatePdfBytes(await window.electronAPI.printDocuments('read', id))
  const document = await webAction('readonly', store => store.get(id))
  if (!document) throw new Error('Document introuvable.')
  return decodePdf(document.source)
}
export async function renamePrintDocument (id, title) {
  title = titleOf(title)
  if (desktop()) return window.electronAPI.printDocuments('rename', { id, title })
  const document = await webAction('readonly', store => store.get(id))
  if (!document) throw new Error('Document introuvable.')
  await webAction('readwrite', store => store.put({ ...document, title }))
}
export async function removePrintDocument (id) {
  if (desktop()) return window.electronAPI.printDocuments('remove', id)
  await webAction('readwrite', store => store.delete(id))
}
export async function exportPrintDocuments () {
  const documents = await listPrintDocuments()
  return Promise.all(documents.map(async d => ({ ...d, source: encodePdf(await readPrintDocument(d.id)) })))
}
export async function restorePrintDocuments (documents) {
  if (!Array.isArray(documents)) throw new Error('Bibliothèque de PDF invalide.')
  const prepared = documents.map(d => ({ id: crypto.randomUUID(), title: titleOf(d.title), filename: String(d.filename || 'document.pdf'), added: new Date().toISOString(), source: d.source, size: decodePdf(d.source).length }))
  if (desktop()) return window.electronAPI.printDocuments('restore', prepared)
  await webAction('readwrite', store => { store.clear();for (const d of prepared) store.put(d) })
}
