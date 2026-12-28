/** Cambiare la dieta: importarne una nuova, correggerla, tornare a quella di prima. */
import { STARTER_DIET } from '../data/starter-diet.js';
import { save, state } from '../state.js';
import { addDays, mondayOf, today } from '../utils/dates.js';
import { clone } from '../utils/objects.js';
import { resolveDiet } from './diet-text.js';

const MAX_DAYS = 366;

/** Data di fine dopo un certo numero di giorni; si ferma a un anno. */
export const endAfter = (start, days) => addDays(start, Math.min(MAX_DAYS, Math.max(1, days)) - 1);

const dropFrom = (record, start) => {
  for (const date of Object.keys(record)) if (date >= start) delete record[date];
};

/**
 * Toglie quello che non vale più con la dieta nuova: le modifiche ai singoli giorni da oggi in poi.
 * Pasti fatti e spesa già comprata restano.
 */
function dropFutureChanges() {
  dropFrom(state.changes, today());
  // I giorni scambiati si tolgono a settimane intere: a metà, uno dei due comparirebbe due volte.
  dropFrom(state.movedDays, addDays(mondayOf(today()), 7));
  // Una pausa allunga la dieta in cui è stata messa, non quella nuova.
  state.pauses = state.pauses.filter(({ end }) => end < today());
}

/** Mette in uso una dieta letta dal testo; quella di prima si può recuperare. */
export function useDiet(parsed) {
  if (state.diet) state.previousDiet = clone(state.diet);
  state.diet = resolveDiet(parsed);
  dropFutureChanges();
  save();
}

/** Scambia la dieta in uso con quella di prima: rifarlo annulla. */
export function restorePreviousDiet() {
  if (!state.previousDiet) return;
  [state.diet, state.previousDiet] = [state.previousDiet, state.diet];
  dropFutureChanges();
  save();
}

export const hasStarterDiet = () => Boolean(STARTER_DIET);

export function useStarterDiet() {
  useDiet(clone(STARTER_DIET));
}

export function editDietDetails({ name, start, end }) {
  Object.assign(state.diet, { name, start, end: end < start ? start : end });
  const last = endAfter(start, MAX_DAYS);
  if (state.diet.end > last) state.diet.end = last;
  save();
}

export function editDayDetails({ week, weekday }, { training, kcal, protein }) {
  Object.assign(state.diet.weeks[week][weekday], { training, kcal, protein });
  save();
}

/* ---------- Settimane alternate ---------- */

/** Aggiunge una settimana tipo uguale a quella data, da modificare. @returns la sua posizione */
export function duplicateWeek(index) {
  state.diet.weeks.splice(index + 1, 0, clone(state.diet.weeks[index]));
  save();
  return index + 1;
}

export function removeWeek(index) {
  if (state.diet.weeks.length < 2) return;
  state.diet.weeks.splice(index, 1);
  save();
}

/** Copia i pasti e i valori di un giorno in un altro, nella stessa settimana tipo. */
export function copyTemplateDay(week, from, to) {
  state.diet.weeks[week][to] = clone(state.diet.weeks[week][from]);
  save();
}
