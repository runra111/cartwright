// Keeps a copy of the app so it opens without a connection. Network first, so updates arrive at once.
const CACHE = 'cartwright-1';
const FILES = ['./', 'index.html', 'icon.svg', 'css/app.css', 'fonts/anek-latin.woff2', 'fonts/stix-two-italic.woff2', 'data/eval.json', 'vendor/three/three.bundle.js',
  ...['rng', 'motion', 'rules', 'items', 'belief', 'session', 'simulate', 'lab', 'classroom'].map((f) => `js/core/${f}.js`),
  ...['app', 'dom', 'graph', 'quiz', 'river', 'player', 'stage2d', 'stage3d', 'store'].map((f) => `js/ui/${f}.js`),
  ...['home', 'find', 'rule', 'lab', 'check', 'done', 'class', 'evidence'].map((f) => `js/ui/pages/${f}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cartwright-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { signal: AbortSignal.timeout(6000) });
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit; throw err;
    }
  })());
});
