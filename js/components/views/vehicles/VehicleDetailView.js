import { BaseView } from '../BaseView.js';
import { LoadingState } from '../../common/LoadingState.js';
import { ErrorState } from '../../common/ErrorState.js';
import { escapeHtml } from '../../../utils/sanitize.js';

export class VehicleDetailView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      status: 'loading',
      vehicle: null,
      summary: null,
      recentRecords: []
    };
  }

  async mount() {
    await super.mount();
    await this.loadDetail();
  }

  async loadDetail() {
    this.setState({ status: 'loading' });
    const id = Number(this.props.params?.id);

    if (!Number.isInteger(id) || id <= 0) {
      this.setState({ status: 'not_found' });
      return;
    }

    try {
      const detail = await this.props.vehicleService.getDetailById(id);
      if (!detail || !detail.vehicle) {
        this.setState({ status: 'not_found' });
        return;
      }
      this.setState({
        status: 'ready',
        vehicle: detail.vehicle,
        summary: detail.summary,
        recentRecords: detail.recentRecords
      });
    } catch (_) {
      this.setState({ status: 'error' });
    }
  }

  render() {
    if (this.state.status !== 'ready') {
      return `<div id="vehicle-detail-state"></div>`;
    }

    const { vehicle: v, summary: s, recentRecords } = this.state;
    const { formatter } = this.props;
    const isArchived = v.active === false;

    const rowsHtml = recentRecords.length
      ? recentRecords.map((item) => `
          <tr>
            <td data-label="Fecha">${escapeHtml(formatter.date(item.date))}</td>
            <td data-label="Tipo">
              <span class="badge ${item.kind === 'service' ? 'badge-service' : 'badge-fuel'}">
                ${item.kind === 'service' ? 'Servicio' : 'Combustible'}
              </span>
            </td>
            <td data-label="Detalle">${escapeHtml(item.label)}</td>
            <td data-label="Odómetro" class="num-mono">${escapeHtml(formatter.distance(item.odometer))}</td>
            <td data-label="Costo" class="num-mono">${escapeHtml(formatter.currency(item.cost))}</td>
          </tr>
        `).join('')
      : `<tr><td colspan="5">Este vehículo aún no tiene servicios ni cargas registradas.</td></tr>`;

    return `
      <section aria-labelledby="vehicle-detail-title">
        <div class="view-header">
          <div class="view-title-group">
            <a href="#vehicles" class="btn btn-secondary btn-sm">← Volver</a>
            <h1 id="vehicle-detail-title" class="view-title">${escapeHtml(v.alias)}</h1>
            <span class="badge ${isArchived ? 'badge-archived' : 'badge-completed'}">
              ${isArchived ? 'Archivado' : 'Activo'}
            </span>
          </div>
          ${!isArchived ? `
            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              <a href="#service/new?vehicleId=${v.id}" class="btn btn-primary btn-sm">+ Registrar servicio</a>
              <a href="#fuel?vehicleId=${v.id}" class="btn btn-secondary btn-sm">+ Registrar carga</a>
            </div>
          ` : ''}
        </div>

        <div class="card" style="margin-bottom:1.5rem;">
          <p><strong>Vehículo:</strong> ${escapeHtml(`${v.brand} ${v.model} (${v.year})`)} · <strong>Tipo:</strong> ${escapeHtml(v.type)} · <strong>Combustible:</strong> ${escapeHtml(v.fuelType)}</p>
          <p style="margin-top:0.35rem;"><strong>Placa:</strong> ${escapeHtml(v.plate || 'Sin placa')} · <strong>Odómetro actual:</strong> <span class="num-mono">${escapeHtml(formatter.distance(v.currentOdometer))}</span></p>
          ${v.notes ? `<p class="field-hint" style="margin-top:0.5rem;">${escapeHtml(v.notes)}</p>` : ''}
        </div>

        <div class="kpi-grid">
          <div class="card kpi-card">
            <span class="kpi-label">Gasto total acumulado</span>
            <span class="kpi-value num-mono">${escapeHtml(formatter.currency(s.totalSpent))}</span>
          </div>
          <div class="card kpi-card">
            <span class="kpi-label">Servicios completados</span>
            <span class="kpi-value num-mono">${escapeHtml(formatter.currency(s.servicesSpent))}</span>
          </div>
          <div class="card kpi-card">
            <span class="kpi-label">Combustible</span>
            <span class="kpi-value num-mono">${escapeHtml(formatter.currency(s.fuelSpent))}</span>
          </div>
          <div class="card kpi-card">
            <span class="kpi-label">Registros totales</span>
            <span class="kpi-value num-mono">${s.totalCount}</span>
          </div>
        </div>

        <h2 style="font-size:1.15rem; margin-bottom:0.75rem;">Historial reciente del vehículo</h2>
        <table class="data-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Detalle</th>
              <th>Odómetro</th>
              <th>Costo</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </section>
    `;
  }

  bindEvents() {
    const stateRoot = this.container.querySelector('#vehicle-detail-state');
    if (!stateRoot) return;

    if (this.state.status === 'loading') {
      const loader = this.registerChild(new LoadingState(stateRoot, { message: 'Cargando ficha del vehículo...' }));
      loader.mount();
    } else if (this.state.status === 'not_found') {
      const notFound = this.registerChild(new ErrorState(stateRoot, {
        title: 'Vehículo no encontrado',
        message: 'El vehículo solicitado no existe o fue eliminado.',
        showHomeLink: true
      }));
      notFound.mount();
    } else if (this.state.status === 'error') {
      const err = this.registerChild(new ErrorState(stateRoot, {
        title: 'Error al cargar ficha',
        message: 'No se pudo consultar la información del vehículo.',
        onRetry: () => this.loadDetail()
      }));
      err.mount();
    }
  }
}