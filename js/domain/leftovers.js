/** I pasti non mangiati della settimana prima: quelli saltati e quelli rimasti senza spunta. */
import { addDays, today } from '../utils/dates.js';
import { shoppingDate, weekDietDates } from './calendar.js';
import {
  canBeDone,
  changeMeal,
  isMealDone,
  mealOf,
  mealsOf,
  OUT_MEAL,
  SKIPPED_MEAL,
  templateDay,
  toggleMeal,
} from './meals.js';

const previousWeekDates = (monday) => weekDietDates(addDays(monday, -7));

const UNEATEN_KINDS = [SKIPPED_MEAL.kind, OUT_MEAL.kind];
const isUneaten = (meal) => UNEATEN_KINDS.includes(meal?.kind);

/** Cosa è avanzato per i pasti saltati o mangiati fuori: `Map alimento -> [{ date, slot, amount }]`. */
export function uneatenFoods(monday) {
  const foods = new Map();
  for (const date of previousWeekDates(monday)) {
    for (const [slot, meal] of Object.entries(templateDay(date).meals)) {
      if (!isUneaten(mealOf(date, slot))) continue;
      for (const { food, amount } of meal.items) {
        foods.set(food, [...(foods.get(food) || []), { date, slot, amount: amount || 0 }]);
      }
    }
  }
  return foods;
}

/**
 * I pasti passati senza spunta, da chiarire prima della spesa: se non sono stati mangiati quello
 * che c'era dentro è ancora in casa.
 */
export function forgottenMeals(monday, now = today()) {
  const isShoppingTime = now >= addDays(shoppingDate(monday), -1) && now <= addDays(monday, 6);
  if (!isShoppingTime) return [];
  return previousWeekDates(monday)
    .filter((date) => date < now)
    .flatMap((date) => mealsOf(date).map(({ slot, meal }) => ({ date, slot, meal })))
    .filter(({ meal }) => canBeDone(meal) && meal.items.length > 0)
    .filter(({ date, slot }) => !isMealDone(date, slot));
}

/** `answers` dice per ogni pasto se è stato mangiato. */
export function settleMeals(answers) {
  for (const { date, slot, isEaten } of answers) {
    if (isEaten) toggleMeal(date, slot);
    else changeMeal(date, slot, SKIPPED_MEAL);
  }
}
