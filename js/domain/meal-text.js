/**
 * Un pasto si scrive come in una dieta: "90 g penne + 200 g petto di pollo + 10 g olio EVO".
 * Qui il testo diventa dati e viceversa.
 *
 * Un pasto è `{ label?, dish?, items }` oppure, quando non ci sono quantità da pesare,
 * `{ kind: 'note' | 'free' | 'out', text, items: [] }`.
 */
import { formatNumber, parseNumber } from '../utils/numbers.js';
import { capitalize, listText, normalizeText } from '../utils/text.js';
import { createFood, dietName, getFood, matchFood } from './foods.js';

const LABEL =
  /^((?:pre|post)[\s-]*(?:palestra|allenamento|workout)|ore\s*\d{1,2}[:.]\d{2})\s*:\s*/i;
const HOUR_LABEL = /^ore/i;
/** "Insalatona: 100 g tonno…", il nome del piatto davanti agli ingredienti. */
const DISH_TITLE = /^([^\d:+]{3,30}):\s+(?=\d+\s*\p{L}*\s+\p{L})/u;
const QUANTITY =
  /^(?:(.*?)\s+con\s+)?(\d+(?:[.,]\d+)?|un[oa]?)\s*(kg|grammi|gr|g|ml|cl|litri|litro|l|cucchiaini?o?|cucchiai?o?)?\.?\s+(?:di\s+)?(.+)$/i;
/** "petto di pollo 200 g", con la quantità in fondo. */
const LAST_QUANTITY =
  /^(\D.*?)[\s:(]+(\d+(?:[.,]\d+)?)\s*(kg|grammi|gr|g|ml|cl|litri|litro|l)\.?\)?$/i;
const WITHOUT_QUANTITY = /\b(a piacere|a volonta|quanto basta|q\.?\s*b|liber[oa])\b\.?/g;
const UNITS = {
  kg: ['g', 1000],
  g: ['g', 1],
  gr: ['g', 1],
  grammi: ['g', 1],
  ml: ['ml', 1],
  cl: ['ml', 10],
  l: ['ml', 1000],
  litro: ['ml', 1000],
  litri: ['ml', 1000],
  // Misure indicative, ma per la spesa bastano.
  cucchiaio: ['g', 10],
  cucchiai: ['g', 10],
  cucchiaino: ['g', 5],
  cucchiaini: ['g', 5],
};

/** Un "+", un ";" oppure una virgola o una "e" prima di un numero: "90 g pasta e 2 uova". */
const SEPARATOR = /^(?:\+|;|,\s+(?=\d)|\s+e\s+(?=\d))/;

/** Divide gli alimenti, senza toccare quello che sta tra parentesi. */
function splitParts(text) {
  const parts = [''];
  let depth = 0;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '(') depth++;
    if (char === ')') depth = Math.max(0, depth - 1);
    const [separator] = (!depth && text.slice(index).match(SEPARATOR)) || [];
    if (separator) {
      parts.push('');
      index += separator.length - 1;
    } else {
      parts[parts.length - 1] += char;
    }
  }
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap(splitWords);
}

const STARTS_WITH_QUANTITY = /^(?:\d|½|mezz[oa]\s|un[oa]?\s)/i;

/**
 * "150 g yogurt con 30 g avena", "100 g tonno e insalata": si divide solo se quello che segue è
 * di sicuro un altro alimento, così "patate al sale e pepe" resta intero.
 */
function splitWords(part) {
  if (!STARTS_WITH_QUANTITY.test(part)) return [part];
  const [first, ...others] = part.split(/\s+con\s+(?=\d)/);
  if (others.length) return [first, ...others].flatMap(splitWords);
  if (part.includes('(')) return [part];
  const pieces = part.split(/,\s+|\s+e\s+/);
  const areFoods = pieces
    .slice(1)
    .every((piece) => STARTS_WITH_QUANTITY.test(piece) || parseFreeAmount(piece));
  return areFoods ? pieces : [part];
}

/** "mela (180 g)" -> { name: "mela", grams: 180 } */
function splitGrams(text) {
  const [, grams] = text.match(/\(\s*(?:circa\s*)?(\d+(?:[.,]\d+)?)\s*g\s*\)/i) || [];
  return { name: text.replace(/\([^)]*\)/g, ' ').trim(), grams: grams ? parseNumber(grams) : null };
}

