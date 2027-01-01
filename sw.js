// Lightweight Service Worker for Manhattan Street Instagram App
const ASSET_VERSION = 'v14';
const CACHE_NAME = `ms-insta-app-${ASSET_VERSION}`;
const FONT_CACHE_NAME = 'ms-insta-fonts-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  `./css/styles.css?v=${ASSET_VERSION}`,
  `./js/app.js?v=${ASSET_VERSION}`,
  `./js/store.js?v=${ASSET_VERSION}`,
  `./js/holidays.js?v=${ASSET_VERSION}`,
  `./js/backgrounds.js?v=${ASSET_VERSION}`,
  `./js/captions.js?v=${ASSET_VERSION}`,
  `./js/canvas-utils.js?v=${ASSET_VERSION}`,
  `./js/canvas-a.js?v=${ASSET_VERSION}`,
  `./js/canvas-b.js?v=${ASSET_VERSION}`,
  `./js/canvas-c.js?v=${ASSET_VERSION}`,
  `./js/canvas-d.js?v=${ASSET_VERSION}`,
  `./js/canvas-e.js?v=${ASSET_VERSION}`,
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png'
];

const FONT_ORIGINS = [
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        APP_SHELL.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((res) => {
              if (res && res.ok) {
                return cache.put(url, res);
              }
            })
            .catch(() => {})
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== FONT_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Cache Google Fonts stylesheets and font binaries for reliable offline rendering
  if (FONT_ORIGINS.includes(url.origin)) {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          const networkFetch = fetch(event.request)
            .then((res) => {
              if (res && (res.status === 200 || res.type === 'opaque')) {
                cache.put(event.request, res.clone());
              }
              return res;
            })
            .catch(() => cached || Response.error());
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        const looseCached = await caches.match(event.request, { ignoreSearch: true });
        if (looseCached) return looseCached;
        if (event.request.mode === 'navigate') {
          const shell = (await caches.match('./index.html')) || (await caches.match('./'));
          if (shell) return shell;
        }
        return Response.error();
      })
  );
});
