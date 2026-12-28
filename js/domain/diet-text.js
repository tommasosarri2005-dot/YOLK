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
import { isDateKey, MONTHS, WEEKDAYS } from '../utils/dates.js';
import { formatNumber, parseNumber } from '../utils/numbers.js';
import { normalizeText } from '../utils/text.js';
import { rotationName } from './calendar.js';
import { mealToText, parseMeal, resolveMeal, unknownNames, unweighedNames } from './meal-text.js';

/** Quante settimane diverse si possono alternare. */
const MAX_WEEKS = 8;
const PLAIN_DAYS = WEEKDAYS.map(normalizeText);
const DAY = PLAIN_DAYS.join('|');
/** "Lunedì", "Martedì e giovedì", "Dal lunedì al venerdì", "Giorno 1 - Lunedì", "Tutti i giorni" */
const DAY_LINE = new RegExp(
  `^((?:giorno \\d+\\s*[-:.–]?\\s*)?(?:tutti i giorni|ogni giorno|d[ae]l? (?:${DAY}) al?l?a? (?:${DAY})|(?:${DAY})(?:\\s*(?:,|/|\\+| e )\\s*(?:${DAY}))*))\\b[\\s:.–-]*(.*)$`,
);
const SHORT_DAY = new RegExp(
  `^(${PLAIN_DAYS.map((name) => name.slice(0, 3)).join('|')})\\.?\\s*:?$`,
);
const PLAIN_MONTHS = MONTHS.map(normalizeText);
const DATE = `(\\d{1,2})(?:[/.-]| )(\\d{1,2}|${PLAIN_MONTHS.join('|')})(?:[/.-]| )(\\d{4}|\\d{2})\\b`;
const DATES_LINE = new RegExp(`${DATE}\\D+${DATE}`);
/** "SETTIMANA A", "Settimana 2:": da qui comincia un'altra settimana tipo. */
const WEEK_LINE = /^(?:settimana|week)\s+(?:[a-h]|\d{1,2})\b/i;
/** Righe di riepilogo che non sono cibo. */
const SUMMARY_LINE = /^(?:tot(?:ale)?|note?|nb|n\.b|kcal|calorie|proteine|macro)\b|^[\d.]+\s*kcal/i;

const findSlot = (name) => {
  const plainName = normalizeText(name.replace(/\(.*?\)/g, '')).trim();
  return SLOTS.find(({ aliases }) => aliases.includes(plainName))?.id;
};

/** "Pranzo (ore 13): …", "Pranzo - …", "Pranzo 90 g riso" oppure "Pranzo" da solo. */
function parseSlotLine(line) {
  const [, name, text = ''] =
    line.match(/^([^:+]{3,40}?)\s*[:–-](?:\s+(.*))?$/) ||
    line.match(/^(\D{3,40}?)(?:\s+(\d.*))?$/) ||
    [];
  const slot = name && findSlot(name);
  return slot ? { slot, text } : null;
}

/** I giorni nominati in una riga, da 0 (lunedì); tutti e sette per "tutti i giorni". */
function readWeekdays(text) {
  const named = [...text.matchAll(new RegExp(DAY, 'g'))].map(([name]) => PLAIN_DAYS.indexOf(name));
  if (!named.length) return PLAIN_DAYS.map((_, index) => index);
  if (!/^(?:giorno \d+\W*)?d[ae]l? /.test(text)) return named;
  const [first, last] = named;
  return PLAIN_DAYS.map((_, index) => (first + index) % 7).slice(0, ((last - first + 7) % 7) + 1);
}

function parseDayLine(line) {
  const plain = normalizeText(line);
  const [, short] = plain.match(SHORT_DAY) || [];
  if (short) {
    return { weekdays: [PLAIN_DAYS.findIndex((name) => name.startsWith(short))], details: '' };
  }
  const [, days] = plain.match(DAY_LINE) || [];
  return days ? { weekdays: readWeekdays(days), details: line.slice(days.length) } : null;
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
  const match = normalizeText(line).match(DATES_LINE);
  if (!match) return null;
  const start = toDateText(match.slice(1, 4));
  const end = toDateText(match.slice(4, 7));
  return isDateKey(start) && isDateKey(end) && start <= end ? { start, end } : null;
}

