const BACKUP_FORMAT = 'a-lospits-backup';
const BACKUP_VERSION = 1;
const COLLECTION_NAMES = ['vehicles', 'services', 'parts', 'fuelLogs'];

const PREFERENCE_OPTIONS = {
  theme: ['light', 'dark'],
  distanceUnit: ['km', 'mi'],
  currency: ['USD', 'VES', 'EUR'],
  dateFormat: ['es-VE', 'en-US', 'iso'],
  lastPeriod: ['month', 'quarter', 'year', 'custom']
};

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function assertRecordId(id, label) {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new RangeError(`El identificador de ${label} debe ser un entero positivo.`);
  }
  return id;
}

function validateCollection(records, name) {
  if (!Array.isArray(records)) {
    throw new TypeError(`La colección "${name}" debe ser una lista.`);
  }

  const ids = new Set();
  return records.map((record, index) => {
    if (!isRecord(record)) {
      throw new TypeError(`El registro ${index + 1} de "${name}" no es válido.`);
    }

    const id = assertRecordId(record.id, `${name}[${index}]`);
    if (ids.has(id)) {
      throw new RangeError(`El identificador ${id} está duplicado en "${name}".`);
    }
    ids.add(id);

    return { ...record };
  });
}

function validatePreferences(preferences, vehicleIds) {
  if (!isRecord(preferences)) {
    throw new TypeError('Las preferencias del respaldo deben ser un objeto.');
  }

  Object.entries(PREFERENCE_OPTIONS).forEach(([name, values]) => {
    if (preferences[name] !== undefined && !values.includes(preferences[name])) {
      throw new RangeError(`La preferencia "${name}" no está admitida.`);
    }
  });

  if (preferences.defaultVehicleId !== undefined && preferences.defaultVehicleId !== '') {
    const vehicleId = Number(preferences.defaultVehicleId);
    if (!Number.isSafeInteger(vehicleId) || !vehicleIds.has(vehicleId)) {
      throw new RangeError('El vehículo predeterminado no existe en el respaldo.');
    }
  }

  if (preferences.lastView !== undefined && typeof preferences.lastView !== 'string') {
    throw new TypeError('La última vista debe ser texto.');
  }

  if (
    preferences.dismissedPwaNotices !== undefined &&
    (!Array.isArray(preferences.dismissedPwaNotices) ||
      preferences.dismissedPwaNotices.some((notice) => typeof notice !== 'string'))
  ) {
    throw new TypeError('Los avisos PWA descartados deben ser una lista de textos.');
  }

  return { ...preferences };
}

export function validateBackupPayload(payload) {
  if (!isRecord(payload)) {
    throw new TypeError('El respaldo debe contener un objeto JSON.');
  }
  if (payload.format !== BACKUP_FORMAT) {
    throw new RangeError('El formato del archivo no corresponde a un respaldo de A-LosPits.');
  }
  if (payload.version !== BACKUP_VERSION) {
    throw new RangeError(`La versión del respaldo no está admitida: ${payload.version}.`);
  }
  if (typeof payload.exportedAt !== 'string' || !Number.isFinite(Date.parse(payload.exportedAt))) {
    throw new RangeError('La fecha de exportación del respaldo no es válida.');
  }

  const data = Object.fromEntries(
    COLLECTION_NAMES.map((name) => [name, validateCollection(payload[name], name)])
  );
  const vehicleIds = new Set(data.vehicles.map((vehicle) => vehicle.id));
  const partIds = new Set(data.parts.map((part) => part.id));

  data.services.forEach((service, index) => {
    const vehicleId = assertRecordId(service.vehicleId, `services[${index}].vehicleId`);
    if (!vehicleIds.has(vehicleId)) {
      throw new RangeError(`El servicio #${service.id} referencia un vehículo inexistente.`);
    }

    const servicePartIds = service.partIds === undefined ? [] : service.partIds;
    if (!Array.isArray(servicePartIds)) {
      throw new TypeError(`Los repuestos del servicio #${service.id} deben ser una lista.`);
    }

    const uniquePartIds = new Set();
    service.partIds = servicePartIds.map((partId) => {
      assertRecordId(partId, `services[${index}].partIds`);
      if (!partIds.has(partId)) {
        throw new RangeError(`El servicio #${service.id} referencia un repuesto inexistente.`);
      }
      if (uniquePartIds.has(partId)) {
        throw new RangeError(`El repuesto #${partId} está repetido en el servicio #${service.id}.`);
      }
      uniquePartIds.add(partId);
      return partId;
    });
  });

  const associatedParts = new Set();
  data.services.forEach((service) => {
    service.partIds.forEach((partId) => {
      if (associatedParts.has(partId)) {
        throw new RangeError(`El repuesto #${partId} está asociado a más de un servicio.`);
      }
      associatedParts.add(partId);

      const part = data.parts.find((candidate) => candidate.id === partId);
      if (part.vehicleId !== null && part.vehicleId !== undefined &&
          Number(part.vehicleId) !== service.vehicleId) {
        throw new RangeError(`El repuesto #${partId} pertenece a otro vehículo.`);
      }
    });
  });

  data.parts.forEach((part) => {
    if (part.vehicleId !== null && part.vehicleId !== undefined) {
      const vehicleId = assertRecordId(part.vehicleId, `parts[${part.id}].vehicleId`);
      if (!vehicleIds.has(vehicleId)) {
        throw new RangeError(`El repuesto #${part.id} referencia un vehículo inexistente.`);
      }
    }
  });

  data.fuelLogs.forEach((fuelLog) => {
    const vehicleId = assertRecordId(fuelLog.vehicleId, `fuelLogs[${fuelLog.id}].vehicleId`);
    if (!vehicleIds.has(vehicleId)) {
      throw new RangeError(`La carga #${fuelLog.id} referencia un vehículo inexistente.`);
    }
  });

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: payload.exportedAt,
    ...data,
    preferences: validatePreferences(payload.preferences ?? {}, vehicleIds)
  };
}

export function createBackupPayload({
  vehicles,
  services,
  parts,
  fuelLogs,
  preferences = {}
}) {
  return validateBackupPayload({
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    vehicles,
    services,
    parts,
    fuelLogs,
    preferences
  });
}

export function serializeBackup(data) {
  return JSON.stringify(createBackupPayload(data), null, 2);
}

export function parseBackupJson(jsonText) {
  if (typeof jsonText !== 'string') {
    throw new TypeError('El contenido del respaldo debe ser texto JSON.');
  }

  let payload;
  try {
    payload = JSON.parse(jsonText);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new SyntaxError('El archivo de respaldo no contiene un JSON válido.');
  }

  return validateBackupPayload(payload);
}

export function getBackupPreview(payload) {
  const parsed = validateBackupPayload(payload);
  return {
    parsed,
    vehicles: parsed.vehicles.length,
    services: parsed.services.length,
    parts: parsed.parts.length,
    fuelLogs: parsed.fuelLogs.length
  };
}
