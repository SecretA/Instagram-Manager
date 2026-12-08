export function isRecord(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function isTimestamp(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 8640000000000;
}
