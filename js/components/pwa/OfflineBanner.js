import { BaseComponent } from '../BaseComponent.js';

export class OfflineBanner extends BaseComponent {
  constructor(container, props = {}) {
    super(container, props);
    this.state = { isOffline: !navigator.onLine };
  }

  render() {
    if (!this.state.isOffline) return '';
    return `
      <div class="offline-banner" role="status">
        Estás sin conexión. La aplicación y tus datos locales en IndexedDB siguen disponibles.
      </div>
    `;
  }

  bindEvents() {
    this.listen(window, 'offline', () => this.setState({ isOffline: true }));
    this.listen(window, 'online', () => this.setState({ isOffline: false }));
  }
}