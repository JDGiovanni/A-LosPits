import { BaseView } from './BaseView.js';
import { LoadingState } from '../common/LoadingState.js';
import { ErrorState } from '../common/ErrorState.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class PartDetailView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      status: 'loading',
      part: null,
      vehicle: null,
      linkedService: null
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
      const data = this.props.partService?.getDetailById
        ? await this.props.partService.getDetailById(id)
        : null;
      if (!data || !data.part) {
        this.setState({ status: 'not_found' });
        return;
      }
      this.setState({
        status: 'ready',
        part: data.part,
        vehicle: data.vehicle || null,
        linkedService: data.linkedService || null
      });
    } catch (_) {
      this.setState({ status: 'error' });
    }
  }

  render() {
    if (this.state.status !== 'ready') {
      return `<div id="part-detail-state"></div>`;
    }

    const { part: p, vehicle: v, linkedService: srv } = this.state;
    const fmt = this.props.formatter || {
      date: (d) => d || '—',
      currency: (c) => `$${Number(c || 0).toFixed(2)}`
    };
    const isAssociated = Boolean(srv);

    return `
      <section aria-labelledby="part-detail-title">
        <div class="view-header">
          <div class="view-title-group">
            <a href="#parts" class="btn btn-secondary btn-sm">← Volver</a>
            <h1 id="part-detail-title" class="view-title">${escapeHtml(p.name)}</h1>
            <span class="badge ${isAssociated ? 'badge-completed' : 'badge-pending'}">
              ${isAssociated ? 'Asociado' : 'Pendiente'}
            </span>
          </div>
          <button type="button" class="btn btn-danger btn-sm" data-delete-part>Eliminar repuesto</button>
        </div>

        <div class="card">
          <p><strong>Categoría:</strong> ${escapeHtml(p.category)} · <strong>Fecha:</strong> ${escapeHtml(fmt.date(p.date))}</p>
          <p style="margin-top:0.35rem;"><strong>Vehículo:</strong> ${escapeHtml(v ? v.alias : 'Sin asignar')} · <strong>Marca / Parte:</strong> ${escapeHtml(p.partNumber || '—')} · <strong>Proveedor:</strong> ${escapeHtml(p.supplier || '—')}</p>
          <p style="margin-top:0.35rem;">
            <strong>Cantidad:</strong> <span class="num-mono">${p.quantity}</span> ·
            <strong>Unitario:</strong> <span class="num-mono">${escapeHtml(fmt.currency(p.unitCost ?? 0))}</span> ·
            <strong>Total:</strong> <span class="num-mono">${escapeHtml(fmt.currency(p.totalCost ?? 0))}</span>
          </p>
          <p style="margin-top:0.65rem;">
            <strong>Servicio asociado:</strong>
            ${srv ? `<a href="#service/${srv.id}">${escapeHtml(srv.category)} (${escapeHtml(fmt.date(srv.date))})</a>` : 'Ninguno (repuesto pendiente)'}
          </p>
          ${p.notes ? `<p class="field-hint" style="margin-top:0.5rem;">${escapeHtml(p.notes)}</p>` : ''}
        </div>
      </section>
    `;
  }

  bindEvents() {
    const stateRoot = this.container.querySelector('#part-detail-state');
    if (stateRoot) {
      if (this.state.status === 'loading') {
        this.registerChild(new LoadingState(stateRoot, { message: 'Cargando repuesto...' })).mount();
      } else if (this.state.status === 'not_found') {
        this.registerChild(new ErrorState(stateRoot, {
          title: 'Repuesto no encontrado',
          message: 'El repuesto solicitado no existe.',
          showHomeLink: true
        })).mount();
      } else {
        this.registerChild(new ErrorState(stateRoot, {
          title: 'Error al cargar repuesto',
          message: 'No se pudo obtener la información del repuesto.',
          onRetry: () => this.loadDetail()
        })).mount();
      }
      return;
    }

    const delBtn = this.container.querySelector('[data-delete-part]');
    if (delBtn) {
      this.listen(delBtn, 'click', async () => {
        const ok = await window.ALosPitsApp?.confirmDialog.confirm({
          title: `Eliminar "${this.state.part.name}"`,
          message: 'Si el repuesto está asociado a un servicio, se quitará su referencia de dicho servicio.',
          confirmText: 'Eliminar',
          danger: true
        });
        if (!ok) return;
        await this.props.partService?.delete?.(this.state.part.id);
        window.ALosPitsApp?.toast.show({ message: 'Repuesto eliminado.', type: 'success' });
        window.location.hash = '#parts';
      });
    }
  }
}