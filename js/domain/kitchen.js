/** Cosa fare in cucina: conservare la spesa, scongelare, preparare in anticipo. */
import { save, state } from '../state.js';
import { addDays, daysBetween, mondayOf, today, weekdayName } from '../utils/dates.js';
import { sum, tidy } from '../utils/numbers.js';
import { slotName } from '../data/slots.js';
import { capitalize, listText } from '../utils/text.js';
import { currentWeek, dietPhase, dietWeeks, isInDiet, shoppingDate } from './calendar.js';
import { foodText, getFood } from './foods.js';
import { mealOf, mealsOf } from './meals.js';
import { listProgress, shoppingList } from './shopping.js';

/** Quello che si usa dopo i giorni di frigo va congelato il giorno della spesa. */
const goesToFreezer = (food, date) =>
  Boolean(food.freeze && food.fridge != null) &&
  date > addDays(shoppingDate(mondayOf(date)), food.fridge);

/**
 * Come sistemare la spesa di una settimana.
 * @returns {Array<{food, fridge: number, freezer: Array<{date, slot, amount}>}>} solo gli alimenti
 *   che vanno in parte congelati
 */
export function storagePlan(rows) {
  return rows
    .filter(({ food, need }) => food.freeze && need > 0)
    .map(({ food, uses }) => {
      const freezer = uses.filter(({ date, amount }) => amount && goesToFreezer(food, date));
      const fridge = uses.filter(({ date, amount }) => amount && !goesToFreezer(food, date));
      return { food, fridge: tidy(sum(fridge, ({ amount }) => amount)), freezer };
    })
    .filter(({ freezer }) => freezer.length);
}

/**
 * Alimenti che, aperti al primo uso, sarebbero ancora in giro dopo i giorni consigliati: conviene
 * prenderne due confezioni piccole invece di una grande.
 */
export const longOpened = (rows) =>
  rows.filter(({ food, uses, need }) => {
    if (!food.opened || !need) return false;
    return daysBetween(uses[0].date, uses.at(-1).date) > food.opened;
  });

/* ---------- Le cose da preparare ---------- */

/** Va tolto dal freezer la sera prima? Il pane no: si tosta ancora congelato. */
const needsThawing = (food, date) => food.thaw && (food.frozen || goesToFreezer(food, date));

function thawTask(date) {
  const tomorrow = addDays(date, 1);
  const portions = mealsOf(tomorrow).flatMap(({ slot, meal }) =>
    meal.items
      .filter(({ food, amount }) => amount && needsThawing(getFood(food), tomorrow))
      .map(({ food, amount }) => ({ food, amount, slot })),
  );
  if (!portions.length) return null;
  // Due porzioni dello stesso alimento, a pranzo e a cena, si leggono come una quantità sola.
  const totals = new Map();
  for (const { food, amount } of portions) totals.set(food, tidy((totals.get(food) || 0) + amount));
  const names = [...totals].map(([food, amount]) => foodText(getFood(food), amount));
  const slots = [...new Set(portions.map(({ slot }) => slotName(slot).toLowerCase()))];
  return {
    id: 'thaw',
    icon: 'snow',
    title: `Stasera sposta in frigo ${listText(names)}`,
    detail: `Dal freezer, per ${listText(slots)} di domani`,
  };
}

const isBoiledEgg = ({ food, how }) => food === 'eggs' && /sod[eo]/i.test(how || '');
const boiledEggs = (meal) =>
  sum((meal?.items || []).filter(isBoiledEgg), ({ amount }) => amount || 0);

/** Le uova sode per lo spuntino di mezzanotte e per la colazione di domani. */
function eggsTask(date) {
  const tomorrow = addDays(date, 1);
  const forTonight = boiledEggs(mealOf(date, 'night'));
  const forTomorrow = boiledEggs(mealOf(tomorrow, 'breakfast'));
  const count = forTonight + forTomorrow;
  if (!count) return null;
  const when = [forTonight && 'lo spuntino di mezzanotte', forTomorrow && 'la colazione di domani'];
  return {
    id: 'eggs',
    icon: 'egg',
    title: `Fai bollire ${foodText(getFood('eggs'), count)}`,
    detail: `Per ${listText(when.filter(Boolean))}: 9 minuti, poi in frigo con il guscio`,
  };
}

/** Dopo la palestra si rientra tardi: lo spuntino va lasciato pronto prima di uscire. */
function nightTask(date) {
  const meal = mealOf(date, 'night');
  if (!meal?.items.length) return null;
  const names = meal.items.map((item) => foodText(getFood(item.food), item.amount));
  return {
    id: 'night',
    icon: 'moon',
    title: 'Lascia pronto lo spuntino di mezzanotte',
    detail: capitalize(listText(names)),
  };
}

function shoppingTask(date) {
  const monday = dietWeeks().find((week) => shoppingDate(week) === date);
  if (!monday) return null;
  const { bought, total } = listProgress(monday, shoppingList(monday));
  if (!total) return null;
  return {
    id: 'shop',
    icon: 'cart',
    title: 'Oggi si fa la spesa',
    detail: bought ? `${bought} di ${total} già presi` : `${total} prodotti per la settimana`,
    week: monday,
    isDone: bought === total,
  };
}

/** Tornati dalla spesa: cosa dividere in porzioni e congelare. */
function storageTask(date) {
  const monday = dietWeeks().find((week) => shoppingDate(week) === date);
  const plan = monday ? storagePlan(shoppingList(monday)) : [];
  if (!plan.length) return null;
  const names = plan.map(({ food, freezer }) =>
    foodText(food, tidy(sum(freezer, ({ amount }) => amount))),
  );
  return {
    id: 'store',
    icon: 'snow',
    title: 'Congela a porzioni quello che userai più avanti',
    detail: capitalize(listText(names)),
  };
}

/** Le cose da fare in un giorno, anche quello prima dell'inizio della dieta. */
export function tasksOf(date) {
  if (!state.diet) return [];
  return [shoppingTask, storageTask, eggsTask, nightTask, thawTask]
    .map((createTask) => createTask(date))
    .filter(Boolean);
}

/** La spesa si spunta anche da sola, quando la lista è completa. */
export const isPrepared = (date, { id, isDone }) =>
  Boolean(isDone || state.prepared[date]?.includes(id));

export function togglePrepared(date, id) {
  const done = state.prepared[date] || [];
  const next = done.includes(id) ? done.filter((other) => other !== id) : [...done, id];
  if (next.length) state.prepared[date] = next;
  else delete state.prepared[date];
  save();
}

/** Il prossimo giorno di spesa, per l'attesa prima dell'inizio. */
export function nextShopping(date = today()) {
  if (dietPhase(date) === 'after') return null;
  const monday = dietWeeks().find((week) => shoppingDate(week) >= date);
  return monday
    ? { monday, date: shoppingDate(monday), weekday: weekdayName(shoppingDate(monday)) }
    : null;
}

export const isShoppingLate = (date = today()) => {
  const monday = currentWeek(date);
  return isInDiet(date) && shoppingDate(monday) < date && !listProgress(monday).bought;
};
