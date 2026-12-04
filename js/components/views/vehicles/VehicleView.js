import { BaseView } from '../BaseView.js';
import { LoadingState } from '../../common/LoadingState.js';
import { EmptyState } from '../../common/EmptyState.js';
import { ErrorState } from '../../common/ErrorState.js';
import { FilterBar } from '../../common/FilterBar.js';
import { VehicleCard } from '../../common/VehicleCard.js';
import { VehicleFormModal } from './VehicleFormModal.js';

export class VehiclesView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      status: 'loading', // loading | ready | error
      errorMessage: '',
      vehicles: [],
      filters: { search: '', type: '', fuelType: '', status: 'active' }
    };
  }

  async mount() {
    await super.mount();
    await this.loadVehicles();
  }

  async loadVehicles() {
    this.setState({ status: 'loading' });
    try {
      const vehicles = await this.props.vehicleService.getAll();
      this.setState({ status: 'ready', vehicles });
    } catch (err) {
      this.setState({
        status: 'error',
        errorMessage: err?.message || 'No se pudieron cargar los vehículos.'
      });
    }
  }

  getFilteredVehicles() {
    const { vehicles, filters } = this.state;
    const term = filters.search.trim().toLowerCase();

    return vehicles.filter((v) => {
      if (filters.status === 'active' && v.active === false) return false;
      if (filters.status === 'archived' && v.active !== false) return false;
      if (filters.type && v.type !== filters.type) return false;
      if (filters.fuelType && v.fuelType !== filters.fuelType) return false;

      if (term) {
        const haystack = `${v.alias} ${v.brand} ${v.model} ${v.plate || ''}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }

  render() {
    return `
      <section aria-labelledby="vehicles-heading">
        <div class="view-header">
          <h1 id="vehicles-heading" class="view-title">Vehículos</h1>
          <button type="button" class="btn btn-primary" data-new-vehicle>+ Agregar vehículo</button>
        </div>
        <div id="vehicles-filter-root"></div>
        <div id="vehicles-list-root"></div>
      </section>
    `;
  }

  bindEvents() {
    const newBtn = this.container.querySelector('[data-new-vehicle]');
    if (newBtn) {
      this.listen(newBtn, 'click', () => this.openFormModal(null));
    }

    const filterRoot = this.container.querySelector('#vehicles-filter-root');
    const listRoot = this.container.querySelector('#vehicles-list-root');

    if (this.state.status === 'loading') {
      const loader = this.registerChild(new LoadingState(listRoot, { message: 'Cargando vehículos...' }));
      loader.mount();
      return;
    }

    if (this.state.status === 'error') {
      const errorView = this.registerChild(new ErrorState(listRoot, {
        title: 'Error al cargar vehículos',
        message: this.state.errorMessage,
        onRetry: () => this.loadVehicles()
      }));
      errorView.mount();
      return;
    }

    const { catalog } = this.props;
    const filterBar = this.registerChild(new FilterBar(filterRoot, {
      values: this.state.filters,
      fields: [
        { name: 'search', label: 'Buscar', type: 'search', placeholder: 'Alias, marca, modelo o placa' },
        {
          name: 'type',
          label: 'Tipo',
          type: 'select',
          options: [{ value: '', label: 'Todos' }, ...catalog.types.map((t) => ({ value: t, label: t }))]
        },
        {
          name: 'fuelType',
          label: 'Combustible',
          type: 'select',
          options: [{ value: '', label: 'Todos' }, ...catalog.fuelTypes.map((f) => ({ value: f, label: f }))]
        },
        {
          name: 'status',
          label: 'Estado',
          type: 'select',
          defaultValue: 'active',
          options: [
            { value: 'active', label: 'Activos' },
            { value: 'archived', label: 'Archivados' },
            { value: 'all', label: 'Todos' }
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
    const filtered = this.getFilteredVehicles();

    if (this.state.vehicles.length === 0) {
      const empty = this.registerChild(new EmptyState(listRoot, {
        title: 'Aún no tienes vehículos registrados',
        description: 'Agrega tu primer vehículo para comenzar a registrar servicios y cargas de combustible.',
        actionLabel: 'Agregar vehículo',
        onAction: () => this.openFormModal(null)
      }));
      empty.mount();
      return;
    }

    if (filtered.length === 0) {
      const emptyFilter = this.registerChild(new EmptyState(listRoot, {
        title: 'Sin coincidencias',
        description: 'Ningún vehículo coincide con los filtros aplicados.'
      }));
      emptyFilter.mount();
      return;
    }

    listRoot.innerHTML = `<div class="cards-grid"></div>`;
    const grid = listRoot.querySelector('.cards-grid');

    filtered.forEach((vehicle) => {
      const slot = document.createElement('div');
      grid.appendChild(slot);

      const card = this.registerChild(new VehicleCard(slot, {
        vehicle,
        odometerText: this.props.formatter.distance(vehicle.currentOdometer),
        onEdit: (v) => this.openFormModal(v),
        onToggleArchive: (v) => this.handleToggleArchive(v),
        onDelete: (v) => this.handleDelete(v)
      }));
      card.mount();
    });
  }

  openFormModal(vehicle) {
    const modalRoot = document.getElementById('modal-root');
    const activePlates = this.state.vehicles
      .filter((item) => item.active !== false && item.plate && (!vehicle || item.id !== vehicle.id))
      .map((item) => item.plate.toUpperCase());

    const formModal = new VehicleFormModal(modalRoot, {
      vehicle,
      catalog: this.props.catalog,
      existingActivePlates: activePlates,
      onSave: async (data) => {
        try {
          if (vehicle) {
            await this.props.vehicleService.update(vehicle.id, data);
            window.ALosPitsApp?.toast.show({ message: 'Vehículo actualizado.', type: 'success' });
          } else {
            await this.props.vehicleService.create(data);
            window.ALosPitsApp?.toast.show({ message: 'Vehículo registrado.', type: 'success' });
          }
          await this.loadVehicles();
        } catch (err) {
          window.ALosPitsApp?.toast.show({ message: err?.message || 'Error al guardar.', type: 'error' });
          throw err;
        }
      }
    });
    formModal.open();
  }

  async handleToggleArchive(vehicle) {
    const nextActive = vehicle.active === false;
    await this.props.vehicleService.update(vehicle.id, { active: nextActive });
    window.ALosPitsApp?.toast.show({
      message: nextActive ? 'Vehículo reactivado.' : 'Vehículo archivado.',
      type: 'info'
    });
    await this.loadVehicles();
  }

  async handleDelete(vehicle) {
    const impact = await this.props.vehicleService.getCascadeImpact(vehicle.id);
    const confirmed = await window.ALosPitsApp?.confirmDialog.confirm({
      title: `Eliminar "${vehicle.alias}"`,
      message: 'Esta acción eliminará el vehículo y todo su historial de forma permanente.',
      detail: `Se eliminarán: ${impact.servicesCount} servicio(s), ${impact.partsCount} repuesto(s) y ${impact.fuelLogsCount} carga(s) de combustible.`,
      confirmText: 'Eliminar todo',
      danger: true
    });

    if (!confirmed) return;

    await this.props.vehicleService.deleteCascade(vehicle.id);
    window.ALosPitsApp?.toast.show({ message: 'Vehículo e historial eliminados.', type: 'success' });
    await this.loadVehicles();
  }
}