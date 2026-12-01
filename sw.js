/* StockPulse 4.3.3 · Service Worker
   - La interfaz abre al instante desde la copia guardada y se actualiza por detrás.
   - Guarda la librería de Supabase local (supabase.js), íconos y manifest.
   - No intercepta peticiones a Supabase ni peticiones que no sean GET. */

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

function swr(request, cache, key) {
  return cache.match(key || request).then((hit) => {
    const network = fetch(request)
      .then((response) => {
        if (response && (response.ok || response.type === 'opaque')) {
          cache.put(key || request, response.clone());
        }
        return response;
      })
      .catch(() => hit);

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

  if (url.origin === location.origin) {
    if (request.mode === 'navigate') {
      event.respondWith(
        caches.open(CACHE)
          .then((cache) => swr(request, cache, './index.html'))
          .then((response) => response || caches.match('./index.html'))
      );
      return;
    }

    event.respondWith(
      caches.open(CACHE).then((cache) => swr(request, cache))
    );
  }
});
