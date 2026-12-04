import { Modal } from '../../common/Modal.js';
import { escapeHtml } from '../../../utils/sanitize.js';
import { assertMonotonicOdometer } from '../../../domain/vehicleDomain.js';
import { isIntegerInRange, isRequiredText, isValidPlate } from '../../../utils/validators.js';

export class VehicleFormModal {
  constructor(container, { vehicle = null, catalog, onSave, existingActivePlates = [] }) {
    this.container = container;
    this.vehicle = vehicle; // null si es creación, objeto si es edición
    this.catalog = catalog; // { brands: { Toyota: ['Corolla', ...], ... }, types: [...], fuelTypes: [...] }
    this.onSave = onSave;
    this.existingActivePlates = existingActivePlates;
    this.modal = null;
  }

  open() {
    const isEdit = Boolean(this.vehicle);
    const v = this.vehicle || {
      alias: '',
      brand: '',
      model: '',
      year: new Date().getFullYear(),
      plate: '',
      type: 'Sedán',
      fuelType: 'Gasolina',
      currentOdometer: 0,
      notes: ''
    };

    const brandOptions = Object.keys(this.catalog.brands)
      .map((b) => `<option value="${escapeHtml(b)}"></option>`)
      .join('');

    const typeOptions = this.catalog.types
      .map((t) => `<option value="${escapeHtml(t)}" ${v.type === t ? 'selected' : ''}>${escapeHtml(t)}</option>`)
      .join('');

    const fuelOptions = this.catalog.fuelTypes
      .map((f) => `<option value="${escapeHtml(f)}" ${v.fuelType === f ? 'selected' : ''}>${escapeHtml(f)}</option>`)
      .join('');

    const bodyHtml = `
      <form id="vehicle-form" novalidate>
        <div class="form-grid">
          <div class="full-span">
            <label for="v-alias">Alias del vehículo *</label>
            <input id="v-alias" name="alias" type="text" maxlength="40" required value="${escapeHtml(v.alias)}" placeholder="Ej: El Corolla" />
            <span class="field-error" data-error-for="alias"></span>
          </div>

          <div>
            <label for="v-brand">Marca *</label>
            <input id="v-brand" name="brand" type="text" list="brands-list" maxlength="40" required value="${escapeHtml(v.brand)}" placeholder="Selecciona o escribe" />
            <datalist id="brands-list">${brandOptions}</datalist>
            <span class="field-error" data-error-for="brand"></span>
          </div>

          <div>
            <label for="v-model">Modelo *</label>
            <input id="v-model" name="model" type="text" list="models-list" maxlength="40" required value="${escapeHtml(v.model)}" placeholder="Selecciona o escribe" />
            <datalist id="models-list"></datalist>
            <span class="field-error" data-error-for="model"></span>
          </div>

          <div>
            <label for="v-year">Año *</label>
            <input id="v-year" name="year" type="number" min="1950" max="${new Date().getFullYear() + 1}" required value="${v.year}" />
            <span class="field-error" data-error-for="year"></span>
          </div>

          <div>
            <label for="v-plate">Placa (opcional)</label>
            <input id="v-plate" name="plate" type="text" maxlength="12" value="${escapeHtml(v.plate || '')}" placeholder="Ej: AB123CD" />
            <span class="field-error" data-error-for="plate"></span>
          </div>

          <div>
            <label for="v-type">Tipo *</label>
            <select id="v-type" name="type">${typeOptions}</select>
          </div>

          <div>
            <label for="v-fuel">Combustible *</label>
            <select id="v-fuel" name="fuelType">${fuelOptions}</select>
          </div>

          <div class="full-span">
            <label for="v-odometer">Odómetro actual (km) *</label>
            <input id="v-odometer" name="currentOdometer" type="number" min="${isEdit ? v.currentOdometer : 0}" max="9999999" step="1" required value="${v.currentOdometer}" />
            ${isEdit ? `<span class="field-hint">Mínimo permitido: ${v.currentOdometer} km (el odómetro solo puede aumentar).</span>` : ''}
            <span class="field-error" data-error-for="currentOdometer"></span>
          </div>

          <div class="full-span">
            <label for="v-notes">Notas (opcional)</label>
            <textarea id="v-notes" name="notes" rows="2">${escapeHtml(v.notes || '')}</textarea>
          </div>
        </div>
      </form>
    `;

    const footerHtml = `
      <button type="button" class="btn btn-secondary" data-modal-close>Cancelar</button>
      <button type="submit" form="vehicle-form" class="btn btn-primary" id="vehicle-submit-btn">
        ${isEdit ? 'Guardar cambios' : 'Registrar vehículo'}
      </button>
    `;

    this.modal = new Modal(this.container, {
      title: isEdit ? `Editar ${v.alias}` : 'Nuevo vehículo',
      bodyHtml,
      footerHtml,
      onMount: (dialog) => this.bindForm(dialog)
    });

    this.modal.mount();
  }

