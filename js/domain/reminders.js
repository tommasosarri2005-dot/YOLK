/**
 * I promemoria per il calendario del telefono, in un file .ics.
 * Una web app non può avvisare quando è chiusa: lo fa il calendario al suo posto.
 */
import { state } from '../state.js';
import { addDays, today } from '../utils/dates.js';
import { tasksOf } from './kitchen.js';

/** Ora dell'avviso per ogni cosa da preparare: tutto prima di uscire per la palestra. */
const HOURS = { shop: '10', eggs: '18', night: '18', thaw: '18' };
const MAX_LINE = 70;

const compactDate = (key) => key.replaceAll('-', '');
const escapeText = (text) => text.replace(/([\\,;])/g, '\\$1').replace(/\n/g, '\\n');

/** Il formato vuole righe corte: quelle lunghe continuano dopo uno spazio. */
function foldLine(line) {
  const chunks = line.match(new RegExp(`.{1,${MAX_LINE}}`, 'gu')) || [''];
  return chunks.join('\r\n ');
}

function eventLines(date, { id, title, detail }, stamp) {
  const start = `${compactDate(date)}T${HOURS[id]}0000`;
  return [
    'BEGIN:VEVENT',
    `UID:yolk-${compactDate(date)}-${id}@stormo`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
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

/** Gli avvisi da oggi alla fine della dieta: `[{ date, task }]`. */
export function upcomingReminders(kinds = Object.keys(HOURS)) {
  if (!state.diet) return [];
  const reminders = [];
  const beforeStart = addDays(state.diet.start, -7);
  for (let date = today() > beforeStart ? today() : beforeStart; date <= state.diet.end;) {
    for (const task of tasksOf(date)) if (kinds.includes(task.id)) reminders.push({ date, task });
    date = addDays(date, 1);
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
    ...reminders.flatMap(({ date, task }) => eventLines(date, task, stamp)),
    'END:VCALENDAR',
  ];
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}
