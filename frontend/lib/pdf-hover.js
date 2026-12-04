// A passive first-page thumbnail: clicking still opens the original PDF externally.
export function initPdfHover (root, readPdf) {
  const preview = document.createElement('aside');preview.id = 'print-doc-hover';preview.className = 'print-doc-hover';preview.hidden = true;preview.setAttribute('role', 'tooltip')
  const title = document.createElement('strong'), message = document.createElement('p'), image = document.createElement('img');image.alt = 'Aperçu de la première page';preview.append(title, message, image);document.body.append(preview)
  const cache = new Map()
  let timer, generation = 0, target = null, loading = null
  function hide () {
    clearTimeout(timer);generation++;preview.hidden = true
    if (target) target.removeAttribute('aria-describedby')
    target = null
    if (loading) { loading.destroy().catch(() => {});loading = null }
  }
  function place () {
    if (!target?.isConnected) { hide();return }
    const anchor = target.getBoundingClientRect(), width = preview.offsetWidth, height = preview.offsetHeight
    const right = anchor.right + 18
    preview.style.left = `${Math.max(8, Math.min(right + width <= innerWidth - 8 ? right : anchor.left - width - 18, innerWidth - width - 8))}px`
    preview.style.top = `${Math.max(8, Math.min(anchor.top, innerHeight - height - 8))}px`
  }
  async function show (link, token) {
    if (token !== generation || !link.isConnected) return
    target = link;title.textContent = link.textContent;image.hidden = true;image.removeAttribute('src');message.textContent = 'Chargement de l’aperçu…';preview.hidden = false;link.setAttribute('aria-describedby', preview.id);place()
    const id = link.closest('[data-id]').dataset.id
    let task
    try {
      let thumbnail = cache.get(id)
      if (!thumbnail) {
        const bytes = await readPdf(id)
        if (token !== generation) return
        const pdfjs = await import('../rotation-tools/vendor/pdf.mjs')
        if (token !== generation) return
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('../rotation-tools/vendor/pdf.worker.mjs', import.meta.url).href
        task = pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true, isEvalSupported: false,
          cMapUrl: new URL('../rotation-tools/vendor/cmaps/', import.meta.url).href, cMapPacked: true,
          standardFontDataUrl: new URL('../rotation-tools/vendor/standard_fonts/', import.meta.url).href,
          wasmUrl: new URL('../rotation-tools/vendor/wasm/', import.meta.url).href })
        loading = task
        const pdf = await task.promise, page = await pdf.getPage(1), original = page.getViewport({ scale: 1 })
        if (token !== generation) return
        const canvas = document.createElement('canvas'), viewport = page.getViewport({ scale: Math.min(1.5, 600 / original.width, 760 / original.height) })
        canvas.width = viewport.width;canvas.height = viewport.height
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
        thumbnail = { src: canvas.toDataURL('image/png'), pages: pdf.numPages }
        if (token !== generation) return
        if (cache.size >= 12) cache.delete(cache.keys().next().value)
        cache.set(id, thumbnail)
      }
      if (token !== generation) return
      message.textContent = `Première page · ${thumbnail.pages} page(s)`
      image.onload = () => { if (token === generation) place() }
      image.src = thumbnail.src;image.hidden = false;place()
    } catch {
      if (token === generation) { message.textContent = 'Aperçu indisponible. Cliquez sur le nom pour ouvrir le PDF.';place() }
    } finally { if (loading === task) loading = null;if (task) await task.destroy().catch(() => {}) }
  }
  function schedule (link) {
    if (target === link) return
    hide();target = link
    const token = generation
    timer = setTimeout(() => { show(link, token) }, 350)
  }
  root.addEventListener('pointerover', event => { if (event.pointerType === 'touch') return;const link = event.target.closest('.print-doc-link');if (link) schedule(link) })
  root.addEventListener('pointerout', event => { const link = event.target.closest('.print-doc-link');if (link && !link.contains(event.relatedTarget)) hide() })
  root.addEventListener('focusin', event => { const link = event.target.closest('.print-doc-link');if (link) schedule(link) })
  root.addEventListener('focusout', hide)
  document.addEventListener('click', hide)
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide() })
  window.addEventListener('scroll', hide, true);window.addEventListener('resize', hide);window.addEventListener('blur', hide)
  return { hide }
}
