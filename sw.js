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
  './js/components/common/VehicleCard.js',
  './js/components/views/DashboardView.js',
    // Vistas
  './js/components/views/BaseView.js',
  './js/components/views/FuelView.js',
  './js/components/views/HistoryView.js',
  './js/components/views/PartDetailView.js',
  './js/components/views/PartFormView.js',
  './js/components/views/PartsView.js',
  './js/components/views/ServiceDetailView.js',
  './js/components/views/ServicesFormView.js',
  './js/components/views/ServicesView.js',
  './js/components/views/SettingsView.js',
  './js/components/views/vehicles/VehicleDetailView.js',
  './js/components/views/vehicles/VehicleFormModal.js',
  './js/components/views/vehicles/VehicleView.js',
  './js/components/pwa/InstallPrompt.js',
  './js/components/pwa/OfflineBanner.js',
  './js/components/pwa/UpdateToast.js',
  './js/utils/date.js',
  './js/utils/format.js',
  './js/utils/validators.js',

  // Base de datos
  './js/db/backupService.js',
  './js/db/dataServices.js',
  './js/db/indexedDb.js',
  './js/db/preferences.js',

  // Dominios
  './js/domain/backupDomain.js',
  './js/domain/fuelDomain.js',
  './js/domain/partDomain.js',
  './js/domain/serviceDomain.js',
  './js/domain/summaryDomain.js',
  './js/domain/vehicleDomain.js',

  // Datos
  './js/data/catalog.js',
  './js/data/seed.js',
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