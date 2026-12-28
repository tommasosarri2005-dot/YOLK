/**
 * I dati dell'app: un solo oggetto, salvato per intero nel localStorage.
 * Il significato di ogni campo è spiegato in docs/dati.md.
 */
import { DEFAULT_SHOP_DAY, STORAGE_KEY } from './config.js';
import { STARTER_DIET } from './data/starter-diet.js';
import { clone } from './utils/objects.js';

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export function createEmptyState() {
  return {
    diet: null,
    previousDiet: null,
    done: {},
    prepared: {},
    changes: {},
    bought: {},
    stock: {},
    extras: [],
    foods: {},
    settings: { shopDay: DEFAULT_SHOP_DAY, since: Date.now() },
  };
}

/** Al primo avvio c'è già la dieta di partenza. */
const createFirstState = () => ({ ...createEmptyState(), diet: clone(STARTER_DIET) });

/** Aggiunge i campi mancanti nei dati salvati da versioni più vecchie e scarta quelli rovinati. */
function withDefaults(saved) {
  if (!isObject(saved)) return createFirstState();
  const state = { ...saved };
  for (const [key, fallback] of Object.entries(createEmptyState())) {
    const isValid = Array.isArray(fallback) ? Array.isArray(state[key]) : isObject(state[key]);
    if (!isValid) state[key] = fallback;
  }
  if (state.diet && (!Array.isArray(state.diet.week) || state.diet.week.length !== 7)) {
    state.diet = null;
  }
  state.settings = { ...createEmptyState().settings, ...state.settings };
  return state;
}

function load() {
  try {
    return withDefaults(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return createFirstState();
  }
}

export let state = load();

export function replaceState(next) {
  state = withDefaults(next);
}

let saveFailed = false;
let handleSaveError = () => {};

/** Avvisa una volta sola quando la memoria è piena, finché un salvataggio non riesce di nuovo. */
export function onSaveError(handler) {
  handleSaveError = handler;
}

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    if (!saveFailed) handleSaveError();
    saveFailed = true;
  }
}
