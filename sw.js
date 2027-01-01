const CACHE_NAME = 'aqua-spartan-cache-v39';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './css/app.css',
  './assets/logo.png',
  './assets/signature.png',
  './js/logo-data.js',
  './js/signature-data.js',
  './js/web-filter.js',
  './js/coach-schedule.js',
  './js/firebase-auth.js',
  './js/maintenance.js',
  './js/coach-monitor.js',
  './js/payment-methods.js',
  './js/app.js',
  './js/students.js',
  './js/payments.js',
  './js/attendance.js',
  './js/excel-export.js',
  './js/reports.js',
  './js/receipt-card.js',
  './js/whatsapp.js',
  './js/settings.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.cache === 'only-if-cached' && event.request.mode !== 'same-origin') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
