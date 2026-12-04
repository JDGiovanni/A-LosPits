function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateFuelTotalCost(liters, pricePerLiter) {
  if (!Number.isFinite(liters) || liters <= 0 || liters > 500) {
    throw new RangeError('Los litros deben ser mayores a 0 y hasta 500.');
  }
  if (!Number.isFinite(pricePerLiter) || pricePerLiter < 0) {
    throw new RangeError('El precio por litro debe ser un número finito no negativo.');
  }
  return roundCurrency(liters * pricePerLiter);
}

export function calculateFuelEfficiencyMap(fuelLogs) {
  const efficiencyByLogId = new Map();
  const logsByVehicle = new Map();

  fuelLogs.forEach((log) => {
    const vehicleId = Number(log.vehicleId);
    efficiencyByLogId.set(log.id, null);
    if (!logsByVehicle.has(vehicleId)) logsByVehicle.set(vehicleId, []);
    logsByVehicle.get(vehicleId).push(log);
  });

  logsByVehicle.forEach((logs) => {
    const chronological = [...logs].sort((a, b) => {
      const byDate = String(a.date || '').localeCompare(String(b.date || ''));
      return byDate !== 0 ? byDate : Number(a.odometer) - Number(b.odometer);
    });

    let lastFullLog = null;
    let accumulatedLiters = 0;
    let intervalIsValid = true;

    chronological.forEach((log) => {
      const odometer = Number(log.odometer);
      const liters = Number(log.liters);
      const validOdometer = Number.isFinite(odometer) && odometer >= 0;
      const validLiters = Number.isFinite(liters) && liters > 0;

      if (!lastFullLog) {
        if (log.fullTank && validOdometer) {
          lastFullLog = log;
          accumulatedLiters = 0;
          intervalIsValid = true;
        }
        return;
      }

      if (validLiters) {
        accumulatedLiters += liters;
      } else {
        intervalIsValid = false;
      }

      if (log.fullTank) {
        const distance = odometer - Number(lastFullLog.odometer);
        if (intervalIsValid && validOdometer && distance > 0 && accumulatedLiters > 0) {
          efficiencyByLogId.set(log.id, distance / accumulatedLiters);
        }

        if (validOdometer) {
          lastFullLog = log;
          accumulatedLiters = 0;
          intervalIsValid = true;
        } else {
          intervalIsValid = false;
        }
      }
    });
  });

  return efficiencyByLogId;
}

export function calculateFuelTotals(fuelLogs, efficiencyByLogId) {
  const totals = fuelLogs.reduce((result, log) => {
    const liters = Number(log.liters ?? 0);
    const cost = Number(log.totalCost ?? 0);
    if (!Number.isFinite(liters) || liters < 0 || !Number.isFinite(cost) || cost < 0) {
      throw new RangeError('Los litros y costos de combustible deben ser finitos y no negativos.');
    }
    result.liters += liters;
    result.cost += cost;
    return result;
  }, { liters: 0, cost: 0 });

  const efficiencies = fuelLogs
    .map((log) => efficiencyByLogId.get(log.id))
    .filter((value) => Number.isFinite(value) && value >= 0);

  return {
    totalLiters: totals.liters,
    totalCost: roundCurrency(totals.cost),
    averageEfficiency: efficiencies.length
      ? efficiencies.reduce((sum, value) => sum + value, 0) / efficiencies.length
      : null
  };
}
