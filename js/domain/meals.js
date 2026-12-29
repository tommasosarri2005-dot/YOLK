/** I pasti di ogni giorno: quelli della dieta con le modifiche fatte per un giorno solo. */
import { SLOT_IDS, SLOTS } from '../data/slots.js';
import { save, state } from '../state.js';
import { currentHour, mondayOf, today, weekdayIndex, weekDates } from '../utils/dates.js';
import { isSame, setEntry } from '../utils/objects.js';
import { dietDates, isInDiet, rotationIndex } from './calendar.js';

export const OUT_MEAL = { kind: 'out', text: 'Fuori casa', items: [] };
export const SKIPPED_MEAL = { kind: 'skip', text: 'Saltato', items: [] };

/* ---------- La settimana tipo ---------- */

/** Dove sta, nella dieta, il giorno che si segue in quella data: conta anche i giorni scambiati. */
export function templatePlace(date) {
  const source = state.movedDays[date] || date;
  return { week: rotationIndex(source), weekday: weekdayIndex(source) };
}

export function templateDay(date) {
  const { week, weekday } = templatePlace(date);
  return state.diet.weeks[week][weekday];
}

export const templateMeal = (date, slot) => templateDay(date).meals[slot] || null;

/** Cambia il pasto nella dieta, cioè in tutte le settimane. I valori del giorno decadono. */
export function editTemplateMeal({ week, weekday }, slot, meal) {
  const day = state.diet.weeks[week][weekday];
  if (isSame(day.meals[slot] || null, meal)) return;
  setEntry(day.meals, slot, meal);
  Object.assign(day, { kcal: null, protein: null });
  save();
}

/* ---------- I pasti di un giorno ---------- */

export const isChanged = (date, slot) => Boolean(state.changes[date]?.[slot]);

/** @returns il pasto di quel giorno oppure `null` */
export function mealOf(date, slot) {
  if (!isInDiet(date)) return null;
  return state.changes[date]?.[slot] || templateMeal(date, slot);
}

/** I pasti di un giorno, in ordine: `[{ slot, meal }]`. */
export const mealsOf = (date) =>
  SLOT_IDS.map((slot) => ({ slot, meal: mealOf(date, slot) })).filter(({ meal }) => meal);

export const emptySlots = (date) => SLOT_IDS.filter((slot) => !mealOf(date, slot));

/* ---------- Cambiare un pasto ---------- */

function setChange(date, slot, meal) {
  const day = { ...state.changes[date] };
  setEntry(day, slot, isSame(meal, templateMeal(date, slot)) ? null : meal);
  setEntry(state.changes, date, day);
}

/** Cambia il pasto solo per quel giorno; se è uguale alla dieta, la modifica sparisce. */
export function changeMeal(date, slot, meal) {
  setChange(date, slot, meal);
  if (meal?.kind === 'skip') removeDone(date, slot);
  save();
}

export function restoreMeal(date, slot) {
  setChange(date, slot, null);
  if (!mealOf(date, slot)) removeDone(date, slot);
  save();
}

const COPY_DAYS = 14;

/** I giorni nelle prossime due settimane in cui si può ripetere un pasto. */
export const copyDates = (date, slot, meal) =>
  meal.items.length
    ? dietDates()
        .filter((other) => other >= today() && other !== date)
        .filter((other) => !isMealDone(other, slot) && !isSame(mealOf(other, slot), meal))
        .slice(0, COPY_DAYS)
    : [];

/** Mette lo stesso pasto in più giorni. */
export function copyMeal(slot, meal, dates) {
  dates.forEach((date) => setChange(date, slot, meal));
  save();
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
export const swapDates = (date, slot) =>
  weekDates(mondayOf(date)).filter(
    (other) =>
      other !== date &&
      other >= today() &&
      mealOf(other, slot) &&
      !isMealDone(other, slot) &&
      !isSame(mealOf(other, slot), mealOf(date, slot)),
  );

/* ---------- Scambiare due giorni interi ---------- */

const isUntouched = (date) => date >= today() && isInDiet(date) && !state.done[date];

/** I giorni con cui si può scambiare tutta la giornata, allenamento compreso. */
export const swappableDays = (date) =>
  isUntouched(date)
    ? weekDates(mondayOf(date)).filter((other) => other !== date && isUntouched(other))
    : [];

function exchange(record, first, second) {
  const [firstValue, secondValue] = [record[first], record[second]];
  setEntry(record, first, secondValue);
  setEntry(record, second, firstValue);
}

export function swapDays(first, second) {
  const sources = {
    [first]: state.movedDays[second] || second,
    [second]: state.movedDays[first] || first,
  };
  for (const [date, source] of Object.entries(sources)) {
    setEntry(state.movedDays, date, source === date ? null : source);
  }
  exchange(state.changes, first, second);
  save();
}

export const isMoved = (date) => Boolean(state.movedDays[date]);

/* ---------- Pasti fatti ---------- */

export const isMealDone = (date, slot) => Boolean(state.done[date]?.includes(slot));
export const canBeDone = (meal) => meal.kind !== 'skip';

function removeDone(date, slot) {
  setEntry(
    state.done,
    date,
    (state.done[date] || []).filter((other) => other !== slot),
  );
}

export function toggleMeal(date, slot) {
  if (isMealDone(date, slot)) removeDone(date, slot);
  else state.done[date] = [...(state.done[date] || []), slot];
  save();
}

/** Segna tutta la giornata, oppure la svuota se era già completa. */
export function toggleDay(date) {
  const slots = mealsOf(date).filter(({ meal }) => canBeDone(meal));
  setEntry(state.done, date, isDayFilled(date) ? null : slots.map(({ slot }) => slot));
  save();
}

/** I pasti saltati contano nel totale: una giornata con un pasto saltato non è completa. */
export function dayProgress(date) {
  const meals = mealsOf(date);
  const skipped = meals.filter(({ meal }) => !canBeDone(meal)).length;
  const done = meals.filter(({ slot }) => isMealDone(date, slot)).length;
  return { done, skipped, total: meals.length };
}

export function isDayComplete(date) {
  const { done, total } = dayProgress(date);
  return total > 0 && done === total;
}

/** Non c'è più niente da spuntare, anche se qualche pasto è stato saltato. */
export function isDayFilled(date) {
  const { done, skipped, total } = dayProgress(date);
  return total > 0 && done + skipped === total;
}

/* ---------- Il pasto di adesso ---------- */

/** Ora del pasto, quella scelta nelle impostazioni o quella di solito. */
export const mealTime = (slot) =>
  state.settings.times[slot] ?? SLOTS.find(({ id }) => id === slot).time;

/**
 * Il primo pasto ancora da fare: uno passa a quello dopo a metà strada tra i due orari.
 * Se sono passati tutti resta l'ultimo.
 */
export function currentSlot(date = today()) {
  const hour = currentHour();
  const meals = mealsOf(date).filter(({ meal }) => canBeDone(meal));
  const isOpen = ({ slot }, index) => {
    const next = meals[index + 1];
    return !next || (mealTime(slot) + mealTime(next.slot)) / 2 > hour;
  };
  const isPending = ({ slot }) => !isMealDone(date, slot);
  const open = meals.filter(isOpen).find(isPending);
  return (open || meals.filter(isPending).at(-1))?.slot ?? null;
}
