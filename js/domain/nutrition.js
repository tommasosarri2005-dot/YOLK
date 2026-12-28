/** Calorie e macronutrienti: quelli scritti nella dieta e, dove mancano, una stima. */
import { SLOT_IDS } from '../data/slots.js';
import { state } from '../state.js';
import { average } from '../utils/numbers.js';
import { dietDates, isInDiet } from './calendar.js';
import { getFood } from './foods.js';
import { isChanged, mealsOf, templateDay, templateMeal } from './meals.js';

export const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat'];
const NOTHING = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

const combine = (first, second, sign = 1) =>
  Object.fromEntries(NUTRIENTS.map((key) => [key, first[key] + sign * second[key]]));

/** I valori per 100 g, oppure `null` se l'alimento non è nel catalogo. */
export function foodValues(food) {
  if (!food.nutrition) return null;
  return Object.fromEntries(NUTRIENTS.map((key, index) => [key, food.nutrition[index] ?? 0]));
}

/** Peso in grammi di quello che si mangia; i millilitri contano come grammi. */
export function itemGrams({ food: id, amount, grams }) {
  const food = getFood(id);
  if (amount == null) return null;
  if (food.unit !== 'pz') return amount;
  return grams ?? (food.pieceGrams ? food.pieceGrams * amount : null);
}

export function itemValues(item) {
  const values = foodValues(getFood(item.food));
  const grams = itemGrams(item);
  if (!values || grams == null) return null;
  return Object.fromEntries(NUTRIENTS.map((key) => [key, (values[key] * grams) / 100]));
}

/**
 * La somma di un pasto. `isComplete` è falso se manca qualcosa: un pranzo fuori, un alimento
 * sconosciuto o una quantità "a piacere".
 */
export function mealValues(meal) {
  if (meal?.kind === 'skip' || !meal) return { ...NOTHING, isComplete: true };
  const values = meal.items.map(itemValues);
  const total = values.filter(Boolean).reduce((sum, value) => combine(sum, value), NOTHING);
  return { ...total, isComplete: values.length > 0 && values.every(Boolean) };
}

const eatenMeals = (date) => (state.eaten[date] || []).map(({ meal }) => meal);

/** Di quanto cambiano i valori scritti nella dieta per i pasti modificati quel giorno. */
function changesValues(date) {
  const pairs = SLOT_IDS.filter((slot) => isChanged(date, slot)).map((slot) => [
    mealValues(state.changes[date][slot]),
    mealValues(templateMeal(date, slot)),
  ]);
  const extras = eatenMeals(date).map((meal) => [mealValues(meal), mealValues(null)]);
  return [...pairs, ...extras].reduce(
    (sum, [now, before]) => ({
      ...combine(combine(sum, now), before, -1),
      isComplete: sum.isComplete && now.isComplete && before.isComplete,
    }),
    { ...NOTHING, isComplete: true },
  );
}

/** La stima di tutta la giornata, sommando i pasti. */
function estimateDay(date) {
  const values = [...mealsOf(date).map(({ meal }) => meal), ...eatenMeals(date)].map(mealValues);
  const total = values.reduce((sum, value) => combine(sum, value), NOTHING);
  return { ...total, isComplete: values.length > 0 && values.every((value) => value.isComplete) };
}

/**
 * I valori di un giorno. Se la dieta li dice si parte da quelli, più o meno le modifiche; altrimenti
 * si sommano i pasti. Carboidrati e grassi sono sempre stime.
 * @returns {{kcal, protein, carbs, fat, isEstimate: boolean, isComplete: boolean}}
 */
export function dayValues(date) {
  const estimate = estimateDay(date);
  const { kcal, protein } = templateDay(date);
  const change = changesValues(date);
  if (kcal == null || !change.isComplete) return { ...estimate, isEstimate: true };
  const isEstimate = NUTRIENTS.some((key) => Math.abs(change[key]) > 0.5);
  return {
    ...estimate,
    kcal: kcal + change.kcal,
    protein: protein == null ? estimate.protein : protein + change.protein,
    isEstimate,
    isComplete: true,
  };
}

/** Medie sui soli giorni con tutti i valori, contando quante volte capitano. */
export function averageValues(dates = dietDates()) {
  const days = dates
    .filter(isInDiet)
    .map(dayValues)
    .filter(({ isComplete }) => isComplete);
  return {
    days: days.length,
    ...Object.fromEntries(NUTRIENTS.map((key) => [key, average(days.map((day) => day[key]))])),
  };
}
