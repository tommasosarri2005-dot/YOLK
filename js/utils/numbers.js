const round2 = (value) => Math.round(value * 100) / 100;

/** Toglie gli errori dei decimali: 0.1 + 0.2 -> 0.3 */
export const tidy = round2;

/** Arrotonda per eccesso, senza farsi ingannare dai decimali: (300 / 0.6) resta 500. */
export const roundUpTo = (value, step) => Math.ceil(round2(value) / step) * step;

/** Numero scritto a mano, con virgola o punto. `null` se non è un numero. */
export function parseNumber(text) {
  const number = parseFloat(
    String(text ?? '')
      .trim()
      .replace(',', '.'),
  );
  return Number.isNaN(number) ? null : number;
}

/** 11.25 -> "11,25"; senza valore -> "—" */
export function formatNumber(value) {
  if (value == null || value === '') return '—';
  return String(round2(value)).replace('.', ',');
}

/** Con i punti delle migliaia: 12500 -> "12.500" */
export const formatInteger = (value) => String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, '.');

export const sum = (list, pick = (item) => item) =>
  list.reduce((total, item) => total + pick(item), 0);

export const average = (list) => (list.length ? sum(list) / list.length : null);

export const roundTo = (value, step) => Math.round(value / step) * step;

/** 38.5 -> "38,50 €" */
export const formatMoney = (value) => `${value.toFixed(2).replace('.', ',')} €`;
