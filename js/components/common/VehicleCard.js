import { BaseComponent } from '../BaseComponent.js';
import { escapeHtml } from '../../utils/sanitize.js';

const VEHICLE_IMAGES = {
  'Sedán': 'sedan.svg',
  Hatchback: 'hatchback.svg',
  SUV: 'suv.svg',
  Pickup: 'pickup.svg',
  'Coupé': 'coupe.svg',
  Furgoneta: 'van.svg',
  Motocicleta: 'motorcycle.svg'
};

export class VehicleCard extends BaseComponent {
  render() {
    const v = this.props.vehicle;
    const odometerText = this.props.odometerText || `${v.currentOdometer} km`;
    const isArchived = v.active === false;
    const typeImage = VEHICLE_IMAGES[v.type] || 'default.svg';
    const imgSrc = escapeHtml(v.image || `./assets/vehicles/${typeImage}`);
    const alias = escapeHtml(v.alias);
    const makeModel = escapeHtml(`${v.brand} / ${v.model} (${v.year})`);
    const plate = v.plate ? escapeHtml(v.plate) : 'Sin placa';

    return `
      <article class="card vehicle-card ${isArchived ? 'is-archived' : ''}" data-vehicle-id="${v.id}">
        <div>
          <div class="vehicle-card-media">
            <img src="${imgSrc}" alt="${alias} - ${escapeHtml(v.type)}" loading="lazy" />
          </div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem; margin-top:0.85rem;">
            <div>
              <h3 style="font-size:1.1rem;">${alias}</h3>
              <p class="field-hint">${makeModel}</p>
            </div>
            <span class="badge ${isArchived ? 'badge-archived' : 'badge-completed'}">
              ${isArchived ? 'Archivado' : 'Activo'}
            </span>
          </div>
          <p style="margin-top:0.65rem; font-size:0.9rem;">
            <strong>Odómetro:</strong> <span class="num-mono">${escapeHtml(odometerText)}</span>
          </p>
          <p class="field-hint">
            ${escapeHtml(v.type)} · ${escapeHtml(v.fuelType)} · ${plate}
          </p>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.5rem; padding-top:0.75rem; border-top:1px solid var(--border-subtle);">
          <a href="#vehicle/${v.id}" class="btn btn-primary btn-sm">Ver ficha</a>
          ${typeof this.props.onEdit === 'function' ? `<button type="button" class="btn btn-secondary btn-sm" data-action="edit">Editar</button>` : ''}
          ${typeof this.props.onToggleArchive === 'function' ? `
            <button type="button" class="btn btn-secondary btn-sm" data-action="archive">
              ${isArchived ? 'Reactivar' : 'Archivar'}
            </button>
          ` : ''}
          ${typeof this.props.onDelete === 'function' ? `<button type="button" class="btn btn-danger btn-sm" data-action="delete">Eliminar</button>` : ''}
        </div>
      </article>
    `;
  }

  bindEvents() {
    const v = this.props.vehicle;
    const editBtn = this.container.querySelector('[data-action="edit"]');
    const archiveBtn = this.container.querySelector('[data-action="archive"]');
    const deleteBtn = this.container.querySelector('[data-action="delete"]');

    if (editBtn) this.listen(editBtn, 'click', () => this.props.onEdit(v));
    if (archiveBtn) this.listen(archiveBtn, 'click', () => this.props.onToggleArchive(v));
    if (deleteBtn) this.listen(deleteBtn, 'click', () => this.props.onDelete(v));
  }
}