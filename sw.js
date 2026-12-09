/* Service Worker für bro-kartell.com (Web-App).
   Immer zuerst aus dem Internet laden (so ist alles aktuell). Klappt das nicht (offline):
   – eine schon besuchte Seite/Datei aus dem Zwischenspeicher zeigen
   – sonst für Seiten die Offline-Seite (offline.html).
   Bei Änderungen an dieser Datei VERSION hochzählen – dann wird der alte Zwischenspeicher gelöscht. */
const VERSION = 'v1';
const CACHE = 'brokartell-' + VERSION;
const PRECACHE = ['/offline.html', '/assets/icon-192.png'];
const MAX_BYTES = 4 * 1024 * 1024; // große Dateien (Spiele, Downloads) nicht zwischenspeichern

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('brokartell-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // YouTube, GitHub-Downloads usw. normal
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      const len = +res.headers.get('content-length') || 0;
      if (res.ok && res.type === 'basic' && len <= MAX_BYTES) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: true })
        || (url.pathname.endsWith('/') && await caches.match(url.pathname + 'index.html', { ignoreSearch: true }));
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('/offline.html');
      throw err;
    }
  })());
});
