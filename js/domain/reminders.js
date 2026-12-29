/**
 * I promemoria per il calendario del telefono, in un file .ics.
 * Una web app non può avvisare quando è chiusa: lo fa il calendario al suo posto.
 */
import { slotName } from '../data/slots.js';
import { state } from '../state.js';
import { addDays, today } from '../utils/dates.js';
import { isInDiet } from './calendar.js';
import { tasksOf } from './kitchen.js';
import { mealTitle, mealToText } from './meal-text.js';
import { canBeDone, mealsOf, mealTime } from './meals.js';

/** I gruppi di avvisi tra cui scegliere. `tasks` sono le cose da preparare che comprende. */
export const REMINDER_KINDS = [
  { id: 'shop', name: 'Giorno della spesa', tasks: ['shop'] },
  { id: 'prep', name: 'Scongelare, uova e spuntino', tasks: ['thaw', 'eggs', 'night'] },
  { id: 'weight', name: 'Pesata del mattino', tasks: [] },
  { id: 'meals', name: 'Ogni pasto', tasks: [] },
];
const MAX_LINE_BYTES = 74;

const compactDate = (key) => key.replaceAll('-', '');
const escapeText = (text) => text.replace(/([\\,;])/g, '\\$1').replace(/\n/g, '\\n');

/** Il formato vuole righe di 75 byte al massimo: quelle lunghe continuano dopo uno spazio. */
function foldLine(line) {
  const encoder = new TextEncoder();
  const lines = [''];
  for (const char of line) {
    const next = lines.at(-1) + char;
    if (encoder.encode(next).length > MAX_LINE_BYTES) lines.push(` ${char}`);
    else lines[lines.length - 1] = next;
  }
  return lines.join('\r\n');
}

/** Data e ora di inizio; un'ora oltre le 24 cade nel giorno dopo. */
function startText(date, hour) {
  const minutes = Math.round(hour * 60);
  const day = addDays(date, Math.floor(minutes / 1440));
  const pad = (number) => String(number).padStart(2, '0');
  const clock = minutes % 1440;
  return `${compactDate(day)}T${pad(Math.floor(clock / 60))}${pad(clock % 60)}00`;
}

function eventLines({ date, id, hour, title, detail }, stamp) {
  return [
    'BEGIN:VEVENT',
    `UID:yolk-${compactDate(date)}-${id}@stormo`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${startText(date, hour)}`,
    'DURATION:PT15M',
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(detail)}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0M',
    `DESCRIPTION:${escapeText(title)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

function taskReminders(date, kinds) {
  const { shopHour, prepHour } = state.settings;
  const wanted = REMINDER_KINDS.filter(({ id }) => kinds.includes(id)).flatMap(
    ({ tasks }) => tasks,
  );
  return tasksOf(date)
    .filter(({ id }) => wanted.includes(id))
    .map(({ id, title, detail }) => ({
      date,
      id,
      title,
      detail,
      hour: id === 'shop' ? shopHour : prepHour,
    }));
}

/** Un quarto d'ora prima di colazione. */
export const weighInHour = () => mealTime('breakfast') - 0.25;

const weightReminder = (date) => ({
  date,
  id: 'weight',
  title: 'Pesati',
  detail: 'Prima di colazione',
  hour: weighInHour(),
});

const mealReminders = (date) =>
  mealsOf(date)
    .filter(({ meal }) => canBeDone(meal))
    .map(({ slot, meal }) => ({
      date,
      id: slot,
      title: `${slotName(slot)}: ${mealTitle(meal)}`,
      detail: mealToText(meal),
      hour: mealTime(slot),
    }));

/** Gli avvisi da oggi alla fine della dieta. */
export function upcomingReminders(kinds = ['shop', 'prep']) {
  if (!state.diet) return [];
  const reminders = [];
  const beforeStart = addDays(state.diet.start, -7);
  let date = today() > beforeStart ? today() : beforeStart;
  for (; date <= state.diet.end; date = addDays(date, 1)) {
    reminders.push(...taskReminders(date, kinds));
    if (kinds.includes('weight') && isInDiet(date)) reminders.push(weightReminder(date));
    if (kinds.includes('meals')) reminders.push(...mealReminders(date));
  }
  return reminders;
}

export function createCalendarFile(reminders, now = Date.now()) {
  const stamp = new Date(now).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//STORMO//YOLK//IT',
    'CALSCALE:GREGORIAN',
    ...reminders.flatMap((reminder) => eventLines(reminder, stamp)),
    'END:VCALENDAR',
  ];
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}
