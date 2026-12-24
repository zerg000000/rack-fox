/* Lets the game open without internet: newest files when online, the saved copy when not. */
const SAVED = 'rack-fox-3', FILES = ['./', 'index.html', 'guide.html', 'solver.html', 'style.css', 'engine.js', 'tiles.js', 'solver.js', 'app.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(SAVED).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('rack-fox-') && n !== SAVED).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); e.waitUntil(caches.open(SAVED).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || Response.error()));
});
