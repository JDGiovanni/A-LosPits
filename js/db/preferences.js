const PREFIX = 'vm.';

const DEFAULTS = {
  theme: 'light',
  distanceUnit: 'km',
  currency: 'USD',
  dateFormat: 'es-VE',
  defaultVehicleId: '',
  lastPeriod: 'month',
  lastView: 'dashboard',
  dismissedPwaNotices: []
};

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    }
  };
}

export class PreferencesStore {
  constructor(storage) {
    if (storage) {
      this.storage = storage;
      return;
    }

    try {
      this.storage = window.localStorage;
    } catch (_) {
      this.storage = createMemoryStorage();
    }
  }

  _key(name) {
    return `${PREFIX}${name}`;
  }

  get(name) {
    const fallback = DEFAULTS[name];
    try {
      const raw = this.storage.getItem(this._key(name));
      if (raw === null || raw === undefined) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch (_) {
      return fallback;
    }
  }

  set(name, value) {
    try {
      this.storage.setItem(this._key(name), JSON.stringify(value));
    } catch (_) {
      // Si LocalStorage falla o está lleno, la app conserva los valores en memoria
    }
  }

  getAll() {
    return {
      theme: this.get('theme'),
      distanceUnit: this.get('distanceUnit'),
      currency: this.get('currency'),
      dateFormat: this.get('dateFormat'),
      defaultVehicleId: this.get('defaultVehicleId'),
      lastPeriod: this.get('lastPeriod'),
      lastView: this.get('lastView'),
      dismissedPwaNotices: this.get('dismissedPwaNotices')
    };
  }

  saveAll(partialPrefs = {}) {
    Object.keys(DEFAULTS).forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(partialPrefs, key)) {
        this.set(key, partialPrefs[key]);
      }
    });
  }
}