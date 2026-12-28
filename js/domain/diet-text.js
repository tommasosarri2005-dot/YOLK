/**
 * La dieta intera come testo, da copiare, modificare nelle Note e incollare di nuovo:
 *
 *   LA MIA DIETA
 *   dal 04/01/2027 al 04/02/2027
 *
 *   LUNEDÌ (Palestra) 1800 kcal, 140 g proteine
 *   Colazione: 170 g yogurt greco 0% + 4 fette biscottate integrali + 10 g miele
 *   Pranzo: …
 */
import { SLOTS } from '../data/slots.js';
import { isDateKey, WEEKDAYS } from '../utils/dates.js';
import { formatNumber, parseNumber } from '../utils/numbers.js';
import { normalizeText } from '../utils/text.js';
import { mealToText, parseMeal, resolveMeal, unknownNames, unweighedNames } from './meal-text.js';

const DAY_LINE = new RegExp(
  `^(${WEEKDAYS.map(normalizeText).join('|')}|tutti i giorni|ogni giorno)\\b[\\s:.–-]*(.*)$`,
);
const DATE = '(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4})';
const DATES_LINE = new RegExp(`${DATE}\\D+${DATE}`);

const createDay = () => ({ training: '', kcal: null, protein: null, meals: {} });

/** "Pranzo (ore 13): …" oppure "Pranzo - …" */
function parseSlotLine(line) {
  const [, name, text] = line.match(/^([^:+]{3,40}?)\s*[:–-](?:\s+(.*))?$/) || [];
  if (!name) return null;
  const plainName = normalizeText(name.replace(/\(.*?\)/g, '')).trim();
  const slot = SLOTS.find(({ aliases }) => aliases.includes(plainName));
  return slot ? { slot: slot.id, text: text || '' } : null;
}

/** Numero scritto con o senza il punto delle migliaia: "1.770" e "1770". */
const parseThousands = (text) => parseNumber(text?.replace(/\.(?=\d{3})/g, ''));

/** "(Palestra) 1800 kcal, 140 g proteine" */
function parseDayDetails(text) {
  const [, training = ''] = text.match(/\(([^)]*)\)/) || [];
  const [, kcal] = text.match(/([\d.]+)\s*kcal/i) || [];
  const [, protein] = text.match(/(\d+(?:[.,]\d+)?)\s*g?\s*(?:di\s+)?prot/i) || [];
  return { training: training.trim(), kcal: parseThousands(kcal), protein: parseNumber(protein) };
}

function parseDates(line) {
  const match = line.match(DATES_LINE);
  if (!match) return null;
  const [day1, month1, year1, day2, month2, year2] = match.slice(1);
  const start = [year1, month1.padStart(2, '0'), day1.padStart(2, '0')].join('-');
  const end = [year2, month2.padStart(2, '0'), day2.padStart(2, '0')].join('-');
  return isDateKey(start) && isDateKey(end) && start <= end ? { start, end } : null;
}

const BULLET = /^[-–•*]\s+/;

/** Toglie i segni di chi formatta il testo: "## **Lunedì**" -> "Lunedì". */
const cleanLine = (line) =>
  line
    .replace(/^[#>\s]+/, '')
    .replace(/\*\*|__|`/g, '')
    .trim();

/**
 * Aggiunge al pasto la riga sotto: un alimento nuovo se è un punto dell'elenco o comincia con un
 * numero, altrimenti la fine della riga sopra, andata a capo.
 */
function continueMeal(text, line) {
  const isNewFood = BULLET.test(line) || /^\d/.test(line);
  const isOpen = !text || /[+;,(]$/.test(text);
  return `${text}${isNewFood && !isOpen ? ' + ' : ' '}${line.replace(BULLET, '')}`.trim();
}

/** Assegna ogni riga al giorno e al pasto giusti. */
function readLines(text) {
  const result = { name: '', dates: null, days: new Map(), shared: null };
  let day = null;
  let slot = null;
  for (const line of text.split(/\r?\n/).map(cleanLine).filter(Boolean)) {
    const plainLine = line.replace(BULLET, '');
    const dayMatch = normalizeText(plainLine).match(DAY_LINE);
    const slotMatch = parseSlotLine(plainLine);
    if (dayMatch) {
      day = { details: plainLine.slice(dayMatch[1].length), slots: {} };
      slot = null;
      const index = WEEKDAYS.findIndex((name) => normalizeText(name) === dayMatch[1]);
      if (index < 0) result.shared = day;
      else result.days.set(index, day);
    } else if (slotMatch && day) {
      slot = slotMatch.slot;
      day.slots[slot] = slotMatch.text;
    } else if (slot) {
      day.slots[slot] = continueMeal(day.slots[slot], line);
    } else if (!day && parseDates(line)) {
      result.dates = parseDates(line);
    } else if (!day && !result.name) {
      result.name = line;
    }
  }
  return result;
}

function createDayFrom(lines) {
  const day = { ...createDay(), ...parseDayDetails(lines.details) };
  for (const [slot, text] of Object.entries(lines.slots)) {
    const meal = parseMeal(text);
    if (meal) day.meals[slot] = meal;
  }
  return day;
}

/**
 * @returns {{diet: object, unknown: string[], unweighed: string[], mealCount: number, emptyDays: string[]}}
 *   `diet.start` e `diet.end` mancano se nel testo non ci sono date.
 */
export function parseDiet(text) {
  const { name, dates, days, shared } = readLines(text);
  const week = WEEKDAYS.map((_, index) => {
    const lines = days.get(index) || shared;
    return lines ? createDayFrom(lines) : createDay();
  });
  const meals = week.flatMap((day) => Object.values(day.meals));
  return {
    diet: { name: name.slice(0, 60) || 'La mia dieta', ...dates, week },
    unknown: [...new Set(meals.flatMap(unknownNames))],
    unweighed: [...new Set(meals.flatMap(unweighedNames))],
    mealCount: meals.length,
    emptyDays: WEEKDAYS.filter((_, index) => !Object.keys(week[index].meals).length),
  };
}

/** Crea nel catalogo gli alimenti nuovi di tutta la dieta. */
export function resolveDiet(diet) {
  const week = diet.week.map((day) => ({
    ...day,
    meals: Object.fromEntries(
      Object.entries(day.meals).map(([slot, meal]) => [slot, resolveMeal(meal)]),
    ),
  }));
  return { ...diet, week };
}

/* ---------- Dai dati al testo ---------- */

const slashDate = (key) => key.split('-').reverse().join('/');

function dayToText(day, index) {
  const numbers = [
    day.kcal && `${formatNumber(day.kcal)} kcal`,
    day.protein && `${formatNumber(day.protein)} g proteine`,
  ].filter(Boolean);
  const title = [
    WEEKDAYS[index].toUpperCase(),
    day.training && `(${day.training})`,
    numbers.join(', '),
  ];
  const meals = SLOTS.filter(({ id }) => day.meals[id]).map(
    ({ id, name }) => `${name}: ${mealToText(day.meals[id])}`,
  );
  return [title.filter(Boolean).join(' '), ...meals].join('\n');
}

export const dietToText = (diet) =>
  [
    `${diet.name}\ndal ${slashDate(diet.start)} al ${slashDate(diet.end)}`,
    ...diet.week.map(dayToText),
  ].join('\n\n');
