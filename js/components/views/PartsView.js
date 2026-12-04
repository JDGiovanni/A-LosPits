import { BaseView } from './BaseView.js';
import { LoadingState } from '../common/LoadingState.js';
import { EmptyState } from '../common/EmptyState.js';
import { ErrorState } from '../common/ErrorState.js';
import { FilterBar } from '../common/FilterBar.js';
import { escapeHtml } from '../../utils/sanitize.js';
import {
  buildPartAssociationIndex,
  filterParts,
  getPartStatus,
  getPendingParts
} from '../../domain/partDomain.js';

export class PartsView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      status: 'loading',
      vehicles: [],
      parts: [],
      associationIndex: new Map(),
      filters: { search: '', vehicleId: '', category: '', status: '' }
    };
  }

  async mount() {
    await super.mount();
    await this.loadData();
  }

  async loadData() {
    this.setState({ status: 'loading' });
    try {
      const [vehicles, parts, services] = await Promise.all([
        this.props.vehicleService?.getAll ? this.props.vehicleService.getAll() : [],
        this.props.partService?.getAll ? this.props.partService.getAll() : [],
        this.props.serviceService?.getAll ? this.props.serviceService.getAll() : []
      ]);

      const associationIndex = buildPartAssociationIndex(services);
      this.setState({ status: 'ready', vehicles, parts, associationIndex });
    } catch (_) {
      this.setState({ status: 'error' });
    }
  }

  getFilteredParts() {
    return filterParts(this.state.parts, this.state.associationIndex, this.state.filters);
  }

  render() {
    return `
      <section aria-labelledby="parts-heading">
        <div class="view-header">
          <h1 id="parts-heading" class="view-title">Repuestos</h1>
          <a href="#part/new" class="btn btn-primary">+ Registrar repuesto</a>
        </div>
        <div id="parts-pending-banner"></div>
        <div id="parts-filter-root"></div>
        <div id="parts-list-root"></div>
      </section>
    `;
  }

  bindEvents() {
    const bannerRoot = this.container.querySelector('#parts-pending-banner');
    const filterRoot = this.container.querySelector('#parts-filter-root');
    const listRoot = this.container.querySelector('#parts-list-root');

    if (this.state.status === 'loading') {
      this.registerChild(new LoadingState(listRoot, { message: 'Cargando repuestos...' })).mount();
      return;
    }

    if (this.state.status === 'error') {
      this.registerChild(new ErrorState(listRoot, {
        title: 'Error al cargar repuestos',
        message: 'No se pudieron obtener los repuestos.',
        onRetry: () => this.loadData()
      })).mount();
      return;
    }

    const fmt = this.props.formatter || { currency: (c) => `$${Number(c || 0).toFixed(2)}` };
    const pendingParts = getPendingParts(this.state.parts, this.state.associationIndex);
    const pendingTotal = pendingParts.reduce((acc, p) => acc + Number(p.totalCost ?? 0), 0);

    if (bannerRoot) {
      bannerRoot.innerHTML = `
        <div class="card" style="margin-bottom:1rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <span><strong>Repuestos pendientes (sin servicio):</strong> ${pendingParts.length}</span>
          <span class="num-mono"><strong>Monto pendiente:</strong> ${escapeHtml(fmt.currency(pendingTotal))}</span>
        </div>
      `;
    }

    const partCategories = this.props.catalog?.partCategories || ['Repuesto', 'Accesorio', 'Consumible', 'Herramienta'];

    const filterBar = this.registerChild(new FilterBar(filterRoot, {
      values: this.state.filters,
      fields: [
        { name: 'search', label: 'Buscar', type: 'search', placeholder: 'Nombre, marca, código o proveedor' },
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
          name: 'category',
          label: 'Categoría',
          type: 'select',
          options: [{ value: '', label: 'Todas' }, ...partCategories.map((c) => ({ value: c, label: c }))]
        },
        {
          name: 'status',
          label: 'Estado',
          type: 'select',
          options: [
            { value: '', label: 'Todos' },
            { value: 'pending', label: 'Pendiente' },
            { value: 'associated', label: 'Asociado' }
          ]
        }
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
    const items = this.getFilteredParts();
    const fmt = this.props.formatter || { currency: (c) => `$${Number(c || 0).toFixed(2)}` };

    if (this.state.parts.length === 0) {
      this.registerChild(new EmptyState(listRoot, {
        title: 'No hay repuestos registrados',
        description: 'Registra piezas, consumibles o herramientas para asociarlas a tus servicios.',
        actionLabel: 'Registrar repuesto',
        onAction: () => {
          window.location.hash = '#part/new';
        }
      })).mount();
      return;
    }

    if (items.length === 0) {
      this.registerChild(new EmptyState(listRoot, {
        title: 'Sin resultados',
        description: 'Ningún repuesto coincide con los filtros actuales.'
      })).mount();
      return;
    }

    const rowsHtml = items.map((p) => {
      const isAssociated = getPartStatus(p.id, this.state.associationIndex) === 'associated';
      const vehicle = this.state.vehicles.find((v) => v.id === p.vehicleId);
      return `
        <tr>
          <td data-label="Nombre"><a href="#part/${p.id}">${escapeHtml(p.name)}</a></td>
          <td data-label="Vehículo">${escapeHtml(vehicle ? vehicle.alias : 'General / Sin asignar')}</td>
          <td data-label="Categoría">${escapeHtml(p.category)}</td>
          <td data-label="Cantidad" class="num-mono">${p.quantity}</td>
          <td data-label="Costo total" class="num-mono">${escapeHtml(fmt.currency(p.totalCost ?? 0))}</td>
          <td data-label="Estado">
            <span class="badge ${isAssociated ? 'badge-completed' : 'badge-pending'}">
              ${isAssociated ? 'Asociado' : 'Pendiente'}
            </span>
          </td>
        </tr>
      `;
    }).join('');

    listRoot.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Vehículo</th>
            <th>Categoría</th>
            <th>Cantidad</th>
            <th>Costo total</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }
}