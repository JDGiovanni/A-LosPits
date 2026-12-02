const DB_NAME = 'ALosPitsDB';
const DB_VERSION = 1;

export class IndexedDbClient {
  constructor({ onBlocked, onVersionChange } = {}) {
    this.db = null;
    this.onBlocked = onBlocked;
    this.onVersionChange = onVersionChange;
  }

  open() {
    if (this.db) return Promise.resolve(this.db);

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains('vehicles')) {
          const vStore = db.createObjectStore('vehicles', { keyPath: 'id', autoIncrement: true });
          vStore.createIndex('alias', 'alias', { unique: false });
          vStore.createIndex('type', 'type', { unique: false });
          vStore.createIndex('fuelType', 'fuelType', { unique: false });
          vStore.createIndex('active', 'active', { unique: false });
        }

        if (!db.objectStoreNames.contains('services')) {
          const sStore = db.createObjectStore('services', { keyPath: 'id', autoIncrement: true });
          sStore.createIndex('vehicleId', 'vehicleId', { unique: false });
          sStore.createIndex('date', 'date', { unique: false });
          sStore.createIndex('type', 'type', { unique: false });
          sStore.createIndex('category', 'category', { unique: false });
          sStore.createIndex('status', 'status', { unique: false });
          sStore.createIndex('partIds', 'partIds', { unique: false, multiEntry: true });
        }

        if (!db.objectStoreNames.contains('parts')) {
          const pStore = db.createObjectStore('parts', { keyPath: 'id', autoIncrement: true });
          pStore.createIndex('vehicleId', 'vehicleId', { unique: false });
          pStore.createIndex('date', 'date', { unique: false });
          pStore.createIndex('category', 'category', { unique: false });
        }

        if (!db.objectStoreNames.contains('fuelLogs')) {
          const fStore = db.createObjectStore('fuelLogs', { keyPath: 'id', autoIncrement: true });
          fStore.createIndex('vehicleId', 'vehicleId', { unique: false });
          fStore.createIndex('date', 'date', { unique: false });
          fStore.createIndex('fullTank', 'fullTank', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;

        this.db.onversionchange = () => {
          this.db.close();
          this.db = null;
          if (typeof this.onVersionChange === 'function') {
            this.onVersionChange();
          }
        };

        resolve(this.db);
      };

      request.onerror = (event) => {
        reject(this._normalizeError(event.target.error));
      };

      request.onblocked = () => {
        if (typeof this.onBlocked === 'function') {
          this.onBlocked();
        }
        reject(new Error('La actualización de la base de datos está bloqueada por otra pestaña abierta.'));
      };
    });
  }

  _normalizeError(err) {
    if (!err) return new Error('Error desconocido en IndexedDB.');
    if (err.name === 'QuotaExceededError') {
      return new Error('El almacenamiento local está lleno (QuotaExceededError). Exporta un respaldo JSON desde Ajustes para liberar espacio.');
    }
    return new Error(err.message || 'Error al operar con IndexedDB.');
  }

  async getAll(storeName) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(this._normalizeError(req.error));
    });
  }

  async getById(storeName, id) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(Number(id));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(this._normalizeError(req.error));
    });
  }

  async add(storeName, record) {
    const db = await this.open();
    const now = new Date().toISOString();
    const item = {
      ...record,
      createdAt: record.createdAt || now,
      updatedAt: now
    };
    delete item.id;

    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.add(item);

      req.onsuccess = () => resolve({ ...item, id: req.result });
      req.onerror = () => reject(this._normalizeError(req.error));
      tx.onabort = () => reject(this._normalizeError(tx.error));
    });
  }

  async put(storeName, record) {
    const db = await this.open();
    const item = {
      ...record,
      updatedAt: new Date().toISOString()
    };

    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(item);

      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(this._normalizeError(req.error));
      tx.onabort = () => reject(this._normalizeError(tx.error));
    });
  }

  async delete(storeName, id) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(Number(id));

      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(this._normalizeError(req.error));
      tx.onabort = () => reject(this._normalizeError(tx.error));
    });
  }

  async runTransaction(storeNames, mode, workFn) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, mode);
      let result;

      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(this._normalizeError(tx.error));
      tx.onabort = () => reject(this._normalizeError(tx.error));

      Promise.resolve()
        .then(() => workFn(tx))
        .then((res) => {
          result = res;
        })
        .catch((err) => {
          try {
            tx.abort();
          } catch (_) {}
          reject(this._normalizeError(err));
        });
    });
  }
}