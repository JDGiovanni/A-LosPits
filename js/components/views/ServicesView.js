import { BaseView } from './BaseView.js';
import { LoadingState } from '../common/LoadingState.js';
import { EmptyState } from '../common/EmptyState.js';
import { ErrorState } from '../common/ErrorState.js';
import { FilterBar } from '../common/FilterBar.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class ServicesView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      status: 'loading',
      errorMessage: '',
      vehicles: [],
      services: [],
      filters: {
        search: '',
        vehicleId: '',
        type: '',
        category: '',
        status: '',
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
      const [vehicles, services] = await Promise.all([
        this.props.vehicleService?.getAll ? this.props.vehicleService.getAll() : [],
        this.props.serviceService?.getAll ? this.props.serviceService.getAll() : []
      ]);
      this.setState({ status: 'ready', vehicles, services });
    } catch (err) {
      this.setState({
        status: 'error',
        errorMessage: err?.message || 'No se pudieron cargar los servicios.'
      });
    }
  }

  getVehicleAlias(vehicleId) {
    const found = this.state.vehicles.find((v) => v.id === vehicleId);
    return found ? found.alias : `Vehículo #${vehicleId}`;
  }

  getFilteredServices() {
    const { services, filters } = this.state;
    const term = filters.search.trim().toLowerCase();

    return services
      .filter((s) => {
        if (filters.vehicleId && String(s.vehicleId) !== String(filters.vehicleId)) return false;
        if (filters.type && s.type !== filters.type) return false;
        if (filters.category && s.category !== filters.category) return false;
        if (filters.status && s.status !== filters.status) return false;

        if (filters.fromDate) {
          const day = String(s.date || '').slice(0, 10);
          if (day < filters.fromDate) return false;
        }
        if (filters.toDate) {
          const day = String(s.date || '').slice(0, 10);
          if (day > filters.toDate) return false;
        }

        if (term) {
          const text = `${s.description || ''} ${s.workshop || ''} ${s.notes || ''}`.toLowerCase();
          if (!text.includes(term)) return false;
        }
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
      <section aria-labelledby="services-heading">
        <div class="view-header">
          <h1 id="services-heading" class="view-title">Servicios</h1>
          <a href="#service/new" class="btn btn-primary">+ Registrar servicio</a>
        </div>
        <div id="services-filter-root"></div>
        <div id="services-list-root"></div>
      </section>
    `;
  }

  bindEvents() {
    const filterRoot = this.container.querySelector('#services-filter-root');
    const listRoot = this.container.querySelector('#services-list-root');

    if (this.state.status === 'loading') {
      const loader = this.registerChild(new LoadingState(listRoot, { message: 'Cargando servicios...' }));
      loader.mount();
      return;
    }

    if (this.state.status === 'error') {
      const err = this.registerChild(new ErrorState(listRoot, {
        title: 'Error al cargar servicios',
        message: this.state.errorMessage,
        onRetry: () => this.loadData()
      }));
      err.mount();
      return;
    }

    const categories = this.props.catalog?.serviceCategories || [
      'Motor', 'Frenos', 'Neumáticos', 'Fluidos', 'Eléctrico', 'Suspensión', 'Transmisión', 'General'
    ];

    const filterBar = this.registerChild(new FilterBar(filterRoot, {
      values: this.state.filters,
      fields: [
        { name: 'search', label: 'Buscar', type: 'search', placeholder: 'Descripción, taller o notas' },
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
          name: 'type',
          label: 'Tipo',
          type: 'select',
          options: [
            { value: '', label: 'Todos' },
            { value: 'maintenance', label: 'Mantenimiento' },
            { value: 'repair', label: 'Reparación' }
          ]
        },
        {
          name: 'category',
          label: 'Categoría',
          type: 'select',
          options: [{ value: '', label: 'Todas' }, ...categories.map((c) => ({ value: c, label: c }))]
        },
        {
          name: 'status',
          label: 'Estado',
          type: 'select',
          options: [
            { value: '', label: 'Todos' },
            { value: 'completed', label: 'Completado' },
            { value: 'pending', label: 'Pendiente' }
          ]
        },
        { name: 'fromDate', label: 'Desde', type: 'date' },
        { name: 'toDate', label: 'Hasta', type: 'date' }
      ],
      onChange: (newFilters) => {
        this.state.filters = newFilters;
        this.renderList(listRoot);
      }
    }));
    filterBar.mount();

    this.renderList(listRoot);
  }

  renderList(listRoot) {
    const items = this.getFilteredServices();
    const fmt = this.props.formatter || {
      date: (d) => d || '—',
      distance: (k) => `${k ?? 0} km`,
      currency: (c) => `$${Number(c || 0).toFixed(2)}`
    };

    if (items.length === 0) {
      const empty = this.registerChild(new EmptyState(listRoot, {
        title: 'No hay servicios registrados',
        description: 'Registra un mantenimiento o reparación para llevar el control de tu vehículo.',
        actionLabel: 'Registrar servicio',
        onAction: () => {
          window.location.hash = '#service/new';
        }
      }));
      empty.mount();
      return;
    }

    const rowsHtml = items.map((s) => {
      const isPending = s.status === 'pending';
      const typeLabel = s.type === 'repair' ? 'Reparación' : 'Mantenimiento';
      const costDisplay = isPending ? '—' : fmt.currency(s.totalCost ?? 0);
      const titleText = s.description || s.tasks?.[0]?.name || s.category;

      return `
        <tr>
          <td data-label="Fecha">${escapeHtml(fmt.date(s.date))}</td>
          <td data-label="Vehículo">${escapeHtml(this.getVehicleAlias(s.vehicleId))}</td>
          <td data-label="Tipo">${escapeHtml(typeLabel)}</td>
          <td data-label="Categoría">${escapeHtml(s.category)}</td>
          <td data-label="Detalle">${escapeHtml(titleText)}</td>
          <td data-label="Odómetro" class="num-mono">${escapeHtml(fmt.distance(s.odometer))}</td>
          <td data-label="Estado">
            <span class="badge ${isPending ? 'badge-pending' : 'badge-completed'}">
              ${isPending ? 'Pendiente' : 'Completado'}
            </span>
          </td>
          <td data-label="Costo" class="num-mono">${escapeHtml(costDisplay)}</td>
          <td data-label="Acción">
            <a href="#service/${s.id}" class="btn btn-secondary btn-sm">Ver detalle</a>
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
            <th>Tipo</th>
            <th>Categoría</th>
            <th>Detalle</th>
            <th>Odómetro</th>
            <th>Estado</th>
            <th>Costo</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }
}