import { BaseView } from './BaseView.js';
import { LoadingState } from '../common/LoadingState.js';
import { EmptyState } from '../common/EmptyState.js';
import { ErrorState } from '../common/ErrorState.js';
import { FilterBar } from '../common/FilterBar.js';
import { Modal } from '../common/Modal.js';
import { escapeHtml } from '../../utils/sanitize.js';
import { isFiniteNumberInRange, isIntegerInRange, isRequiredText } from '../../utils/validators.js';

export class FuelView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      status: 'loading',
      errorMessage: '',
      vehicles: [],
      fuelLogs: [],
      filters: {
        vehicleId: this.getInitialVehicleFilter(),
        fromDate: '',
        toDate: ''
      }
    };
  }

  getInitialVehicleFilter() {
    const hash = window.location.hash || '';
    const queryPart = hash.split('?')[1] || '';
    const params = new URLSearchParams(queryPart);
    return params.get('vehicleId') || '';
  }

  async mount() {
    await super.mount();
    await this.loadData();
  }

  async loadData() {
    this.setState({ status: 'loading' });
    try {
      const [vehicles, fuelLogs] = await Promise.all([
        this.props.vehicleService?.getAll ? this.props.vehicleService.getAll() : [],
        this.props.fuelService?.getAll ? this.props.fuelService.getAll() : []
      ]);
      this.setState({ status: 'ready', vehicles, fuelLogs });
    } catch (err) {
      this.setState({
        status: 'error',
        errorMessage: err?.message || 'No se pudieron cargar las cargas de combustible.'
      });
    }
  }

  getVehicleAlias(vehicleId) {
    const v = this.state.vehicles.find((item) => item.id === vehicleId);
    return v ? v.alias : `Vehículo #${vehicleId}`;
  }

  // Calcula el rendimiento tanque a tanque por vehículo sobre todo el historial ordenado cronológicamente
  computeEfficiencyMap(allLogs) {
    const map = new Map();
    const byVehicle = new Map();

    allLogs.forEach((log) => {
      if (!byVehicle.has(log.vehicleId)) byVehicle.set(log.vehicleId, []);
      byVehicle.get(log.vehicleId).push(log);
    });

    byVehicle.forEach((logs) => {
      const chronological = [...logs].sort((a, b) => {
        const byDate = String(a.date || '').localeCompare(String(b.date || ''));
        return byDate !== 0 ? byDate : (a.odometer - b.odometer);
      });

      let lastFullLog = null;
      let accumulatedLiters = 0;

      chronological.forEach((log) => {
        if (!lastFullLog) {
          map.set(log.id, null);
          if (log.fullTank) {
            lastFullLog = log;
            accumulatedLiters = 0;
          }
          return;
        }

        accumulatedLiters += Number(log.liters || 0);

        if (log.fullTank) {
          const deltaKm = Number(log.odometer) - Number(lastFullLog.odometer);
          if (deltaKm > 0 && accumulatedLiters > 0) {
            map.set(log.id, deltaKm / accumulatedLiters);
          } else {
            map.set(log.id, null);
          }
          lastFullLog = log;
          accumulatedLiters = 0;
        } else {
          map.set(log.id, null);
        }
      });
    });

    return map;
  }

  getFilteredLogs() {
    const { fuelLogs, filters } = this.state;
    return fuelLogs
      .filter((log) => {
        if (filters.vehicleId && String(log.vehicleId) !== String(filters.vehicleId)) return false;
        if (filters.fromDate && String(log.date || '').slice(0, 10) < filters.fromDate) return false;
        if (filters.toDate && String(log.date || '').slice(0, 10) > filters.toDate) return false;
        return true;
      })
      .sort((a, b) => {
        const byDate = String(b.date || '').localeCompare(String(a.date || ''));
        if (byDate !== 0) return byDate;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
  }

  render() {
    return `
      <section aria-labelledby="fuel-heading">
        <div class="view-header">
          <h1 id="fuel-heading" class="view-title">Combustible</h1>
          <button type="button" class="btn btn-primary" data-new-fuel>+ Registrar carga</button>
        </div>
        <div id="fuel-filter-root"></div>
        <div id="fuel-summary-root"></div>
        <div id="fuel-list-root"></div>
      </section>
    `;
  }

  bindEvents() {
    const newBtn = this.container.querySelector('[data-new-fuel]');
    if (newBtn) {
      this.listen(newBtn, 'click', () => this.openFuelModal());
    }

    const filterRoot = this.container.querySelector('#fuel-filter-root');
    const summaryRoot = this.container.querySelector('#fuel-summary-root');
    const listRoot = this.container.querySelector('#fuel-list-root');

    if (this.state.status === 'loading') {
      this.registerChild(new LoadingState(listRoot, { message: 'Cargando registros de combustible...' })).mount();
      return;
    }

    if (this.state.status === 'error') {
      this.registerChild(new ErrorState(listRoot, {
        title: 'Error al cargar combustible',
        message: this.state.errorMessage,
        onRetry: () => this.loadData()
      })).mount();
      return;
    }

    const filterBar = this.registerChild(new FilterBar(filterRoot, {
      values: this.state.filters,
      fields: [
        {
          name: 'vehicleId',
          label: 'Vehículo',
          type: 'select',
          options: [
            { value: '', label: 'Todos los vehículos' },
            ...this.state.vehicles.map((v) => ({ value: String(v.id), label: v.alias }))
          ]
        },
        { name: 'fromDate', label: 'Desde', type: 'date' },
        { name: 'toDate', label: 'Hasta', type: 'date' }
      ],
      onChange: (newFilters) => {
        this.state.filters = newFilters;
        this.renderSummaryAndList(summaryRoot, listRoot);
      }
    }));
    filterBar.mount();

    this.renderSummaryAndList(summaryRoot, listRoot);
  }

  renderSummaryAndList(summaryRoot, listRoot) {
    const filtered = this.getFilteredLogs();
    const efficiencyMap = this.computeEfficiencyMap(this.state.fuelLogs);
    const fmt = this.props.formatter || {
      date: (d) => d || '—',
      distance: (k) => `${k ?? 0} km`,
      currency: (c) => `$${Number(c || 0).toFixed(2)}`
    };

    const totalLiters = filtered.reduce((acc, item) => acc + Number(item.liters || 0), 0);
    const totalCost = filtered.reduce((acc, item) => acc + Number(item.totalCost || 0), 0);

    const validEfficiencies = filtered
      .map((item) => efficiencyMap.get(item.id))
      .filter((val) => typeof val === 'number' && Number.isFinite(val));

    const avgEfficiency = validEfficiencies.length
      ? `${(validEfficiencies.reduce((a, b) => a + b, 0) / validEfficiencies.length).toFixed(2)} km/L`
      : '—';

    summaryRoot.innerHTML = `
      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">Litros totales</span>
          <span class="kpi-value num-mono">${totalLiters.toFixed(2)} L</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Gasto en combustible</span>
          <span class="kpi-value num-mono">${escapeHtml(fmt.currency(totalCost))}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Rendimiento promedio</span>
          <span class="kpi-value num-mono">${escapeHtml(avgEfficiency)}</span>
        </div>
      </div>
    `;

    if (filtered.length === 0) {
      this.registerChild(new EmptyState(listRoot, {
        title: 'Sin cargas de combustible',
        description: 'Registra una recarga de combustible para controlar el consumo y el rendimiento.',
        actionLabel: 'Registrar carga',
        onAction: () => this.openFuelModal()
      })).mount();
      return;
    }

    const rowsHtml = filtered.map((log) => {
      const eff = efficiencyMap.get(log.id);
      const effText = typeof eff === 'number' && Number.isFinite(eff) ? `${eff.toFixed(2)} km/L` : '—';

      return `
        <tr>
          <td data-label="Fecha">${escapeHtml(fmt.date(log.date))}</td>
          <td data-label="Vehículo">${escapeHtml(this.getVehicleAlias(log.vehicleId))}</td>
          <td data-label="Odómetro" class="num-mono">${escapeHtml(fmt.distance(log.odometer))}</td>
          <td data-label="Litros" class="num-mono">${Number(log.liters).toFixed(2)} L</td>
          <td data-label="Costo total" class="num-mono">${escapeHtml(fmt.currency(log.totalCost))}</td>
          <td data-label="Tanque">${log.fullTank ? 'Lleno' : 'Parcial'}</td>
          <td data-label="Rendimiento" class="num-mono">${escapeHtml(effText)}</td>
          <td data-label="Acción">
            <button type="button" class="btn btn-danger btn-sm" data-delete-fuel="${log.id}">Eliminar</button>
          </td>
        </tr>
      `;
    }).join('');

    listRoot.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Vehículo</th>
            <th>Odómetro</th>
            <th>Litros</th>
            <th>Costo total</th>
            <th>Tanque</th>
            <th>Rendimiento</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    listRoot.querySelectorAll('[data-delete-fuel]').forEach((btn) => {
      this.listen(btn, 'click', async () => {
        const id = Number(btn.dataset.deleteFuel);
        const ok = await window.ALosPitsApp?.confirmDialog.confirm({
          title: 'Eliminar carga de combustible',
          message: 'Se eliminará este registro y se recalculará el odómetro del vehículo si corresponde.',
          confirmText: 'Eliminar',
          danger: true
        });
        if (!ok) return;
        await this.props.fuelService?.delete?.(id);
        window.ALosPitsApp?.toast.show({ message: 'Carga eliminada.', type: 'success' });
        await this.loadData();
      });
    });
  }

  openFuelModal() {
    const activeVehicles = this.state.vehicles.filter((v) => v.active !== false);
    if (activeVehicles.length === 0) {
      window.ALosPitsApp?.toast.show({
        message: 'Debes tener al menos un vehículo activo para registrar una carga.',
        type: 'warning'
      });
      return;
    }

    const preselected = this.state.filters.vehicleId || String(activeVehicles[0].id);
    const vehicleOptions = activeVehicles
      .map((v) => `<option value="${v.id}" ${String(v.id) === String(preselected) ? 'selected' : ''}>${escapeHtml(v.alias)} (${v.currentOdometer} km)</option>`)
      .join('');

    const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

    const bodyHtml = `
      <form id="fuel-form" novalidate>
        <div class="form-grid">
          <div class="full-span">
            <label for="f-vehicle">Vehículo *</label>
            <select id="f-vehicle" name="vehicleId">${vehicleOptions}</select>
            <span class="field-error" data-error-for="vehicleId"></span>
          </div>

          <div>
            <label for="f-date">Fecha y hora *</label>
            <input id="f-date" name="date" type="datetime-local" value="${nowLocal}" max="${nowLocal}" />
            <span class="field-error" data-error-for="date"></span>
          </div>

          <div>
            <label for="f-odometer">Odómetro (km) *</label>
            <input id="f-odometer" name="odometer" type="number" min="0" max="9999999" step="1" />
            <span class="field-error" data-error-for="odometer"></span>
          </div>

          <div>
            <label for="f-liters">Litros *</label>
            <input id="f-liters" name="liters" type="number" min="0.01" max="500" step="0.01" />
            <span class="field-error" data-error-for="liters"></span>
          </div>

          <div>
            <label for="f-price">Precio por litro *</label>
            <input id="f-price" name="pricePerLiter" type="number" min="0" step="0.001" />
            <span class="field-error" data-error-for="pricePerLiter"></span>
          </div>

          <div>
            <label for="f-total">Costo total (editable) *</label>
            <input id="f-total" name="totalCost" type="number" min="0" step="0.01" />
            <span class="field-error" data-error-for="totalCost"></span>
          </div>

          <div>
            <label for="f-station">Estación (opcional)</label>
            <input id="f-station" name="station" type="text" placeholder="Nombre de la estación" />
          </div>

          <div class="full-span">
            <label style="display:inline-flex; align-items:center; gap:0.5rem; cursor:pointer;">
              <input id="f-full" name="fullTank" type="checkbox" checked style="width:auto;" />
              <span>Tanque lleno (necesario para calcular rendimiento)</span>
            </label>
          </div>

          <div class="full-span">
            <label for="f-notes">Notas (opcional)</label>
            <textarea id="f-notes" name="notes" rows="2"></textarea>
          </div>
        </div>
      </form>
    `;

    const footerHtml = `
      <button type="button" class="btn btn-secondary" data-modal-close>Cancelar</button>
      <button type="submit" form="fuel-form" class="btn btn-primary" id="fuel-submit-btn">Guardar carga</button>
    `;

    const modal = new Modal(document.getElementById('modal-root'), {
      title: 'Registrar carga de combustible',
      bodyHtml,
      footerHtml,
      onMount: (dialog) => {
        const form = dialog.querySelector('#fuel-form');
        const litersInput = dialog.querySelector('#f-liters');
        const priceInput = dialog.querySelector('#f-price');
        const totalInput = dialog.querySelector('#f-total');
        const submitBtn = dialog.querySelector('#fuel-submit-btn');
        let manualTotal = false;

        const syncCost = () => {
          if (manualTotal) return;
          const l = Number(litersInput.value || 0);
          const p = Number(priceInput.value || 0);
          if (l > 0 && p >= 0) totalInput.value = (l * p).toFixed(2);
        };

        litersInput.addEventListener('input', syncCost);
        priceInput.addEventListener('input', syncCost);
        totalInput.addEventListener('input', () => { manualTotal = true; });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const vehicleId = Number(fd.get('vehicleId'));
          const vehicle = this.state.vehicles.find((v) => v.id === vehicleId);
          const payload = {
            vehicleId,
            date: String(fd.get('date') || ''),
            odometer: Number(fd.get('odometer')),
            liters: Number(fd.get('liters')),
            pricePerLiter: Number(fd.get('pricePerLiter')),
            totalCost: Number(fd.get('totalCost')),
            station: String(fd.get('station') || '').trim(),
            fullTank: fd.get('fullTank') === 'on',
            notes: String(fd.get('notes') || '').trim()
          };

          const errors = {};
          if (!isIntegerInRange(payload.vehicleId, 1)) errors.vehicleId = 'Debes seleccionar un vehículo.';
          if (!isRequiredText(payload.date)) errors.date = 'La fecha es obligatoria.';
          if (!isIntegerInRange(payload.odometer, 0, 9999999)) {
            errors.odometer = 'Ingresa un odómetro entero válido.';
          } else if (vehicle && payload.odometer < vehicle.currentOdometer) {
            errors.odometer = `El odómetro no puede ser menor al actual (${vehicle.currentOdometer} km).`;
          }
          if (!isFiniteNumberInRange(payload.liters, 0, 500, { minExclusive: true })) {
            errors.liters = 'Los litros deben ser mayores a 0 y hasta 500.';
          }
          if (!isFiniteNumberInRange(payload.pricePerLiter, 0)) {
            errors.pricePerLiter = 'El precio por litro no puede ser negativo.';
          }
          if (!isFiniteNumberInRange(payload.totalCost, 0)) {
            errors.totalCost = 'El costo total no puede ser negativo.';
          }

          dialog.querySelectorAll('.field-error').forEach((el) => {
            el.textContent = errors[el.dataset.errorFor] || '';
          });

          if (Object.keys(errors).length > 0) return;

          submitBtn.disabled = true;
          try {
            await this.props.fuelService?.create?.(payload);
            modal.close();
            window.ALosPitsApp?.toast.show({ message: 'Carga registrada.', type: 'success' });
            await this.loadData();
          } catch (err) {
            submitBtn.disabled = false;
            window.ALosPitsApp?.toast.show({ message: err?.message || 'Error al guardar carga.', type: 'error' });
          }
        });
      }
    });

    modal.mount();
  }
}