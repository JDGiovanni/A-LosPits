import { BaseComponent } from '../BaseComponent.js';

export class InstallPrompt extends BaseComponent {
  constructor(container, props = {}) {
    super(container, props);
    this.deferredPrompt = null;
    this.state = { canInstall: false, showIosHint: false };
  }

  isIosSafari() {
    const ua = window.navigator.userAgent || '';
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    return isIos && !isStandalone;
  }

  render() {
    if (this.state.showIosHint) {
      return `
        <div class="card" style="margin-top:1rem;">
          <p style="font-size:0.9rem;">
            En iPhone/iPad: toca <strong>Compartir</strong> y luego <strong>Agregar a inicio</strong> para instalar A-LosPits.
          </p>
          <button type="button" class="btn btn-secondary btn-sm" data-dismiss-ios style="margin-top:0.5rem;">Entendido</button>
        </div>
      `;
    }

    if (!this.state.canInstall) return '';

    return `
      <div class="card" style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; flex-wrap:wrap; margin-top:1rem;">
        <span style="font-size:0.9rem; font-weight:600;">Instala A-LosPits como aplicación en tu dispositivo.</span>
        <button type="button" class="btn btn-primary btn-sm" data-install-pwa>Instalar app</button>
      </div>
    `;
  }

  bindEvents() {
    if (this.isIosSafari() && !this.state.canInstall) {
      this.state.showIosHint = true;
    }

    this.listen(window, 'beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.setState({ canInstall: true, showIosHint: false });
    });

    this.listen(window, 'appinstalled', () => {
      this.deferredPrompt = null;
      this.setState({ canInstall: false, showIosHint: false });
    });

    const installBtn = this.container.querySelector('[data-install-pwa]');
    if (installBtn) {
      this.listen(installBtn, 'click', async () => {
        if (!this.deferredPrompt) return;
        this.deferredPrompt.prompt();
        await this.deferredPrompt.userChoice;
        this.deferredPrompt = null;
        this.setState({ canInstall: false });
      });
    }

    const dismissIosBtn = this.container.querySelector('[data-dismiss-ios]');
    if (dismissIosBtn) {
      this.listen(dismissIosBtn, 'click', () => {
        this.setState({ showIosHint: false });
      });
    }
  }
}