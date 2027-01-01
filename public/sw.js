const CACHE_NAME = 'side-two-v50'
const IMAGE_CACHE = 'side-two-images-v1'
const API_CACHE = 'side-two-api-v1'
const MAX_IMAGE_ENTRIES = 120
const MAX_API_ENTRIES = 40
const DATA_PATHS = new Set(['/catalog.json', '/best.json'])
const APP_SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/favicon-32.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/fonts/nunito-latin.woff2',
  '/fonts/nunito-latin-ext.woff2',
  '/icons/icon-maskable-512.png',
  '/catalog.json',
  '/best.json',
]

async function cacheAppShell() {
  const cache = await caches.open(CACHE_NAME)
  await cache.addAll(APP_SHELL)
  try {
    const response = await fetch('/index.html', { cache: 'no-store' })
    const html = await response.text()
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1])
    if (assets.length > 0) await cache.addAll(assets)
  } catch {
    // Aset build akan di-cache saat runtime jika parsing gagal.
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(cacheAppShell())
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== IMAGE_CACHE && key !== API_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  if (keys.length <= maxEntries) return
  await Promise.all(keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)))
}

function isImageHost(hostname) {
  return (
    hostname.endsWith('.dzcdn.net') ||
    hostname === 'i.scdn.co' ||
    hostname.endsWith('.scdn.co') ||
    hostname.endsWith('.spotifycdn.com') ||
    hostname === 'coverartarchive.org' ||
    hostname.endsWith('.coverartarchive.org') ||
    hostname === 'archive.org' ||
    hostname.endsWith('.archive.org') ||
    hostname.endsWith('.mzstatic.com')
  )
}

async function dataNetworkFirst(request) {
  try {
    const response = await fetch(request)
    if (response.ok) {
      const copy = response.clone()
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
      return response
    }
    const cached = await caches.match(request, { ignoreVary: true })
    return cached || response
  } catch {
    const cached = await caches.match(request, { ignoreVary: true })
    if (cached) return cached
    return new Response(JSON.stringify({ error: 'OFFLINE' }), {
      status: 503,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    })
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  if (url.origin !== self.location.origin) {
    if (!isImageHost(url.hostname)) return
    event.respondWith(
      caches.match(request, { ignoreVary: true }).then((cached) => {
        if (cached) return cached
        return fetch(request)
          .then((response) => {
            if (response.ok || response.type === 'opaque') {
              const copy = response.clone()
              caches
                .open(IMAGE_CACHE)
                .then((cache) => cache.put(request, copy))
                .then(() => trimCache(IMAGE_CACHE, MAX_IMAGE_ENTRIES))
            }
            return response
          })
          .catch(() => caches.match(request, { ignoreVary: true }))
      }),
    )
    return
  }

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches
              .open(API_CACHE)
              .then((cache) => cache.put(request, copy))
              .then(() => trimCache(API_CACHE, MAX_API_ENTRIES))
          }
          return response
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreVary: true })
          if (cached) return cached
          return new Response(JSON.stringify({ error: 'OFFLINE', message: 'You are offline.' }), {
            status: 503,
            headers: { 'content-type': 'application/json; charset=utf-8' },
          })
        }),
    )
    return
  }

  if (DATA_PATHS.has(url.pathname)) {
    event.respondWith(dataNetworkFirst(request))
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy))
            return response
          }
          return (
            (await caches.match('/index.html', { ignoreVary: true })) ||
            (await caches.match('/offline.html', { ignoreVary: true })) ||
            response
          )
        })
        .catch(async () => (await caches.match('/index.html', { ignoreVary: true })) || caches.match('/offline.html', { ignoreVary: true })),
    )
    return
  }

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => {
      if (cached) return cached
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return response
      })
    }),
  )
})
