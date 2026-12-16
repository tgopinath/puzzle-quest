// Puzzle Quest offline support. Puzzles are generated on the device, so once the app files are
// cached the whole game works without internet. The page: network first, cached copy offline.
// Built files in /assets (hashed names): cache first. On install, the app shell and every file it
// links to are cached straight away, so offline works after the first visit.
const CACHE = 'pq-v1';
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await fetch('/', { cache: 'no-cache' });
      if (r.ok) {
        const html = await r.clone().text();
        await c.put('/', r);
        const urls = [...new Set([...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]))];
        await Promise.all(urls.map((u) => fetch(u).then((x) => (x.ok ? c.put(u, x) : null)).catch(() => null)));
      }
    } catch { /* offline during install: cache fills as files are used */ }
  })());
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('pq-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { if (r.ok) caches.open(CACHE).then((c) => c.put('/', r.clone())); return r; }).catch(() => caches.match('/')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok && (u.pathname.startsWith('/assets/') || /\.(svg|webmanifest|png|woff2?)$/.test(u.pathname))) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return r;
  })));
});
