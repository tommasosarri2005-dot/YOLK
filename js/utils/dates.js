/** Le date sono salvate come testo "AAAA-MM-GG", nel fuso orario del telefono. */
import { DAY_MS, DAY_STARTS_AT_HOUR, SECOND_MS } from '../config.js';

export const MONTHS = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];
const SHORT_MONTHS = MONTHS.map((month) => month.slice(0, 3));

/** Da lunedì a domenica, come le colonne di una dieta. */
export const WEEKDAYS = [
  'Lunedì',
  'Martedì',
  'Mercoledì',
  'Giovedì',
  'Venerdì',
  'Sabato',
  'Domenica',
];

const pad = (number) => String(number).padStart(2, '0');

export function toDateKey(time) {
  const date = new Date(time);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export const isDateKey = (text) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) && toDateKey(parseDateKey(text)) === text;

/** Il giorno di oggi per la dieta: fino alle 4 del mattino è ancora ieri. */
export function today() {
  // Si toglie un giorno e non quattro ore: nelle notti del cambio dell'ora non sarebbe lo stesso.
  const now = new Date(Date.now());
  if (now.getHours() < DAY_STARTS_AT_HOUR) now.setDate(now.getDate() - 1);
  return toDateKey(now);
}

/** Ora della giornata in corso con i decimali: le 00:30 sono le 24.5 del giorno prima. */
export function currentHour() {
  const now = new Date(Date.now());
  const hour = now.getHours() + now.getMinutes() / 60;
  return hour < DAY_STARTS_AT_HOUR ? hour + 24 : hour;
}

export function addDays(key, count) {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + count);
  return toDateKey(date);
}

/** Giorni da `from` a `to`; l'arrotondamento assorbe il cambio dell'ora. */
export const daysBetween = (from, to) =>
  Math.round((parseDateKey(to) - parseDateKey(from)) / DAY_MS);

/** Giorno della settimana con lunedì = 0. */
export const weekdayIndex = (key) => (parseDateKey(key).getDay() + 6) % 7;
export const weekdayName = (key) => WEEKDAYS[weekdayIndex(key)];
export const mondayOf = (key) => addDays(key, -weekdayIndex(key));
export const weekDates = (monday) => WEEKDAYS.map((_, index) => addDays(monday, index));

/** "24 dic" */
export function shortDate(key) {
  const date = parseDateKey(key);
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

/** "24 dic 2026" */
export const fullDate = (key) => `${shortDate(key)} ${parseDateKey(key).getFullYear()}`;

/** "lunedì 4 gennaio" */
export function longDate(key) {
  const date = parseDateKey(key);
  return `${weekdayName(key).toLowerCase()} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "4 – 10 gen", "25 – 31 gen", "29 gen – 4 feb" */
export function rangeText(start, end) {
  const isSameMonth = start.slice(0, 7) === end.slice(0, 7);
  const from = isSameMonth ? parseDateKey(start).getDate() : shortDate(start);
  return `${from} – ${shortDate(end)}`;
}

/** "oggi", "domani", "tra 5 giorni" */
export function inDaysText(count) {
  if (count === 0) return 'oggi';
  return count === 1 ? 'domani' : `tra ${count} giorni`;
}

/** 13.5 -> "13:30"; le 24 si scrivono "00:00" */
export function hourText(hour) {
  const minutes = Math.round(hour * 60) % (24 * 60);
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** "00:30" -> 24.5, perché prima delle 4 è ancora la sera prima; `null` se non è un orario. */
export function parseHour(text) {
  const [, hours, minutes] = text.match(/^(\d{2}):(\d{2})/) || [];
  if (!hours) return null;
  const hour = Number(hours) + Number(minutes) / 60;
  return hour < DAY_STARTS_AT_HOUR ? hour + 24 : hour;
}

/** Conto alla rovescia, "1:30" oppure "1:05:00". */
export function countdown(ms) {
  const seconds = Math.ceil(Math.max(0, ms) / SECOND_MS);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = pad(seconds % 60);
  return hours ? `${hours}:${pad(minutes)}:${rest}` : `${minutes}:${rest}`;
}
