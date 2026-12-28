/** Come cucinare un pasto: cosa mettere sul fuoco prima perché sia tutto pronto insieme. */
import { COOKING_STYLES } from '../data/cooking.js';
import { tidy } from '../utils/numbers.js';
import { getFood } from './foods.js';

/** La cottura di un ingrediente: quella scritta nella dieta ("sode", "al forno") o la solita. */
function cookingOf({ food: id, how = '' }) {
  const food = getFood(id);
  const style = COOKING_STYLES.find(
    ({ food: only, pattern }) => (!only || only === id) && pattern.test(how),
  );
  const usual = food.cooking;
  if (!style) return usual;
  // "Patate al forno" ha già la sua cottura, più precisa di quella generica.
  const isAlreadyRight = usual && /forno/i.test(how) && /forno/.test(usual.action);
  return isAlreadyRight ? usual : style;
}

/** Quanto pesa da cotto, oppure `null` se non si sa. */
export function cookedWeight(item) {
  const cooked = cookingOf(item)?.cooked;
  return cooked && item.amount ? Math.round((item.amount * cooked) / 5) * 5 : null;
}

export const canConvertWeight = (food) => Boolean(food.cooking?.cooked);
export const rawToCooked = (food, grams) => Math.round(grams * food.cooking.cooked);
export const cookedToRaw = (food, grams) => Math.round(grams / food.cooking.cooked);

/**
 * I passi in ordine: comincia chi ci mette di più, gli altri si aggiungono in tempo per finire
 * insieme.
 * @returns {{total: number, steps: Array<{item, minutes, startsAt, action}>, cold: Array}} minuti
 *   dall'inizio; `cold` sono gli ingredienti che non si cuociono
 */
export function cookingPlan(meal, portions = 1) {
  const items = meal.items.map((item) => ({
    ...item,
    amount: item.amount == null ? null : tidy(item.amount * portions),
    ...(item.grams && { grams: tidy(item.grams * portions) }),
  }));
  const timed = items
    .map((item) => ({ item, cooking: cookingOf(item) }))
    .filter(({ cooking }) => cooking)
    .map(({ item, cooking }) => ({
      item,
      action: cooking.action,
      heat: cooking.heat,
      minutes: cooking.minutes,
      length: cooking.minutes + cooking.heat,
    }));
  const total = Math.max(0, ...timed.map(({ length }) => length));
  return {
    total,
    steps: timed
      .map(({ length, ...step }) => ({ ...step, startsAt: total - length }))
      .sort((a, b) => a.startsAt - b.startsAt),
    cold: items.filter((item) => !cookingOf(item)),
  };
}

export const needsCooking = (meal) => meal.items.some((item) => cookingOf(item));
