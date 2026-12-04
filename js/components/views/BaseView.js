import { BaseComponent } from '../BaseComponent.js';

export class BaseView extends BaseComponent {
  constructor(container, props = {}) {
    super(container, props);
    this._children = [];
  }

  registerChild(child) {
    if (child) this._children.push(child);
    return child;
  }

  clearChildren() {
    this._children.forEach((child) => {
      if (child && typeof child.destroy === 'function') {
        child.destroy();
      }
    });
    this._children = [];
  }

  async mount() {
    this.clearChildren();
    await super.mount();
  }

  update() {
    this.clearChildren();
    super.update();
  }

  destroy() {
    this.clearChildren();
    super.destroy();
  }
}