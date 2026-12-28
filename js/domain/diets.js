/** Cambiare la dieta: importarne una nuova, correggerla, tornare a quella di prima. */
import { STARTER_DIET } from '../data/starter-diet.js';
import { save, state } from '../state.js';
import { addDays, today } from '../utils/dates.js';
import { clone } from '../utils/objects.js';
import { resolveDiet } from './diet-text.js';

const MAX_DAYS = 366;

/** Data di fine dopo un certo numero di giorni; si ferma a un anno. */
export const endAfter = (start, days) => addDays(start, Math.min(MAX_DAYS, Math.max(1, days)) - 1);

/**
 * Toglie quello che non vale più con la dieta nuova: le modifiche ai singoli giorni da oggi in poi.
 * Pasti fatti e spesa già comprata restano.
 */
function dropFutureChanges() {
  const now = today();
  for (const date of Object.keys(state.changes)) if (date >= now) delete state.changes[date];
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

export function editDayDetails(weekday, { training, kcal, protein }) {
  Object.assign(state.diet.week[weekday], { training, kcal, protein });
  save();
}
