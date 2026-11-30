import { BaseComponent } from '../BaseComponent.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class LoadingState extends BaseComponent {
  render() {
    const message = escapeHtml(this.props.message || 'Cargando datos...');
    return `
      <div class="state-box" role="status" aria-live="polite">
        <div class="spinner" aria-hidden="true"></div>
        <p>${message}</p>
      </div>
    `;
  }
}