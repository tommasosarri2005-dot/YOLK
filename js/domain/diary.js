/** Quello che si annota di un giorno: fuori programma, acqua, com'è andata. */
import { save, state } from '../state.js';
import { createId, setEntry } from '../utils/objects.js';

/* ---------- Fuori programma ---------- */

/** Quello che si è mangiato in più, oltre ai pasti della dieta. */
export const eatenOn = (date) => state.eaten[date] || [];

export function addEaten(date, text, meal) {
  setEntry(state.eaten, date, [...eatenOn(date), { id: createId(), text, meal }]);
  save();
}

export function removeEaten(date, id) {
  setEntry(
    state.eaten,
    date,
    eatenOn(date).filter((entry) => entry.id !== id),
  );
  save();
}

/* ---------- Acqua ---------- */

export const glassesOn = (date) => state.water[date] || 0;

/** Toccare l'ultimo bicchiere pieno lo svuota, toccarne un altro arriva fino a lì. */
export function setGlasses(date, count) {
  setEntry(state.water, date, count === glassesOn(date) ? count - 1 || null : count);
  save();
}

/* ---------- Com'è andata ---------- */

export const FEELINGS = [
  { id: 'hunger', name: 'Fame', low: 'poca', high: 'tanta' },
  { id: 'energy', name: 'Energia', low: 'poca', high: 'tanta' },
];
export const FEELING_LEVELS = [1, 2, 3, 4, 5];

export const diaryOf = (date) => state.diary[date] || {};

/** @param {object} entry `hunger` ed `energy` da 1 a 5, `note` testo libero; i vuoti si tolgono */
export function writeDiary(date, entry) {
  const filled = Object.fromEntries(Object.entries(entry).filter(([, value]) => value));
  setEntry(state.diary, date, filled);
  save();
}
