export class BaseComponent {
  constructor(container, props = {}) {
    this.container = container;
    this.props = props;
    this.state = {};
    this._listeners = [];
    this._destroyed = false;
  }

  setState(partialState) {
    if (this._destroyed) return;
    this.state = { ...this.state, ...partialState };
    this.update();
  }

  listen(target, event, handler, options) {
    if (!target) return;
    const bound = handler.bind(this);
    target.addEventListener(event, bound, options);
    this._listeners.push({ target, event, bound, options });
  }

  clearListeners() {
    this._listeners.forEach(({ target, event, bound, options }) => {
      target.removeEventListener(event, bound, options);
    });
    this._listeners = [];
  }

  render() {
    return '';
  }

  bindEvents() {}

  mount() {
    if (!this.container || this._destroyed) return;
    this.clearListeners();
    this.container.innerHTML = this.render();
    this.bindEvents();
  }

  update() {
    if (!this.container || this._destroyed) return;
    this.clearListeners();
    this.container.innerHTML = this.render();
    this.bindEvents();
  }

  destroy() {
    this._destroyed = true;
    this.clearListeners();
    if (this.container) {
      this.container.innerHTML = '';
    }
  }
}