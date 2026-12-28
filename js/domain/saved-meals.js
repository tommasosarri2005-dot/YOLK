/** I pasti salvati, da rimettere in un giorno qualsiasi. */
import { save, state } from '../state.js';
import { createId, isSame } from '../utils/objects.js';
import { mealTitle } from './meal-text.js';

export const isSaved = (meal) => state.savedMeals.some((saved) => isSame(saved.meal, meal));

export function saveMeal(meal, name = mealTitle(meal)) {
  if (isSaved(meal)) return;
  state.savedMeals.push({ id: createId(), name, meal });
  save();
}

export function removeSavedMeal(id) {
  state.savedMeals = state.savedMeals.filter((saved) => saved.id !== id);
  save();
}

/** I pasti della dieta diversi tra loro per quel momento della giornata, poi quelli salvati. */
export function mealIdeas(slot, current) {
  const planned = (state.diet?.weeks.flat() || []).map((day) => day.meals[slot]).filter(Boolean);
  const unique = planned.filter(
    (meal, index) =>
      meal.items.length && planned.findIndex((other) => isSame(other, meal)) === index,
  );
  const isOther = (meal) => !isSame(meal, current);
  return {
    planned: unique.filter(isOther),
    saved: state.savedMeals.filter(({ meal }) => isOther(meal)),
  };
}
