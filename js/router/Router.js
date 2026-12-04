export class Router {
  constructor({ viewRoot, routes, onRouteChange, onNotFound, viewProps = {} }) {
    this.viewRoot = viewRoot;
    this.routes = routes;
    this.onRouteChange = onRouteChange;
    this.onNotFound = onNotFound;
    this.viewProps = viewProps;
    this.currentView = null;
    this._onHashChange = this.resolve.bind(this);
  }

  start() {
    window.addEventListener('hashchange', this._onHashChange);
    if (!window.location.hash) {
      window.location.hash = '#dashboard';
      return;
    }
    this.resolve();
  }

  stop() {
    window.removeEventListener('hashchange', this._onHashChange);
    this.destroyCurrentView();
  }

  destroyCurrentView() {
    if (this.currentView && typeof this.currentView.destroy === 'function') {
      this.currentView.destroy();
    }
    this.currentView = null;
  }

  parseHash() {
    const raw = (window.location.hash || '#dashboard').replace(/^#/, '');
    const [rawPath, queryString = ''] = raw.split('?');
    const cleanPath = rawPath.replace(/^\/+|\/+$/g, '') || 'dashboard';
    const query = Object.fromEntries(new URLSearchParams(queryString).entries());
    const segments = cleanPath.split('/');

    for (const route of this.routes) {
      const patternParts = route.path.split('/');
      if (patternParts.length !== segments.length) continue;

      const params = {};
      let matched = true;

      for (let i = 0; i < patternParts.length; i++) {
        const p = patternParts[i];
        const s = segments[i];
        if (p.startsWith(':')) {
          params[p.slice(1)] = decodeURIComponent(s);
        } else if (p !== s) {
          matched = false;
          break;
        }
      }

      if (matched) {
        return { route, params, path: cleanPath, query };
      }
    }

    return { route: null, params: {}, path: cleanPath, query };
  }

  async resolve() {
    const { route, params, path, query } = this.parseHash();
    this.destroyCurrentView();
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (typeof this.onRouteChange === 'function') {
      this.onRouteChange({ route, params, path, query });
    }

    if (!route) {
      if (typeof this.onNotFound === 'function') {
        this.onNotFound(path);
      }
      return;
    }

    if (route.title) {
      document.title = `${route.title} — A-LosPits`;
    }

    const ViewClass = route.viewClass;
    const sharedViewProps = typeof this.viewProps === 'function'
      ? this.viewProps({ route, params, path, query })
      : this.viewProps;
    this.currentView = new ViewClass(this.viewRoot, {
      ...(sharedViewProps || {}),
      ...(route.viewProps || {}),
      params,
      query,
      router: this
    });
    if (typeof this.currentView.mount === 'function') {
      await this.currentView.mount();
    }
  }
}
