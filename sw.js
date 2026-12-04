const CACHE_NAME = 'alospits-shell-v3';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/a-lospits-logo.png',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/vehicles/default.svg',
  './assets/vehicles/sedan.svg',
  './assets/vehicles/hatchback.svg',
  './assets/vehicles/suv.svg',
  './assets/vehicles/pickup.svg',
  './assets/vehicles/coupe.svg',
  './assets/vehicles/van.svg',
  './assets/vehicles/motorcycle.svg',
  './css/variables.css',
  './css/base.css',
  './css/layout.css',
  './css/components.css',
  './lib/chart.umd.min.js',
  './js/app.js',
  './js/router/Router.js',
  './js/utils/sanitize.js',
  './js/components/BaseComponent.js',
  './js/components/common/ChartCard.js',
  './js/components/common/ConfirmDialog.js',
  './js/components/common/EmptyState.js',
  './js/components/common/ErrorState.js',
  './js/components/common/FilterBar.js',
  './js/components/common/LoadingState.js',
  './js/components/common/Modal.js',
  './js/components/common/Toast.js',
  './js/components/common/VehicleCard.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;
      return fetch(event.request);
    })
  );
});