  bindForm(dialog) {
    const form = dialog.querySelector('#vehicle-form');
    const brandInput = dialog.querySelector('#v-brand');
    const modelsList = dialog.querySelector('#models-list');
    const submitBtn = dialog.querySelector('#vehicle-submit-btn');

    const updateModelsDatalist = () => {
      const models = this.catalog.brands[brandInput.value.trim()] || [];
      modelsList.innerHTML = models
        .map((m) => `<option value="${escapeHtml(m)}"></option>`)
        .join('');
    };

    updateModelsDatalist();
    brandInput.addEventListener('input', updateModelsDatalist);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(form);
      const data = {
        alias: String(formData.get('alias') || '').trim(),
        brand: String(formData.get('brand') || '').trim(),
        model: String(formData.get('model') || '').trim(),
        year: Number(formData.get('year')),
        plate: String(formData.get('plate') || '').trim().toUpperCase(),
        type: String(formData.get('type') || 'Sedán'),
        fuelType: String(formData.get('fuelType') || 'Gasolina'),
        currentOdometer: Number(formData.get('currentOdometer')),
        notes: String(formData.get('notes') || '').trim()
      };

      const errors = this.validate(data);
      this.renderErrors(dialog, errors);
      if (Object.keys(errors).length > 0) return;

      submitBtn.disabled = true;
      try {
        await this.onSave(data);
        this.modal.close();
      } catch (_) {
        submitBtn.disabled = false;
      }
    });
  }

  validate(data) {
    const errors = {};
    const maxYear = new Date().getFullYear() + 1;

    if (!isRequiredText(data.alias, 40)) {
      errors.alias = 'El alias es obligatorio (1 a 40 caracteres).';
    }
    if (!isRequiredText(data.brand, 40)) {
      errors.brand = 'La marca es obligatoria (1 a 40 caracteres).';
    }
    if (!isRequiredText(data.model, 40)) {
      errors.model = 'El modelo es obligatorio (1 a 40 caracteres).';
    }
    if (!isIntegerInRange(data.year, 1950, maxYear)) {
      errors.year = `El año debe ser un entero entre 1950 y ${maxYear}.`;
    }
    if (data.plate) {
      if (!isValidPlate(data.plate)) {
        errors.plate = 'La placa debe tener hasta 12 caracteres alfanuméricos.';
      } else if (this.existingActivePlates.includes(data.plate)) {
        errors.plate = `La placa "${data.plate}" ya pertenece a otro vehículo activo.`;
      }
    }
    if (!isIntegerInRange(data.currentOdometer, 0, 9999999)) {
      errors.currentOdometer = 'El odómetro debe ser un entero entre 0 y 9.999.999 km.';
    } else if (this.vehicle) {
      try {
        assertMonotonicOdometer(this.vehicle.currentOdometer, data.currentOdometer);
      } catch (error) {
        errors.currentOdometer = error.message;
      }
    }

    return errors;
  }

  renderErrors(dialog, errors) {
    dialog.querySelectorAll('.field-error').forEach((el) => {
      const field = el.dataset.errorFor;
      el.textContent = errors[field] || '';
    });
    dialog.querySelectorAll('input, select').forEach((input) => {
      input.setAttribute('aria-invalid', errors[input.name] ? 'true' : 'false');
    });
  }
}