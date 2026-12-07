/* سحّاب site service worker — versioned cache, never serves a stale page */
const VERSION = 'sahhab-v1-2026-12-07';
const CORE = [
  './',
  'index.html',
  '1-icon.png',
  '7-kufi-black.ttf',
  '4-og.png',
  '5-icon-512.png',
  '7-icon-192.png',
  '6-icon-maskable-512.png',
  '2-shot-home-dark.webp',
  '3-shot-home-light.webp',
  '4-shot-result.webp',
  '5-shot-list.webp',
  '6-shot-settings.webp',
  '8-demo.mp4',
  '9-demo-poster.jpg',
  'manifest.webmanifest'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.all(CORE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Pages and HTML: always try the network first so a new deploy shows immediately.
  const isDoc = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isDoc) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        const c = await caches.open(VERSION);
        c.put(req, fresh.clone());
        return fresh;
      } catch (err) {
        const hit = await caches.match(req) || await caches.match('index.html');
        return hit || Response.error();
      }
    })());
    return;
  }

  // Everything else: cache first, refresh in the background.
  e.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) {
      fetch(req).then((r) => { if (r && r.ok) caches.open(VERSION).then((c) => c.put(req, r)); }).catch(() => {});
      return cached;
    }
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) { const c = await caches.open(VERSION); c.put(req, fresh.clone()); }
      return fresh;
    } catch (err) {
      return cached || Response.error();
    }
  })());
});
