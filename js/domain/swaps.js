/** Mettere un alimento al posto di un altro: in un pasto, in una settimana, in tutta la dieta. */
import { FAMILIES } from '../data/nutrition.js';
import { SLOT_IDS } from '../data/slots.js';
import { save, state } from '../state.js';
import { today } from '../utils/dates.js';
import { roundTo } from '../utils/numbers.js';
import { weekDietDates } from './calendar.js';
import { allFoods, getFood } from './foods.js';
import { changeMeal, isMealDone, mealsOf } from './meals.js';
import { foodValues, itemGrams, itemValues } from './nutrition.js';

const familyOf = (id) => Object.keys(FAMILIES).find((family) => FAMILIES[family].includes(id));
const isAvoided = (id) => state.avoided.includes(id);

/** Oltre questo rapporto di calorie due alimenti non si possono dire equivalenti. */
const MAX_KCAL_RATIO = 1.8;
const MAX_GRAMS = 500;

/** Arrotonda a una quantità che si pesa volentieri: 5 g sotto i 50, 10 g sopra. */
const niceAmount = (food, grams) =>
  food.unit === 'pz'
    ? Math.max(1, Math.round(grams / (food.pieceGrams || 1)))
    : Math.max(5, roundTo(grams, grams < 50 ? 5 : 10));

/** Stesso peso; la frutta si riconta in base a quanto pesa un pezzo. */
function withSameWeight(item, food) {
  const from = getFood(item.food);
  if (from.unit !== 'pz' && food.unit !== 'pz') return { food: food.id, amount: item.amount };
  const grams = itemGrams(item);
  return { food: food.id, amount: grams == null ? item.amount : niceAmount(food, grams) };
}

/** Quanto ne serve per avere le stesse proteine, gli stessi carboidrati o gli stessi grassi. */
function withSameNutrient(item, food, family) {
  const wanted = itemValues(item);
  const values = foodValues(food);
  if (!wanted || !values?.[family]) return null;
  const grams = (wanted[family] / values[family]) * 100;
  if (grams > MAX_GRAMS) return null;
  const replaced = { food: food.id, amount: niceAmount(food, grams) };
  const ratio = itemValues(replaced).kcal / wanted.kcal;
  return ratio <= MAX_KCAL_RATIO && ratio >= 1 / MAX_KCAL_RATIO ? replaced : null;
}

/** L'alimento `foodId` nella quantità giusta per sostituire `item`; `null` se non si può. */
export function replacementFor(item, foodId) {
  const from = getFood(item.food);
  const food = getFood(foodId);
  if (from.group && from.group === food.group) return withSameWeight(item, food);
  const family = familyOf(item.food);
  return family && family === familyOf(foodId) ? withSameNutrient(item, food, family) : null;
}

/**
 * Cosa può prendere il posto di un ingrediente, dal più vicino in calorie.
 * @returns {{similar: Array, equivalent: Array}} `similar` a parità di peso, `equivalent` con la
 *   quantità ricalcolata; ogni voce è `{ item, kcal }`, con la differenza di calorie
 */
export function alternativesFor(item) {
  const { group } = getFood(item.food);
  const kcal = itemValues(item)?.kcal;
  const options = allFoods()
    .filter(({ id }) => id !== item.food && !isAvoided(id))
    .map((food) => ({ food, item: replacementFor(item, food.id) }))
    .filter((option) => option.item)
    .map((option) => {
      const own = itemValues(option.item)?.kcal;
      return { ...option, kcal: kcal == null || own == null ? null : Math.round(own - kcal) };
    })
    .sort((a, b) => Math.abs(a.kcal ?? 999) - Math.abs(b.kcal ?? 999));
  return {
    similar: options.filter(({ food }) => group && food.group === group),
    equivalent: options.filter(({ food }) => !group || food.group !== group),
  };
}

export const hasAlternatives = (item) => {
  const { similar, equivalent } = alternativesFor(item);
  return similar.length + equivalent.length > 0;
};

export const replaceItem = (meal, index, item) => ({
  ...meal,
  items: meal.items.map((other, position) => (position === index ? item : other)),
});

/** Il pasto con `to` ovunque ci fosse `from`; lo stesso pasto se non c'è niente da cambiare. */
function replaceInMeal(meal, from, to) {
  const items = meal.items.map((item) =>
    item.food === from ? replacementFor(item, to) || { ...item, food: to } : item,
  );
  return { ...meal, items };
}

const uses = (meal, foodId) => meal.items.some(({ food }) => food === foodId);

/** "Non l'ho trovato": lo sostituisce nei pasti della settimana che devono ancora arrivare. */
export function replaceInWeek(monday, from, to) {
  let count = 0;
  for (const date of weekDietDates(monday).filter((day) => day >= today())) {
    for (const { slot, meal } of mealsOf(date)) {
      if (!uses(meal, from) || isMealDone(date, slot)) continue;
      changeMeal(date, slot, replaceInMeal(meal, from, to));
      count++;
    }
  }
  return count;
}

/** Lo sostituisce nella dieta, in tutte le settimane tipo. I valori scritti di quei giorni decadono. */
export function replaceEverywhere(from, to) {
  let count = 0;
  for (const day of state.diet.weeks.flat()) {
    for (const slot of SLOT_IDS) {
      if (!day.meals[slot] || !uses(day.meals[slot], from)) continue;
      day.meals[slot] = replaceInMeal(day.meals[slot], from, to);
      Object.assign(day, { kcal: null, protein: null });
      count++;
    }
  }
  save();
  return count;
}

/* ---------- Alimenti da evitare ---------- */

export function toggleAvoided(id) {
  state.avoided = isAvoided(id)
    ? state.avoided.filter((other) => other !== id)
    : [...state.avoided, id];
  save();
}

/** Gli alimenti da evitare che la dieta usa ancora. */
export function avoidedInDiet() {
  const meals = state.diet.weeks.flat().flatMap((day) => Object.values(day.meals));
  return state.avoided.filter((id) => meals.some((meal) => uses(meal, id)));
}
