/** Le date della dieta: settimane, giorno in corso, giorno della spesa. */
import { state } from '../state.js';
import { addDays, daysBetween, mondayOf, today, weekDates } from '../utils/dates.js';

export const isInDiet = (date) =>
  Boolean(state.diet) && date >= state.diet.start && date <= state.diet.end;

/** @returns {'none' | 'before' | 'during' | 'after'} */
export function dietPhase(date = today()) {
  if (!state.diet) return 'none';
  if (date < state.diet.start) return 'before';
  return date > state.diet.end ? 'after' : 'during';
}

export const dietLength = () => daysBetween(state.diet.start, state.diet.end) + 1;

/** Giorno 1, 2, 3… della dieta. */
export const dayNumber = (date) => daysBetween(state.diet.start, date) + 1;

export function dietDates() {
  return Array.from({ length: dietLength() }, (_, index) => addDays(state.diet.start, index));
}

/** I lunedì di tutte le settimane toccate dalla dieta. */
export function dietWeeks() {
  const weeks = [];
  if (!state.diet) return weeks;
  for (let monday = mondayOf(state.diet.start); monday <= state.diet.end;) {
    weeks.push(monday);
    monday = addDays(monday, 7);
  }
  return weeks;
}

/** I giorni di una settimana che fanno parte della dieta. */
export const weekDietDates = (monday) => weekDates(monday).filter(isInDiet);

/**
 * Il giorno in cui si fa la spesa per la settimana che inizia di lunedì.
 * `shopDay` usa domenica = 0; venerdì, sabato e domenica sono quelli della settimana prima.
 */
export function shoppingDate(monday) {
  const { shopDay } = state.settings;
  return shopDay === 1 ? monday : addDays(monday, shopDay === 0 ? -1 : shopDay - 8);
}

/** La settimana in corso, oppure la prima o l'ultima se la dieta non è iniziata o è finita. */
export function currentWeek(date = today()) {
  const weeks = dietWeeks();
  const monday = mondayOf(date);
  if (weeks.includes(monday)) return monday;
  return monday < weeks[0] ? weeks[0] : weeks.at(-1);
}

/** La settimana per cui si fa la spesa: dal giorno della spesa in poi è già la prossima. */
export function shoppingWeek(date = today()) {
  const weeks = dietWeeks();
  return weeks.filter((monday) => shoppingDate(monday) <= date).at(-1) ?? weeks[0];
}
