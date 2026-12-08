/**
 * Validações compartilhadas entre os formulários dos 14 módulos.
 */

export function validateRequired(value, label) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return `O campo "${label}" é obrigatório.`;
  }
  return null;
}

export function validateMaxLength(value, max, label) {
  if (value && String(value).length > max) {
    return `O campo "${label}" deve ter no máximo ${max} caracteres.`;
  }
  return null;
}

export function validatePositiveNumber(value, label, { allowZero = false } = {}) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const num = Number(value);
  if (Number.isNaN(num)) {
    return `O campo "${label}" deve ser um número válido.`;
  }
  if (allowZero ? num < 0 : num <= 0) {
    return allowZero
      ? `O campo "${label}" não pode ser negativo.`
      : `O campo "${label}" deve ser maior que zero.`;
  }
  return null;
}

export function validateEmail(value) {
  if (!value || String(value).trim() === '') return null;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(String(value).trim())) {
    return 'Informe um e-mail válido.';
  }
  return null;
}
