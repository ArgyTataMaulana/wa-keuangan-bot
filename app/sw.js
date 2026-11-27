/* ================================================================
   SERVICE WORKER — Keuangan Bot PWA
   ================================================================ */

const CACHE_NAME   = 'keuangan-bot-v4';
const STATIC_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon-512.png',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
];

/* ── Install: cache semua aset statis ──────────────────────────── */
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(STATIC_ASSETS).catch(() => {/* ignore font errors */})
    )
  );
  self.skipWaiting();
});

/* ── Activate: hapus cache lama ────────────────────────────────── */
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

/* ── Fetch: cache-first untuk aset, network-first untuk API ──── */
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // Selalu pass-through ke network untuk Google Script API calls
  if (url.hostname.includes('script.google.com')) {
    return; // tidak intercept
  }

  // Cache-first untuk aset statis
  e.respondWith(
    caches.match(e.request).then((cached) =>
      cached || fetch(e.request).then((response) => {
        // Cache response baru jika berhasil
        if (response.ok && e.request.method === 'GET') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
        }
        return response;
      }).catch(() => cached) // fallback ke cache jika offline
    )
  );
});
