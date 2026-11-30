import { BaseComponent } from '../BaseComponent.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class ChartCard extends BaseComponent {
  constructor(container, props = {}) {
    super(container, props);
    this.chartInstance = null;
    this._canvasId = `chart-${Math.random().toString(36).slice(2, 9)}`;
  }

  destroyChart() {
    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }
  }

  render() {
    const title = escapeHtml(this.props.title || 'Gráfico');
    const emptyText = escapeHtml(this.props.emptyText || 'Sin datos suficientes para este período.');
    const hasData = Boolean(this.props.hasData);

    return `
      <section class="card chart-card" aria-label="${title}">
        <h3 style="font-size:1.05rem;">${title}</h3>
        ${hasData ? `
          <div class="chart-canvas-wrapper">
            <canvas id="${this._canvasId}"></canvas>
          </div>
        ` : `
          <div class="state-box" style="padding:1.5rem;">
            <p class="field-hint">${emptyText}</p>
          </div>
        `}
      </section>
    `;
  }

  bindEvents() {
    this.destroyChart();
    if (!this.props.hasData) return;

    const canvas = this.container.querySelector(`#${this._canvasId}`);
    const ChartGlobal = window.Chart;
    if (!canvas || !ChartGlobal || !this.props.chartConfig) return;

    this.chartInstance = new ChartGlobal(canvas.getContext('2d'), this.props.chartConfig);
  }

  destroy() {
    this.destroyChart();
    super.destroy();
  }
}