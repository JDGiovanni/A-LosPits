import { isFiniteNumberInRange, isIntegerInRange } from '../utils/validators.js';

function assertPartId(id) {
  const partId = Number(id);
  if (!Number.isInteger(partId) || partId <= 0) {
    throw new RangeError('El identificador del repuesto no es válido.');
  }
  return partId;
}

export function buildPartAssociationIndex(services = []) {
  const associationIndex = new Map();

  services.forEach((service) => {
    const serviceId = Number(service.id);
    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      throw new RangeError('El identificador del servicio no es válido.');
    }

    [...new Set((service.partIds || []).map(assertPartId))].forEach((partId) => {
      const existingService = associationIndex.get(partId);
      if (existingService && Number(existingService.id) !== serviceId) {
        throw new RangeError(`El repuesto #${partId} está asociado a más de un servicio.`);
      }
      associationIndex.set(partId, service);
    });
  });

  return associationIndex;
}

export function getPartAssociation(partId, associationIndex) {
  if (!(associationIndex instanceof Map)) {
    throw new TypeError('Se requiere el índice de asociaciones de repuestos.');
  }
  return associationIndex.get(assertPartId(partId)) || null;
}

export function getPartStatus(partId, associationIndex) {
  return getPartAssociation(partId, associationIndex) ? 'associated' : 'pending';
}

export function filterParts(parts, associationIndex, filters = {}) {
  const term = String(filters.search || '').trim().toLowerCase();

  return parts
    .filter((part) => {
      const associated = Boolean(getPartAssociation(part.id, associationIndex));
      if (filters.status === 'pending' && associated) return false;
      if (filters.status === 'associated' && !associated) return false;
      if (filters.vehicleId && String(part.vehicleId ?? '') !== String(filters.vehicleId)) return false;
      if (filters.category && part.category !== filters.category) return false;

      if (term) {
        const searchableText = `${part.name || ''} ${part.brand || ''} ${part.partNumber || ''} ${part.supplier || ''}`.toLowerCase();
        if (!searchableText.includes(term)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

export function getPendingParts(parts, associationIndex) {
  return parts.filter((part) => getPartStatus(part.id, associationIndex) === 'pending');
}

export function calculatePartTotalCost(quantity, unitCost) {
  if (!isIntegerInRange(quantity, 1)) {
    throw new RangeError('La cantidad debe ser un entero mayor o igual a 1.');
  }
  if (!isFiniteNumberInRange(unitCost, 0)) {
    throw new RangeError('El costo unitario debe ser un número finito no negativo.');
  }
  return Math.round((quantity * unitCost + Number.EPSILON) * 100) / 100;
}

export function removePartAssociation(partId, services) {
  const normalizedPartId = assertPartId(partId);
  return services.map((service) => {
    const partIds = Array.isArray(service.partIds) ? service.partIds : [];
    if (!partIds.some((id) => Number(id) === normalizedPartId)) return service;
    return {
      ...service,
      partIds: partIds.filter((id) => Number(id) !== normalizedPartId)
    };
  });
}