/** ["4", "gennaio", "27"] -> "2027-01-04" */
function toDateText([day, month, year]) {
  const number = PLAIN_MONTHS.indexOf(month) + 1 || Number(month);
  const pad = (value) => String(value).padStart(2, '0');
  return `${year.length === 2 ? `20${year}` : year}-${pad(number)}-${pad(day)}`;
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

/**
 * Scrive un pasto nella giornata. Se la dieta ha due spuntini con lo stesso nome, il primo è quello
 * del mattino; negli altri casi le due righe si uniscono, così non si perde niente.
 */
function addSlot(slots, slot, text) {
  if (slot === 'snack' && slots.snack && !slots.morning) {
    slots.morning = slots.snack;
    slots.snack = text;
  } else {
    slots[slot] = [slots[slot], text].filter(Boolean).join(' + ');
  }
}

/** Divide il testo in settimane e ogni settimana in blocchi, uno per riga con uno o più giorni. */
function readLines(text) {
  const result = { name: '', dates: null, weeks: [[]] };
  let block = null;
  let slot = null;
  for (const line of text.split(/\r?\n/).map(cleanLine).filter(Boolean)) {
    const plainLine = line.replace(BULLET, '');
    const dayLine = parseDayLine(plainLine);
    const slotLine = block && parseSlotLine(plainLine);
    if (WEEK_LINE.test(plainLine)) {
      if (result.weeks.at(-1).length) result.weeks.push([]);
      block = null;
      slot = null;
    } else if (dayLine) {
      block = { ...dayLine, slots: {} };
      slot = null;
      result.weeks.at(-1).push(block);
    } else if (slotLine) {
      slot = slotLine.slot;
      addSlot(block.slots, slot, slotLine.text);
    } else if (block && SUMMARY_LINE.test(plainLine)) {
      block.details += ` ${plainLine}`;
      slot = null;
    } else if (slot) {
      block.slots[slot] = continueMeal(block.slots[slot], line);
    } else if (!block && parseDates(line)) {
      result.dates = parseDates(line);
    } else if (!block && !result.name && !line.endsWith(':')) {
      result.name = line;
    }
  }
  return result;
}

/** Un giorno nominato in più blocchi li somma: "tutti i giorni" e poi le sue differenze. */
function linesOfDay(blocks, weekday) {
  const own = blocks.filter(({ weekdays }) => weekdays.includes(weekday));
  return {
    details: own.map(({ details }) => details).join(' '),
    slots: Object.assign({}, ...own.map(({ slots }) => slots)),
  };
}

function createDayFrom(lines) {
  const day = { ...parseDayDetails(lines.details), meals: {} };
  for (const { id } of SLOTS) {
    const meal = parseMeal(lines.slots[id] || '');
    if (meal) day.meals[id] = meal;
  }
  return day;
}

/**
 * @returns {{diet: object, unknown: string[], unweighed: string[], mealCount: number, emptyDays: string[]}}
 *   `diet.start` e `diet.end` mancano se nel testo non ci sono date.
 */
export function parseDiet(text) {
  const { name, dates, weeks: blocks } = readLines(text);
  const weeks = blocks
    .filter((week, index) => week.length || index === 0)
    .slice(0, MAX_WEEKS)
    .map((week) => WEEKDAYS.map((_, index) => createDayFrom(linesOfDay(week, index))));
  const days = weeks.flat();
  const meals = days.flatMap((day) => Object.values(day.meals));
  return {
    diet: { name: name.slice(0, 60) || 'La mia dieta', ...dates, weeks },
    unknown: [...new Set(meals.flatMap(unknownNames))],
    unweighed: [...new Set(meals.flatMap(unweighedNames))],
    mealCount: meals.length,
    emptyDays: WEEKDAYS.filter((_, index) =>
      weeks.some((week) => !Object.keys(week[index].meals).length),
    ),
  };
}

/** Crea nel catalogo gli alimenti nuovi di tutta la dieta. */
export function resolveDiet(diet) {
  const resolveDay = (day) => ({
    ...day,
    meals: Object.fromEntries(
      Object.entries(day.meals).map(([slot, meal]) => [slot, resolveMeal(meal)]),
    ),
  });
  return { ...diet, weeks: diet.weeks.map((week) => week.map(resolveDay)) };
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

/** Il titolo della settimana si scrive solo se ce n'è più di una. */
const weekToText = (week, index, weeks) => [
  ...(weeks.length > 1 ? [`SETTIMANA ${rotationName(index)}`] : []),
  ...week.map(dayToText),
];

export const dietToText = (diet) =>
  [
    `${diet.name}\ndal ${slashDate(diet.start)} al ${slashDate(diet.end)}`,
    ...diet.weeks.flatMap(weekToText),
  ].join('\n\n');
