import { Router } from './router/Router.js';
import { ErrorState } from './components/common/ErrorState.js';
import { Toast } from './components/common/Toast.js';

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
}

function updateActiveNavLink(path) {
  const rootSegment = path.split('/')[0];
  document.querySelectorAll('.nav-link').forEach((link) => {
    const routeName = link.dataset.route;
    const isActive = rootSegment === routeName || (rootSegment === 'vehicle' && routeName === 'vehicles') || (rootSegment === 'service' && routeName === 'services') || (rootSegment === 'part' && routeName === 'parts');
    link.classList.toggle('is-active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();

  const viewRoot = document.getElementById('view-root');
  const toastRoot = document.getElementById('toast-root');
  const toast = new Toast(toastRoot);

  const routes = [];

  const router = new Router({
    viewRoot,
    routes,
    onRouteChange: ({ path }) => updateActiveNavLink(path),
    onNotFound: (path) => {
      const err = new ErrorState(viewRoot, {
        title: 'Ruta no encontrada',
        message: `La vista "${path}" no existe en la aplicación.`,
        showHomeLink: true
      });
      err.mount();
      toast.show({ message: 'La ruta solicitada no existe.', type: 'warning' });
    }
  });

  router.start();
});