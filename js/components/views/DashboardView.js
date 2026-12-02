import { BaseView } from './BaseView.js';
import { LoadingState } from '../common/LoadingState.js';
import { EmptyState } from '../common/EmptyState.js';
import { ErrorState } from '../common/ErrorState.js';
import { ChartCard } from '../common/ChartCard.js';
import { escapeHtml } from '../../utils/sanitize.js';

export class DashboardView extends BaseView {
  constructor(container, props = {}) {
    super(container, props);
    const defaultVehicle = this.props.preferences?.get?.('defaultVehicleId') || '';
    this.state = {
      status: 'loading',
      errorMessage: '',
      vehicles: [],
      services: [],
      parts: [],
      fuelLogs: [],
      filters: {
        period: 'month', // month | quarter | year | custom
        vehicleId: defaultVehicle,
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
      const [vehicles, services, parts, fuelLogs] = await Promise.all([
        this.props.vehicleService?.getAll ? this.props.vehicleService.getAll() : [],
        this.props.serviceService?.getAll ? this.props.serviceService.getAll() : [],
        this.props.partService?.getAll ? this.props.partService.getAll() : [],
        this.props.fuelService?.getAll ? this.props.fuelService.getAll() : []
      ]);
      this.setState({ status: 'ready', vehicles, services, parts, fuelLogs });
    } catch (err) {
      this.setState({
        status: 'error',
        errorMessage: err?.message || 'No se pudo cargar el Resumen.'
      });
    }
  }

  getDateRange() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const pad = (n) => String(n).padStart(2, '0');
    const todayStr = `${year}-${pad(month + 1)}-${pad(now.getDate())}`;

    const { period, fromDate, toDate } = this.state.filters;

    if (period === 'custom') {
      return { start: fromDate || '1900-01-01', end: toDate || '2999-12-31' };
    }
    if (period === 'year') {
      return { start: `${year}-01-01`, end: `${year}-12-31` };
    }
    if (period === 'quarter') {
      const qStartMonth = Math.floor(month / 3) * 3;
      const qEndMonth = qStartMonth + 2;
      const lastDay = new Date(year, qEndMonth + 1, 0).getDate();
      return {
        start: `${year}-${pad(qStartMonth + 1)}-01`,
        end: `${year}-${pad(qEndMonth + 1)}-${pad(lastDay)}`
      };
    }
    // month (por defecto)
    const lastDayMonth = new Date(year, month + 1, 0).getDate();
    return {
      start: `${year}-${pad(month + 1)}-01`,
      end: `${year}-${pad(month + 1)}-${pad(lastDayMonth)}` || todayStr
    };
  }

