import { Router } from './router/Router.js';
import { ErrorState } from './components/common/ErrorState.js';
import { Toast } from './components/common/Toast.js';
import { ConfirmDialog } from './components/common/ConfirmDialog.js';
import { OfflineBanner } from './components/pwa/OfflineBanner.js';
import { InstallPrompt } from './components/pwa/InstallPrompt.js';
import { UpdateToast } from './components/pwa/UpdateToast.js';
import { DashboardView } from './components/views/DashboardView.js';
import { FuelView } from './components/views/FuelView.js';
import { HistoryView } from './components/views/HistoryView.js';
import { PartDetailView } from './components/views/PartDetailView.js';
import { PartFormView } from './components/views/PartFormView.js';
import { PartsView } from './components/views/PartsView.js';
import { ServiceDetailView } from './components/views/ServiceDetailView.js';
import { ServiceFormView } from './components/views/ServicesFormView.js';
import { ServicesView } from './components/views/ServicesView.js';
import { SettingsView } from './components/views/SettingsView.js';
import { VehicleDetailView } from './components/views/vehicles/VehicleDetailView.js';
import { VehiclesView } from './components/views/vehicles/VehicleView.js';
import { BackupService } from './db/backupService.js';
import { createDataServices } from './db/dataServices.js';
import { IndexedDbClient } from './db/indexedDb.js';
import { PreferencesStore } from './db/preferences.js';
import { seedData } from './data/seed.js';
import { createBackupPayload } from './domain/backupDomain.js';
import { vehicleCatalog } from './data/catalog.js';
import { createFormatter } from './utils/format.js';

function initMobileNav() {
  const toggleBtn = document.getElementById('nav-toggle');
  const nav = document.getElementById('primary-navigation');
  if (!toggleBtn || !nav) return;

  toggleBtn.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('is-open');
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
  });

  nav.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      nav.classList.remove('is-open');
      toggleBtn.setAttribute('aria-expanded', 'false');
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      nav.classList.remove('is-open');
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.focus();
    }
  });
}

function updateActiveNavLink(path) {
  const rootSegment = (path || 'dashboard').split('/')[0];

  const routeGroupMap = {
    dashboard: 'dashboard',
    vehicles: 'vehicles',
    vehicle: 'vehicles',
    services: 'services',
    service: 'services',
    parts: 'parts',
    part: 'parts',
    fuel: 'fuel',
    history: 'history',
    settings: 'settings'
  };

  const activeGroup = routeGroupMap[rootSegment] || '';

  document.querySelectorAll('.nav-link').forEach((link) => {
    const isMatch = Boolean(activeGroup) && link.dataset.route === activeGroup;
    link.classList.toggle('is-active', isMatch);
    if (isMatch) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function registerServiceWorker(updateToast) {
  const isSecureContext =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  if (!('serviceWorker' in navigator) || !isSecureContext) {
    return;
  }

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js');

      if (registration.waiting) {
        updateToast.showUpdate(registration.waiting);
      }

      registration.addEventListener('updatefound', () => {
        const installingWorker = registration.installing;
        if (!installingWorker) return;

        installingWorker.addEventListener('statechange', () => {
          if (
            installingWorker.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            updateToast.showUpdate(installingWorker);
          }
        });
      });
    } catch (_) {
      // El registro del Service Worker es opcional y no bloquea la SPA
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();

  const viewRoot = document.getElementById('view-root');
  const toastRoot = document.getElementById('toast-root');
  const confirmRoot = document.getElementById('confirm-dialog-root');
  const offlineRoot = document.getElementById('offline-banner-root');
  const pwaPromptsRoot = document.getElementById('pwa-prompts-root');

  const toast = new Toast(toastRoot);
  const confirmDialog = new ConfirmDialog(confirmRoot);
  const indexedDb = new IndexedDbClient();
  const preferences = new PreferencesStore();
  const backupService = new BackupService({ indexedDb, preferences });
  const dataServices = createDataServices(indexedDb);
  const catalog = {
    ...vehicleCatalog,
    serviceCategories: ['Motor', 'Frenos', 'Neumáticos', 'Fluidos', 'Eléctrico', 'Suspensión', 'Transmisión', 'General'],
    partCategories: ['Repuesto', 'Accesorio', 'Consumible', 'Herramienta']
  };

  const offlineBanner = new OfflineBanner(offlineRoot);
  offlineBanner.mount();

  const installPrompt = new InstallPrompt(pwaPromptsRoot);
  installPrompt.mount();

  const updateToast = new UpdateToast(toastRoot);
  updateToast.mount();

  registerServiceWorker(updateToast);

  // Contexto compartido disponible para las vistas y sus pseudocomponentes
  const appContext = {
    toast,
    confirmDialog,
    updateToast
  };

  // Rutas de la SPA (se irán agregando aquí las clases de vista: DashboardView, VehiclesView, etc.)
  const routes = [
    { path: 'dashboard', title: 'Resumen', viewClass: DashboardView },
    { path: 'vehicles', title: 'Vehículos', viewClass: VehiclesView },
    { path: 'vehicle/:id', title: 'Detalle de Vehículo', viewClass: VehicleDetailView },
    { path: 'services', title: 'Servicios', viewClass: ServicesView },
    { path: 'service/new', title: 'Nuevo Servicio', viewClass: ServiceFormView },
    { path: 'service/:id', title: 'Detalle de Servicio', viewClass: ServiceDetailView },
    { path: 'parts', title: 'Repuestos', viewClass: PartsView },
    { path: 'part/new', title: 'Nuevo Repuesto', viewClass: PartFormView },
    { path: 'part/:id', title: 'Detalle de Repuesto', viewClass: PartDetailView },
    { path: 'fuel', title: 'Combustible', viewClass: FuelView },
    { path: 'history', title: 'Historial', viewClass: HistoryView },
    { path: 'settings', title: 'Ajustes', viewClass: SettingsView }
  ];

  const router = new Router({
    viewRoot,
    routes,
    viewProps: () => ({
      ...dataServices,
      backupService,
      preferences,
      catalog,
      formatter: createFormatter(preferences.getAll()),
      onRegisterPartForService: (service) => {
        window.location.hash = `#part/new?serviceId=${service.id}&vehicleId=${service.vehicleId}`;
      },
      onLoadSeedData: () => backupService.importParsed(createBackupPayload(seedData))
    }),
    onRouteChange: ({ path }) => {
      updateActiveNavLink(path);
    },
    onNotFound: (path) => {
      const errorView = new ErrorState(viewRoot, {
        title: 'Vista no disponible o inexistente',
        message: `La ruta "${path}" no está registrada o no existe.`,
        showHomeLink: true
      });
      errorView.mount();
    }
  });

  // Exponer helpers si alguna vista los necesita sin acoplarse al DOM global
  window.ALosPitsApp = {
    ...appContext,
    router
  };

  router.start();
});
