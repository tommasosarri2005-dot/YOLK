/** I pasti di ogni giorno: quelli della dieta con le modifiche fatte per un giorno solo. */
import { SLOT_IDS, SLOTS } from '../data/slots.js';
import { save, state } from '../state.js';
import { currentHour, today, weekdayIndex, weekDates } from '../utils/dates.js';
import { isSame } from '../utils/objects.js';
import { isInDiet } from './calendar.js';
import { getFood } from './foods.js';

export const templateDay = (date) => state.diet.week[weekdayIndex(date)];
export const templateMeal = (date, slot) => templateDay(date).meals[slot] || null;

export const isChanged = (date, slot) => Boolean(state.changes[date]?.[slot]);

/** @returns il pasto di quel giorno oppure `null` */
export function mealOf(date, slot) {
  if (!isInDiet(date)) return null;
  return state.changes[date]?.[slot] || templateMeal(date, slot);
}

/** I pasti di un giorno, in ordine: `[{ slot, meal }]`. */
export const mealsOf = (date) =>
  SLOT_IDS.map((slot) => ({ slot, meal: mealOf(date, slot) })).filter(({ meal }) => meal);

/** Allenamento e valori del giorno. I valori non tornano più se un pasto è stato cambiato. */
export function dayInfo(date) {
  const { training, kcal, protein } = templateDay(date);
  const hasChanges = SLOT_IDS.some((slot) => isChanged(date, slot));
  return {
    training,
    kcal: hasChanges ? null : kcal,
    protein: hasChanges ? null : protein,
    hasChanges,
  };
}

/* ---------- Cambiare un pasto ---------- */

function setChange(date, slot, meal) {
  const day = { ...state.changes[date] };
  if (!meal || isSame(meal, templateMeal(date, slot))) delete day[slot];
  else day[slot] = meal;
  if (Object.keys(day).length) state.changes[date] = day;
  else delete state.changes[date];
}

/** Cambia il pasto solo per quel giorno; se è uguale alla dieta, la modifica sparisce. */
export function changeMeal(date, slot, meal) {
  setChange(date, slot, meal);
  save();
}

export function restoreMeal(date, slot) {
  setChange(date, slot, null);
  save();
}

/** Lo stesso pasto con un alimento al posto di un altro; la frutta si riconta in base al peso. */
export function replaceFood(meal, index, foodId) {
  const item = meal.items[index];
  const from = getFood(item.food);
  const to = getFood(foodId);
  const replaced = { food: foodId, amount: item.amount };
  if (from.pieceGrams && to.unit === 'pz' && item.amount) {
    const grams = item.grams || from.pieceGrams * item.amount;
    replaced.amount = Math.max(1, Math.round(grams / to.pieceGrams));
  }
  return { ...meal, items: meal.items.map((other, i) => (i === index ? replaced : other)) };
}

/** Scambia lo stesso pasto tra due giorni. */
export function swapMeals(slot, first, second) {
  const firstMeal = mealOf(first, slot);
  const secondMeal = mealOf(second, slot);
  setChange(first, slot, secondMeal);
  setChange(second, slot, firstMeal);
  save();
}

/** I giorni con cui si può scambiare un pasto: stessa settimana, da oggi in poi. */
export const swapDates = (monday, date, slot) =>
  weekDates(monday).filter(
    (other) =>
      other !== date &&
      other >= today() &&
      mealOf(other, slot) &&
      !isMealDone(other, slot) &&
      !isSame(mealOf(other, slot), mealOf(date, slot)),
  );

/** Cambia il pasto nella dieta, cioè in tutte le settimane. I valori del giorno decadono. */
export function editTemplateMeal(weekday, slot, meal) {
  const day = state.diet.week[weekday];
  if (isSame(day.meals[slot] || null, meal)) return;
  if (meal) day.meals[slot] = meal;
  else delete day.meals[slot];
  Object.assign(day, { kcal: null, protein: null });
  save();
}

/* ---------- Pasti fatti ---------- */

export const isMealDone = (date, slot) => Boolean(state.done[date]?.includes(slot));

export function toggleMeal(date, slot) {
  const done = state.done[date] || [];
  const next = done.includes(slot) ? done.filter((other) => other !== slot) : [...done, slot];
  if (next.length) state.done[date] = next;
  else delete state.done[date];
  save();
}

/** Segna tutta la giornata, oppure la svuota se era già completa. */
export function toggleDay(date) {
  if (isDayComplete(date)) delete state.done[date];
  else state.done[date] = mealsOf(date).map(({ slot }) => slot);
  save();
}

export function dayProgress(date) {
  const meals = mealsOf(date);
  return { done: meals.filter(({ slot }) => isMealDone(date, slot)).length, total: meals.length };
}

export function isDayComplete(date) {
  const { done, total } = dayProgress(date);
  return total > 0 && done === total;
}

/** Il pasto di adesso: il primo non ancora fatto il cui orario non è passato. */
export function currentSlot(date = today()) {
  const meals = mealsOf(date).filter(({ slot }) => !isMealDone(date, slot));
  const hour = currentHour();
  const isOpen = ({ slot }) => SLOTS.find(({ id }) => id === slot).until > hour;
  return (meals.find(isOpen) || meals.at(-1))?.slot ?? null;
}
