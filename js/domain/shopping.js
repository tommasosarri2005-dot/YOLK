/**
 * La lista della spesa di ogni settimana.
 *
 * Tutta la dieta viene percorsa dalla prima settimana all'ultima, come una dispensa vera: quello
 * che si compra entra in casa con una scadenza, i pasti lo consumano in ordine di data e quello che
 * avanza resta per dopo. Così la pasta comprata la prima settimana non torna in lista finché non è
 * finita, mentre l'insalata si ricompra ogni volta.
 */
import { save, state } from '../state.js';
import { addDays, today } from '../utils/dates.js';
import { sum, tidy } from '../utils/numbers.js';
import { createId } from '../utils/objects.js';
import { dietWeeks, shoppingDate, weekDietDates } from './calendar.js';
import { getFood } from './foods.js';
import { mealsOf } from './meals.js';
import { planPurchase, purchaseShort } from './packs.js';

/** Sotto questa quantità quello che resta non conta: sono gli arrotondamenti. */
const CRUMBS = 0.5;

/* ---------- Quanto serve ---------- */

/** Gli alimenti di una settimana: `Map id -> [{ date, slot, amount, how }]`, in ordine di data. */
export function weekNeeds(monday) {
  const needs = new Map();
  for (const date of weekDietDates(monday)) {
    for (const { slot, meal } of mealsOf(date)) {
      for (const { food, amount, how } of meal.items) {
        if (!needs.has(food)) needs.set(food, []);
        needs.get(food).push({ date, slot, amount, how });
      }
    }
  }
  return needs;
}

const totalOf = (uses) => tidy(sum(uses, ({ amount }) => amount || 0));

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

/* ---------- La dispensa ---------- */

/** Toglie dalla dispensa quello che serve. @returns quanto manca */
function consume(lots, uses) {
  let missing = 0;
  for (const { date, amount } of uses) {
    let needed = amount || 0;
    for (const lot of lots) {
      if (needed <= 0) break;
      if (lot.expires < date) continue;
      const taken = Math.min(lot.amount, needed);
      lot.amount = tidy(lot.amount - taken);
      needed = tidy(needed - taken);
    }
    missing += needed;
  }
  return tidy(missing);
}

const copyLots = (lots) => lots.map((lot) => ({ ...lot }));
const available = (lots, date) =>
  tidy(
    sum(
      lots.filter((lot) => lot.expires >= date),
      (lot) => lot.amount,
    ),
  );

/** Quello che si compra basta sempre almeno per la settimana per cui è stato comprato. */
function createLot(food, amount, monday) {
  const expires = addDays(shoppingDate(monday), food.lasts);
  const sunday = addDays(monday, 6);
  return { amount, expires: expires > sunday ? expires : sunday };
}

/**
 * In una settimana passata le voci non spuntate non sono state comprate, ma solo se la lista è
 * stata usata: chi non l'ha mai aperta avrà fatto la spesa lo stesso.
 */
const isSkipped = (monday) =>
  addDays(monday, 6) < today() && Object.keys(state.bought[monday] || {}).length > 0;

function simulateWeek(food, uses, lots, monday) {
  const manual = state.stock[food.id];
  if (manual?.monday === monday) lots.splice(0, Infinity, createLot(food, manual.amount, monday));
  const need = totalOf(uses);
  const atHome = Math.min(need, available(lots, monday));
  const bought = state.bought[monday]?.[food.id]?.amount || 0;
  if (bought) lots.push(createLot(food, bought, monday));

  const missing = consume(copyLots(lots), uses);
  const purchase = missing > CRUMBS && !isSkipped(monday) ? planPurchase(food, missing) : null;
  if (purchase) lots.push(createLot(food, purchase.net, monday));
  consume(lots, uses);
  const nextMonday = addDays(monday, 7);
  const kept = lots.filter((lot) => lot.amount > CRUMBS && lot.expires >= nextMonday);
  const wasted = tidy(available(lots, monday) - sum(kept, (lot) => lot.amount));
  lots.splice(0, Infinity, ...kept);
  return {
    food,
    uses,
    need,
    atHome,
    bought,
    missing,
    purchase,
    left: available(lots, nextMonday),
    wasted,
  };
}

/** Quante settimane dura un acquisto: fino alla prima in cui lo stesso alimento va ricomprato. */
function addDuration(rows, index, weeks) {
  const row = rows[index];
  if (!row || !(row.purchase || row.bought)) return;
  const later = rows.slice(index + 1);
  const next = later.findIndex((other) => other?.purchase || other?.bought);
  const lastUse = rows.findLastIndex((other) => other?.need > 0);
  row.lastsUntilEnd = next < 0 && lastUse > index;
  row.lastsWeeks = next < 0 ? lastUse - index + 1 : next + 1;
  row.weeksLeft = weeks.length - index;
}

/**
 * Le liste di tutte le settimane.
 * @returns {Map<string, Array>} lunedì -> righe; ogni riga dice quanto serve (`need`), quanto c'è
 *   già (`atHome`), cosa è stato comprato (`bought`) e cosa manca ancora (`purchase`)
 */
export function shoppingLists() {
  const weeks = dietWeeks();
  const needs = weeks.map(weekNeeds);
  const lists = new Map(weeks.map((monday) => [monday, []]));
  const ids = new Set(needs.flatMap((week) => [...week.keys()]));
  for (const id of ids) {
    const food = getFood(id);
    const lots = [];
    const rows = weeks.map((monday, index) => {
      const row = simulateWeek(food, needs[index].get(id) || [], lots, monday);
      return row.uses.length || row.bought ? row : null;
    });
    rows.forEach((row, index) => {
      if (!row) return;
      addDuration(rows, index, weeks);
      lists.get(weeks[index]).push(row);
    });
  }
  return lists;
}

export const shoppingList = (monday) => shoppingLists().get(monday) || [];

/** Un alimento "a piacere" non ha quantità: resta in lista finché non si spunta. */
const isFree = (row) => row.need === 0 && row.uses.some(({ amount }) => amount == null);

export const isToBuy = (row) => Boolean(row.purchase) || (isFree(row) && !row.bought);
export const isBought = (row) => !isToBuy(row) && row.bought > 0;
export const isAtHome = (row) => !isToBuy(row) && !row.bought;

/* ---------- Spuntare ---------- */

/** Segna come comprato quello che manca, oppure toglie la spunta. */
export function toggleBought(monday, row) {
  const week = { ...state.bought[monday] };
  const { food, purchase } = row;
  if (isToBuy(row)) {
    const labels = [week[food.id]?.label, purchase && purchaseShort(food, purchase)];
    week[food.id] = {
      amount: tidy(row.bought + (purchase?.net || 1)),
      label: labels.filter(Boolean).join(' + '),
    };
  } else {
    delete week[food.id];
  }
  if (Object.keys(week).length) state.bought[monday] = week;
  else delete state.bought[monday];
  save();
}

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

/** Dice quanto ce n'è già in casa all'inizio della settimana; `null` torna al conto dell'app. */
export function setStock(foodId, monday, amount) {
  if (amount == null) delete state.stock[foodId];
  else state.stock[foodId] = { monday, amount };
  save();
}

export const stockOf = (foodId, monday) =>
  state.stock[foodId]?.monday === monday ? state.stock[foodId].amount : null;

/* ---------- Aggiunte a mano ---------- */

/** Le aggiunte non comprate passano alla settimana dopo; quelle comprate restano dov'erano. */
export const extrasOf = (monday) =>
  state.extras.filter(({ week, isDone }) => (isDone ? week === monday : week <= monday));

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
