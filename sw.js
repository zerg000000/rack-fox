/* Lets the game open without internet: newest files when online, the saved copy when not.
   VERSION is a fingerprint of the files below. `node stamp.js` rewrites it, and the tests fail if it is old.
   A changed sw.js is how an installed app learns that there is a new version. */
const VERSION = 'f29b6b6aa0', SAVED = 'rack-fox-' + VERSION;
const FILES = ['./', 'index.html', 'guide.html', 'solver.html', 'style.css', 'engine.js', 'tiles.js', 'solver.js', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const fresh = { cache: 'no-cache' };                // always ask the server, never the browser's own copy
self.addEventListener('install', e => e.waitUntil(caches.open(SAVED).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('rack-fox-') && n !== SAVED).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const own = new URL(e.request.url).origin === location.origin;
  e.respondWith((own ? fetch(e.request, fresh) : fetch(e.request)).then(r => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); e.waitUntil(caches.open(SAVED).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || Response.error()));
});
