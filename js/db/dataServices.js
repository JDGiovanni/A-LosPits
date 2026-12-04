import {
  getAssociatedServiceParts,
  calculateServiceTotalCost,
  changeServiceStatus,
  unassignPartFromService,
  assignPartToService
} from '../domain/serviceDomain.js';
import {
  getPartAssociation,
  buildPartAssociationIndex,
  calculatePartTotalCost
} from '../domain/partDomain.js';
import { getVehicleCascadePlan, assertMonotonicOdometer } from '../domain/vehicleDomain.js';
import { calculateFuelTotalCost, calculateFuelTotals } from '../domain/fuelDomain.js';

const VEHICLE_STORES = ['vehicles', 'services', 'parts', 'fuelLogs'];
const ODOMETER_STORES = ['vehicles', 'services', 'fuelLogs'];

function sumCosts(records) {
  return records.reduce((total, record) => total + Number(record.totalCost || 0), 0);
}

function validatePartCosts(part) {
  calculatePartTotalCost(part.quantity, part.unitCost);
  if (!Number.isFinite(part.totalCost) || part.totalCost < 0) {
    throw new RangeError('El costo total del repuesto debe ser finito y no negativo.');
  }
}

function getRequestResult(request, label) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error(`No se pudo consultar ${label}.`));
  });
}

function getAllInTransaction(transaction, storeName) {
  return getRequestResult(transaction.objectStore(storeName).getAll(), `"${storeName}"`)
    .then((records) => records || []);
}

function sortRecent(records) {
  return records
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 10);
}

function addRecordWithOdometer(indexedDb, storeName, record) {
  return indexedDb.runTransaction([storeName, 'vehicles'], 'readwrite', (transaction) => {
    const vehicleStore = transaction.objectStore('vehicles');
    const vehicleRequest = vehicleStore.get(Number(record.vehicleId));

    return new Promise((resolve, reject) => {
      vehicleRequest.onsuccess = () => {
        const vehicle = vehicleRequest.result;
        if (!vehicle) {
          reject(new RangeError('El vehículo seleccionado ya no existe.'));
          return;
        }
        if (vehicle.active === false) {
          reject(new RangeError('No se pueden registrar movimientos para un vehículo archivado.'));
          return;
        }

        try {
          assertMonotonicOdometer(vehicle.currentOdometer, record.odometer);
        } catch (error) {
          reject(error);
          return;
        }

        const now = new Date().toISOString();
        const storedRecord = { ...record, createdAt: now, updatedAt: now };
        const initialOdometer = vehicle.initialOdometer ?? vehicle.currentOdometer;
        delete storedRecord.id;
        const addRequest = transaction.objectStore(storeName).add(storedRecord);

        addRequest.onsuccess = () => {
          vehicleStore.put({
            ...vehicle,
            initialOdometer,
            currentOdometer: record.odometer,
            updatedAt: now
          });
          resolve({ ...storedRecord, id: addRequest.result });
        };
        addRequest.onerror = () => reject(addRequest.error || new Error('No se pudo guardar el registro.'));
      };
      vehicleRequest.onerror = () => reject(vehicleRequest.error || new Error('No se pudo consultar el vehículo.'));
    });
  });
}

function deleteRecordAndRecalculateOdometer(indexedDb, storeName, id) {
  return indexedDb.runTransaction(ODOMETER_STORES, 'readwrite', (transaction) => {
    const reads = ODOMETER_STORES.map((name) => getAllInTransaction(transaction, name));
    return Promise.all(reads).then(([vehicles, services, fuelLogs]) => {
      const records = storeName === 'services' ? services : fuelLogs;
      const record = records.find((item) => Number(item.id) === Number(id));
      if (!record) return false;

      transaction.objectStore(storeName).delete(record.id);
      const vehicle = vehicles.find((item) => Number(item.id) === Number(record.vehicleId));
      if (!vehicle) return true;

      const remainingServices = storeName === 'services'
        ? services.filter((item) => item.id !== record.id)
        : services;
      const remainingFuelLogs = storeName === 'fuelLogs'
        ? fuelLogs.filter((item) => item.id !== record.id)
        : fuelLogs;
      const remainingReadings = [...remainingServices, ...remainingFuelLogs]
        .filter((item) => Number(item.vehicleId) === Number(vehicle.id))
        .map((item) => Number(item.odometer))
        .filter(Number.isFinite);
      const baseline = Number(vehicle.initialOdometer ?? vehicle.currentOdometer);
      const currentOdometer = Math.max(baseline, ...remainingReadings);

      transaction.objectStore('vehicles').put({
        ...vehicle,
        initialOdometer: baseline,
        currentOdometer,
        updatedAt: new Date().toISOString()
      });
      return true;
    });
  });
}

