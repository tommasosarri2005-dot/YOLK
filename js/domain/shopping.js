/** La lista della spesa di ogni settimana, ricavata dai pasti e da quello che c'è già in casa. */
import { save, state } from '../state.js';
import { mondayOf } from '../utils/dates.js';
import { tidy } from '../utils/numbers.js';
import { createId, setEntry } from '../utils/objects.js';
import { dietWeeks } from './calendar.js';
import { getFood } from './foods.js';
import { uneatenFoods } from './leftovers.js';
import { planPurchase, purchaseShort, toNet } from './packs.js';
import { purchaseCost } from './prices.js';
import { simulateWeek, totalOf, weekNeeds } from './stock.js';

/** Gli alimenti di tutta la dieta con la quantità totale, dal nome. */
export function dietFoods() {
  const totals = new Map();
  for (const needs of dietWeeks().map(weekNeeds)) {
    for (const [id, uses] of needs) totals.set(id, tidy((totals.get(id) || 0) + totalOf(uses)));
  }
  return [...totals]
    .map(([id, amount]) => ({ food: getFood(id), amount }))
    .sort((a, b) => a.food.name.localeCompare(b.food.name, 'it'));
}

/* ---------- Le liste ---------- */

/** Quante settimane dura un acquisto: fino alla prima in cui lo stesso alimento va ricomprato. */
function addDuration(rows, index) {
  const row = rows[index];
  if (!row || !(row.purchase || row.bought)) return;
  const later = rows.slice(index + 1);
  const next = later.findIndex((other) => other?.purchase || other?.bought);
  const lastUse = rows.findLastIndex((other) => other?.need > 0);
  row.lastsUntilEnd = next < 0 && lastUse > index;
  row.lastsWeeks = next < 0 ? lastUse - index + 1 : next + 1;
}

const boughtIds = (monday) => Object.keys(state.bought[monday] || {});

/**
 * Le liste di tutte le settimane.
 * @returns {Map<string, Array>} lunedì -> righe; ogni riga dice quanto serve (`need`), quanto c'è
 *   già (`atHome`), cosa è stato comprato (`bought`, `cost`) e cosa manca ancora (`purchase`)
 */
export function shoppingLists() {
  const weeks = dietWeeks();
  const needs = weeks.map(weekNeeds);
  const lists = new Map(weeks.map((monday) => [monday, []]));
  // Anche quello comprato e poi non più usato, perché si è cambiato pasto, resta in lista.
  const ids = new Set([...needs.flatMap((week) => [...week.keys()]), ...weeks.flatMap(boughtIds)]);
  for (const id of ids) {
    const food = getFood(id);
    const lots = [];
    const rows = weeks.map((monday, index) => {
      const row = simulateWeek(food, needs[index].get(id) || [], lots, monday);
      const { cost = null } = state.bought[monday]?.[id] || {};
      return row.uses.length || row.bought ? { ...row, cost } : null;
    });
    rows.forEach((row, index) => {
      if (!row) return;
      addDuration(rows, index);
      lists.get(weeks[index]).push(row);
    });
  }
  return lists;
}

/**
 * Aggiunge alle righe i pasti non mangiati (`uneaten`) grazie a cui se ne compra di meno. Se ce
 * n'era abbastanza comunque, come per l'olio, non c'è niente da spiegare.
 */
function explainLeftovers(rows, monday) {
  const foods = uneatenFoods(monday);
  return rows.map((row) => {
    const uneaten = foods.get(row.food.id) || [];
    const hadEnough = row.stock - totalOf(uneaten) >= row.need;
    return { ...row, uneaten: row.atHome > 0 && !hadEnough ? uneaten : [] };
  });
}

export const shoppingList = (monday) => explainLeftovers(shoppingLists().get(monday) || [], monday);

/** Un alimento "a piacere" non ha quantità: resta in lista finché non si spunta. */
const isFree = (row) => row.need === 0 && row.uses.some(({ amount }) => amount == null);

export const isToBuy = (row) => Boolean(row.purchase) || (isFree(row) && !row.bought);
export const isBought = (row) => !isToBuy(row) && row.bought > 0;
export const isAtHome = (row) => !isToBuy(row) && !row.bought;

