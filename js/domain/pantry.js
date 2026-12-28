/** Cosa c'è in casa adesso, fino a quando basta e cosa va usato in fretta. */
import { save, state } from '../state.js';
import { addDays, daysBetween, mondayOf, today } from '../utils/dates.js';
import { setEntry } from '../utils/objects.js';
import { sum, tidy } from '../utils/numbers.js';
import { dietWeeks, shoppingDate } from './calendar.js';
import { getFood } from './foods.js';
import { mealsOf, isMealDone } from './meals.js';
import { setStock } from './shopping.js';
import { available, consume, copyLots, lotsNow, weekNeeds } from './stock.js';

/** Quello che scade entro questi giorni va usato per primo. */
const SOON_DAYS = 2;

export const PLACES = [
  { id: 'fridge', name: 'In frigo' },
  { id: 'freezer', name: 'In freezer' },
  { id: 'cupboard', name: 'In dispensa' },
];

/** Dove si trova adesso: la carne fresca passa in freezer dopo i giorni di frigo. */
function placeOf(food, lots, now) {
  if (food.frozen) return 'freezer';
  if (food.freeze && food.fridge && now > addDays(lots.at(-1).bought, food.fridge)) {
    return 'freezer';
  }
  const staysOut = food.fridge == null || ['pantry', 'bakery'].includes(food.aisle);
  return staysOut ? 'cupboard' : 'fridge';
}

/** Quello che manca dalla settimana dopo in poi si compra con la prossima spesa. */
const nextShoppingWeek = (now) =>
  dietWeeks().find((monday) => shoppingDate(monday) > now) ?? addDays(state.diet.end, 1);

function describe(food, lots, uses, now) {
  const rest = copyLots(lots);
  const { firstMissing } = consume(rest, uses);
  const firstExpiry = lots.map(({ expires }) => expires).sort()[0];
  const unused = tidy(sum(rest, ({ amount, expires }) => (expires === firstExpiry ? amount : 0)));
  return {
    food,
    amount: available(lots, now),
    place: placeOf(food, lots, now),
    nextUse: uses[0]?.date ?? null,
    missingFrom: firstMissing && firstMissing < nextShoppingWeek(now) ? firstMissing : null,
    expires: firstExpiry,
    /** Quanto resterà da buttare se si seguono i pasti previsti. */
    unused: firstExpiry < state.diet.end ? unused : 0,
    isUrgent: unused > 0 && daysBetween(now, firstExpiry) <= SOON_DAYS,
  };
}

/** Tutto quello che c'è in casa, in ordine alfabetico. */
export function pantry(now = today()) {
  const needs = dietWeeks().map(weekNeeds);
  const ids = new Set([
    ...needs.flatMap((week) => [...week.keys()]),
    ...Object.values(state.bought).flatMap(Object.keys),
    ...Object.keys(state.stock),
  ]);
  return [...ids]
    .map((id) => {
      const food = getFood(id);
      const lots = lotsNow(food, needs, now);
      const uses = needs
        .flatMap((week) => week.get(id) || [])
        .filter(({ date, slot }) => date > now || (date === now && !isMealDone(date, slot)));
      return lots.length ? describe(food, lots, uses, now) : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.food.name.localeCompare(b.food.name, 'it'));
}

export const pantryRow = (foodId) => pantry().find(({ food }) => food.id === foodId) || null;

/** La spesa già fatta oggi per la settimana prossima, che è in casa ma appartiene all'altra lista. */
function boughtForNextWeek(foodId, now) {
  const next = dietWeeks().find((monday) => monday > mondayOf(now));
  if (!next || shoppingDate(next) > now) return 0;
  return state.bought[next]?.[foodId]?.amount || 0;
}

/**
 * Corregge quanto ce n'è adesso. Da qui in poi i conti ripartono da questa quantità; i pasti di
 * oggi già spuntati sono considerati mangiati.
 */
export function countFood(foodId, amount, now = today()) {
  const week = dietWeeks().find((monday) => monday === mondayOf(now));
  const counted = Math.max(0, tidy(amount - boughtForNextWeek(foodId, now)));
  if (!week) {
    const next = dietWeeks().find((monday) => monday > now);
    if (next) setStock(foodId, next, counted);
    return;
  }
  setEntry(state.counts, foodId, {
    date: now,
    amount: counted,
    slots: mealsOf(now)
      .filter(({ slot }) => isMealDone(now, slot))
      .map(({ slot }) => slot),
    bought: state.bought[week]?.[foodId]?.amount || 0,
  });
  save();
}

export function clearCount(foodId) {
  setEntry(state.counts, foodId, null);
  setEntry(state.stock, foodId, null);
  save();
}

export const hasCount = (foodId) => Boolean(state.counts[foodId] || state.stock[foodId]);

/** Vero quando il giorno della spesa è passato e non è stato spuntato niente. */
export function isPantryUnknown(now = today()) {
  const weeks = dietWeeks().filter((monday) => shoppingDate(monday) <= now);
  return weeks.length > 0 && !weeks.some((monday) => state.bought[monday]);
}
