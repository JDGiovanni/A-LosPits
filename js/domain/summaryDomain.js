export function calculateDashboardMetrics({
  vehicles,
  services,
  parts,
  fuelLogs,
  filters,
  dateRange
}) {
  const { start, end } = dateRange;
  const selectedVehicleId = filters.vehicleId ? Number(filters.vehicleId) : null;

  const matchVehicle = (vehicleId) => !selectedVehicleId || Number(vehicleId) === selectedVehicleId;
  const inRange = (iso) => {
    const day = String(iso || '').slice(0, 10);
    return day >= start && day <= end;
  };

  const periodServices = services.filter((service) => matchVehicle(service.vehicleId) && inRange(service.date));
  const completedServices = periodServices.filter((service) => service.status === 'completed');
  const periodFuel = fuelLogs.filter((fuel) => matchVehicle(fuel.vehicleId) && inRange(fuel.date));

  const maintenanceSpent = completedServices
    .filter((service) => service.type === 'maintenance')
    .reduce((total, service) => total + Number(service.totalCost || 0), 0);

  const repairSpent = completedServices
    .filter((service) => service.type === 'repair')
    .reduce((total, service) => total + Number(service.totalCost || 0), 0);

  const fuelSpent = periodFuel.reduce((total, fuel) => total + Number(fuel.totalCost || 0), 0);
  const totalSpent = maintenanceSpent + repairSpent + fuelSpent;

  const allAssociatedIds = new Set();
  services.forEach((service) => (service.partIds || []).forEach((id) => allAssociatedIds.add(id)));

  const completedPeriodPartIds = new Set();
  completedServices.forEach((service) => (service.partIds || []).forEach((id) => completedPeriodPartIds.add(id)));

  const associatedPartsSpent = parts
    .filter((part) => completedPeriodPartIds.has(part.id))
    .reduce((total, part) => total + Number(part.totalCost || 0), 0);

  const pendingPartsSpent = parts
    .filter((part) => !allAssociatedIds.has(part.id) && matchVehicle(part.vehicleId))
    .reduce((total, part) => total + Number(part.totalCost || 0), 0);

  const targetVehicles = selectedVehicleId
    ? vehicles.filter((vehicle) => vehicle.id === selectedVehicleId)
    : vehicles;

  let totalKm = 0;
  let hasValidKm = false;

  targetVehicles.forEach((vehicle) => {
    const readings = [
      ...services
        .filter((service) => service.vehicleId === vehicle.id)
        .map((service) => ({ date: String(service.date).slice(0, 10), odo: Number(service.odometer) })),
      ...fuelLogs
        .filter((fuel) => fuel.vehicleId === vehicle.id)
        .map((fuel) => ({ date: String(fuel.date).slice(0, 10), odo: Number(fuel.odometer) }))
    ].sort((a, b) => a.date.localeCompare(b.date) || a.odo - b.odo);

    const inPeriodReadings = readings.filter((reading) => reading.date >= start && reading.date <= end);
    const beforePeriodReadings = readings.filter((reading) => reading.date < start);

    if (inPeriodReadings.length > 0 && beforePeriodReadings.length > 0) {
      const lastIn = inPeriodReadings[inPeriodReadings.length - 1].odo;
      const lastBefore = beforePeriodReadings[beforePeriodReadings.length - 1].odo;
      if (lastIn >= lastBefore) {
        totalKm += lastIn - lastBefore;
        hasValidKm = true;
      }
    } else if (inPeriodReadings.length >= 2) {
      const firstIn = inPeriodReadings[0].odo;
      const lastIn = inPeriodReadings[inPeriodReadings.length - 1].odo;
      totalKm += lastIn - firstIn;
      hasValidKm = true;
    }
  });

  const costPerKm = hasValidKm && totalKm > 0 ? totalSpent / totalKm : null;

  const spendByVehicle = vehicles.map((vehicle) => {
    const vehicleServices = completedServices.filter((service) => service.vehicleId === vehicle.id);
    const serviceCost = vehicleServices
      .reduce((total, service) => total + Number(service.totalCost || 0), 0);
    const fuelCost = periodFuel
      .filter((fuel) => fuel.vehicleId === vehicle.id)
      .reduce((total, fuel) => total + Number(fuel.totalCost || 0), 0);

    return {
      vehicle,
      total: serviceCost + fuelCost,
      serviceCount: vehicleServices.length
    };
  });

  const topVehicleEntry = [...spendByVehicle]
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total || a.vehicle.alias.localeCompare(b.vehicle.alias))[0] || null;

  const recentRecords = [
    ...services.filter((service) => matchVehicle(service.vehicleId)).map((service) => ({
      kind: 'service',
      id: service.id,
      vehicleId: service.vehicleId,
      date: service.date,
      createdAt: service.createdAt || service.date,
      title: `${service.type === 'repair' ? 'Reparación' : 'Mantenimiento'} · ${service.category}`,
      pending: service.status === 'pending',
      cost: Number(service.totalCost || 0),
      href: `#service/${service.id}`
    })),
    ...fuelLogs.filter((fuel) => matchVehicle(fuel.vehicleId)).map((fuel) => ({
      kind: 'fuel',
      id: fuel.id,
      vehicleId: fuel.vehicleId,
      date: fuel.date,
      createdAt: fuel.createdAt || fuel.date,
      title: `Combustible (${Number(fuel.liters).toFixed(2)} L)`,
      pending: false,
      cost: Number(fuel.totalCost || 0),
      href: '#fuel'
    }))
  ]
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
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