/* ---------- Spuntare ---------- */

function setBought(monday, foodId, record) {
  const week = { ...state.bought[monday] };
  setEntry(week, foodId, record);
  setEntry(state.bought, monday, week);
  // Se si toglie una spunta, il conto a mano non deve più ricordarsi di quell'acquisto.
  const count = state.counts[foodId];
  if (count && mondayOf(count.date) === monday) {
    count.bought = Math.min(count.bought, record?.amount || 0);
  }
}

/** Segna come comprato quello che manca, oppure toglie la spunta. */
export function toggleBought(monday, row) {
  const { food, purchase } = row;
  const before = state.bought[monday]?.[food.id];
  if (isToBuy(row)) {
    const labels = [before?.label, purchase && purchaseShort(food, purchase)].filter(Boolean);
    const cost = purchase ? purchaseCost(food, purchase.gross) : null;
    const total = cost == null && before?.cost == null ? null : (cost || 0) + (before?.cost || 0);
    setBought(monday, food.id, {
      amount: tidy(row.bought + (purchase?.net || 1)),
      label: labels.join(' + '),
      ...(total != null && { cost: tidy(total) }),
    });
  } else {
    setBought(monday, food.id, null);
  }
  save();
}

/** "Ne ho preso un'altra quantità": quella vera, come si compra (con lo scarto). */
export function setBoughtAmount(monday, food, gross) {
  const cost = purchaseCost(food, gross);
  setBought(
    monday,
    food.id,
    gross > 0
      ? {
          amount: toNet(food, gross),
          label: purchaseShort(food, { gross, packs: [] }),
          ...(cost != null && { cost }),
        }
      : null,
  );
  save();
}

/** Quanto si propone di comprare, o quanto si è già comprato, nell'unità del negozio. */
export const suggestedGross = (food, row) =>
  row.purchase?.gross ?? planPurchase(food, row.bought || row.need).gross;

/** Segna come comprato tutto quello che manca nella settimana. */
export function buyEverything(monday) {
  shoppingList(monday)
    .filter(isToBuy)
    .forEach((row) => toggleBought(monday, row));
  extrasOf(monday)
    .filter(({ isDone }) => !isDone)
    .forEach(({ id }) => toggleExtra(id, monday));
}

/** Cosa si è comprato, come era scritto nella lista. */
export const boughtLabel = (monday, foodId) => state.bought[monday]?.[foodId]?.label || '';

/** Dice quanto ce n'era in casa prima della spesa; `null` torna al conto dell'app. */
export function setStock(foodId, monday, amount) {
  setEntry(state.stock, foodId, amount == null ? null : { monday, amount });
  save();
}

/* ---------- Aggiunte a mano ---------- */

/** Le aggiunte non comprate passano alla settimana dopo; quelle comprate restano dov'erano. */
export const extrasOf = (monday) =>
  state.extras.filter(({ week, isDone }) => (isDone ? week === monday : week <= monday));

/** I nomi già usati, dal più recente, per riscriverli con un tocco. */
export function extraSuggestions(monday) {
  const shown = extrasOf(monday).map(({ name }) => name);
  const names = state.extras.map(({ name }) => name).reverse();
  return [...new Set(names)].filter((name) => !shown.includes(name)).slice(0, 6);
}

export function addExtra(monday, name) {
  state.extras.push({ id: createId(), week: monday, name, isDone: false });
  save();
}

export function toggleExtra(id, monday) {
  const extra = state.extras.find((item) => item.id === id);
  if (!extra) return;
  extra.isDone = !extra.isDone;
  extra.week = monday;
  save();
}

export function removeExtra(id) {
  state.extras = state.extras.filter((item) => item.id !== id);
  save();
}

/* ---------- Avanzamento ---------- */

export function listProgress(monday, rows = shoppingList(monday)) {
  const extras = extrasOf(monday);
  const toBuy = rows.filter(isToBuy).length + extras.filter(({ isDone }) => !isDone).length;
  const bought = rows.filter(isBought).length + extras.filter(({ isDone }) => isDone).length;
  return { bought, total: toBuy + bought };
}
