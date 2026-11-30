import { BaseComponent } from '../BaseComponent.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class Modal extends BaseComponent {
  constructor(container, props = {}) {
    super(container, props);
    this.previousFocus = document.activeElement;
  }

  render() {
    const title = escapeHtml(this.props.title || '');
    const bodyHtml = this.props.bodyHtml || '';
    const footerHtml = this.props.footerHtml || '';

    return `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
          <div class="modal-header">
            <h2 id="modal-title" style="font-size:1.15rem;">${title}</h2>
            <button type="button" class="btn btn-secondary btn-sm" data-modal-close aria-label="Cerrar ventana">✕</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
        </div>
      </div>
    `;
  }

  bindEvents() {
    const dialog = this.container.querySelector('.modal-dialog');
    const closeBtns = this.container.querySelectorAll('[data-modal-close]');
    const backdrop = this.container.querySelector('[data-modal-backdrop]');

    closeBtns.forEach((btn) => {
      this.listen(btn, 'click', () => this.close());
    });

    this.listen(backdrop, 'click', (e) => {
      if (e.target === backdrop) this.close();
    });

    this.listen(document, 'keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      } else if (e.key === 'Tab') {
        this.trapFocus(e, dialog);
      }
    });

    if (typeof this.props.onMount === 'function') {
      this.props.onMount(dialog);
    }

    const firstFocusable = this.getFocusableElements(dialog)[0] || dialog;
    firstFocusable?.focus();
  }

  getFocusableElements(root) {
    return Array.from(
      root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    );
  }

  trapFocus(event, dialog) {
    const focusables = this.getFocusableElements(dialog);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  close() {
    if (typeof this.props.onClose === 'function') {
      this.props.onClose();
    }
    this.destroy();
    if (this.previousFocus && typeof this.previousFocus.focus === 'function') {
      this.previousFocus.focus();
    }
  }
}