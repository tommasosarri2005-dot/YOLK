/** Le date della dieta: settimane, pause, giorno in corso, giorno della spesa. */
import { save, state } from '../state.js';
import { addDays, daysBetween, mondayOf, today, weekDates } from '../utils/dates.js';

/* ---------- Pause ---------- */

export const pauseOf = (date) =>
  state.pauses.find(({ start, end }) => date >= start && date <= end) || null;

/**
 * Ferma la dieta per qualche giorno: niente pasti e niente spesa.
 * @param {boolean} extendsDiet sposta la fine in avanti di altrettanti giorni
 */
export function addPause({ start, end, reason, extendsDiet }) {
  const newDays = datesFrom(start, end).filter(isInDiet).length;
  state.pauses.push({ start, end, reason, added: extendsDiet ? newDays : 0 });
  state.pauses.sort((a, b) => (a.start < b.start ? -1 : 1));
  if (extendsDiet) state.diet.end = addDays(state.diet.end, newDays);
  save();
}

/** Toglie una pausa e, se aveva allungato la dieta, rimette la fine di prima. */
export function removePause(index) {
  const [pause] = state.pauses.splice(index, 1);
  if (pause?.added) {
    const end = addDays(state.diet.end, -pause.added);
    state.diet.end = end < state.diet.start ? state.diet.start : end;
  }
  save();
}

/** Si ricomincia prima: la pausa finisce ieri, oppure sparisce se era iniziata oggi. */
export function endPauseNow(date = today()) {
  const index = state.pauses.indexOf(pauseOf(date));
  if (index < 0) return;
  const pause = state.pauses[index];
  if (pause.start === date) {
    removePause(index);
    return;
  }
  const givenBack = Math.min(pause.added, daysBetween(date, pause.end) + 1);
  pause.end = addDays(date, -1);
  pause.added -= givenBack;
  state.diet.end = addDays(state.diet.end, -givenBack);
  save();
}

/* ---------- Giorni ---------- */

const datesFrom = (start, end) =>
  Array.from({ length: Math.max(0, daysBetween(start, end) + 1) }, (_, index) =>
    addDays(start, index),
  );

const isInRange = (date) =>
  Boolean(state.diet) && date >= state.diet.start && date <= state.diet.end;

/** Vero se quel giorno si segue la dieta: dentro le date e non in pausa. */
export const isInDiet = (date) => isInRange(date) && !pauseOf(date);

/** @returns {'none' | 'before' | 'during' | 'paused' | 'after'} */
export function dietPhase(date = today()) {
  if (!state.diet) return 'none';
  if (date < state.diet.start) return 'before';
  if (date > state.diet.end) return 'after';
  return pauseOf(date) ? 'paused' : 'during';
}

/** Tutti i giorni in cui si segue la dieta, senza le pause. */
export const dietDates = () => datesFrom(state.diet.start, state.diet.end).filter(isInDiet);

export const dietLength = () => dietDates().length;

/** Giorno 1, 2, 3… della dieta; i giorni di pausa non contano. */
export const dayNumber = (date) => dietDates().filter((other) => other <= date).length;

/* ---------- Settimane ---------- */

/** I lunedì di tutte le settimane toccate dalla dieta. */
export function dietWeeks() {
  if (!state.diet) return [];
  const first = mondayOf(state.diet.start);
  const count = Math.floor(daysBetween(first, state.diet.end) / 7) + 1;
  return Array.from({ length: count }, (_, index) => addDays(first, index * 7));
}

/** I giorni di una settimana in cui si segue la dieta. */
export const weekDietDates = (monday) => weekDates(monday).filter(isInDiet);

/** I giorni di una settimana tra l'inizio e la fine, pause comprese. */
export const weekRangeDates = (monday) => weekDates(monday).filter(isInRange);

/** Quale settimana tipo vale in una data, quando la dieta ne alterna più di una. */
export function rotationIndex(date) {
  const count = state.diet.weeks.length;
  const passed = daysBetween(mondayOf(state.diet.start), mondayOf(date)) / 7;
  return ((passed % count) + count) % count;
}

/** "A", "B"… il nome di una settimana alternata. */
export const rotationName = (index) => String.fromCharCode(65 + index);

/** La settimana in corso, oppure la prima o l'ultima se la dieta non è iniziata o è finita. */
export function currentWeek(date = today()) {
  const weeks = dietWeeks();
  const monday = mondayOf(date);
  if (weeks.includes(monday)) return monday;
  return monday < weeks[0] ? weeks[0] : weeks.at(-1);
}

/* ---------- Spesa ---------- */

/**
 * Il giorno in cui si fa la spesa per la settimana che inizia di lunedì.
 * `shopDay` usa domenica = 0; venerdì, sabato e domenica sono quelli della settimana prima.
 */
export function shoppingDate(monday) {
  const { shopDay } = state.settings;
  return shopDay === 1 ? monday : addDays(monday, shopDay === 0 ? -1 : shopDay - 8);
}

/** La settimana per cui si fa la spesa: dal giorno della spesa in poi è già la prossima. */
export function shoppingWeek(date = today()) {
  const weeks = dietWeeks();
  return weeks.filter((monday) => shoppingDate(monday) <= date).at(-1) ?? weeks[0];
}