export function calculateDashboardChartData(metrics) {
  const monthsMap = new Map();
  const ensureMonth = (yearMonth) => {
    if (!monthsMap.has(yearMonth)) {
      monthsMap.set(yearMonth, { maintenance: 0, repair: 0, fuel: 0 });
    }
    return monthsMap.get(yearMonth);
  };

  metrics.completedServices.forEach((service) => {
    const yearMonth = String(service.date || '').slice(0, 7);
    if (!yearMonth) return;
    const bucket = ensureMonth(yearMonth);
    if (service.type === 'repair') bucket.repair += Number(service.totalCost || 0);
    else bucket.maintenance += Number(service.totalCost || 0);
  });

  metrics.periodFuel.forEach((fuel) => {
    const yearMonth = String(fuel.date || '').slice(0, 7);
    if (!yearMonth) return;
    ensureMonth(yearMonth).fuel += Number(fuel.totalCost || 0);
  });

  const months = Array.from(monthsMap.keys()).sort();
  const categoryMap = new Map();
  metrics.completedServices.forEach((service) => {
    const category = service.category || 'General';
    categoryMap.set(category, (categoryMap.get(category) || 0) + Number(service.totalCost || 0));
  });

  const sortedFuel = [...metrics.periodFuel].sort((a, b) =>
    String(a.date).localeCompare(String(b.date)) || a.odometer - b.odometer);
  const fuelEfficiency = [];
  let lastFull = null;
  let accumulatedLiters = 0;

  sortedFuel.forEach((fuel) => {
    if (!lastFull) {
      if (fuel.fullTank) {
        lastFull = fuel;
        accumulatedLiters = 0;
      }
      return;
    }

    accumulatedLiters += Number(fuel.liters || 0);
    if (fuel.fullTank) {
      const distance = Number(fuel.odometer) - Number(lastFull.odometer);
      if (distance > 0 && accumulatedLiters > 0) {
        fuelEfficiency.push({
          label: String(fuel.date).slice(0, 10),
          value: Number((distance / accumulatedLiters).toFixed(2))
        });
      }
      lastFull = fuel;
      accumulatedLiters = 0;
    }
  });

  const monthlyKmCost = [];
  months.forEach((yearMonth) => {
    const monthServices = metrics.completedServices
      .filter((service) => String(service.date).startsWith(yearMonth));
    const monthFuel = metrics.periodFuel
      .filter((fuel) => String(fuel.date).startsWith(yearMonth));
    const monthSpend = monthServices
      .reduce((total, service) => total + Number(service.totalCost || 0), 0) +
      monthFuel.reduce((total, fuel) => total + Number(fuel.totalCost || 0), 0);
    const odometers = [
      ...monthServices.map((service) => Number(service.odometer)),
      ...monthFuel.map((fuel) => Number(fuel.odometer))
    ].sort((a, b) => a - b);

    if (odometers.length >= 2 && odometers[odometers.length - 1] > odometers[0]) {
      const distance = odometers[odometers.length - 1] - odometers[0];
      monthlyKmCost.push({ yearMonth, value: Number((monthSpend / distance).toFixed(2)) });
    }
  });

  return {
    monthlySpending: {
      labels: months,
      maintenance: months.map((month) => monthsMap.get(month).maintenance),
      repair: months.map((month) => monthsMap.get(month).repair),
      fuel: months.map((month) => monthsMap.get(month).fuel)
    },
    categorySpending: {
      labels: Array.from(categoryMap.keys()),
      values: Array.from(categoryMap.values())
    },
    fuelEfficiency,
    monthlyKmCost,
    vehicleComparison: metrics.spendByVehicle
      .filter((item) => item.total > 0 || item.serviceCount > 0)
      .map((item) => ({
        alias: item.vehicle.alias,
        total: Number(item.total.toFixed(2)),
        serviceCount: item.serviceCount
      }))
  };
}
