/** Come cucinare un pasto: cosa mettere sul fuoco prima perché sia tutto pronto insieme. */
import { MINUTE_MS } from '../config.js';
import { COOKING_STYLES } from '../data/cooking.js';
import { save, state } from '../state.js';
import { tidy } from '../utils/numbers.js';
import { clone } from '../utils/objects.js';
import { getFood } from './foods.js';

/** Dopo questi minuti dalla fine una cottura rimasta aperta è stata dimenticata. */
const FORGOTTEN_AFTER = 15;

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

/* ---------- La cottura in corso ---------- */

/** Resta nei dati salvati: se il telefono chiude l'app, al ritorno il tempo è ancora giusto. */
export function startCooking(meal, portions) {
  state.cooking = { meal: clone(meal), portions, startedAt: Date.now() };
  save();
}

export function stopCooking() {
  state.cooking = {};
  save();
}

/**
 * La cottura in corso, oppure `null` se non c'è o è stata dimenticata.
 * `minutes` sono quelli passati, `due` quanti avvisi sono già scattati: uno per ogni ingrediente
 * da mettere sul fuoco e uno quando è tutto pronto.
 */
export function runningCooking() {
  const { meal, portions, startedAt } = state.cooking;
  if (!meal) return null;
  const plan = cookingPlan(meal, portions);
  const minutes = (Date.now() - startedAt) / MINUTE_MS;
  if (minutes < 0 || minutes > plan.total + FORGOTTEN_AFTER) return null;
  const started = plan.steps.filter(({ startsAt }) => startsAt <= minutes).length;
  return { meal, plan, minutes, due: started + (minutes >= plan.total ? 1 : 0) };
}
