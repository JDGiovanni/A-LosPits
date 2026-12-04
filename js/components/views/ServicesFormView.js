import { BaseView } from './BaseView.js';
import { LoadingState } from '../common/LoadingState.js';
import { ErrorState } from '../common/ErrorState.js';
import { escapeHtml } from '../../utils/sanitize.js';
import { isFiniteNumberInRange, isIntegerInRange, isRequiredText } from '../../utils/validators.js';

export class ServiceFormView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      status: 'loading',
      vehicles: [],
      tasks: [{ name: '', cost: 0, notes: '' }],
      errors: {},
      submitting: false
    };
  }

  async mount() {
    await super.mount();
    try {
      const allVehicles = this.props.vehicleService?.getAll
        ? await this.props.vehicleService.getAll()
        : [];
      const activeVehicles = allVehicles.filter((v) => v.active !== false);
      this.setState({ status: 'ready', vehicles: activeVehicles });
    } catch (_) {
      this.setState({ status: 'error' });
    }
  }

  render() {
    if (this.state.status === 'loading') {
      return `<div id="service-form-state"></div>`;
    }

    if (this.state.status === 'error') {
      return `<div id="service-form-state"></div>`;
    }

    const categories = this.props.catalog?.serviceCategories || [
      'Motor', 'Frenos', 'Neumáticos', 'Fluidos', 'Eléctrico', 'Suspensión', 'Transmisión', 'General'
    ];
    const errs = this.state.errors;
    const preselectedVehicle = this.props.query?.vehicleId || this.props.params?.vehicleId || '';

    const vehicleOptions = this.state.vehicles
      .map((v) => `<option value="${v.id}" ${String(v.id) === String(preselectedVehicle) ? 'selected' : ''}>${escapeHtml(v.alias)} (${escapeHtml(v.brand)} ${escapeHtml(v.model)})</option>`)
      .join('');

    const categoryOptions = categories
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      .join('');

    const tasksHtml = this.state.tasks.map((task, idx) => `
      <div class="card" style="margin-bottom:0.75rem; background:var(--bg-surface-alt);" data-task-row="${idx}">
        <div class="form-grid">
          <div>
            <label for="task-name-${idx}">Tarea #${idx + 1}</label>
            <input id="task-name-${idx}" name="taskName" type="text" value="${escapeHtml(task.name)}" placeholder="Ej: Cambio de aceite y filtro" />
          </div>
          <div>
            <label for="task-cost-${idx}">Costo de tarea</label>
            <input id="task-cost-${idx}" name="taskCost" type="number" min="0" step="0.01" value="${task.cost}" />
          </div>
          <div class="full-span">
            <label for="task-notes-${idx}">Notas de tarea (opcional)</label>
            <input id="task-notes-${idx}" name="taskNotes" type="text" value="${escapeHtml(task.notes || '')}" />
          </div>
        </div>
        ${this.state.tasks.length > 1 ? `
          <div style="margin-top:0.5rem; text-align:right;">
            <button type="button" class="btn btn-secondary btn-sm" data-remove-task="${idx}">Quitar tarea</button>
          </div>
        ` : ''}
      </div>
    `).join('');

    return `
      <section aria-labelledby="service-form-title">
        <div class="view-header">
          <div class="view-title-group">
            <a href="#services" class="btn btn-secondary btn-sm">← Volver</a>
            <h1 id="service-form-title" class="view-title">Registrar servicio</h1>
          </div>
        </div>

        <form id="service-form" class="card" novalidate>
          <div class="form-grid">
            <div>
              <label for="s-vehicle">Vehículo *</label>
              <select id="s-vehicle" name="vehicleId" aria-invalid="${errs.vehicleId ? 'true' : 'false'}">
                <option value="">Selecciona un vehículo activo</option>
                ${vehicleOptions}
              </select>
              <span class="field-error">${escapeHtml(errs.vehicleId || '')}</span>
            </div>

            <div>
              <label for="s-type">Tipo de servicio *</label>
              <select id="s-type" name="type">
                <option value="maintenance">Mantenimiento</option>
                <option value="repair">Reparación</option>
              </select>
            </div>

            <div>
              <label for="s-category">Categoría *</label>
              <select id="s-category" name="category">${categoryOptions}</select>
            </div>

            <div>
              <label for="s-status">Estado *</label>
              <select id="s-status" name="status">
                <option value="completed">Completado</option>
                <option value="pending">Pendiente</option>
              </select>
            </div>

            <div>
              <label for="s-date">Fecha y hora *</label>
              <input id="s-date" name="date" type="datetime-local" aria-invalid="${errs.date ? 'true' : 'false'}" />
              <span class="field-error">${escapeHtml(errs.date || '')}</span>
            </div>

            <div>
              <label for="s-odometer">Odómetro (km) *</label>
              <input id="s-odometer" name="odometer" type="number" min="0" max="9999999" step="1" aria-invalid="${errs.odometer ? 'true' : 'false'}" />
              <span class="field-error">${escapeHtml(errs.odometer || '')}</span>
            </div>

            <div>
              <label for="s-workshop">Taller (opcional)</label>
              <input id="s-workshop" name="workshop" type="text" placeholder="Nombre del taller" />
            </div>

            <div>
              <label for="s-labor">Mano de obra</label>
              <input id="s-labor" name="laborCost" type="number" min="0" step="0.01" value="0" aria-invalid="${errs.laborCost ? 'true' : 'false'}" />
              <span class="field-hint">Registra la mano de obra aquí o dentro de las tareas, no en ambos.</span>
              <span class="field-error">${escapeHtml(errs.laborCost || '')}</span>
            </div>

            <div class="full-span">
              <label for="s-description">Descripción del trabajo o falla</label>
              <textarea id="s-description" name="description" rows="2" aria-invalid="${errs.content ? 'true' : 'false'}"></textarea>
              <span class="field-error">${escapeHtml(errs.content || '')}</span>
            </div>

            <div class="full-span">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
                <h2 style="font-size:1.05rem;">Tareas realizadas</h2>
                <button type="button" class="btn btn-secondary btn-sm" data-add-task>+ Agregar tarea</button>
              </div>
              ${tasksHtml}
            </div>

            <div class="full-span">
              <label for="s-notes">Notas generales (opcional)</label>
              <textarea id="s-notes" name="notes" rows="2"></textarea>
            </div>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:0.75rem; margin-top:1.25rem;">
            <a href="#services" class="btn btn-secondary">Cancelar</a>
            <button type="submit" class="btn btn-primary" ${this.state.submitting ? 'disabled' : ''}>
              ${this.state.submitting ? 'Guardando...' : 'Guardar servicio'}
            </button>
          </div>
        </form>
      </section>
    `;
  }

  collectTasksFromDom() {
    const rows = Array.from(this.container.querySelectorAll('[data-task-row]'));
    return rows.map((row) => ({
      name: row.querySelector('[name="taskName"]')?.value.trim() || '',
      cost: Number(row.querySelector('[name="taskCost"]')?.value || 0),
      notes: row.querySelector('[name="taskNotes"]')?.value.trim() || ''
    }));
  }

  bindEvents() {
    const stateRoot = this.container.querySelector('#service-form-state');
    if (stateRoot) {
      if (this.state.status === 'loading') {
        this.registerChild(new LoadingState(stateRoot, { message: 'Preparando formulario...' })).mount();
      } else {
        this.registerChild(new ErrorState(stateRoot, {
          title: 'Error al cargar vehículos',
          message: 'No se pudieron obtener los vehículos activos.',
          onRetry: () => this.mount()
        })).mount();
      }
      return;
    }

    const addBtn = this.container.querySelector('[data-add-task]');
    if (addBtn) {
      this.listen(addBtn, 'click', () => {
        const nextTasks = [...this.collectTasksFromDom(), { name: '', cost: 0, notes: '' }];
        this.setState({ tasks: nextTasks });
      });
    }

    this.container.querySelectorAll('[data-remove-task]').forEach((btn) => {
      this.listen(btn, 'click', () => {
        const idx = Number(btn.dataset.removeTask);
        const nextTasks = this.collectTasksFromDom().filter((_, i) => i !== idx);
        this.setState({ tasks: nextTasks.length ? nextTasks : [{ name: '', cost: 0, notes: '' }] });
      });
    });

    const form = this.container.querySelector('#service-form');
    if (form) {
      this.listen(form, 'submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const tasks = this.collectTasksFromDom().filter((t) => t.name || t.cost > 0 || t.notes);
        const payload = {
          vehicleId: Number(fd.get('vehicleId')),
          type: String(fd.get('type') || 'maintenance'),
          category: String(fd.get('category') || 'General'),
          status: String(fd.get('status') || 'completed'),
          date: String(fd.get('date') || ''),
          odometer: Number(fd.get('odometer')),
          workshop: String(fd.get('workshop') || '').trim(),
          laborCost: Number(fd.get('laborCost') || 0),
          description: String(fd.get('description') || '').trim(),
          tasks,
          partIds: [],
          notes: String(fd.get('notes') || '').trim()
        };

        const errors = {};
        if (!isIntegerInRange(payload.vehicleId, 1)) errors.vehicleId = 'Debes seleccionar un vehículo.';
        if (!isRequiredText(payload.date)) errors.date = 'La fecha y hora son obligatorias.';
        if (!isIntegerInRange(payload.odometer, 0, 9999999)) {
          errors.odometer = 'El odómetro debe ser un entero mayor o igual a 0.';
        }
        if (!isFiniteNumberInRange(payload.laborCost, 0)) {
          errors.laborCost = 'La mano de obra no puede ser negativa.';
        }
        const hasTasksWithName = payload.tasks.some((t) => t.name.length > 0);
        if (!payload.description && !hasTasksWithName) {
          errors.content = 'Ingresa al menos una tarea con nombre o una descripción.';
        }

        if (Object.keys(errors).length > 0) {
          this.setState({ tasks: this.collectTasksFromDom(), errors });
          return;
        }

        this.setState({ submitting: true, errors: {} });
        try {
          if (this.props.serviceService?.create) {
            await this.props.serviceService.create(payload);
          }
          window.ALosPitsApp?.toast.show({ message: 'Servicio guardado.', type: 'success' });
          window.location.hash = '#services';
        } catch (err) {
          window.ALosPitsApp?.toast.show({ message: err?.message || 'Error al guardar servicio.', type: 'error' });
          this.setState({ submitting: false });
        }
      });
    }
  }
}