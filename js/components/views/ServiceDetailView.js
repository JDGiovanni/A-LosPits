import { BaseView } from './BaseView.js';
import { LoadingState } from '../common/LoadingState.js';
import { ErrorState } from '../common/ErrorState.js';
import { EmptyState } from '../common/EmptyState.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class ServiceDetailView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      status: 'loading',
      service: null,
      vehicle: null,
      parts: []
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
      const data = this.props.serviceService?.getDetailById
        ? await this.props.serviceService.getDetailById(id)
        : null;
      if (!data || !data.service) {
        this.setState({ status: 'not_found' });
        return;
      }
      this.setState({
        status: 'ready',
        service: data.service,
        vehicle: data.vehicle || null,
        parts: data.parts || []
      });
    } catch (_) {
      this.setState({ status: 'error' });
    }
  }

  render() {
    if (this.state.status !== 'ready') {
      return `<div id="service-detail-state"></div>`;
    }

    const { service: s, vehicle: v, parts } = this.state;
    const fmt = this.props.formatter || {
      date: (d) => d || '—',
      distance: (k) => `${k ?? 0} km`,
      currency: (c) => `$${Number(c || 0).toFixed(2)}`
    };
    const isPending = s.status === 'pending';

    const tasksRows = (s.tasks || []).length
      ? s.tasks.map((t) => `
          <tr>
            <td data-label="Tarea">${escapeHtml(t.name)}</td>
            <td data-label="Notas">${escapeHtml(t.notes || '—')}</td>
            <td data-label="Costo" class="num-mono">${escapeHtml(fmt.currency(t.cost ?? 0))}</td>
          </tr>
        `).join('')
      : `<tr><td colspan="3">Sin tareas registradas.</td></tr>`;

    const partsRows = parts.map((p) => `
      <tr>
        <td data-label="Repuesto"><a href="#part/${p.id}">${escapeHtml(p.name)}</a></td>
        <td data-label="Cantidad" class="num-mono">${p.quantity}</td>
        <td data-label="Costo" class="num-mono">${escapeHtml(fmt.currency(p.totalCost ?? 0))}</td>
        <td data-label="Acción">
          <button type="button" class="btn btn-secondary btn-sm" data-unassign-part="${p.id}">Desasociar</button>
        </td>
      </tr>
    `).join('');

    return `
      <section aria-labelledby="service-detail-heading">
        <div class="view-header">
          <div class="view-title-group">
            <a href="#services" class="btn btn-secondary btn-sm">← Volver</a>
            <h1 id="service-detail-heading" class="view-title">
              ${s.type === 'repair' ? 'Reparación' : 'Mantenimiento'} · ${escapeHtml(s.category)}
            </h1>
            <span class="badge ${isPending ? 'badge-pending' : 'badge-completed'}">
              ${isPending ? 'Pendiente' : 'Completado'}
            </span>
          </div>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-toggle-status>
              ${isPending ? 'Marcar completado' : 'Marcar pendiente'}
            </button>
            <button type="button" class="btn btn-primary btn-sm" data-open-part-modal>+ Registrar repuesto</button>
            <button type="button" class="btn btn-danger btn-sm" data-delete-service>Eliminar</button>
          </div>
        </div>

        <div class="card" style="margin-bottom:1.25rem;">
          <p><strong>Vehículo:</strong> ${escapeHtml(v ? v.alias : `#${s.vehicleId}`)} · <strong>Fecha:</strong> ${escapeHtml(fmt.date(s.date))} · <strong>Odómetro:</strong> <span class="num-mono">${escapeHtml(fmt.distance(s.odometer))}</span></p>
          ${s.workshop ? `<p style="margin-top:0.35rem;"><strong>Taller:</strong> ${escapeHtml(s.workshop)}</p>` : ''}
          ${s.description ? `<p style="margin-top:0.35rem;"><strong>Descripción:</strong> ${escapeHtml(s.description)}</p>` : ''}
          ${s.notes ? `<p class="field-hint" style="margin-top:0.35rem;">${escapeHtml(s.notes)}</p>` : ''}
          <p style="margin-top:0.75rem; font-size:1.05rem;">
            <strong>Costo total:</strong> <span class="num-mono">${escapeHtml(isPending ? '— (Pendiente)' : fmt.currency(s.totalCost ?? 0))}</span>
          </p>
        </div>

        <h2 style="font-size:1.1rem; margin-bottom:0.5rem;">Tareas realizadas</h2>
        <table class="data-table" style="margin-bottom:1.5rem;">
          <thead>
            <tr>
              <th>Tarea</th>
              <th>Notas</th>
              <th>Costo</th>
            </tr>
          </thead>
          <tbody>${tasksRows}</tbody>
        </table>

        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <h2 style="font-size:1.1rem;">Repuestos asociados</h2>
          <button type="button" class="btn btn-secondary btn-sm" data-open-part-modal>Registrar repuesto</button>
        </div>
        <div id="service-parts-container">
          ${parts.length ? `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Repuesto</th>
                  <th>Cantidad</th>
                  <th>Costo</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>${partsRows}</tbody>
            </table>
          ` : ''}
        </div>
      </section>
    `;
  }

  bindEvents() {
    const stateRoot = this.container.querySelector('#service-detail-state');
    if (stateRoot) {
      if (this.state.status === 'loading') {
        this.registerChild(new LoadingState(stateRoot, { message: 'Cargando servicio...' })).mount();
      } else if (this.state.status === 'not_found') {
        this.registerChild(new ErrorState(stateRoot, {
          title: 'Servicio no encontrado',
          message: 'El servicio solicitado no existe.',
          showHomeLink: true
        })).mount();
      } else {
        this.registerChild(new ErrorState(stateRoot, {
          title: 'Error al cargar servicio',
          message: 'No se pudo obtener el detalle del servicio.',
          onRetry: () => this.loadDetail()
        })).mount();
      }
      return;
    }

    const partsContainer = this.container.querySelector('#service-parts-container');
    if (partsContainer && this.state.parts.length === 0) {
      const emptyParts = this.registerChild(new EmptyState(partsContainer, {
        title: 'Este servicio no tiene repuestos asociados',
        description: 'Puedes registrar un repuesto nuevo y asociarlo directamente a este servicio.',
        actionLabel: 'Registrar repuesto',
        onAction: () => {
          if (typeof this.props.onRegisterPartForService === 'function') {
            this.props.onRegisterPartForService(this.state.service, () => this.loadDetail());
          }
        }
      }));
      emptyParts.mount();
    }

    this.container.querySelectorAll('[data-open-part-modal]').forEach((btn) => {
      this.listen(btn, 'click', () => {
        if (typeof this.props.onRegisterPartForService === 'function') {
          this.props.onRegisterPartForService(this.state.service, () => this.loadDetail());
        }
      });
    });

    this.container.querySelectorAll('[data-unassign-part]').forEach((btn) => {
      this.listen(btn, 'click', async () => {
        const partId = Number(btn.dataset.unassignPart);
        const ok = await window.ALosPitsApp?.confirmDialog.confirm({
          title: 'Desasociar repuesto',
          message: 'El repuesto volverá a quedar pendiente y su importe se descontará del servicio.',
          confirmText: 'Desasociar',
          danger: false
        });
        if (!ok) return;
        await this.props.serviceService?.unassignPart?.(this.state.service.id, partId);
        await this.loadDetail();
      });
    });

    const toggleBtn = this.container.querySelector('[data-toggle-status]');
    if (toggleBtn) {
      this.listen(toggleBtn, 'click', async () => {
        const nextStatus = this.state.service.status === 'pending' ? 'completed' : 'pending';
        await this.props.serviceService?.changeStatus?.(this.state.service.id, nextStatus);
        window.ALosPitsApp?.toast.show({
          message: nextStatus === 'completed' ? 'Servicio marcado como completado.' : 'Servicio marcado como pendiente.',
          type: 'success'
        });
        await this.loadDetail();
      });
    }

    const delBtn = this.container.querySelector('[data-delete-service]');
    if (delBtn) {
      this.listen(delBtn, 'click', async () => {
        const ok = await window.ALosPitsApp?.confirmDialog.confirm({
          title: 'Eliminar servicio',
          message: 'Se eliminará este servicio. Los repuestos asociados no se borran y volverán a quedar pendientes.',
          confirmText: 'Eliminar servicio',
          danger: true
        });
        if (!ok) return;
        await this.props.serviceService?.delete?.(this.state.service.id);
        window.ALosPitsApp?.toast.show({ message: 'Servicio eliminado.', type: 'success' });
        window.location.hash = '#services';
      });
    }
  }
}