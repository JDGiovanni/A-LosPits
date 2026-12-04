export function isRequiredText(value, maxLength = Infinity) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= maxLength
  );
}

export function isIntegerInRange(value, min, max = Infinity) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function isFiniteNumberInRange(
  value,
  min,
  max = Infinity,
  { minExclusive = false } = {}
) {
  if (!Number.isFinite(value)) return false;
  return (minExclusive ? value > min : value >= min) && value <= max;
}

export function isValidPlate(value) {
  return typeof value === 'string' && /^[A-Z0-9-]{1,12}$/i.test(value);
}
