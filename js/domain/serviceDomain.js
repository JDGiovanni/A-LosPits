const SERVICE_STATUSES = new Set(['pending', 'completed']);

function assertServiceStatus(status) {
  if (!SERVICE_STATUSES.has(status)) {
    throw new RangeError(`Estado de servicio no admitido: ${status}`);
  }
}

function assertRecordId(id, label) {
  const normalizedId = Number(id);
  if (!Number.isInteger(normalizedId) || normalizedId <= 0) {
    throw new RangeError(`El identificador de ${label} no es válido.`);
  }
  return normalizedId;
}

function getCost(value, label) {
  const cost = value ?? 0;
  if (!Number.isFinite(cost) || cost < 0) {
    throw new RangeError(`El costo de ${label} debe ser un número finito no negativo.`);
  }
  return cost;
}

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getAssociatedServiceParts(service, parts) {
  const partIds = [...new Set((service.partIds || []).map((id) => assertRecordId(id, 'repuesto')))];
  const partsById = new Map(parts.map((part) => [Number(part.id), part]));

  return partIds.map((id) => {
    const part = partsById.get(id);
    if (!part) throw new RangeError(`El repuesto asociado #${id} no existe.`);
    return part;
  });
}

export function calculateServiceTotalCost(service, parts = []) {
  const laborCost = getCost(service.laborCost, 'mano de obra');
  const tasks = service.tasks || [];
  if (!Array.isArray(tasks)) {
    throw new TypeError('Las tareas del servicio deben ser una lista.');
  }

  const tasksCost = tasks.reduce((total, task, index) => {
    if (!task || typeof task !== 'object') {
      throw new TypeError(`La tarea ${index + 1} del servicio no es válida.`);
    }
    return total + getCost(task.cost, `tarea ${index + 1}`);
  }, 0);

  const partsCost = getAssociatedServiceParts(service, parts)
    .reduce((total, part) => total + getCost(part.totalCost, `repuesto #${part.id}`), 0);

  return roundCurrency(laborCost + tasksCost + partsCost);
}

export function getServiceCostForTotals(service) {
  assertServiceStatus(service.status);
  return service.status === 'completed' ? getCost(service.totalCost, 'servicio') : 0;
}

export function changeServiceStatus(service, status, parts = []) {
  assertServiceStatus(status);
  return {
    ...service,
    status,
    totalCost: calculateServiceTotalCost(service, parts)
  };
}

export function assignPartToService(service, part, parts = []) {
  const serviceVehicleId = assertRecordId(service.vehicleId, 'vehículo');
  const partId = assertRecordId(part.id, 'repuesto');
  if (part.vehicleId !== null && part.vehicleId !== undefined &&
      Number(part.vehicleId) !== serviceVehicleId) {
    throw new RangeError('El repuesto pertenece a otro vehículo.');
  }

  const partIds = [...new Set([...(service.partIds || []).map((id) => assertRecordId(id, 'repuesto')), partId])];
  const allParts = parts.some((item) => Number(item.id) === partId) ? parts : [...parts, part];
  const updatedService = { ...service, partIds };
  return {
    ...updatedService,
    totalCost: calculateServiceTotalCost(updatedService, allParts)
  };
}

export function unassignPartFromService(service, partId, parts = []) {
  const normalizedPartId = assertRecordId(partId, 'repuesto');
  const currentPartIds = (service.partIds || []).map((id) => assertRecordId(id, 'repuesto'));
  if (!currentPartIds.includes(normalizedPartId)) {
    throw new RangeError(`El repuesto #${normalizedPartId} no está asociado al servicio.`);
  }

  const updatedService = {
    ...service,
    partIds: currentPartIds.filter((id) => id !== normalizedPartId)
  };
  return {
    ...updatedService,
    totalCost: calculateServiceTotalCost(updatedService, parts)
  };
}
