import { BaseView } from './BaseView.js';
import { Modal } from '../common/Modal.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class SettingsView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    this.state = {
      vehicles: [],
      storageInfo: 'Consultando almacenamiento...',
      isPersisted: false
    };
  }

  async mount() {
    await super.mount();
    await this.loadContext();
  }

  async loadContext() {
    const vehicles = this.props.vehicleService?.getAll
      ? await this.props.vehicleService.getAll()
      : [];

    let storageInfo = 'No disponible en este navegador';
    let isPersisted = false;

    if (navigator.storage?.estimate) {
      try {
        const { usage = 0, quota = 0 } = await navigator.storage.estimate();
        const usedMb = (usage / (1024 * 1024)).toFixed(2);
        const quotaMb = (quota / (1024 * 1024)).toFixed(0);
        storageInfo = `${usedMb} MB usados de ~${quotaMb} MB disponibles`;
      } catch (_) {
        storageInfo = 'No se pudo estimar el uso de almacenamiento';
      }
    }

    if (navigator.storage?.persisted) {
      try {
        isPersisted = await navigator.storage.persisted();
      } catch (_) {
        isPersisted = false;
      }
    }

    this.setState({ vehicles, storageInfo, isPersisted });
  }

  render() {
    const prefs = this.props.preferences?.getAll
      ? this.props.preferences.getAll()
      : {
          theme: document.documentElement.dataset.theme || 'light',
          distanceUnit: 'km',
          currency: 'USD',
          dateFormat: 'es-VE',
          defaultVehicleId: ''
        };

    const vehicleOptions = this.state.vehicles
      .filter((v) => v.active !== false)
      .map((v) => `<option value="${v.id}" ${String(prefs.defaultVehicleId) === String(v.id) ? 'selected' : ''}>${escapeHtml(v.alias)}</option>`)
      .join('');

    return `
      <section aria-labelledby="settings-heading">
        <div class="view-header">
          <h1 id="settings-heading" class="view-title">Ajustes</h1>
        </div>

        <form id="preferences-form" class="card" style="margin-bottom:1.5rem;">
          <h2 style="font-size:1.1rem; margin-bottom:1rem;">Preferencias de visualización</h2>
          <div class="form-grid">
            <div>
              <label for="pref-theme">Tema</label>
              <select id="pref-theme" name="theme">
                <option value="light" ${prefs.theme === 'light' ? 'selected' : ''}>Claro</option>
                <option value="dark" ${prefs.theme === 'dark' ? 'selected' : ''}>Oscuro</option>
              </select>
            </div>

            <div>
              <label for="pref-unit">Unidad de distancia</label>
              <select id="pref-unit" name="distanceUnit">
                <option value="km" ${prefs.distanceUnit === 'km' ? 'selected' : ''}>Kilómetros (km)</option>
                <option value="mi" ${prefs.distanceUnit === 'mi' ? 'selected' : ''}>Millas (mi)</option>
              </select>
              <span class="field-hint">Los datos siempre se guardan en km; solo cambia su presentación.</span>
            </div>

            <div>
              <label for="pref-currency">Moneda de presentación</label>
              <select id="pref-currency" name="currency">
                <option value="USD" ${prefs.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                <option value="VES" ${prefs.currency === 'VES' ? 'selected' : ''}>VES (Bs.)</option>
                <option value="EUR" ${prefs.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
              </select>
              <span class="field-hint">Cambiar la moneda no convierte importes históricos.</span>
            </div>

            <div>
              <label for="pref-date">Formato de fecha</label>
              <select id="pref-date" name="dateFormat">
                <option value="es-VE" ${prefs.dateFormat === 'es-VE' ? 'selected' : ''}>DD/MM/AAAA (Local)</option>
                <option value="en-US" ${prefs.dateFormat === 'en-US' ? 'selected' : ''}>MM/DD/AAAA</option>
                <option value="iso" ${prefs.dateFormat === 'iso' ? 'selected' : ''}>AAAA-MM-DD (ISO)</option>
              </select>
            </div>

            <div class="full-span">
              <label for="pref-default-vehicle">Vehículo seleccionado por defecto</label>
              <select id="pref-default-vehicle" name="defaultVehicleId">
                <option value="">Todos los vehículos</option>
                ${vehicleOptions}
              </select>
            </div>
          </div>

          <div style="margin-top:1rem; text-align:right;">
            <button type="submit" class="btn btn-primary">Guardar preferencias</button>
          </div>
        </form>

        <div class="card" style="margin-bottom:1.5rem;">
          <h2 style="font-size:1.1rem; margin-bottom:0.75rem;">Respaldo de datos (JSON)</h2>
          <p class="field-hint" style="margin-bottom:1rem;">
            Exporta todas tus entidades y preferencias en un archivo JSON o restaura un respaldo previo.
          </p>
          <div style="display:flex; gap:0.75rem; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn btn-primary" data-export-backup>Exportar respaldo JSON</button>
            <label class="btn btn-secondary" style="margin-bottom:0; cursor:pointer;">
              Importar respaldo JSON
              <input type="file" accept="application/json,.json" data-import-file class="sr-only" />
            </label>
            ${typeof this.props.onLoadSeedData === 'function' ? `
              <button type="button" class="btn btn-secondary" data-load-seed>Cargar datos de ejemplo</button>
            ` : ''}
          </div>
        </div>

        <div class="card" style="border-color:var(--border-color);">
          <h2 style="font-size:1.1rem; margin-bottom:0.5rem;">Almacenamiento y zona de peligro</h2>
          <p style="font-size:0.9rem;">
            <strong>Uso estimado:</strong> ${escapeHtml(this.state.storageInfo)} ·
            <strong>Persistencia:</strong> ${this.state.isPersisted ? 'Activa' : 'Estándar'}
          </p>
          <div style="display:flex; gap:0.75rem; flex-wrap:wrap; margin-top:1rem;">
            ${!this.state.isPersisted && navigator.storage?.persist ? `
              <button type="button" class="btn btn-secondary btn-sm" data-request-persist>Solicitar almacenamiento persistente</button>
            ` : ''}
            <button type="button" class="btn btn-danger btn-sm" data-wipe-all>Eliminar todos los datos</button>
          </div>
        </div>
      </section>
    `;
  }

  bindEvents() {
    const prefForm = this.container.querySelector('#preferences-form');
    if (prefForm) {
      this.listen(prefForm, 'submit', (e) => {
        e.preventDefault();
        const fd = new FormData(prefForm);
        const nextPrefs = {
          theme: String(fd.get('theme') || 'light'),
          distanceUnit: String(fd.get('distanceUnit') || 'km'),
          currency: String(fd.get('currency') || 'USD'),
          dateFormat: String(fd.get('dateFormat') || 'es-VE'),
          defaultVehicleId: String(fd.get('defaultVehicleId') || '')
        };

        document.documentElement.dataset.theme = nextPrefs.theme;
        this.props.preferences?.saveAll?.(nextPrefs);
        window.ALosPitsApp?.toast.show({ message: 'Preferencias guardadas.', type: 'success' });
      });
    }

    const exportBtn = this.container.querySelector('[data-export-backup]');
    if (exportBtn) {
      this.listen(exportBtn, 'click', async () => {
        try {
          if (typeof this.props.backupService?.exportJson === 'function') {
            await this.props.backupService.exportJson();
            window.ALosPitsApp?.toast.show({ message: 'Respaldo descargado.', type: 'success' });
          }
        } catch (err) {
          window.ALosPitsApp?.toast.show({ message: err?.message || 'Error al exportar respaldo.', type: 'error' });
        }
      });
    }

    const fileInput = this.container.querySelector('[data-import-file]');
    if (fileInput) {
      this.listen(fileInput, 'change', async (e) => {
        const file = e.target.files?.[0];
        fileInput.value = '';
        if (!file) return;

        try {
          const text = await file.text();
          const preview = await this.props.backupService?.validateAndPreview?.(text);
          if (!preview) return;

          const ok = await window.ALosPitsApp?.confirmDialog.confirm({
            title: 'Confirmar importación de respaldo',
            message: 'Esta acción reemplazará todos los datos actuales en IndexedDB.',
            detail: `Se importarán: ${preview.vehicles} vehículo(s), ${preview.services} servicio(s), ${preview.parts} repuesto(s) y${preview.fuelLogs} carga(s).`,
            confirmText: 'Reemplazar e importar',
            danger: true
          });

          if (!ok) return;

          const applyPrefs = await window.ALosPitsApp?.confirmDialog.confirm({
            title: 'Preferencias del respaldo',
            message: '¿Deseas aplicar también las preferencias visuales guardadas en este archivo?',
            confirmText: 'Sí, aplicar preferencias',
            danger: false
          });

          await this.props.backupService.importParsed(preview.parsed, { applyPreferences: applyPrefs });
          if (applyPrefs && preview.parsed.preferences.theme) {
            document.documentElement.dataset.theme = preview.parsed.preferences.theme;
          }
          window.ALosPitsApp?.toast.show({ message: 'Respaldo restaurado correctamente.', type: 'success' });
          await this.loadContext();
        } catch (err) {
          window.ALosPitsApp?.toast.show({
            message: err?.message || 'Archivo de respaldo inválido.',
            type: 'error',
            duration: 5000
          });
        }
      });
    }

    const seedBtn = this.container.querySelector('[data-load-seed]');
    if (seedBtn) {
      this.listen(seedBtn, 'click', async () => {
        try {
          const confirmed = await window.ALosPitsApp?.confirmDialog.confirm({
            title: 'Cargar datos de ejemplo',
            message: 'Esta acción reemplazará todos los datos actuales con vehículos, servicios, repuestos y cargas de ejemplo.',
            confirmText: 'Reemplazar datos',
            danger: true
          });
          if (!confirmed) return;
          if (typeof this.props.onLoadSeedData !== 'function') {
            throw new Error('La carga de datos de ejemplo no está disponible.');
          }

          seedBtn.disabled = true;
          await this.props.onLoadSeedData();
          window.ALosPitsApp?.toast.show({ message: 'Datos de ejemplo cargados.', type: 'success' });
          await this.loadContext();
        } catch (err) {
          window.ALosPitsApp?.toast.show({
            message: err?.message || 'No se pudieron cargar los datos de ejemplo.',
            type: 'error'
          });
        } finally {
          seedBtn.disabled = false;
        }
      });
    }

    const persistBtn = this.container.querySelector('[data-request-persist]');
    if (persistBtn) {
      this.listen(persistBtn, 'click', async () => {
        const granted = await navigator.storage.persist();
        window.ALosPitsApp?.toast.show({
          message: granted ? 'Almacenamiento persistente concedido.' : 'El navegador mantuvo almacenamiento estándar.',
          type: granted ? 'success' : 'info'
        });
        await this.loadContext();
      });
    }

    const wipeBtn = this.container.querySelector('[data-wipe-all]');
    if (wipeBtn) {
      this.listen(wipeBtn, 'click', () => this.openWipeConfirmationModal());
    }
  }

  openWipeConfirmationModal() {
    const modal = new Modal(document.getElementById('modal-root'), {
      title: 'Eliminar todos los datos',
      bodyHtml: `
        <p>Esta acción borrará permanentemente todos los vehículos, servicios, repuestos y cargas de combustible.</p>
        <div style="margin-top:0.85rem;">
          <label for="confirm-wipe-input">Escribe <strong>ELIMINAR</strong> para confirmar:</label>
          <input id="confirm-wipe-input" type="text" autocomplete="off" placeholder="ELIMINAR" />
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Cancelar</button>
        <button type="button" class="btn btn-danger" id="confirm-wipe-btn" disabled>Borrar todo</button>
      `,
      onMount: (dialog) => {
        const input = dialog.querySelector('#confirm-wipe-input');
        const btn = dialog.querySelector('#confirm-wipe-btn');
        input.addEventListener('input', () => {
          btn.disabled = input.value.trim() !== 'ELIMINAR';
        });
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          await this.props.backupService?.clearAllData?.();
          modal.close();
          window.ALosPitsApp?.toast.show({ message: 'Todos los datos fueron eliminados.', type: 'success' });
          await this.loadContext();
        });
      }
    });
    modal.mount();
  }
}