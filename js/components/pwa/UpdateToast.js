import { BaseComponent } from '../BaseComponent.js';

export class UpdateToast extends BaseComponent {
  constructor(container, props = {}) {
    super(container, props);
    this.state = { visible: false };
    this._waitingWorker = null;
  }

  showUpdate(waitingWorker) {
    this._waitingWorker = waitingWorker || null;
    this.setState({ visible: true });
  }

  render() {
    if (!this.state.visible) return '';
    return `
      <div class="card" style="position:fixed; bottom:1rem; left:1rem; z-index:650; display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap; box-shadow:var(--shadow-lg);">
        <span style="font-size:0.9rem; font-weight:600;">Hay una nueva versión de A-LosPits disponible.</span>
        <button type="button" class="btn btn-primary btn-sm" data-reload-pwa>Actualizar ahora</button>
      </div>
    `;
  }

  bindEvents() {
    const reloadBtn = this.container.querySelector('[data-reload-pwa]');
    if (reloadBtn) {
      this.listen(reloadBtn, 'click', () => {
        if (this._waitingWorker) {
          this._waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        }
        window.location.reload();
      });
    }
  }
}