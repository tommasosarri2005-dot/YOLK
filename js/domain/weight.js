/**
 * Il peso: `state.weights` è `{ data: kg }`, una pesata al giorno, al mattino prima di colazione.
 * Il peso cambia da un giorno all'altro per acqua e sale: per capire dove si va contano le medie.
 */
import { save, state } from '../state.js';
import { addDays, currentHour, daysBetween, mondayOf, today } from '../utils/dates.js';
import { average } from '../utils/numbers.js';
import { setEntry } from '../utils/objects.js';
import { isMealDone } from './meals.js';

const AVERAGE_DAYS = 7;
const NOON = 12;
/** Un salto più grande tra due pesate vicine di solito è un errore di battitura. */
const SURPRISING_KG = 3;
const NEAR_DAYS = 7;
/** Prima di due settimane il ritmo dice poco: si perde soprattutto acqua. */
const PACE_AFTER_DAYS = 14;
/** Più dell'1% del peso a settimana è troppo veloce. */
const FAST_PACE = 0.01;

export const isValidWeight = (kg) => kg >= 20 && kg <= 400;

/** `[{ date, kg }]` dalla più vecchia. */
export const weighIns = () =>
  Object.entries(state.weights)
    .map(([date, kg]) => ({ date, kg }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));

/** `previousDate` è la data di prima, quando si corregge una pesata. */
export function saveWeighIn(date, kg, previousDate = date) {
  delete state.weights[previousDate];
  state.weights[date] = Math.round(kg * 10) / 10;
  save();
}

export function deleteWeighIn(date) {
  setEntry(state.weights, date, null);
  save();
}

export function setWeightGoal(kg) {
  state.settings.weightGoal = Math.round(kg * 10) / 10;
  save();
}

/* ---------- La pesata di oggi ---------- */

/** Vero quando per oggi è tardi: da qui in poi cibo e acqua si vedono sulla bilancia. */
export const isTooLate = (date = today()) => isMealDone(date, 'breakfast') || currentHour() >= NOON;

/** Al mattino, prima di colazione, solo a chi si è già pesato almeno una volta. */
export const needsWeighIn = (date = today()) =>
  state.settings.asksWeight &&
  Object.keys(state.weights).length > 0 &&
  state.weights[date] == null &&
  !isTooLate(date);

/** La pesata vicina con cui il numero nuovo stona, oppure `null`. */
export function surprisingChange(date, kg) {
  const near = weighIns()
    .filter((other) => other.date !== date)
    .map((other) => ({ ...other, days: Math.abs(daysBetween(other.date, date)) }))
    .filter(({ days }) => days <= NEAR_DAYS)
    .sort((a, b) => a.days - b.days)[0];
  return near && Math.abs(near.kg - kg) > SURPRISING_KG ? near : null;
}

/* ---------- Medie ---------- */

/** La media dei sette giorni che finiscono in `date`. */
export function averageAt(date, all = weighIns()) {
  const first = addDays(date, 1 - AVERAGE_DAYS);
  const found = all.filter((other) => other.date >= first && other.date <= date);
  return { kg: average(found.map(({ kg }) => kg)), count: found.length };
}

/** La media di adesso e quanto è cambiata rispetto ai sette giorni prima. */
export function currentAverage(date = today()) {
  const now = averageAt(date);
  const before = averageAt(addDays(date, -AVERAGE_DAYS));
  return { ...now, change: now.count && before.count ? now.kg - before.kg : null };
}

/** Le settimane con almeno una pesata, dalla più recente, ognuna confrontata con la precedente. */
export function weeklyAverages() {
  const weeks = new Map();
  for (const { date, kg } of weighIns()) {
    const monday = mondayOf(date);
    weeks.set(monday, [...(weeks.get(monday) || []), kg]);
  }
  const rows = [...weeks].map(([monday, list]) => ({
    monday,
    kg: average(list),
    count: list.length,
  }));
  return rows
    .map((row, index) => ({ ...row, change: index ? row.kg - rows[index - 1].kg : null }))
    .reverse();
}

/* ---------- Durante la dieta ---------- */

/**
 * Quanto è cambiato il peso dall'inizio della dieta, da media a media.
 * @returns `null` finché non ci sono pesate sia all'inizio sia dopo; `pace` sono i kg a settimana
 */
export function dietChange() {
  if (!state.diet) return null;
  const { start, end } = state.diet;
  const all = weighIns();
  const last = all.filter(({ date }) => date <= end).at(-1);
  const first =
    averageAt(start, all).kg ??
    all.find(({ date }) => date > start && daysBetween(start, date) < AVERAGE_DAYS)?.kg;
  if (!last || first == null || daysBetween(start, last.date) < AVERAGE_DAYS) return null;
  const days = daysBetween(start, last.date);
  const change = averageAt(last.date, all).kg - first;
  const pace = days >= PACE_AFTER_DAYS ? (change / days) * 7 : null;
  return { change, pace, isTooFast: pace != null && -pace > first * FAST_PACE };
}
