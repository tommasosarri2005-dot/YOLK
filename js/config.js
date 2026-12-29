/** Mostrate nelle Impostazioni. Il numero deve essere lo stesso di `sw.js`. */
export const APP_VERSION = 8;
export const APP_DATE = '2026-12-29';

/** Chiave dei dati nel localStorage. Cambiarla vuol dire perdere i dati salvati. */
export const STORAGE_KEY = 'yolk-v1';

/** Il collegamento con IRON, tenuto fuori dai dati perché contiene una chiave. */
export const LINK_KEY = 'yolk-link';

export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/**
 * Lo spuntino delle 24:00 appartiene ancora al giorno prima: per la dieta la giornata
 * cambia alle 4 del mattino, non a mezzanotte.
 */
export const DAY_STARTS_AT_HOUR = 4;

/** Valori di partenza delle impostazioni. `shopDay` ha domenica = 0 come `Date.getDay()`. */
export const DEFAULT_SETTINGS = {
  shopDay: 0,
  shopHour: 10,
  prepHour: 18,
  countsWater: true,
  waterGoal: 8,
  weightGoal: 0,
  asksWeight: true,
  aisles: [],
  times: {},
};
