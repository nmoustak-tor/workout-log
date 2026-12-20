const notice = document.querySelector('#notice')
const form = document.querySelector('form')
const input = document.querySelector('#access')
const entry = 'workout-link:' + new URL('./', location.href).pathname
const format = /^[A-Za-z0-9_-]{43}$/
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
function applyShellMode() {
  let mode
  try { mode = localStorage.getItem('workout-mode') } catch {}
  const dark = mode === 'dark' || (mode !== 'light' && systemDark.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]').content = dark ? '#151418' : '#fffcf9'
}
applyShellMode()
systemDark.addEventListener('change', applyShellMode)

function ask(message) {
  notice.textContent = message
  form.hidden = false
}

async function openLog(fragment) {
  if (!fragment) return ask('Use the complete link you received. If you’re opening the Home Screen icon for the first time, paste the link below.')
  if (!format.test(fragment)) return ask('That link looks incomplete. Copy the whole link, including everything after the #.')
  if (!globalThis.crypto?.subtle) return ask('Open the full HTTPS link in Safari to use this log.')
  form.hidden = true
  notice.textContent = 'Opening your workout log…'
  let bytes
  try {
    const response = await fetch('./workout.bin')
    if (!response.ok) throw new Error()
    bytes = new Uint8Array(await response.arrayBuffer())
  } catch {
    return ask('The workout file is unavailable. Connect to the internet and reopen the link.')
  }
  let app
  try {
    const raw = atob(fragment.replaceAll('-', '+').replaceAll('_', '/') + '=')
    const key = await crypto.subtle.importKey('raw', Uint8Array.from(raw, c => c.charCodeAt(0)), 'AES-GCM', false, ['decrypt'])
    const data = await crypto.subtle.decrypt({name: 'AES-GCM', iv: bytes.slice(0, 12)}, key, bytes.slice(12))
    app = JSON.parse(new TextDecoder().decode(data))
  } catch {
    return ask('This link didn’t unlock the log. Paste the original link and try again.')
  }

  // Remember a valid link on this device. Never send the fragment to the server.
  try { localStorage.setItem(entry, fragment) } catch { /* The app handles storage errors. */ }
  if (location.hash !== '#' + fragment) history.replaceState(null, '', '#' + fragment)
  input.value = ''
  document.title = app.title
  const source = URL.createObjectURL(new Blob([app.js], { type: 'text/javascript' }))
  try {
    const style = document.createElement('style')
    style.textContent = app.css
    document.head.append(style)
    await import(source)
    systemDark.removeEventListener('change', applyShellMode)
    document.querySelector('#shell-style').remove()
  } catch {
    ask('Unable to start the log. Open the original link in Safari and try again.')
  } finally {
    URL.revokeObjectURL(source)
  }
}

form.addEventListener('submit', event => {
  event.preventDefault()
  openLog(input.value.trim().split('#').pop())
})
let remembered
try { remembered = localStorage.getItem(entry) } catch {}
openLog(location.hash.slice(1) || remembered)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})
