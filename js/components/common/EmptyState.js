import { BaseComponent } from '../BaseComponent.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class EmptyState extends BaseComponent {
  render() {
    const title = escapeHtml(this.props.title || 'Sin registros');
    const description = escapeHtml(this.props.description || '');
    const actionLabel = this.props.actionLabel ? escapeHtml(this.props.actionLabel) : '';

    return `
      <div class="state-box">
        <h3>${title}</h3>
        ${description ? `<p>${description}</p>` : ''}
        ${actionLabel ? `<button type="button" class="btn btn-primary" data-empty-action>${actionLabel}</button>` : ''}
      </div>
    `;
  }

  bindEvents() {
    const btn = this.container.querySelector('[data-empty-action]');
    if (btn && typeof this.props.onAction === 'function') {
      this.listen(btn, 'click', () => this.props.onAction());
    }
  }
}