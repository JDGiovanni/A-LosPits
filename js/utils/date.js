function pad(value) {
  return String(value).padStart(2, '0');
}

function formatLocalDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDateOnly(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new RangeError(`Fecha ISO no válida: ${value}`);
  }
  return date;
}

export function toISODate(value = new Date()) {
  if (typeof value === 'string') {
    const dateOnly = parseDateOnly(value);
    if (dateOnly) return formatLocalDate(dateOnly);
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError('No se puede convertir un valor inválido a fecha ISO.');
  }
  return formatLocalDate(date);
}

export function getDateRange(period, { fromDate, toDate, now = new Date() } = {}) {
  const currentDate = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(currentDate.getTime())) {
    throw new RangeError('La fecha de referencia del período no es válida.');
  }

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  if (period === 'custom' || period === 'range') {
    return {
      start: fromDate ? toISODate(fromDate) : '1900-01-01',
      end: toDate ? toISODate(toDate) : '2999-12-31'
    };
  }

  if (period === 'month') {
    return {
      start: toISODate(new Date(year, month, 1)),
      end: toISODate(new Date(year, month + 1, 0))
    };
  }

  if (period === 'quarter') {
    const quarterStartMonth = Math.floor(month / 3) * 3;
    return {
      start: toISODate(new Date(year, quarterStartMonth, 1)),
      end: toISODate(new Date(year, quarterStartMonth + 3, 0))
    };
  }

  if (period === 'year') {
    return {
      start: toISODate(new Date(year, 0, 1)),
      end: toISODate(new Date(year, 11, 31))
    };
  }

  throw new RangeError(`Período no admitido: ${period}`);
}
