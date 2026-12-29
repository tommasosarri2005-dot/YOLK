/**
 * I dati dell'app: un solo oggetto, salvato per intero nel localStorage.
 * Il significato di ogni campo è spiegato in docs/dati.md.
 */
import { DEFAULT_SETTINGS, STORAGE_KEY } from './config.js';
import { STARTER_DIET } from './data/starter-diet.js';
import { clone, isObject } from './utils/objects.js';

export function createEmptyState() {
  return {
    diet: null,
    previousDiet: null,
    done: {},
    prepared: {},
    changes: {},
    movedDays: {},
    pauses: [],
    eaten: {},
    diary: {},
    water: {},
    weights: {},
    savedMeals: [],
    cooking: {},
    bought: {},
    stock: {},
    counts: {},
    prices: {},
    extras: [],
    foods: {},
    avoided: [],
    settings: { ...clone(DEFAULT_SETTINGS), since: Date.now() },
  };
}

/** Al primo avvio c'è già la dieta di partenza. */
const createFirstState = () => ({ ...createEmptyState(), diet: readDiet(clone(STARTER_DIET)) });

/* ---------- Dati di versioni vecchie o rovinati ---------- */

const isMeal = (meal) => isObject(meal) && Array.isArray(meal.items);
const isWeek = (week) =>
  Array.isArray(week) && week.length === 7 && week.every((day) => isObject(day?.meals));

/** Fino alla versione 4 una dieta aveva una settimana sola, in `week`. */
function readDiet(diet) {
  if (!isObject(diet)) return null;
  const { week, weeks = [week], ...details } = diet;
  const isValid = Array.isArray(weeks) && weeks.length > 0 && weeks.every(isWeek);
  return isValid && details.start <= details.end ? { ...details, weeks } : null;
}

/** La cottura in corso, oppure niente. */
const readCooking = (cooking) =>
  isMeal(cooking.meal) && [cooking.portions, cooking.startedAt].every(Number.isFinite)
    ? cooking
    : {};

/** Un'impostazione rovinata torna al valore di partenza, le altre restano. */
function readSettings(settings) {
  const defaults = createEmptyState().settings;
  const kindOf = (value) =>
    Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  const isValid = ([key, value]) => !(key in defaults) || kindOf(value) === kindOf(defaults[key]);
  return { ...defaults, ...Object.fromEntries(Object.entries(settings).filter(isValid)) };
}

/** Tiene solo le voci fatte come devono essere. */
const keepValid = (record, isValid) =>
  Object.fromEntries(Object.entries(record).filter(([, value]) => isValid(value)));

const VALID_ENTRIES = {
  done: Array.isArray,
  prepared: Array.isArray,
  changes: (day) => isObject(day) && Object.values(day).every(isMeal),
  movedDays: (date) => typeof date === 'string',
  eaten: (list) => Array.isArray(list) && list.every(({ meal }) => isMeal(meal)),
  diary: isObject,
  water: Number.isFinite,
  weights: Number.isFinite,
  bought: isObject,
  stock: isObject,
  counts: isObject,
  prices: isObject,
  foods: isObject,
};

/** Aggiunge i campi mancanti nei dati salvati da versioni più vecchie e scarta quelli rovinati. */
function withDefaults(saved) {
  if (!isObject(saved)) return createFirstState();
  const state = { ...saved };
  for (const [key, fallback] of Object.entries(createEmptyState())) {
    const isValid = Array.isArray(fallback) ? Array.isArray(state[key]) : isObject(state[key]);
    if (!isValid) state[key] = fallback;
    else if (VALID_ENTRIES[key]) state[key] = keepValid(state[key], VALID_ENTRIES[key]);
  }
  state.diet = readDiet(state.diet);
  state.previousDiet = readDiet(state.previousDiet);
  state.cooking = readCooking(state.cooking);
  state.settings = readSettings(state.settings);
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

let handleSave = () => {};

/** Chiamato dopo ogni salvataggio: serve a chi tiene una copia dei dati altrove. */
export function onSave(handler) {
  handleSave = handler;
}

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    if (!saveFailed) handleSaveError();
    saveFailed = true;
  }
  handleSave();
}
