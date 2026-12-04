const KM_PER_MILE = 1.609344;

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function toDate(value) {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnly) {
      const [, year, month, day] = dateOnly.map(Number);
      const date = new Date(year, month - 1, day);
      if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
      ) {
        return null;
      }
      return date;
    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function createFormatter({
  currency = 'USD',
  dateFormat = 'es-VE',
  distanceUnit = 'km'
} = {}) {
  if (!['km', 'mi'].includes(distanceUnit)) {
    throw new RangeError(`Unidad de distancia no admitida: ${distanceUnit}`);
  }

  const locale = dateFormat === 'iso' ? 'en-CA' : dateFormat;
  const numberFormatter = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2
  });
  const currencyFormatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency
  });
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  return Object.freeze({
    number(value) {
      const number = toFiniteNumber(value);
      return number === null ? '—' : numberFormatter.format(number);
    },
    currency(value) {
      const number = toFiniteNumber(value);
      return number === null ? '—' : currencyFormatter.format(number);
    },
    distance(value) {
      const number = toFiniteNumber(value);
      if (number === null) return '—';
      const distance = distanceUnit === 'mi' ? number / KM_PER_MILE : number;
      return `${numberFormatter.format(distance)} ${distanceUnit}`;
    },
    date(value) {
      const date = toDate(value);
      if (!date) return '—';
      if (dateFormat === 'iso') {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
      return dateFormatter.format(date);
    }
  });
}
