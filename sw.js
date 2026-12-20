const version = '2ea5fd227b48c2ee'
const files = ["index.html","open.js","workout.bin","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"]
const prefix = 'workout-log:' + self.registration.scope + ':'
const cacheName = prefix + version
const index = new URL('index.html', self.registration.scope).href
const assets = new Set(files.map(file => new URL(file, self.registration.scope).href))
self.addEventListener('install', event => {
  // Refresh stable filenames (including workout.bin) when upgrading an installed app.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' })))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  // A Home Screen launch may include the private share fragment in WebKit.
  url.hash = ''
  url.search = ''
  const key = url.href === self.registration.scope ? index : url.href
  if (assets.has(key)) event.respondWith(
    caches.open(cacheName).then(cache => cache.match(key)).then(hit => hit || fetch(event.request))
  )
})