  computeDashboardMetrics() {
    const { vehicles, services, parts, fuelLogs, filters } = this.state;
    const { start, end } = this.getDateRange();
    const selectedVehicleId = filters.vehicleId ? Number(filters.vehicleId) : null;

    const matchVehicle = (vId) => !selectedVehicleId || Number(vId) === selectedVehicleId;
    const inRange = (iso) => {
      const day = String(iso || '').slice(0, 10);
      return day >= start && day <= end;
    };

    const periodServices = services.filter((s) => matchVehicle(s.vehicleId) && inRange(s.date));
    const completedServices = periodServices.filter((s) => s.status === 'completed');
    const periodFuel = fuelLogs.filter((f) => matchVehicle(f.vehicleId) && inRange(f.date));

    const maintenanceSpent = completedServices
      .filter((s) => s.type === 'maintenance')
      .reduce((acc, s) => acc + Number(s.totalCost || 0), 0);

    const repairSpent = completedServices
      .filter((s) => s.type === 'repair')
      .reduce((acc, s) => acc + Number(s.totalCost || 0), 0);

    const fuelSpent = periodFuel.reduce((acc, f) => acc + Number(f.totalCost || 0), 0);
    const totalSpent = maintenanceSpent + repairSpent + fuelSpent;

    // Repuestos asociados vs pendientes
    const allAssociatedIds = new Set();
    services.forEach((s) => (s.partIds || []).forEach((id) => allAssociatedIds.add(id)));

    const completedPeriodPartIds = new Set();
    completedServices.forEach((s) => (s.partIds || []).forEach((id) => completedPeriodPartIds.add(id)));

    const associatedPartsSpent = parts
      .filter((p) => completedPeriodPartIds.has(p.id))
      .reduce((acc, p) => acc + Number(p.totalCost || 0), 0);

    const pendingPartsSpent = parts
      .filter((p) => !allAssociatedIds.has(p.id) && matchVehicle(p.vehicleId))
      .reduce((acc, p) => acc + Number(p.totalCost || 0), 0);

    // Kilómetros recorridos por vehículo en el período
    const targetVehicles = selectedVehicleId
      ? vehicles.filter((v) => v.id === selectedVehicleId)
      : vehicles;

    let totalKm = 0;
    let hasValidKm = false;

    targetVehicles.forEach((v) => {
      const readings = [
        ...services.filter((s) => s.vehicleId === v.id).map((s) => ({ date: String(s.date).slice(0, 10), odo: Number(s.odometer) })),
        ...fuelLogs.filter((f) => f.vehicleId === v.id).map((f) => ({ date: String(f.date).slice(0, 10), odo: Number(f.odometer) }))
      ].sort((a, b) => a.date.localeCompare(b.date) || a.odo - b.odo);

      const inPeriodReadings = readings.filter((r) => r.date >= start && r.date <= end);
      const beforePeriodReadings = readings.filter((r) => r.date < start);

      if (inPeriodReadings.length > 0 && beforePeriodReadings.length > 0) {
        const lastIn = inPeriodReadings[inPeriodReadings.length - 1].odo;
        const lastBefore = beforePeriodReadings[beforePeriodReadings.length - 1].odo;
        if (lastIn >= lastBefore) {
          totalKm += (lastIn - lastBefore);
          hasValidKm = true;
        }
      } else if (inPeriodReadings.length >= 2) {
        const firstIn = inPeriodReadings[0].odo;
        const lastIn = inPeriodReadings[inPeriodReadings.length - 1].odo;
        totalKm += (lastIn - firstIn);
        hasValidKm = true;
      }
    });

    const costPerKm = hasValidKm && totalKm > 0 ? totalSpent / totalKm : null;

    // Vehículo con mayor gasto en el período (desempate alfabético por alias)
    const spendByVehicle = vehicles.map((v) => {
      const sCost = completedServices
        .filter((s) => s.vehicleId === v.id)
        .reduce((acc, s) => acc + Number(s.totalCost || 0), 0);
      const sCount = completedServices.filter((s) => s.vehicleId === v.id).length;
      const fCost = periodFuel
        .filter((f) => f.vehicleId === v.id)
        .reduce((acc, f) => acc + Number(f.totalCost || 0), 0);
      return { vehicle: v, total: sCost + fCost, serviceCount: sCount };
    });

    const topVehicleEntry = [...spendByVehicle]
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total || a.vehicle.alias.localeCompare(b.vehicle.alias))[0] || null;

