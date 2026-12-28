/** Il catalogo degli alimenti con le modifiche e le aggiunte dell'utente. */
import { FOODS } from '../data/foods.js';
import { save, state } from '../state.js';
import { formatNumber } from '../utils/numbers.js';
import { normalizeText } from '../utils/text.js';

/** Parole che indicano un altro prodotto: "patate dolci", "hamburger vegetale", "latte di soia". */
const OTHER_FOOD =
  /^(?:vegetal[ei]|vegan[oaie]|soia|dolc[ei]|secch[ie]|venere|farina|latte|cocco)$/i;

const CUSTOM_PREFIX = 'x-';

/** Un alimento sconosciuto si compra a peso ogni settimana, finché l'utente non dice altro. */
const UNKNOWN_FOOD = { aisle: 'other', lasts: 6, fridge: null };

/** @returns l'alimento completo; esiste sempre, anche se il catalogo non lo conosce più */
export function getFood(id) {
  const food = { ...UNKNOWN_FOOD, name: id, unit: 'g', ...FOODS[id], ...state.foods[id] };
  return { id, aliases: [], ...food, short: food.short ?? (FOODS[id] ? null : food.name) };
}

const allFoodIds = () => [...new Set([...Object.keys(FOODS), ...Object.keys(state.foods)])];

/** Cambia solo i campi indicati; `undefined` rimette il valore del catalogo. */
export function editFood(id, fields) {
  const edited = { ...state.foods[id], ...fields };
  for (const [key, value] of Object.entries(edited)) if (value === undefined) delete edited[key];
  if (Object.keys(edited).length) state.foods[id] = edited;
  else delete state.foods[id];
  save();
}

/* ---------- Riconoscere un alimento dal testo ---------- */

/** "Yogurt Greco 0%" -> ["yogurt", "greco", "0%"] */
export const toWords = (text) =>
  normalizeText(text)
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

function aliasesOf(id) {
  const food = getFood(id);
  return [food.name, food.one, food.many, ...food.aliases].filter(Boolean).map(toWords);
}

/** Posizione di `words` dentro `text` come sequenza continua, oppure -1. */
function findSequence(text, words) {
  for (let start = 0; start + words.length <= text.length; start++) {
    if (words.every((word, offset) => text[start + offset] === word)) return start;
  }
  return -1;
}

/**
 * Cerca l'alimento col nome più lungo contenuto nel testo: "petto di pollo" vince su "pollo".
 * @returns {{id: string, rest: string} | null} `rest` è quello che avanza: "sode", "al forno"…
 */
export function matchFood(text) {
  const words = toWords(text);
  let best = null;
  for (const id of allFoodIds()) {
    for (const alias of aliasesOf(id)) {
      const start = alias.length ? findSequence(words, alias) : -1;
      const isBetter = !best || alias.length > best.length;
      if (start >= 0 && isBetter) best = { id, start, length: alias.length };
    }
  }
  if (!best) return null;
  // Il resto si prende dal testo originale, per non perdere accenti e maiuscole.
  const original = text
    .replace(/[’']/g, '$& ')
    .split(/[^\p{L}\p{N}%’']+/u)
    .filter(Boolean);
  const isAligned = original.length === words.length;
  const source = isAligned ? original : words;
  const rest = [...source.slice(0, best.start), ...source.slice(best.start + best.length)];
  if (rest.some((word) => OTHER_FOOD.test(word))) return null;
  return { id: best.id, rest: rest.join(' ') };
}

/** Crea un alimento nuovo e ne restituisce l'id; se esiste già usa quello. */
export function createFood(name, unit) {
  const id = CUSTOM_PREFIX + toWords(name).join('-');
  if (!state.foods[id]) {
    const label = name.charAt(0).toUpperCase() + name.slice(1);
    state.foods[id] = {
      name: label,
      unit,
      aliases: [name.toLowerCase()],
      ...(unit === 'pz' && { one: name, many: name }),
    };
  }
  return id;
}

/** Alimenti simili, scambiabili a parità di peso. */
export function alternativesTo(id) {
  const { group } = getFood(id);
  if (!group) return [];
  return allFoodIds()
    .filter((other) => other !== id)
    .map(getFood)
    .filter((food) => food.group === group);
}

export const isCustomFood = (id) => id.startsWith(CUSTOM_PREFIX);

/* ---------- Quantità scritte ---------- */

/** 1000 g -> "1 kg", 1250 g -> "1,25 kg", 500 ml -> "500 ml" */
export function weightText(amount, unit) {
  if (amount >= 1000) return `${formatNumber(amount / 1000)} ${unit === 'ml' ? 'l' : 'kg'}`;
  return `${formatNumber(Math.round(amount * 10) / 10)} ${unit}`;
}

/** "200 g", "2": quando il nome dell'alimento è già scritto lì accanto. */
export const countOrWeight = (food, amount) =>
  food.unit === 'pz' ? formatNumber(amount) : weightText(amount, food.unit);

/** "200 g", "2 uova", "1 mela": la quantità con il nome solo per gli alimenti che si contano. */
export function amountText(food, amount) {
  if (amount == null) return 'a piacere';
  if (food.unit !== 'pz') return weightText(amount, food.unit);
  return `${formatNumber(amount)} ${amount === 1 ? food.one : food.many}`;
}

/** "200 g di petto di pollo", "2 uova", "insalata a piacere" */
export function foodText(food, amount) {
  const name = dietName(food).toLowerCase();
  if (amount == null) return `${name} a piacere`;
  if (food.unit === 'pz') return amountText(food, amount);
  return `${weightText(amount, food.unit)} di ${name}`;
}

/** Il nome come si scrive in una dieta: "spinaci", non "Spinaci surgelati". */
export const dietName = (food) => food.aliases[0] ?? food.name;
