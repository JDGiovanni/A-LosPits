import { BaseView } from './BaseView.js';
import { escapeHtml } from '../../utils/sanitize.js';
import { calculatePartTotalCost } from '../../domain/partDomain.js';
import { isFiniteNumberInRange, isIntegerInRange, isRequiredText } from '../../utils/validators.js';

export class PartFormView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      vehicles: [],
      errors: {},
      submitting: false,
      manualTotal: false
    };
  }

  async mount() {
    await super.mount();
    const vehicles = this.props.vehicleService?.getAll
      ? await this.props.vehicleService.getAll()
      : [];
    this.setState({ vehicles });
  }

  render() {
    const categories = this.props.catalog?.partCategories || ['Repuesto', 'Accesorio', 'Consumible', 'Herramienta'];
    const errs = this.state.errors;
    const today = new Date().toISOString().slice(0, 10);
    const preselectedVehicleId = this.props.query?.vehicleId || '';

    const vehicleOpts = this.state.vehicles
      .map((v) => `<option value="${v.id}" ${String(v.id) === String(preselectedVehicleId) ? 'selected' : ''}>${escapeHtml(v.alias)}</option>`)
      .join('');

    const catOpts = categories
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      .join('');

    return `
      <section aria-labelledby="part-form-title">
        <div class="view-header">
          <div class="view-title-group">
            <a href="#parts" class="btn btn-secondary btn-sm">← Volver</a>
            <h1 id="part-form-title" class="view-title">Registrar repuesto</h1>
          </div>
        </div>

        <form id="part-form" class="card" novalidate>
          <div class="form-grid">
            <div>
              <label for="p-name">Nombre *</label>
              <input id="p-name" name="name" type="text" maxlength="60" aria-invalid="${errs.name ? 'true' : 'false'}" placeholder="Ej: Filtro de aceite" />
              <span class="field-error">${escapeHtml(errs.name || '')}</span>
            </div>

            <div>
              <label for="p-category">Categoría *</label>
              <select id="p-category" name="category">${catOpts}</select>
            </div>

            <div>
              <label for="p-vehicle">Vehículo (opcional)</label>
              <select id="p-vehicle" name="vehicleId">
                <option value="" ${preselectedVehicleId ? '' : 'selected'}>Sin vehículo asignado</option>
                ${vehicleOpts}
              </select>
            </div>

            <div>
              <label for="p-date">Fecha *</label>
              <input id="p-date" name="date" type="date" max="${today}" value="${today}" aria-invalid="${errs.date ? 'true' : 'false'}" />
              <span class="field-error">${escapeHtml(errs.date || '')}</span>
            </div>

            <div>
              <label for="p-brand">Marca / Número de parte (opcional)</label>
              <input id="p-brand" name="partNumber" type="text" placeholder="Ej: Bosch 0451103316" />
            </div>

            <div>
              <label for="p-supplier">Proveedor (opcional)</label>
              <input id="p-supplier" name="supplier" type="text" placeholder="Comercio o tienda" />
            </div>

            <div>
              <label for="p-qty">Cantidad *</label>
              <input id="p-qty" name="quantity" type="number" min="1" step="1" value="1" aria-invalid="${errs.quantity ? 'true' : 'false'}" />
              <span class="field-error">${escapeHtml(errs.quantity || '')}</span>
            </div>

            <div>
              <label for="p-unit-cost">Costo unitario *</label>
              <input id="p-unit-cost" name="unitCost" type="number" min="0" step="0.01" value="0" aria-invalid="${errs.unitCost ? 'true' : 'false'}" />
              <span class="field-error">${escapeHtml(errs.unitCost || '')}</span>
            </div>

            <div class="full-span">
              <label for="p-total-cost">Costo total (editable si la factura difiere) *</label>
              <input id="p-total-cost" name="totalCost" type="number" min="0" step="0.01" value="0" aria-invalid="${errs.totalCost ? 'true' : 'false'}" />
              <span class="field-error">${escapeHtml(errs.totalCost || '')}</span>
            </div>

            <div class="full-span">
              <label for="p-notes">Notas (opcional)</label>
              <textarea id="p-notes" name="notes" rows="2"></textarea>
            </div>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.25rem;">
            <a href="#parts" class="btn btn-secondary">Cancelar</a>
            <button type="submit" class="btn btn-primary" ${this.state.submitting ? 'disabled' : ''}>
              ${this.state.submitting ? 'Guardando...' : 'Guardar repuesto'}
            </button>
          </div>
        </form>
      </section>
    `;
  }

  bindEvents() {
    const form = this.container.querySelector('#part-form');
    if (!form) return;

    const qtyInput = form.querySelector('#p-qty');
    const unitInput = form.querySelector('#p-unit-cost');
    const totalInput = form.querySelector('#p-total-cost');

    const syncTotal = () => {
      if (this.state.manualTotal) return;
      const q = Number(qtyInput.value || 0);
      const u = Number(unitInput.value || 0);
      if (Number.isInteger(q) && q >= 1 && Number.isFinite(u) && u >= 0) {
        totalInput.value = calculatePartTotalCost(q, u).toFixed(2);
      }
    };

    this.listen(qtyInput, 'input', syncTotal);
    this.listen(unitInput, 'input', syncTotal);
    this.listen(totalInput, 'input', () => {
      this.state.manualTotal = true;
    });

    this.listen(form, 'submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const payload = {
        name: String(fd.get('name') || '').trim(),
        category: String(fd.get('category') || 'Repuesto'),
        vehicleId: fd.get('vehicleId') ? Number(fd.get('vehicleId')) : null,
        date: String(fd.get('date') || ''),
        partNumber: String(fd.get('partNumber') || '').trim(),
        supplier: String(fd.get('supplier') || '').trim(),
        quantity: Number(fd.get('quantity')),
        unitCost: Number(fd.get('unitCost')),
        totalCost: Number(fd.get('totalCost')),
        notes: String(fd.get('notes') || '').trim()
      };

      const errors = {};
      if (!isRequiredText(payload.name, 60)) errors.name = 'El nombre es obligatorio (1 a 60 caracteres).';
      if (!isIntegerInRange(payload.quantity, 1)) errors.quantity = 'La cantidad debe ser un entero mayor o igual a 1.';
      if (!isFiniteNumberInRange(payload.unitCost, 0)) errors.unitCost = 'El costo unitario no puede ser negativo.';
      if (!isFiniteNumberInRange(payload.totalCost, 0)) errors.totalCost = 'El costo total no puede ser negativo.';
      if (!isRequiredText(payload.date)) errors.date = 'La fecha es obligatoria.';

      if (Object.keys(errors).length > 0) {
        this.setState({ errors });
        return;
      }

      this.setState({ submitting: true, errors: {} });
      try {
        const serviceIdValue = this.props.query?.serviceId;
        if (serviceIdValue) {
          const serviceId = Number(serviceIdValue);
          if (!Number.isInteger(serviceId) || serviceId <= 0 ||
              typeof this.props.partService?.createForService !== 'function') {
            throw new RangeError('No se pudo asociar el repuesto al servicio indicado.');
          }
          await this.props.partService.createForService(payload, serviceId);
          window.location.hash = `#service/${serviceId}`;
        } else if (typeof this.props.partService?.create === 'function') {
          await this.props.partService.create(payload);
          window.location.hash = '#parts';
        } else {
          throw new Error('El servicio de repuestos no está disponible.');
        }
        window.ALosPitsApp?.toast.show({
          message: serviceIdValue ? 'Repuesto registrado y asociado al servicio.' : 'Repuesto registrado.',
          type: 'success'
        });
      } catch (err) {
        window.ALosPitsApp?.toast.show({ message: err?.message || 'Error al guardar repuesto.', type: 'error' });
        this.setState({ submitting: false });
      }
    });
  }
}