export function createDataServices(indexedDb) {
  if (!indexedDb) {
    throw new TypeError('Se requiere un cliente IndexedDB para crear los servicios de datos.');
  }

  const vehicleService = {
    getAll: () => indexedDb.getAll('vehicles'),
    getById: (id) => indexedDb.getById('vehicles', id),

    async create(vehicle) {
      return indexedDb.add('vehicles', {
        ...vehicle,
        initialOdometer: vehicle.currentOdometer,
        active: true
      });
    },

    async update(id, changes) {
      const current = await indexedDb.getById('vehicles', id);
      if (!current) throw new RangeError(`El vehículo #${id} no existe.`);
      if (Object.prototype.hasOwnProperty.call(changes, 'currentOdometer')) {
        assertMonotonicOdometer(current.currentOdometer, changes.currentOdometer);
      }
      const initialOdometer = Object.prototype.hasOwnProperty.call(changes, 'currentOdometer') &&
        changes.currentOdometer !== current.currentOdometer
        ? changes.currentOdometer
        : current.initialOdometer ?? current.currentOdometer;
      return indexedDb.put('vehicles', { ...current, ...changes, id: current.id, initialOdometer });
    },

    async getCascadeImpact(id) {
      const [services, parts, fuelLogs] = await Promise.all([
        indexedDb.getAll('services'),
        indexedDb.getAll('parts'),
        indexedDb.getAll('fuelLogs')
      ]);
      return getVehicleCascadePlan(id, { services, parts, fuelLogs }).impact;
    },

    async deleteCascade(id) {
      const vehicle = await indexedDb.getById('vehicles', id);
      if (!vehicle) throw new RangeError(`El vehículo #${id} no existe.`);

      const [services, parts, fuelLogs] = await Promise.all([
        indexedDb.getAll('services'),
        indexedDb.getAll('parts'),
        indexedDb.getAll('fuelLogs')
      ]);
      const plan = getVehicleCascadePlan(id, { services, parts, fuelLogs });

      await indexedDb.runTransaction(VEHICLE_STORES, 'readwrite', (transaction) => {
        transaction.objectStore('vehicles').delete(plan.vehicleId);
        plan.serviceIds.forEach((serviceId) => transaction.objectStore('services').delete(serviceId));
        plan.partIds.forEach((partId) => transaction.objectStore('parts').delete(partId));
        plan.fuelLogIds.forEach((fuelLogId) => transaction.objectStore('fuelLogs').delete(fuelLogId));
      });
      return plan.impact;
    },

    async getDetailById(id) {
      const vehicle = await indexedDb.getById('vehicles', id);
      if (!vehicle) return null;

      const [services, fuelLogs] = await Promise.all([
        indexedDb.getAll('services'),
        indexedDb.getAll('fuelLogs')
      ]);
      const vehicleServices = services.filter((service) => service.vehicleId === vehicle.id);
      const completedServices = vehicleServices.filter((service) => service.status === 'completed');
      const vehicleFuelLogs = fuelLogs.filter((fuelLog) => fuelLog.vehicleId === vehicle.id);
      const servicesSpent = sumCosts(completedServices);
      const fuelSpent = sumCosts(vehicleFuelLogs);
      const recentRecords = sortRecent([
        ...vehicleServices.map((service) => ({
          kind: 'service',
          date: service.date,
          createdAt: service.createdAt,
          label: `${service.type === 'repair' ? 'Reparación' : 'Mantenimiento'} · ${service.category}`,
          odometer: service.odometer,
          cost: Number(service.totalCost || 0)
        })),
        ...vehicleFuelLogs.map((fuelLog) => ({
          kind: 'fuel',
          date: fuelLog.date,
          createdAt: fuelLog.createdAt,
          label: `Combustible (${Number(fuelLog.liters).toFixed(2)} L)`,
          odometer: fuelLog.odometer,
          cost: Number(fuelLog.totalCost || 0)
        }))
      ]);

      return {
        vehicle,
        summary: {
          totalSpent: servicesSpent + fuelSpent,
          servicesSpent,
          fuelSpent,
          totalCount: vehicleServices.length + vehicleFuelLogs.length
        },
        recentRecords
      };
    }
  };

  const serviceService = {
    getAll: () => indexedDb.getAll('services'),
    getById: (id) => indexedDb.getById('services', id),

    async create(service) {
      const parts = await indexedDb.getAll('parts');
      const totalCost = calculateServiceTotalCost(service, parts);
      return addRecordWithOdometer(indexedDb, 'services', { ...service, totalCost });
    },

    async getDetailById(id) {
      const service = await indexedDb.getById('services', id);
      if (!service) return null;
      const [vehicle, parts] = await Promise.all([
        indexedDb.getById('vehicles', service.vehicleId),
        indexedDb.getAll('parts')
      ]);
      return {
        service,
        vehicle,
        parts: getAssociatedServiceParts(service, parts)
      };
    },

    async changeStatus(id, status) {
      const service = await indexedDb.getById('services', id);
      if (!service) throw new RangeError(`El servicio #${id} no existe.`);
      const parts = await indexedDb.getAll('parts');
      return indexedDb.put('services', changeServiceStatus(service, status, parts));
    },

    async unassignPart(id, partId) {
      const service = await indexedDb.getById('services', id);
      if (!service) throw new RangeError(`El servicio #${id} no existe.`);
      const parts = await indexedDb.getAll('parts');
      return indexedDb.put('services', unassignPartFromService(service, partId, parts));
    },

    async delete(id) {
      return deleteRecordAndRecalculateOdometer(indexedDb, 'services', id);
    }
  };

  const partService = {
    getAll: () => indexedDb.getAll('parts'),

    async create(part) {
      validatePartCosts(part);
      return indexedDb.add('parts', part);
    },

    async createForService(part, serviceId) {
      validatePartCosts(part);
      return indexedDb.runTransaction(['parts', 'services'], 'readwrite', (transaction) => {
        const partsStore = transaction.objectStore('parts');
        const servicesStore = transaction.objectStore('services');
        const serviceRequest = servicesStore.get(Number(serviceId));
        const partsRequest = partsStore.getAll();

        return Promise.all([
          getRequestResult(serviceRequest, 'el servicio'),
          getRequestResult(partsRequest, 'los repuestos')
        ]).then(([service, parts]) => {
          if (!service) throw new RangeError(`El servicio #${serviceId} no existe.`);

          const now = new Date().toISOString();
          const storedPart = { ...part, createdAt: now, updatedAt: now };
          delete storedPart.id;
          const addRequest = partsStore.add(storedPart);

          return getRequestResult(addRequest, 'el repuesto').then((id) => {
            const addedPart = { ...storedPart, id };
            const updatedService = assignPartToService(service, addedPart, [...parts, addedPart]);
            servicesStore.put(updatedService);
            return addedPart;
          });
        });
      });
    },

    async getDetailById(id) {
      const part = await indexedDb.getById('parts', id);
      if (!part) return null;
      const [vehicles, services] = await Promise.all([
        indexedDb.getAll('vehicles'),
        indexedDb.getAll('services')
      ]);
      const associationIndex = buildPartAssociationIndex(services);
      return {
        part,
        vehicle: vehicles.find((vehicle) => vehicle.id === part.vehicleId) || null,
        linkedService: getPartAssociation(part.id, associationIndex)
      };
    },

    async delete(id) {
      const part = await indexedDb.getById('parts', id);
      if (!part) return false;
      const [parts, services] = await Promise.all([
        indexedDb.getAll('parts'),
        indexedDb.getAll('services')
      ]);
      const remainingParts = parts.filter((record) => record.id !== part.id);
      const servicesToUpdate = services
        .filter((service) => (service.partIds || []).some((partId) => Number(partId) === part.id))
        .map((service) => unassignPartFromService(service, part.id, remainingParts));

      await indexedDb.runTransaction(['parts', 'services'], 'readwrite', (transaction) => {
        transaction.objectStore('parts').delete(part.id);
        servicesToUpdate.forEach((service) => transaction.objectStore('services').put(service));
      });
      return true;
    }
  };

  const fuelService = {
    getAll: () => indexedDb.getAll('fuelLogs'),

    async create(fuelLog) {
      calculateFuelTotalCost(fuelLog.liters, fuelLog.pricePerLiter);
      calculateFuelTotals([fuelLog], new Map());
      return addRecordWithOdometer(indexedDb, 'fuelLogs', fuelLog);
    },

    async delete(id) {
      return deleteRecordAndRecalculateOdometer(indexedDb, 'fuelLogs', id);
    }
  };

  return { vehicleService, serviceService, partService, fuelService };
}
