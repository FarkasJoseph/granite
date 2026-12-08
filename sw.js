// Precaches the app shell, fonts and the German books so the reader works offline. English books, covers and
// recordings are saved the first time they're opened, in a cache that survives deploys.
// tools/stamp_sw.py rewrites VERSION and ASSETS before each deploy.
const VERSION = '68206b7c26';
const ASSETS = [
  './',
  'css/app.css',
  'data/books/rilke-briefe.json',
  'data/books/siddhartha.json',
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
const CACHE = 'granite-' + VERSION;
const RUNTIME = 'granite-runtime';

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
      .then(keys => Promise.all(keys.filter(k => /^(granite|parallel-reader)-/.test(k) && k !== CACHE && k !== RUNTIME).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const shell = await caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }));
    if (shell) return shell;
    // Anything else: answer from the saved copy if there is one, and refresh that copy in the background.
    const runtime = await caches.open(RUNTIME);
    const saved = await runtime.match(req, { ignoreSearch: true });
    const fresh = fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok && res.type === 'basic') runtime.put(req, res.clone());
      return res;
    });
    if (saved) {
      fresh.catch(() => {});
      return saved;
    }
    return fresh.catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error()));
  })());
});
