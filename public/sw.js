// Saifee Park 3D Digital Twin — Versioned Service Worker
// Selective caching: caches app shell, OSM GeoJSON, and bounded satellite tiles (< 40).
// Never auto-caches interior 3D scans, walkthrough videos, or live /api/* endpoints.

const CACHE_VERSION = 'saifee-park-v1';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;
const TILE_CACHE = `${CACHE_VERSION}-tiles`;
const MAX_ASSET_ENTRIES = 40;
const MAX_TILE_ENTRIES = 40;

const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/data/saifee_park_osm.geojson',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)).catch(() => undefined),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => !k.startsWith(CACHE_VERSION))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function putWithLimit(cacheName, request, response, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(request, response);
    const keys = await cache.keys();
    while (keys.length > maxEntries) {
      const oldest = keys.shift();
      if (oldest) await cache.delete(oldest);
    }
  } catch {
    // Gracefully ignore QuotaExceededError or unavailable storage.
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache live API, interior files, or video streams
  if (url.pathname.startsWith('/api/') || /\.(mp4|mov|m4v|glb|usdz)(\?|$)/i.test(url.pathname)) {
    return;
  }

  // Bounded cache-first for Esri satellite tiles
  if (url.hostname === 'server.arcgisonline.com') {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) void putWithLimit(TILE_CACHE, request, res.clone(), MAX_TILE_ENTRIES);
          return res;
        });
      }),
    );
    return;
  }

  // Only handle same-origin requests from here
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with cached index.html offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/index.html')),
    );
    return;
  }

  // Shell & static JS/CSS assets: cache-first with background revalidation
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res.ok && (url.pathname.startsWith('/assets/') || SHELL_URLS.includes(url.pathname))) {
            void putWithLimit(
              SHELL_URLS.includes(url.pathname) ? SHELL_CACHE : ASSET_CACHE,
              request,
              res.clone(),
              MAX_ASSET_ENTRIES,
            );
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    }),
  );
});
