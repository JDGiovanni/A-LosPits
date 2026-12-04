import { BaseView } from './BaseView.js';
import { LoadingState } from '../common/LoadingState.js';
import { EmptyState } from '../common/EmptyState.js';
import { ErrorState } from '../common/ErrorState.js';
import { ChartCard } from '../common/ChartCard.js';
import { escapeHtml } from '../../utils/sanitize.js';
import { getDateRange } from '../../utils/date.js';
import {
  calculateDashboardChartData,
  calculateDashboardMetrics
} from '../../domain/summaryDomain.js';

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
    const { period, fromDate, toDate } = this.state.filters;
    return getDateRange(period, { fromDate, toDate });
  }

  computeDashboardMetrics() {
    const { vehicles, services, parts, fuelLogs, filters } = this.state;
    return calculateDashboardMetrics({
      vehicles,
      services,
      parts,
      fuelLogs,
      filters,
      dateRange: this.getDateRange()
    });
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
    const chartData = calculateDashboardChartData(metrics);

    // G-01: Gasto mensual por tipo (Barras apiladas)
    const monthlySpending = chartData.monthlySpending;
    this.registerChild(new ChartCard(this.container.querySelector('#chart-g01'), {
      title: 'Gasto mensual por tipo',
      hasData: monthlySpending.labels.length > 0,
      chartConfig: {
        type: 'bar',
        data: {
          labels: monthlySpending.labels,
          datasets: [
            { label: 'Mantenimiento', data: monthlySpending.maintenance, backgroundColor: '#2563eb' },
            { label: 'Reparación', data: monthlySpending.repair, backgroundColor: '#ea580c' },
            { label: 'Combustible', data: monthlySpending.fuel, backgroundColor: '#16a34a' }
          ]
        },
        options: {
          responsive: false,
          maintainAspectRatio: false,
          scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } }
        }
      }
    })).mount();

    // G-02: Distribución por categoría (Dona)
    const categorySpending = chartData.categorySpending;
    this.registerChild(new ChartCard(this.container.querySelector('#chart-g02'), {
      title: 'Distribución por categoría',
      hasData: categorySpending.labels.length > 0 && categorySpending.values.some((value) => value > 0),
      chartConfig: {
        type: 'doughnut',
        data: {
          labels: categorySpending.labels,
          datasets: [{
            data: categorySpending.values,
            backgroundColor: ['#2563eb', '#ea580c', '#16a34a', '#9333ea', '#eab308', '#0891b2', '#e11d48', '#64748b']
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }
    })).mount();

    // G-03: Rendimiento de combustible (Líneas entre cargas llenas)
    const fuelEfficiency = chartData.fuelEfficiency;
    this.registerChild(new ChartCard(this.container.querySelector('#chart-g03'), {
      title: 'Rendimiento de combustible (km/L)',
      emptyText: 'Se necesitan al menos dos cargas con tanque lleno en el período.',
      hasData: fuelEfficiency.length > 0,
      chartConfig: {
        type: 'line',
        data: {
          labels: fuelEfficiency.map((point) => point.label),
          datasets: [{ label: 'km/L', data: fuelEfficiency.map((point) => point.value), borderColor: '#16a34a', tension: 0.25 }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }
    })).mount();

    // G-04: Costo por kilómetro mes a mes (Líneas)
    const monthlyKmCost = chartData.monthlyKmCost;
    this.registerChild(new ChartCard(this.container.querySelector('#chart-g04'), {
      title: 'Costo por kilómetro mensual',
      emptyText: 'Sin lecturas suficientes por mes para calcular costo/km.',
      hasData: monthlyKmCost.length > 0,
      chartConfig: {
        type: 'line',
        data: {
          labels: monthlyKmCost.map((item) => item.yearMonth),
          datasets: [{ label: 'Costo / km', data: monthlyKmCost.map((i) => i.value), borderColor: '#ea580c', tension: 0.25 }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }
    })).mount();

    // G-05: Comparativa entre vehículos (Barras agrupadas)
    const vehicleComparison = chartData.vehicleComparison;
    this.registerChild(new ChartCard(this.container.querySelector('#chart-g05'), {
      title: 'Comparativa entre vehículos',
      hasData: vehicleComparison.length > 0,
      chartConfig: {
        type: 'bar',
        data: {
          labels: vehicleComparison.map((item) => item.alias),
          datasets: [
            { label: 'Gasto total', data: vehicleComparison.map((item) => item.total), backgroundColor: '#2563eb' },
            { label: 'Servicios completados', data: vehicleComparison.map((item) => item.serviceCount), backgroundColor: '#ea580c' }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
      }
    })).mount();
  }
}
