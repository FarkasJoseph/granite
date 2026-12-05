// Precaches the app shell, fonts and book data so the reader works offline.
// tools/stamp_sw.py rewrites VERSION and ASSETS before each deploy.
const VERSION = '577c5264eb';
const ASSETS = [
  './',
  'css/app.css',
  'data/books/rilke-briefe.json',
  'data/library.json',
  'fonts/eb-garamond-latin-ext-wght-normal.woff2',
  'fonts/eb-garamond-latin-wght-italic.woff2',
  'fonts/eb-garamond-latin-wght-normal.woff2',
  'fonts/source-serif-4-latin-ext-opsz-normal.woff2',
  'fonts/source-serif-4-latin-opsz-italic.woff2',
  'fonts/source-serif-4-latin-opsz-normal.woff2',
  'icons/apple-touch-icon.png',
  'icons/favicon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'index.html',
  'js/app.js',
  'js/reader.js',
  'js/store.js',
  'js/ui.js',
  'manifest.webmanifest',
];
const CACHE = 'parallel-reader-' + VERSION;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('parallel-reader-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error()));
    }),
  );
});
