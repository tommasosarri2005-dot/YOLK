export const clone = (value) => JSON.parse(JSON.stringify(value));

export const isObject = (value) =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Scrive un valore in un elenco per chiave; un valore vuoto toglie la voce. */
export function setEntry(record, key, value) {
  const isEmpty =
    value == null ||
    (Array.isArray(value) && !value.length) ||
    (isObject(value) && !Object.keys(value).length);
  if (isEmpty) delete record[key];
  else record[key] = value;
}

let created = 0;

/** Identificativo unico, corto e senza dipendenze. */
export function createId() {
  const random = Math.floor(Math.random() * 1296);
  return Date.now().toString(36) + (created++).toString(36) + random.toString(36);
}
