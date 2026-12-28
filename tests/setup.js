/** Un localStorage finto, perché i dati dell'app si possano usare anche fuori dal browser. */
const storage = new Map();

globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};

const store = await import('../js/state.js');
const { parseDiet, resolveDiet } = await import('../js/domain/diet-text.js');

/** Ferma l'orologio: `setNow('2027-01-05T13:00')`. */
export function setNow(time) {
  const now = new Date(time).getTime();
  Date.now = () => now;
}

/** Riparte da dati vuoti. */
export function resetState(fields = {}) {
  store.replaceState({ ...store.createEmptyState(), ...fields });
}

/** Riparte da dati vuoti con la dieta scritta nel testo. */
export function loadDiet(text) {
  resetState();
  store.state.diet = resolveDiet(parseDiet(text).diet);
}
