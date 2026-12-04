// Delegate hover hints so newly rendered controls receive the same treatment.
export function initTooltips (root = document) {
  const selector = 'button,a[href],summary,input:not([type=hidden]),select,[role=button],[data-sort],.joueur-item,[draggable=true]'
  const explain = event => {
    const element = event.target.closest?.(selector)
    if (!element || element.hasAttribute('title')) return
    const label = element.getAttribute('aria-label') ||
      [...(element.labels || [])].map(item => {
        const copy = item.cloneNode(true)
        copy.querySelectorAll('input,select,button,textarea').forEach(control => control.remove())
        return copy.textContent.trim()
      }).join(' ') ||
      element.textContent.trim() || element.getAttribute('placeholder') || ''
    const text = label.replace(/\s+/g, ' ').replace(/[▲▼]/g, '').trim().slice(0, 140)
    if (!text) return
    let hint = text
    if (element.matches('[data-sort]')) hint = `Trier par ${text} ; cliquer à nouveau pour inverser le tri.`
    else if (element.matches('.joueur-item')) hint = `Ajouter ou retirer ${text} du tournoi.`
    else if (element.matches('select')) hint = `Choisir : ${text}`
    element.title = hint
  }
  root.addEventListener('pointerover', explain)
  root.addEventListener('focusin', explain)
}
