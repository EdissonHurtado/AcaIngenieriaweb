/* StockPulse 4.3.3 · Service Worker
   - La interfaz abre al instante desde la copia guardada y se actualiza por detrás.
   - Guarda la librería de Supabase local (supabase.js), íconos y manifest.
   - No intercepta peticiones a Supabase, rutas de auth ni peticiones que no sean GET. */

const CACHE = 'stockpulse-v4.3.3';

const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './version.json',
  './supabase.js',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

function swr(event, request, cache, key) {
  const cacheKey = key || request;
  return cache.match(cacheKey).then((hit) => {
    const network = fetch(request)
      .then((response) => {
        if (response && response.ok) {
          cache.put(cacheKey, response.clone());
        }
        return response;
      })
      .catch(() => hit);

    event.waitUntil(network.catch(() => {}));
    return hit || network;
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Nunca interceptar Supabase: REST, Auth, Storage o Realtime.
  if (
    url.hostname.endsWith('.supabase.co') ||
    url.hostname.endsWith('.supabase.in')
  ) {
    return;
  }

  // Nunca interceptar rutas de autenticación o sesión.
  if (/\/(auth|login|callback|session)(\/|$)/i.test(url.pathname)) {
    return;
  }

  if (url.origin === location.origin) {
    // Navegación inicial rápida con respaldo offline a ./index.html
    if (request.mode === 'navigate') {
      event.respondWith(
        caches.open(CACHE)
          .then((cache) => swr(event, request, cache, './index.html'))
          .then((response) => response || caches.match('./index.html'))
      );
      return;
    }

    // Librería local, íconos y manifest: cache-first con actualización en red
    if (/\/(supabase\.js|icon-[^/]+\.png|manifest\.json)$/.test(url.pathname)) {
      event.respondWith(
        caches.open(CACHE).then(async (cache) => {
          const hit = await cache.match(request);
          if (hit) {
            event.waitUntil(
              fetch(request)
                .then((res) => {
                  if (res && res.ok) cache.put(request, res.clone());
                })
                .catch(() => {})
            );
            return hit;
          }

          const res = await fetch(request);
          if (res && res.ok) {
            cache.put(request, res.clone());
          }
          return res;
        })
      );
      return;
    }

    // Demás recursos del mismo origen
    event.respondWith(
      caches.open(CACHE).then((cache) => swr(event, request, cache))
    );
  }
});