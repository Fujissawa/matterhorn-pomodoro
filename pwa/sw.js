/* Service worker: makes the app work offline and installable.
   The cache version and the file list below are filled in at build time by vite.config.ts.
   The version changes whenever any file changes, so a new build replaces the old cache. */
const CACHE = 'matterhorn-__VERSION__';
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('matterhorn-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

/* Same-origin GET only: cache first, network as a fallback. The app never talks to any other server.
   ignoreVary: some servers send `Vary: Origin`, and module scripts (CORS requests) would then never match
   the copy saved at install time. These are our own build files, so the match is safe. */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches
      .match(req, { ignoreSearch: true, ignoreVary: true })
      .then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))
      .then((hit) => hit || fetch(req)),
  );
});
