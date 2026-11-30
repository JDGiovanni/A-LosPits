import { BaseComponent } from '../BaseComponent.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class ErrorState extends BaseComponent {
  render() {
    const title = escapeHtml(this.props.title || 'Ocurrió un error');
    const message = escapeHtml(this.props.message || 'No se pudo completar la operación.');
    const showRetry = typeof this.props.onRetry === 'function';
    const homeLink = this.props.showHomeLink !== false;

    return `
      <div class="state-box is-error" role="alert">
        <h3>${title}</h3>
        <p>${message}</p>
        <div style="display:flex; gap:0.75rem; flex-wrap:wrap; justify-content:center;">
          ${showRetry ? `<button type="button" class="btn btn-primary" data-retry-btn>Reintentar</button>` : ''}
          ${homeLink ? `<a href="#dashboard" class="btn btn-secondary">Ir al Resumen</a>` : ''}
        </div>
      </div>
    `;
  }

  bindEvents() {
    const retryBtn = this.container.querySelector('[data-retry-btn]');
    if (retryBtn && typeof this.props.onRetry === 'function') {
      this.listen(retryBtn, 'click', () => this.props.onRetry());
    }
  }
}