/**
 * La dispensa: quello che si compra entra in casa con una scadenza, i pasti lo consumano in ordine
 * di data e quello che avanza resta per dopo.
 *
 * Tutta la dieta viene percorsa dalla prima settimana all'ultima. Così la pasta comprata la prima
 * settimana non torna in lista finché non è finita, mentre l'insalata si ricompra ogni volta.
 */
import { state } from '../state.js';
import { addDays, mondayOf, today } from '../utils/dates.js';
import { sum, tidy } from '../utils/numbers.js';
import { dietWeeks, shoppingDate, weekDietDates } from './calendar.js';
import { isMealDone, mealsOf } from './meals.js';
import { planPurchase } from './packs.js';

/** Sotto questa quantità quello che resta non conta: sono gli arrotondamenti. */
const CRUMBS = 0.05;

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

export const totalOf = (uses) => tidy(sum(uses, ({ amount }) => amount || 0));

/* ---------- Scorte con la scadenza ---------- */

/**
 * Toglie dalle scorte quello che serve, prima le più vecchie.
 * @returns {{missing: number, firstMissing: string | null}} quanto manca e da che giorno
 */
export function consume(lots, uses) {
  let missing = 0;
  let firstMissing = null;
  for (const { date, amount } of uses) {
    let needed = amount || 0;
    for (const lot of lots) {
      if (needed <= 0) break;
      if (lot.expires < date) continue;
      const taken = Math.min(lot.amount, needed);
      lot.amount = tidy(lot.amount - taken);
      needed = tidy(needed - taken);
    }
    if (needed > CRUMBS) firstMissing ??= date;
    missing += needed;
  }
  return { missing: tidy(missing), firstMissing };
}

export const copyLots = (lots) => lots.map((lot) => ({ ...lot }));

export const available = (lots, date) =>
  tidy(sum(lots, ({ amount, expires }) => (expires >= date ? amount : 0)));

const replaceLots = (lots, next) => lots.splice(0, Infinity, ...next);

/** Quello che si compra basta sempre almeno per la settimana per cui è stato comprato. */
function createLot(food, amount, monday) {
  const bought = shoppingDate(monday);
  const expires = addDays(bought, food.lasts);
  const sunday = addDays(monday, 6);
  return { amount, bought, expires: expires > sunday ? expires : sunday };
}

/* ---------- Una settimana ---------- */

/** La quantità contata a mano in un giorno di quella settimana. */
function countIn(foodId, monday) {
  const count = state.counts[foodId];
  return count && mondayOf(count.date) === monday ? count : null;
}

const wasEatenBeforeCount = ({ date, slot }, count) =>
  date < count.date || (date === count.date && count.slots.includes(slot));

/**
 * Applica gli acquisti fatti e l'eventuale conto a mano.
 * @returns gli usi ancora da coprire
 */
function stockUp(food, uses, lots, monday) {
  const manual = state.stock[food.id];
  if (manual?.monday === monday) replaceLots(lots, [createLot(food, manual.amount, monday)]);
  const bought = state.bought[monday]?.[food.id]?.amount || 0;
  if (bought) lots.push(createLot(food, bought, monday));
  const count = countIn(food.id, monday);
  if (!count) return uses;
  // Il conto a mano vale più dei calcoli: dopo, si aggiunge solo quello che si compra in più.
  const boughtLater = Math.max(0, bought - count.bought);
  replaceLots(
    lots,
    [count.amount, boughtLater].filter(Boolean).map((amount) => createLot(food, amount, monday)),
  );
  return uses.filter((use) => !wasEatenBeforeCount(use, count));
}

/**
 * In una settimana passata le voci non spuntate non sono state comprate, ma solo se la lista è
 * stata usata: chi non l'ha mai aperta avrà fatto la spesa lo stesso.
 */
const isSkipped = (monday) =>
  addDays(monday, 6) < today() && Object.keys(state.bought[monday] || {}).length > 0;

export function simulateWeek(food, uses, lots, monday) {
  const need = totalOf(uses);
  const manual = state.stock[food.id];
  const before = manual?.monday === monday ? manual.amount : available(lots, monday);
  const bought = state.bought[monday]?.[food.id]?.amount || 0;
  const pending = stockUp(food, uses, lots, monday);

  const { missing } = consume(copyLots(lots), pending);
  const purchase = missing > CRUMBS ? planPurchase(food, missing) : null;
  if (purchase && !isSkipped(monday)) lots.push(createLot(food, purchase.net, monday));
  consume(lots, pending);
  const nextMonday = addDays(monday, 7);
  const kept = lots.filter((lot) => lot.amount > CRUMBS && lot.expires >= nextMonday);
  const wasted = tidy(available(lots, monday) - sum(kept, (lot) => lot.amount));
  replaceLots(lots, kept);
  return {
    food,
    uses,
    need,
    atHome: Math.min(need, before),
    stock: before,
    bought,
    missing,
    purchase,
    left: available(lots, nextMonday),
    wasted,
  };
}

/* ---------- Che cosa c'è in casa oggi ---------- */

const isEaten = ({ date, slot }, now) => date < now || (date === now && isMealDone(date, slot));

/** La settimana di spesa che contiene `date`, se fa parte della dieta. */
const weekOf = (date) => dietWeeks().find((monday) => monday === mondayOf(date));

/**
 * Le scorte di un alimento in questo momento. Diversamente dalla lista della spesa conta solo
 * quello che è stato spuntato: il resto non è ancora in casa.
 * @param {Array<Map>} needs i bisogni di ogni settimana, nell'ordine di `dietWeeks`
 */
export function lotsNow(food, needs, now = today()) {
  const lots = [];
  const weeks = dietWeeks();
  const current = weekOf(now);
  weeks.forEach((monday, index) => {
    const uses = needs[index].get(food.id) || [];
    if (addDays(monday, 6) < now) simulateWeek(food, uses, lots, monday);
    if (monday !== current) return;
    const pending = stockUp(food, uses, lots, monday);
    consume(
      lots,
      pending.filter((use) => isEaten(use, now)),
    );
  });
  const next = weeks.find((monday) => monday > mondayOf(now));
  if (next && shoppingDate(next) <= now) {
    stockUp(food, [], lots, next);
  } else if (next && state.stock[food.id]?.monday === next) {
    // Prima della dieta si può già scrivere cosa c'è in casa per la prima settimana.
    replaceLots(lots, [createLot(food, state.stock[food.id].amount, next)]);
  }
  return lots.filter((lot) => lot.amount > CRUMBS && lot.expires >= now);
}
