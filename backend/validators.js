export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function hasOnlyFields(value, allowedFields) {
  return isRecord(value) && Object.keys(value).every((field) => allowedFields.includes(field));
}

export function isValidName(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 100;
}

export function isValidPassword(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 128;
}
