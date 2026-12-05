let timer
export function showConfirmation () {
  const overlay = document.getElementById('confirmation-overlay')
  if (!overlay) return
  clearTimeout(timer)
  overlay.classList.remove('hidden')
  timer = setTimeout(() => overlay.classList.add('hidden'), 1200)
}
