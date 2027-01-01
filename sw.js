// Keeps a copy of the app on the device so it opens without internet.
const CACHE = 'planner-2027-v18';
const FILES = ['./', 'style.css', 'icons.js', 'art.js', 'store.js', 'parse.js', 'app.js', 'habits.js', 'pages.js', 'prepare.js', 'reflect.js', 'life.js', 'work.js', 'home.js', 'sync.js', 'boot.js', 'manifest.webmanifest',
  'fonts/figtree-latin-wght-normal.woff2', 'fonts/figtree-latin-wght-italic.woff2', 'fonts/fraunces-latin-opsz-normal.woff2',
  'icons/moon-180.png', 'icons/moon-192.png', 'icons/moon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('planner-2027-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Newest version first; the saved copy if the network fails or takes over 3 seconds.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req.url, { cache: 'no-cache' }).then(r => { if (r.ok) e.waitUntil(cache.put(req, r.clone())); return r; });
    net.catch(() => {});
    const saved = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./') : null);
    if (!saved) return net;
    const slow = new Promise(r => setTimeout(r, 3000, null));
    try { const r = await Promise.race([net, slow]); return r && r.ok ? r : saved; } catch { return saved; }
  })());
});
