import { isIntegerInRange } from '../utils/validators.js';

const MAX_ODOMETER = 9999999;

export function assertMonotonicOdometer(currentOdometer, nextOdometer) {
  if (!isIntegerInRange(currentOdometer, 0, MAX_ODOMETER)) {
    throw new RangeError('El odómetro actual no es válido.');
  }
  if (!isIntegerInRange(nextOdometer, 0, MAX_ODOMETER)) {
    throw new RangeError('El odómetro debe ser un entero entre 0 y 9.999.999 km.');
  }
  if (nextOdometer < currentOdometer) {
    throw new RangeError(`El odómetro no puede ser menor al actual (${currentOdometer} km).`);
  }
  return nextOdometer;
}

export function filterVehicles(vehicles, filters = {}) {
  const term = String(filters.search || '').trim().toLowerCase();

  return vehicles.filter((vehicle) => {
    if (filters.status === 'active' && vehicle.active === false) return false;
    if (filters.status === 'archived' && vehicle.active !== false) return false;
    if (filters.type && vehicle.type !== filters.type) return false;
    if (filters.fuelType && vehicle.fuelType !== filters.fuelType) return false;

    if (term) {
      const searchableText = `${vehicle.alias} ${vehicle.brand} ${vehicle.model} ${vehicle.plate || ''}`.toLowerCase();
      if (!searchableText.includes(term)) return false;
    }
    return true;
  });
}

export function getVehicleCascadePlan(vehicleId, { services = [], parts = [], fuelLogs = [] } = {}) {
  const normalizedVehicleId = Number(vehicleId);
  if (!Number.isInteger(normalizedVehicleId) || normalizedVehicleId <= 0) {
    throw new RangeError('El identificador del vehículo no es válido.');
  }

  const vehicleServices = services.filter((service) => Number(service.vehicleId) === normalizedVehicleId);
  const linkedPartIds = new Set(
    vehicleServices
      .flatMap((service) => service.partIds || [])
      .map(Number)
      .filter((id) => Number.isInteger(id) && id > 0)
  );
  const vehicleParts = parts.filter((part) =>
    Number(part.vehicleId) === normalizedVehicleId || linkedPartIds.has(Number(part.id))
  );
  const vehicleFuelLogs = fuelLogs.filter((log) => Number(log.vehicleId) === normalizedVehicleId);

  return {
    vehicleId: normalizedVehicleId,
    serviceIds: vehicleServices.map((service) => service.id),
    partIds: vehicleParts.map((part) => part.id),
    fuelLogIds: vehicleFuelLogs.map((log) => log.id),
    impact: {
      servicesCount: vehicleServices.length,
      partsCount: vehicleParts.length,
      fuelLogsCount: vehicleFuelLogs.length
    }
  };
}
