// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
const STORE = 'files-1'
const MOST = 300

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.includes('/assets/')) return
  e.respondWith(serve(e.request))
})

self.addEventListener('message', (e) => {
  if (Array.isArray(e.data)) e.waitUntil(fill(e.data))
})

async function fill(addresses) {
  const store = await caches.open(STORE).catch(() => null)
  for (const address of store ? addresses : []) {
    const url = new URL(address, location.origin)
    if (url.origin !== location.origin || !url.pathname.includes('/assets/') || (await store.match(url.href))) continue
    const file = await fetch(url.href).catch(() => null)
    if (file?.ok) await keep(store, url.href, file).catch(() => {})
  }
}

async function serve(request) {
  const store = await caches.open(STORE).catch(() => null)
  const kept = await store?.match(request).catch(() => null)
  if (kept) return kept
  const fresh = await fetch(request)
  if (store && fresh.ok) await keep(store, request, fresh.clone()).catch(() => {})
  return fresh
}

async function keep(store, request, file) {
  await store.put(request, file)
  const names = await store.keys()
  await Promise.all(names.slice(0, Math.max(0, names.length - MOST)).map((n) => store.delete(n)))
}
