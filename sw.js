const CACHE_NAME = 'aqua-spartan-cache-v2';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './css/app.css',
  './assets/logo.png',
  './js/qrcode.js',
  './js/app.js',
  './js/students.js',
  './js/payments.js',
  './js/attendance.js',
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
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request).catch(() => response);
    })
  );
});
