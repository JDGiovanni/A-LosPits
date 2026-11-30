import { escapeHtml } from '../../utils/sanitize.js';

export class Toast {
  constructor(container) {
    this.container = container;
  }

  show({ message, type = 'info', duration = 3500 }) {
    if (!this.container) return;
    const toastEl = document.createElement('div');
    toastEl.className = `toast is-${type}`;
    toastEl.setAttribute('role', 'status');
    toastEl.textContent = message;

    this.container.appendChild(toastEl);

    setTimeout(() => {
      toastEl.remove();
    }, duration);
  }
}