const parseCount = (text) => (/^un/i.test(text) ? 1 : parseNumber(text));

/** Porta la quantità scritta nell'unità con cui si conta l'alimento. */
function convertAmount(food, count, unit, grams) {
  if (food.unit === 'pz') {
    if (!unit) return { amount: count, grams };
    const pieces = food.pieceGrams ? count / food.pieceGrams : count;
    return { amount: Math.max(0.5, Math.round(pieces * 2) / 2), grams: count };
  }
  if (unit) return { amount: count };
  // "1 zucchina": senza peso si usa quello di un pezzo; se non si conosce, la quantità è libera.
  return { amount: grams ?? (food.pieceGrams ? food.pieceGrams * count : null) };
}

/** "fette" e "fetta", "vasetti" e "vasetto": si confronta la parola senza l'ultima lettera. */
const isSameWord = (first, second) => first.slice(0, -1) === second.slice(0, -1);

/** Quanto pesa una fetta, una tazza o una confezione di quell'alimento; `null` se non si sa. */
function measureAmount(food, word) {
  const [, amount] =
    Object.entries(food.measures || {}).find(([name]) => isSameWord(name, word)) || [];
  return amount ?? food.packs?.find(({ one }) => isSameWord(one, word))?.amount ?? null;
}

/** "2 fette di" pane integrale -> 80 g */
function readMeasure(match, count, unit, grams) {
  const [, word] = match.rest.match(/^(\p{L}+)\s+d[i’'e]\S*$/u) || [];
  const food = getFood(match.id);
  if (!word || unit || food.unit === 'pz') return null;
  const amount = grams ?? measureAmount(food, word.toLowerCase()) * count;
  return amount ? { food: match.id, amount } : null;
}

function createItem(match, count, unit, grams) {
  const measured = readMeasure(match, count, unit, grams);
  if (measured) return measured;
  const food = getFood(match.id);
  const converted = convertAmount(food, count, unit, grams);
  const item = { food: match.id, amount: converted.amount };
  const how = match.rest.replace(/^d[i’']\s*|\s+d[i’']$/i, '');
  if (how) item.how = how;
  const usual = food.pieceGrams ? food.pieceGrams * converted.amount : null;
  if (converted.grams && converted.grams !== usual) item.grams = converted.grams;
  return item;
}

/** Riconosce l'alimento; se non c'è nel catalogo resta il nome, da aggiungere al salvataggio. */
function readItem(text, countText, unitText) {
  const { name, grams } = splitGrams(text);
  const [unit, factor] = UNITS[unitText?.toLowerCase()] || [null, 1];
  const count = parseCount(countText) * factor;
  const match = matchFood(name);
  return match
    ? createItem(match, count, unit, grams)
    : { name, unit: unit || 'pz', amount: count };
}

/** "½", "mezza" -> 0,5; "2-3 noci" -> 3; "n. 2 uova" -> 2; "1.200 g" -> 1200 */
const simplifyNumbers = (text) =>
  text
    .replace(/^(\d{1,3})\.(\d{3})(?=\s*(?:g|gr|grammi|ml)\b)/i, '$1$2')
    .replace(/½|\b1\/2\b|\bmezz[oa]\b/gi, '0,5')
    .replace(/^(\d+)\s*[-–]\s*(\d+)/, '$2')
    .replace(/^n[.°]\s*(?=\d)/i, '');

function parseQuantity(source) {
  const part = simplifyNumbers(source);
  const [, dish, count, unit, name] = part.match(QUANTITY) || [];
  if (name) return { dish, item: readItem(name, count, unit) };
  const [, lastName, lastCount, lastUnit] = part.match(LAST_QUANTITY) || [];
  return lastName ? { item: readItem(lastName, lastCount, lastUnit) } : null;
}

/** "insalata a piacere": un alimento riconosciuto, senza quantità. */
function parseFreeAmount(part) {
  const text = normalizeText(splitGrams(part).name).replace(WITHOUT_QUANTITY, ' ').trim();
  const match = matchFood(text);
  return match && !match.rest ? { item: { food: match.id, amount: null } } : null;
}

/** @returns il pasto, oppure `null` se il testo è vuoto. Gli alimenti nuovi restano senza `food`. */
export function parseMeal(source) {
  const text = source.replace(/\s+/g, ' ').trim();
  if (!text || /^[-–—]+$/.test(text)) return null;
  const [labelText = '', label] = text.match(LABEL) || [];
  const content = text.slice(labelText.length);
  const [title = '', titleDish] = content.match(DISH_TITLE) || [];
  const parts = splitParts(content.slice(title.length));
  const parsed = parts.map((part) => parseQuantity(part) || parseFreeAmount(part));
  if (!parsed.some(Boolean)) {
    return { kind: /sgarro|liber[oa]/i.test(text) ? 'free' : 'note', text, items: [] };
  }
  const items = parsed.map(
    (part, index) => part?.item || { name: parts[index], unit: 'pz', amount: null },
  );
  const dish = titleDish || parsed.find((part) => part?.dish)?.dish;
  const isUseful = label && !HOUR_LABEL.test(label);
  return { ...(isUseful && { label }), ...(dish && { dish }), items };
}

/** Gli alimenti che si pesano ma sono scritti senza peso, come "una fetta di pane". */
export const unweighedNames = (meal) =>
  (meal?.items || [])
    .filter((item) => item.food && item.amount == null && item.how)
    .map((item) => dietName(getFood(item.food)));

export const unknownNames = (meal) =>
  (meal?.items || []).filter((item) => !item.food).map((item) => item.name);

/** Aggiunge al catalogo gli alimenti nuovi: da chiamare solo quando il pasto si salva davvero. */
export function resolveMeal(meal) {
  if (!meal) return null;
  const items = meal.items.map(({ name, unit, ...item }) =>
    item.food ? item : { ...item, food: createFood(name, unit) },
  );
  return { ...meal, items };
}

/* ---------- Dai dati al testo ---------- */

export function itemText(item) {
  const food = getFood(item.food);
  const how = item.how ? ` ${item.how}` : '';
  if (item.amount == null) return `${dietName(food)}${how} a piacere`;
  if (food.unit !== 'pz') {
    return `${formatNumber(item.amount)} ${food.unit} ${dietName(food)}${how}`;
  }
  const grams = pieceWeight(item);
  const name = item.amount === 1 ? food.one : food.many;
  return `${formatNumber(item.amount)} ${name}${how}${grams ? ` (${formatNumber(grams)} g)` : ''}`;
}

/** Il peso dei frutti, che si contano ma si comprano di misura diversa. */
export function pieceWeight(item) {
  const food = getFood(item.food);
  if (item.grams) return item.grams;
  return food.group === 'frutta' && item.amount ? food.pieceGrams * item.amount : null;
}

export function mealToText(meal) {
  if (!meal) return '-';
  if (meal.kind) return meal.text;
  const label = meal.label ? `${meal.label}: ` : '';
  const dish = meal.dish ? `${meal.dish} con ` : '';
  return label + dish + meal.items.map(itemText).join(' + ');
}

/** Titolo breve, "Penne, pollo e spinaci": si leggono solo gli alimenti principali. */
export function mealTitle(meal) {
  if (meal.kind) {
    return meal.text.replace(/\s*\(.*\)\s*/, '').replace(/^\p{Lu}[\p{Lu}\s]+$/u, toSentence);
  }
  const names = [...new Set(meal.items.map((item) => getFood(item.food).short).filter(Boolean))];
  if (!names.length) return meal.dish || itemText(meal.items[0]);
  const list = listText(names.slice(0, 3).map((name) => name.toLowerCase()));
  return meal.dish ? `${meal.dish} con ${list}` : capitalize(list);
}

/** "SGARRO LIBERO" -> "Sgarro libero" */
const toSentence = (text) => text.charAt(0) + text.slice(1).toLowerCase();

/** Quello che sta tra parentesi nei pasti senza quantità: "pizza o cena fuori a piacere". */
export const mealDetail = (meal) => meal.text?.match(/\((.*)\)/)?.[1] ?? '';