    // Últimos 5 registros (incluidos pendientes)
    const recentRecords = [
      ...services.filter((s) => matchVehicle(s.vehicleId)).map((s) => ({
        kind: 'service',
        id: s.id,
        vehicleId: s.vehicleId,
        date: s.date,
        createdAt: s.createdAt || s.date,
        title: `${s.type === 'repair' ? 'Reparación' : 'Mantenimiento'} · ${s.category}`,
        pending: s.status === 'pending',
        cost: Number(s.totalCost || 0),
        href: `#service/${s.id}`
      })),
      ...fuelLogs.filter((f) => matchVehicle(f.vehicleId)).map((f) => ({
        kind: 'fuel',
        id: f.id,
        vehicleId: f.vehicleId,
        date: f.date,
        createdAt: f.createdAt || f.date,
        title: `Combustible (${Number(f.liters).toFixed(2)} L)`,
        pending: false,
        cost: Number(f.totalCost || 0),
        href: '#fuel'
      }))
    ]
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, 5);

    return {
      totalSpent,
      maintenanceSpent,
      repairSpent,
      fuelSpent,
      totalKm: hasValidKm ? totalKm : null,
      costPerKm,
      pendingPartsSpent,
      associatedPartsSpent,
      topVehicleEntry,
      recentRecords,
      completedServices,
      periodFuel,
      spendByVehicle
    };
  }

  render() {
    return `
      <section aria-labelledby="dashboard-heading">
        <div class="view-header">
          <h1 id="dashboard-heading" class="view-title">Resumen</h1>
        </div>
        <div id="dashboard-root"></div>
      </section>
    `;
  }

  bindEvents() {
    const root = this.container.querySelector('#dashboard-root');
    if (!root) return;

    if (this.state.status === 'loading') {
      this.registerChild(new LoadingState(root, { message: 'Calculando indicadores...' })).mount();
      return;
    }

    if (this.state.status === 'error') {
      this.registerChild(new ErrorState(root, {
        title: 'Error al cargar el Resumen',
        message: this.state.errorMessage,
        onRetry: () => this.loadData()
      })).mount();
      return;
    }

    if (this.state.vehicles.length === 0) {
      this.registerChild(new EmptyState(root, {
        title: 'Bienvenido a A-LosPits',
        description: 'Agrega tu primer vehículo para comenzar a controlar mantenimientos, reparaciones, repuestos y combustible.',
        actionLabel: '+ Agregar primer vehículo',
        onAction: () => {
          window.location.hash = '#vehicles';
        }
      })).mount();
      return;
    }

    const { filters, vehicles } = this.state;
    const metrics = this.computeDashboardMetrics();
    const fmt = this.props.formatter || {
      date: (d) => d || '—',
      distance: (k) => `${k ?? 0} km`,
      currency: (c) => `$${Number(c || 0).toFixed(2)}`
    };

    const vehicleOptions = vehicles
      .map((v) => `<option value="${v.id}" ${String(filters.vehicleId) === String(v.id) ? 'selected' : ''}>${escapeHtml(v.alias)}</option>`)
      .join('');

    const recentHtml = metrics.recentRecords.length
      ? metrics.recentRecords.map((r) => {
          const v = vehicles.find((item) => item.id === r.vehicleId);
          return `
            <tr>
              <td data-label="Fecha">${escapeHtml(fmt.date(r.date))}</td>
              <td data-label="Vehículo">${escapeHtml(v ? v.alias : `#${r.vehicleId}`)}</td>
              <td data-label="Detalle">
                <a href="${r.href}">${escapeHtml(r.title)}</a>
                ${r.pending ? `<span class="badge badge-pending" style="margin-left:0.35rem;">Pendiente</span>` : ''}
              </td>
              <td data-label="Costo" class="num-mono">${escapeHtml(r.pending ? '—' : fmt.currency(r.cost))}</td>
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="4">Aún no hay movimientos registrados.</td></tr>`;

    root.innerHTML = `
      <form class="filter-bar" id="dashboard-filters" aria-label="Filtros del Resumen">
        <div class="filter-group">
          <label for="dash-vehicle">Vehículo</label>
          <select id="dash-vehicle" name="vehicleId">
            <option value="">Todos los vehículos</option>
            ${vehicleOptions}
          </select>
        </div>
        <div class="filter-group">
          <label for="dash-period">Período</label>
          <select id="dash-period" name="period">
            <option value="month" ${filters.period === 'month' ? 'selected' : ''}>Mes en curso</option>
            <option value="quarter" ${filters.period === 'quarter' ? 'selected' : ''}>Trimestre calendario</option>
            <option value="year" ${filters.period === 'year' ? 'selected' : ''}>Año en curso</option>
            <option value="custom" ${filters.period === 'custom' ? 'selected' : ''}>Rango personalizado</option>
          </select>
        </div>
        ${filters.period === 'custom' ? `
          <div class="filter-group">
            <label for="dash-from">Desde</label>
            <input id="dash-from" name="fromDate" type="date" value="${escapeHtml(filters.fromDate)}" />
          </div>
          <div class="filter-group">
            <label for="dash-to">Hasta</label>
            <input id="dash-to" name="toDate" type="date" value="${escapeHtml(filters.toDate)}" />
          </div>
        ` : ''}
      </form>

      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">Gasto total</span>
          <span class="kpi-value num-mono">${escapeHtml(fmt.currency(metrics.totalSpent))}</span>
          <span class="kpi-sub">Incluye ${escapeHtml(fmt.currency(metrics.associatedPartsSpent))} en repuestos asociados</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Mantenimiento</span>
          <span class="kpi-value num-mono">${escapeHtml(fmt.currency(metrics.maintenanceSpent))}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Reparaciones</span>
          <span class="kpi-value num-mono">${escapeHtml(fmt.currency(metrics.repairSpent))}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Combustible</span>
          <span class="kpi-value num-mono">${escapeHtml(fmt.currency(metrics.fuelSpent))}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Kilómetros recorridos</span>
          <span class="kpi-value num-mono">${escapeHtml(metrics.totalKm !== null ? fmt.distance(metrics.totalKm) : '—')}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Costo por kilómetro</span>
          <span class="kpi-value num-mono">${escapeHtml(metrics.costPerKm !== null ? `${fmt.currency(metrics.costPerKm)}/km` : '—')}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Repuestos pendientes</span>
          <span class="kpi-value num-mono">${escapeHtml(fmt.currency(metrics.pendingPartsSpent))}</span>
          <span class="kpi-sub">Informativo (no suma al total)</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Mayor gasto del período</span>
          <span class="kpi-value" style="font-size:1.15rem;">
            ${metrics.topVehicleEntry ? escapeHtml(metrics.topVehicleEntry.vehicle.alias) : '—'}
          </span>
          <span class="kpi-sub">
            ${metrics.topVehicleEntry ? escapeHtml(fmt.currency(metrics.topVehicleEntry.total)) : 'Sin gastos en el período'}
          </span>
        </div>
      </div>

      <div class="charts-grid" id="dashboard-charts">
        <div id="chart-g01"></div>
        <div id="chart-g02"></div>
        <div id="chart-g03"></div>
        <div id="chart-g04"></div>
        <div id="chart-g05" class="full-span"></div>
      </div>

      <h2 style="font-size:1.15rem; margin-bottom:0.75rem;">Últimos 5 registros</h2>
      <table class="data-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Vehículo</th>
            <th>Detalle</th>
            <th>Costo</th>
          </tr>
        </thead>
        <tbody>${recentHtml}</tbody>
      </table>
    `;

    const filterForm = root.querySelector('#dashboard-filters');
    if (filterForm) {
      this.listen(filterForm, 'change', (e) => {
        const nextFilters = { ...this.state.filters, [e.target.name]: e.target.value };
        this.setState({ filters: nextFilters });
      });
    }

    this.mountCharts(metrics);
  }

  mountCharts(metrics) {
    // Limpiar gráficos anteriores antes de recrearlos
    this.clearChildren();

    // G-01: Gasto mensual por tipo (Barras apiladas)
    const monthsMap = new Map();
    const ensureMonth = (ym) => {
      if (!monthsMap.has(ym)) monthsMap.set(ym, { maintenance: 0, repair: 0, fuel: 0 });
      return monthsMap.get(ym);
    };

    metrics.completedServices.forEach((s) => {
      const ym = String(s.date || '').slice(0, 7);
      if (!ym) return;
      const bucket = ensureMonth(ym);
      if (s.type === 'repair') bucket.repair += Number(s.totalCost || 0);
      else bucket.maintenance += Number(s.totalCost || 0);
    });

    metrics.periodFuel.forEach((f) => {
      const ym = String(f.date || '').slice(0, 7);
      if (!ym) return;
      ensureMonth(ym).fuel += Number(f.totalCost || 0);
    });

    const sortedMonths = Array.from(monthsMap.keys()).sort();
    this.registerChild(new ChartCard(this.container.querySelector('#chart-g01'), {
      title: 'Gasto mensual por tipo',
      hasData: sortedMonths.length > 0,
      chartConfig: {
        type: 'bar',
        data: {
          labels: sortedMonths,
          datasets: [
            { label: 'Mantenimiento', data: sortedMonths.map((m) => monthsMap.get(m).maintenance), backgroundColor: '#2563eb' },
            { label: 'Reparación', data: sortedMonths.map((m) => monthsMap.get(m).repair), backgroundColor: '#ea580c' },
            { label: 'Combustible', data: sortedMonths.map((m) => monthsMap.get(m).fuel), backgroundColor: '#16a34a' }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } }
        }
      }
    })).mount();

    // G-02: Distribución por categoría (Dona)
    const catMap = new Map();
    metrics.completedServices.forEach((s) => {
      const cat = s.category || 'General';
      catMap.set(cat, (catMap.get(cat) || 0) + Number(s.totalCost || 0));
    });
    const catLabels = Array.from(catMap.keys());
    this.registerChild(new ChartCard(this.container.querySelector('#chart-g02'), {
      title: 'Distribución por categoría',
      hasData: catLabels.length > 0 && Array.from(catMap.values()).some((v) => v > 0),
      chartConfig: {
        type: 'doughnut',
        data: {
          labels: catLabels,
          datasets: [{
            data: catLabels.map((c) => catMap.get(c)),
            backgroundColor: ['#2563eb', '#ea580c', '#16a34a', '#9333ea', '#eab308', '#0891b2', '#e11d48', '#64748b']
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }
    })).mount();

    // G-03: Rendimiento de combustible (Líneas entre cargas llenas)
    const sortedFuel = [...metrics.periodFuel].sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.odometer - b.odometer);
    const effPoints = [];
    let lastFull = null;
    let litersAcc = 0;

    sortedFuel.forEach((f) => {
      if (!lastFull) {
        if (f.fullTank) { lastFull = f; litersAcc = 0; }
        return;
      }
      litersAcc += Number(f.liters || 0);
      if (f.fullTank) {
        const km = Number(f.odometer) - Number(lastFull.odometer);
        if (km > 0 && litersAcc > 0) {
          effPoints.push({ label: String(f.date).slice(0, 10), value: Number((km / litersAcc).toFixed(2)) });
        }
        lastFull = f;
        litersAcc = 0;
      }
    });

    this.registerChild(new ChartCard(this.container.querySelector('#chart-g03'), {
      title: 'Rendimiento de combustible (km/L)',
      emptyText: 'Se necesitan al menos dos cargas con tanque lleno en el período.',
      hasData: effPoints.length > 0,
      chartConfig: {
        type: 'line',
        data: {
          labels: effPoints.map((p) => p.label),
          datasets: [{ label: 'km/L', data: effPoints.map((p) => p.value), borderColor: '#16a34a', tension: 0.25 }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }
    })).mount();

    // G-04: Costo por kilómetro mes a mes (Líneas)
    const monthlyKmCost = [];
    sortedMonths.forEach((ym) => {
      const mServices = metrics.completedServices.filter((s) => String(s.date).startsWith(ym));
      const mFuel = metrics.periodFuel.filter((f) => String(f.date).startsWith(ym));
      const mSpend = mServices.reduce((a, s) => a + Number(s.totalCost || 0), 0) + mFuel.reduce((a, f) => a + Number(f.totalCost || 0), 0);
      const mOdos = [...mServices.map((s) => Number(s.odometer)), ...mFuel.map((f) => Number(f.odometer))].sort((a, b) => a - b);
      if (mOdos.length >= 2 && mOdos[mOdos.length - 1] > mOdos[0]) {
        const km = mOdos[mOdos.length - 1] - mOdos[0];
        monthlyKmCost.push({ ym, value: Number((mSpend / km).toFixed(2)) });
      }
    });

    this.registerChild(new ChartCard(this.container.querySelector('#chart-g04'), {
      title: 'Costo por kilómetro mensual',
      emptyText: 'Sin lecturas suficientes por mes para calcular costo/km.',
      hasData: monthlyKmCost.length > 0,
      chartConfig: {
        type: 'line',
        data: {
          labels: monthlyKmCost.map((i) => i.ym),
          datasets: [{ label: 'Costo / km', data: monthlyKmCost.map((i) => i.value), borderColor: '#ea580c', tension: 0.25 }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }
    })).mount();

    // G-05: Comparativa entre vehículos (Barras agrupadas)
    const activeComparison = metrics.spendByVehicle.filter((item) => item.total > 0 || item.serviceCount > 0);
    this.registerChild(new ChartCard(this.container.querySelector('#chart-g05'), {
      title: 'Comparativa entre vehículos',
      hasData: activeComparison.length > 0,
      chartConfig: {
        type: 'bar',
        data: {
          labels: activeComparison.map((i) => i.vehicle.alias),
          datasets: [
            { label: 'Gasto total', data: activeComparison.map((i) => Number(i.total.toFixed(2))), backgroundColor: '#2563eb' },
            { label: 'Servicios completados', data: activeComparison.map((i) => i.serviceCount), backgroundColor: '#ea580c' }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
      }
    })).mount();
  }
}