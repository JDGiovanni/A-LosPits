import { BaseComponent } from '../BaseComponent.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class FilterBar extends BaseComponent {
  render() {
    const fields = this.props.fields || [];
    const values = this.state.values || this.props.values || {};

    const controlsHtml = fields.map((field) => {
      const id = `filter-${escapeHtml(field.name)}`;
      const label = escapeHtml(field.label);
      const val = escapeHtml(values[field.name] ?? '');

      if (field.type === 'select') {
        const optionsHtml = (field.options || [])
          .map((opt) => {
            const optVal = String(opt.value ?? '');
            const selected = String(values[field.name] ?? '') === optVal ? 'selected' : '';
            return `<option value="${escapeHtml(optVal)}" ${selected}>${escapeHtml(opt.label)}</option>`;
          })
          .join('');

        return `
          <div class="filter-group">
            <label for="${id}">${label}</label>
            <select id="${id}" name="${escapeHtml(field.name)}" data-filter-input>
              ${optionsHtml}
            </select>
          </div>
        `;
      }

      const inputType = field.type === 'date' ? 'date' : 'search';
      const placeholder = field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : '';

      return `
        <div class="filter-group">
          <label for="${id}">${label}</label>
          <input id="${id}" name="${escapeHtml(field.name)}" type="${inputType}" value="${val}" ${placeholder} data-filter-input />
        </div>
      `;
    }).join('');

    return `
      <form class="filter-bar" role="search" aria-label="${escapeHtml(this.props.ariaLabel || 'Filtros de búsqueda')}">
        ${controlsHtml}
        <div class="filter-group" style="flex: 0 0 auto;">
          <button type="button" class="btn btn-secondary" data-filter-reset>Limpiar</button>
        </div>
      </form>
    `;
  }

  bindEvents() {
    const form = this.container.querySelector('.filter-bar');
    const resetBtn = this.container.querySelector('[data-filter-reset]');
    const currentValues = { ...(this.state.values || this.props.values || {}) };

    this.listen(form, 'submit', (e) => e.preventDefault());

    this.container.querySelectorAll('[data-filter-input]').forEach((input) => {
      const evName = input.tagName === 'SELECT' || input.type === 'date' ? 'change' : 'input';
      this.listen(input, evName, (e) => {
        currentValues[e.target.name] = e.target.value;
        this.state.values = { ...currentValues };
        if (typeof this.props.onChange === 'function') {
          this.props.onChange({ ...currentValues });
        }
      });
    });

    if (resetBtn) {
      this.listen(resetBtn, 'click', () => {
        const cleared = {};
        (this.props.fields || []).forEach((f) => {
          cleared[f.name] = f.defaultValue ?? '';
        });
        this.setState({ values: cleared });
        if (typeof this.props.onChange === 'function') {
          this.props.onChange({ ...cleared });
        }
      });
    }
  }
}