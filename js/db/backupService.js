import {
  getBackupPreview,
  parseBackupJson,
  serializeBackup,
  validateBackupPayload
} from '../domain/backupDomain.js';

const STORE_NAMES = ['vehicles', 'services', 'parts', 'fuelLogs'];

export class BackupService {
  constructor({ indexedDb, preferences }) {
    if (
      !indexedDb ||
      typeof indexedDb.getAll !== 'function' ||
      typeof indexedDb.runTransaction !== 'function'
    ) {
      throw new TypeError('Se requiere un cliente IndexedDB para administrar respaldos.');
    }
    if (
      !preferences ||
      typeof preferences.getAll !== 'function' ||
      typeof preferences.saveAll !== 'function'
    ) {
      throw new TypeError('Se requiere un almacén de preferencias para administrar respaldos.');
    }

    this.indexedDb = indexedDb;
    this.preferences = preferences;
  }

  async exportJson() {
    const recordsByStore = await this.indexedDb.runTransaction(
      STORE_NAMES,
      'readonly',
      (transaction) => {
        const requests = STORE_NAMES.map((storeName) => new Promise((resolve, reject) => {
          const request = transaction.objectStore(storeName).getAll();
          request.onsuccess = () => resolve([storeName, request.result || []]);
          request.onerror = () => reject(request.error || new Error(`No se pudo leer "${storeName}".`));
        }));
        return Promise.all(requests).then((entries) => Object.fromEntries(entries));
      }
    );
    const json = serializeBackup({
      ...recordsByStore,
      preferences: this.preferences.getAll()
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `a-lospits-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    link.hidden = true;

    try {
      document.body.appendChild(link);
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  }

  validateAndPreview(jsonText) {
    return getBackupPreview(parseBackupJson(jsonText));
  }

  async importParsed(payload, { applyPreferences = false } = {}) {
    const backup = validateBackupPayload(payload);
    await this.indexedDb.runTransaction(STORE_NAMES, 'readwrite', (transaction) => {
      STORE_NAMES.forEach((storeName) => {
        const store = transaction.objectStore(storeName);
        store.clear();
        backup[storeName].forEach((record) => store.put(record));
      });
    });

    if (applyPreferences) {
      this.preferences.saveAll(backup.preferences);
    }

    return {
      vehicles: backup.vehicles.length,
      services: backup.services.length,
      parts: backup.parts.length,
      fuelLogs: backup.fuelLogs.length
    };
  }

  async clearAllData() {
    await this.indexedDb.runTransaction(STORE_NAMES, 'readwrite', (transaction) => {
      STORE_NAMES.forEach((storeName) => transaction.objectStore(storeName).clear());
    });
  }
}
