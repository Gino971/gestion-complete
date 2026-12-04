import { initPdfHover } from './pdf-hover.js'
import { listPrintDocuments, addPrintDocument, readPrintDocument, removePrintDocument } from './print-documents-store.js'

export function initPrintDocuments ({ notify, confirm }) {
  const $ = id => document.getElementById(id)
  const hover = initPdfHover($('print-doc-list'), readPrintDocument)
  let busy = false
  const status = text => { $('print-doc-status').textContent = text }
  const run = fn => async () => { if (busy) return;busy = true;try { await fn() } catch (error) { notify(error.message) } finally { busy = false } }
  async function download (document) {
    const bytes = await readPrintDocument(document.id)
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
    const a = window.document.createElement('a');a.href = url;a.download = document.title.replace(/[\\/:*?"<>|]/g, '-') + '.pdf';a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  async function open (document) {
    if (window.electronAPI?.printDocuments) {
      await window.electronAPI.printDocuments('open', document.id)
      status('PDF ouvert dans votre lecteur habituel. Imprimez-le depuis ce lecteur.')
      return
    }
    // Open synchronously from the click so the browser does not treat it as an automatic popup.
    const viewer = window.open('about:blank', '_blank')
    if (!viewer) {
      await download(document)
      status('PDF téléchargé. Ouvrez-le dans votre lecteur habituel pour l’imprimer.')
      return
    }
    viewer.opener = null
    try {
      const bytes = await readPrintDocument(document.id)
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
      viewer.location.replace(url)
      setTimeout(() => URL.revokeObjectURL(url), 300000)
      status('PDF ouvert dans un nouvel onglet. Utilisez les commandes du lecteur PDF pour imprimer.')
    } catch (error) { viewer.close();throw error }
  }
  async function refresh () {
    hover.hide()
    const all = await listPrintDocuments(), query = $('print-doc-search').value.trim().toLocaleLowerCase('fr')
    const documents = all.filter(d => (d.title + ' ' + d.filename).toLocaleLowerCase('fr').includes(query)).sort((a, b) => a.title.localeCompare(b.title, 'fr', { numeric: true }))
    const list = $('print-doc-list');list.replaceChildren()
    status(`${all.length} document${all.length > 1 ? 's' : ''} enregistré${all.length > 1 ? 's' : ''}${query ? ` · ${documents.length} résultat(s)` : ''}`)
    if (!documents.length) {
      const empty = document.createElement('tr'), cell = document.createElement('td');cell.colSpan = 4;cell.className = 'print-doc-empty';cell.textContent = all.length ? 'Aucun document ne correspond à la recherche.' : 'Ajoutez vos PDF pour les retrouver et les imprimer ici.';empty.append(cell);list.append(empty)
    }
    for (const d of documents) {
      const card = document.createElement('tr');card.className = 'print-doc-row';card.dataset.id = d.id
      const name = document.createElement('a');name.href = '#';name.textContent = d.title;name.className = 'print-doc-link';name.title = 'Ouvrir « ' + d.title + ' »';name.onclick = event => { event.preventDefault();run(() => open(d))() }
      const nameCell = document.createElement('td');nameCell.append(name);nameCell.title = d.filename
      const sizeCell = document.createElement('td');sizeCell.textContent = `${Math.max(1, Math.round(d.size / 1024))} Ko`
      const dateCell = document.createElement('td');dateCell.textContent = new Date(d.added).toLocaleDateString('fr-FR')
      const actionCell = document.createElement('td'), actions = document.createElement('div');actions.className = 'print-doc-actions'
      for (const [label, action] of [
        ['Supprimer', async () => { if (await confirm(`Supprimer « ${d.title} » des documents à imprimer ?`)) { await removePrintDocument(d.id);await refresh() } }]
      ]) {
        const button = document.createElement('button');button.type = 'button';button.className = 'btn-secondary';button.dataset.action = label === 'Supprimer' ? 'delete' : 'open';button.setAttribute('aria-label', label);button.innerHTML = label === 'Supprimer' ? '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3h7v7M21 3L10 14M10 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-6"/></svg>';button.title = `${label} « ${d.title} »`;button.onclick = run(action);if (label === 'Supprimer') button.className = 'btn-secondary btn-delete-action';actions.append(button)
      }
      actionCell.append(actions);card.append(nameCell, sizeCell, dateCell, actionCell);list.append(card)
    }
  }
  $('print-doc-add').onclick = () => $('print-doc-files').click()
  $('print-doc-files').onchange = run(async () => {
    const errors = [], files = Array.from($('print-doc-files').files)
    $('print-doc-add').disabled = true
    try {
      for (const file of files) { try { await addPrintDocument(file) } catch (error) { errors.push(`${file.name} : ${error.message}`) } }
      await refresh()
      if (errors.length) notify(errors.join('\n'))
    } finally { $('print-doc-files').value = '';$('print-doc-add').disabled = false }
  })
  $('print-doc-search').oninput = () => refresh().catch(error => status(error.message))
  $('print-doc-folder').classList.toggle('hidden', !window.electronAPI?.printDocuments)
  $('print-doc-folder').onclick = run(() => window.electronAPI.printDocuments('folder'))
  document.querySelector('[data-screen="impressions"]').addEventListener('click', () => refresh().catch(error => status(error.message)))
  return { refresh }
}
