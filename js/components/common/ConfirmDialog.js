import { Modal } from './Modal.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class ConfirmDialog {
  constructor(container) {
    this.container = container;
    this.modal = null;
  }

  confirm({ title = 'Confirmar acción', message = '', detail = '', confirmText = 'Confirmar', danger = true }) {
    return new Promise((resolve) => {
      const safeMsg = escapeHtml(message);
      const safeDetail = detail ? `<p class="field-hint" style="margin-top:0.5rem;">${escapeHtml(detail)}</p>` : '';
      const btnClass = danger ? 'btn-danger' : 'btn-primary';

      this.modal = new Modal(this.container, {
        title,
        bodyHtml: `<p>${safeMsg}</p>${safeDetail}`,
        footerHtml: `
          <button type="button" class="btn btn-secondary" data-modal-close>Cancelar</button>
          <button type="button" class="btn ${btnClass}" data-confirm-yes>${escapeHtml(confirmText)}</button>
        `,
        onClose: () => resolve(false),
        onMount: (dialog) => {
          const yesBtn = dialog.querySelector('[data-confirm-yes]');
          yesBtn?.addEventListener('click', () => {
            this.modal.destroy();
            resolve(true);
          });
        }
      });

      this.modal.mount();
    });
  }
}