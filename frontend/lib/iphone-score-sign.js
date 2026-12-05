// A single accessory key keeps the iPhone numeric keyboard for signed scores.
export function initIphoneScoreSign (win = window) {
  if (!/iPhone|iPod/.test(win.navigator.userAgent)) return
  const doc = win.document
  if (doc.getElementById('iphone-score-sign')) return
  const button = doc.createElement('button')
  button.id = 'iphone-score-sign'
  button.type = 'button'
  button.textContent = '±'
  button.title = 'Changer le signe du score'
  button.setAttribute('aria-label', button.title)
  button.hidden = true
  doc.body.append(button)
  let input = null
  const editable = element => element?.matches?.('input.saisie-input, input.manual-manche-input') && !element.disabled && !element.readOnly
  const position = () => {
    if (win.visualViewport) button.style.top = `${win.visualViewport.offsetTop + win.visualViewport.height - 54}px`
  }
  doc.addEventListener('focusin', event => {
    input = editable(event.target) ? event.target : null
    button.hidden = !input
    if (input) position()
  })
  doc.addEventListener('focusout', () => {
    win.queueMicrotask(() => {
      if (!editable(doc.activeElement)) { input = null;button.hidden = true }
    })
  })
  // Retain focus and the numeric keyboard when the accessory is touched.
  button.addEventListener('pointerdown', event => event.preventDefault())
  button.addEventListener('mousedown', event => event.preventDefault())
  button.addEventListener('click', () => {
    if (!editable(input) || !input.isConnected) { button.hidden = true;return }
    const value = input.value.trim()
    input.value = value.startsWith('-') ? value.slice(1) : `-${value || '0'}`
    input.dispatchEvent(new win.Event('input', { bubbles: true }))
    input.dispatchEvent(new win.Event('change', { bubbles: true }))
    input.focus({ preventScroll: true })
    if (value === '') input.setSelectionRange(1, 2)
    else input.setSelectionRange(input.value.length, input.value.length)
  })
  win.visualViewport?.addEventListener('resize', position)
  win.visualViewport?.addEventListener('scroll', position)
}
