import { BaseView } from './BaseView.js';
import { LoadingState } from '../common/LoadingState.js';
import { EmptyState } from '../common/EmptyState.js';
import { ErrorState } from '../common/ErrorState.js';
import { FilterBar } from '../common/FilterBar.js';
import { escapeHtml } from '../../utils/sanitize.js';

const PAGE_SIZE = 50;

export class HistoryView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      status: 'loading',
      errorMessage: '',
      vehicles: [],
      services: [],
      fuelLogs: [],
      visibleLimit: PAGE_SIZE,
      filters: {
        search: '',
        vehicleId: '',
        recordType: '', // '' | 'service' | 'fuel'
        fromDate: '',
        toDate: ''
      }
    };
  }

  async mount() {
    await super.mount();
    await this.loadData();
  }

  async loadData() {
    this.setState({ status: 'loading' });
    try {
      const [vehicles, services, fuelLogs] = await Promise.all([
        this.props.vehicleService?.getAll ? this.props.vehicleService.getAll() : [],
        this.props.serviceService?.getAll ? this.props.serviceService.getAll() : [],
        this.props.fuelService?.getAll ? this.props.fuelService.getAll() : []
      ]);
      this.setState({ status: 'ready', vehicles, services, fuelLogs, visibleLimit: PAGE_SIZE });
    } catch (err) {
      this.setState({
        status: 'error',
        errorMessage: err?.message || 'No se pudo cargar el historial.'
      });
    }
  }

  getVehicleAlias(vehicleId) {
    const v = this.state.vehicles.find((item) => item.id === vehicleId);
    return v ? v.alias : `Vehículo #${vehicleId}`;
  }

  buildUnifiedTimeline() {
    const { services, fuelLogs, filters } = this.state;
    const term = filters.search.trim().toLowerCase();

    const serviceItems = services.map((s) => ({
      kind: 'service',
      id: s.id,
      vehicleId: s.vehicleId,
      date: s.date,
      createdAt: s.createdAt || s.date,
      odometer: s.odometer,
      status: s.status,
      isPending: s.status === 'pending',
      cost: s.status === 'pending' ? 0 : Number(s.totalCost || 0),
      title: `${s.type === 'repair' ? 'Reparación' : 'Mantenimiento'} · ${s.category}`,
      detailHref: `#service/${s.id}`,
      searchable: `${s.description || ''} ${s.workshop || ''} ${s.notes || ''} ${s.category || ''}`.toLowerCase()
    }));

    const fuelItems = fuelLogs.map((f) => ({
      kind: 'fuel',
      id: f.id,
      vehicleId: f.vehicleId,
      date: f.date,
      createdAt: f.createdAt || f.date,
      odometer: f.odometer,
      status: f.fullTank ? 'full' : 'partial',
      isPending: false,
      cost: Number(f.totalCost || 0),
      title: `Carga de combustible (${Number(f.liters).toFixed(2)} L)`,
      detailHref: '#fuel',
      searchable: `${f.station || ''} ${f.notes || ''}`.toLowerCase()
    }));

    return [...serviceItems, ...fuelItems]
      .filter((item) => {
        if (filters.vehicleId && String(item.vehicleId) !== String(filters.vehicleId)) return false;
        if (filters.recordType && item.kind !== filters.recordType) return false;
        if (filters.fromDate && String(item.date || '').slice(0, 10) < filters.fromDate) return false;
        if (filters.toDate && String(item.date || '').slice(0, 10) > filters.toDate) return false;
        if (term && !item.searchable.includes(term)) return false;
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
      <section aria-labelledby="history-heading">
        <div class="view-header">
          <h1 id="history-heading" class="view-title">Historial</h1>
        </div>
        <div id="history-filter-root"></div>
        <div id="history-totals-root"></div>
        <div id="history-list-root"></div>
      </section>
    `;
  }

  bindEvents() {
    const filterRoot = this.container.querySelector('#history-filter-root');
    const totalsRoot = this.container.querySelector('#history-totals-root');
    const listRoot = this.container.querySelector('#history-list-root');

    if (this.state.status === 'loading') {
      this.registerChild(new LoadingState(listRoot, { message: 'Cargando historial...' })).mount();
      return;
    }

    if (this.state.status === 'error') {
      this.registerChild(new ErrorState(listRoot, {
        title: 'Error al cargar historial',
        message: this.state.errorMessage,
        onRetry: () => this.loadData()
      })).mount();
      return;
    }

    const filterBar = this.registerChild(new FilterBar(filterRoot, {
      values: this.state.filters,
      fields: [
        { name: 'search', label: 'Buscar', type: 'search', placeholder: 'Descripción, taller, estación o notas' },
        {
          name: 'vehicleId',
          label: 'Vehículo',
          type: 'select',
          options: [
            { value: '', label: 'Todos' },
            ...this.state.vehicles.map((v) => ({ value: String(v.id), label: v.alias }))
          ]
        },
        {
          name: 'recordType',
          label: 'Tipo',
          type: 'select',
          options: [
            { value: '', label: 'Todos' },
            { value: 'service', label: 'Servicios' },
            { value: 'fuel', label: 'Combustible' }
          ]
        },
        { name: 'fromDate', label: 'Desde', type: 'date' },
        { name: 'toDate', label: 'Hasta', type: 'date' }
      ],
      onChange: (newFilters) => {
        this.state.filters = newFilters;
        this.state.visibleLimit = PAGE_SIZE;
        this.renderTotalsAndList(totalsRoot, listRoot);
      }
    }));
    filterBar.mount();

    this.renderTotalsAndList(totalsRoot, listRoot);
  }

  renderTotalsAndList(totalsRoot, listRoot) {
    const items = this.buildUnifiedTimeline();
    const fmt = this.props.formatter || {
      date: (d) => d || '—',
      distance: (k) => `${k ?? 0} km`,
      currency: (c) => `$${Number(c || 0).toFixed(2)}`
    };

    const servicesTotal = items
      .filter((i) => i.kind === 'service' && !i.isPending)
      .reduce((acc, i) => acc + i.cost, 0);

    const fuelTotal = items
      .filter((i) => i.kind === 'fuel')
      .reduce((acc, i) => acc + i.cost, 0);

    const grandTotal = servicesTotal + fuelTotal;

    totalsRoot.innerHTML = `
      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">Total del período</span>
          <span class="kpi-value num-mono">${escapeHtml(fmt.currency(grandTotal))}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Servicios completados</span>
          <span class="kpi-value num-mono">${escapeHtml(fmt.currency(servicesTotal))}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Combustible</span>
          <span class="kpi-value num-mono">${escapeHtml(fmt.currency(fuelTotal))}</span>
        </div>
      </div>
    `;

    if (items.length === 0) {
      this.registerChild(new EmptyState(listRoot, {
        title: 'Sin registros en el historial',
        description: 'No hay servicios ni cargas de combustible que coincidan con los filtros seleccionados.'
      })).mount();
      return;
    }

    const visibleItems = items.slice(0, this.state.visibleLimit);
    const hasMore = items.length > visibleItems.length;

    const rowsHtml = visibleItems.map((item) => {
      const isService = item.kind === 'service';
      const statusBadge = isService
        ? `<span class="badge ${item.isPending ? 'badge-pending' : 'badge-completed'}">${item.isPending ? 'Pendiente' : 'Completado'}</span>`
        : `<span class="badge badge-archived">${item.status === 'full' ? 'Tanque lleno' : 'Parcial'}</span>`;

      const costText = item.isPending ? '—' : fmt.currency(item.cost);

      return `
        <tr>
          <td data-label="Fecha">${escapeHtml(fmt.date(item.date))}</td>
          <td data-label="Registro">
            <span class="badge ${isService ? 'badge-service' : 'badge-fuel'}">
              ${isService ? 'Servicio' : 'Combustible'}
            </span>
          </td>
          <td data-label="Vehículo">${escapeHtml(this.getVehicleAlias(item.vehicleId))}</td>
          <td data-label="Detalle"><a href="${item.detailHref}">${escapeHtml(item.title)}</a></td>
          <td data-label="Odómetro" class="num-mono">${escapeHtml(fmt.distance(item.odometer))}</td>
          <td data-label="Estado">${statusBadge}</td>
          <td data-label="Costo" class="num-mono">${escapeHtml(costText)}</td>
        </tr>
      `;
    }).join('');

    listRoot.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Registro</th>
            <th>Vehículo</th>
            <th>Detalle</th>
            <th>Odómetro</th>
            <th>Estado</th>
            <th>Costo</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${hasMore ? `
        <div style="margin-top:1rem; text-align:center;">
          <button type="button" class="btn btn-secondary" data-load-more>
            Cargar más (${visibleItems.length} de ${items.length})
          </button>
        </div>
      ` : ''}
    `;

    const loadMoreBtn = listRoot.querySelector('[data-load-more]');
    if (loadMoreBtn) {
      this.listen(loadMoreBtn, 'click', () => {
        this.state.visibleLimit += PAGE_SIZE;
        this.renderTotalsAndList(totalsRoot, listRoot);
      });
    }
  }
}