// Offline support: the app files are cached on first visit, and refreshed quietly in the background.
const CACHE = 'budget-app-v3';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'js/main.js', 'js/logic.js', 'js/store.js', 'js/sync.js', 'js/ui.js', 'js/v_money.js', 'js/v_year.js', 'js/v_life.js', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // never touch the Google Sheet calls
  // network first (so updates show on the next open when online), cached copy when offline or slow
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const net = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    const slow = new Promise((res) => setTimeout(res, 4000));
    try { return await Promise.race([net, slow.then(() => c.match(e.request, { ignoreSearch: true }).then((h) => h || net))]); }
    catch { return (await c.match(e.request, { ignoreSearch: true })) || Response.error(); }
  }));
});
