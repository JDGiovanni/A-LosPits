export class BaseComponent {
  constructor(container, props = {}) {
    this.container = container;
    this.props = props;
    this.state = {};
    this._listeners = [];
  }

  setState(partialState) {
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
    if (!this.container) return;
    this.clearListeners();
    this.container.innerHTML = this.render();
    this.bindEvents();
  }

  update() {
    this.mount();
  }

  destroy() {
    this.clearListeners();
    if (this.container) {
      this.container.innerHTML = '';
    }
  }
}