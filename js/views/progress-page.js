/** L'andamento: il calendario dei giorni, i pasti più saltati, come ci si è sentiti, la spesa. */
import { dayNumber, dietPhase, dietWeeks, isInDiet, weekRangeDates } from '../domain/calendar.js';
import { FEELINGS } from '../domain/diary.js';
import { dayProgress } from '../domain/meals.js';
import { averageValues } from '../domain/nutrition.js';
import { spendingByWeek } from '../domain/prices.js';
import {
  averageGlasses,
  bestStreak,
  completeDays,
  feelingAverages,
  pastTotals,
  progressBySlot,
  progressByWeekday,
  streak,
} from '../domain/progress.js';
import { onClick } from '../ui/dom.js';
import { showPage } from '../ui/router.js';
import { parseDateKey, shortDate, today, WEEKDAYS, weekdayIndex } from '../utils/dates.js';
import { formatInteger, formatMoney, formatNumber, sum } from '../utils/numbers.js';
import { headerHtml } from './header.js';
import { backButtonHtml } from './links.js';

const percent = ({ done, total }) => (total ? Math.round((done / total) * 100) : 0);

/* ---------- Calendario ---------- */

/** Quanto è colorato un giorno: niente, meno di metà, quasi tutto, completo. */
const LEVELS = ['is-level-0', 'is-level-1', 'is-level-2', 'is-level-3'];

function levelOf(date) {
  if (!isInDiet(date)) return 'is-paused';
  if (date > today()) return 'is-future';
  const { done, total } = dayProgress(date);
  if (!done) return LEVELS[0];
  if (done === total) return LEVELS[3];
  return LEVELS[done * 2 < total ? 1 : 2];
}

function calendarHtml() {
  const weeks = dietWeeks().map((monday) => {
    const dates = weekRangeDates(monday);
    const cells = WEEKDAYS.map((_, index) => {
      const date = dates.find((other) => weekdayIndex(other) === index);
      return date
        ? `<i class="day-cell numeric ${levelOf(date)} ${date === today() ? 'is-today' : ''}">${parseDateKey(date).getDate()}</i>`
        : '<i></i>';
    });
    return `<div class="calendar-week">${cells.join('')}</div>`;
  });
  const names = WEEKDAYS.map((name) => `<span>${name.charAt(0)}</span>`);
  return `
    <div class="card day-calendar">
      <div class="calendar-week is-head">${names.join('')}</div>
      ${weeks.join('')}
    </div>`;
}

/* ---------- Barre ---------- */

const barsHtml = (title, rows) =>
  rows.length
    ? `
      <div class="section-title">${title}</div>
      <div class="card bars">
        ${rows.map((row) => `<div><span>${row.name}</span><div class="bar"><i style="width:${percent(row)}%"></i></div><b class="numeric">${percent(row)}%</b></div>`).join('')}
      </div>`
    : '';

function spendingHtml() {
  const weeks = spendingByWeek().filter(({ spent }) => spent > 0);
  if (!weeks.length) return '';
  const lines = weeks.map(
    ({ monday, spent }) =>
      `<li><span>Settimana del ${shortDate(monday)}</span><b class="numeric">${formatMoney(spent)}</b></li>`,
  );
  const total = sum(weeks, ({ spent }) => spent);
  return `
    <div class="section-title">Speso, solo i prodotti con il prezzo</div>
    <ul class="card uses">${lines.join('')}<li><span>In tutto</span><b class="numeric">${formatMoney(total)}</b></li></ul>`;
}

/* ---------- Numeri ---------- */

function numbersHtml() {
  const { kcal, protein, days } = averageValues();
  const glasses = averageGlasses();
  const feelings = FEELINGS.map(({ id, name }) => ({ name, ...feelingAverages(id) }))
    .filter(({ count }) => count > 0)
    .map(({ name, average }) => [
      formatNumber(Math.round(average * 10) / 10),
      `${name.toLowerCase()} su 5`,
    ]);
  const stats = [
    [completeDays(), 'giorni completi'],
    [`${percent(pastTotals())}%`, 'dei pasti fatti finora'],
    [streak(), 'giorni di fila'],
    [bestStreak(), 'la serie migliore'],
    days && [formatInteger(kcal), 'kcal in media'],
    days && [formatInteger(protein), 'g proteine in media'],
    glasses && [formatNumber(Math.round(glasses * 10) / 10), 'bicchieri d’acqua al giorno'],
    ...feelings,
  ].filter(Boolean);
  return `<div class="stats">${stats.map(([value, label]) => `<div class="card"><b class="numeric">${value}</b><span>${label}</span></div>`).join('')}</div>`;
}

function subtitleHtml() {
  const phase = dietPhase();
  if (phase === 'before') return 'Si riempie dal primo giorno di dieta';
  return phase === 'after' ? 'Dieta finita' : `Giorno ${dayNumber(today())}`;
}

export function renderProgress(onClose) {
  showPage(`
    ${backButtonHtml('Dieta')}
    ${headerHtml('Andamento', subtitleHtml())}
    ${calendarHtml()}
    <div class="section-title">In numeri</div>
    ${numbersHtml()}
    ${barsHtml('Pasti seguiti finora', progressBySlot())}
    ${barsHtml('Per giorno della settimana', progressByWeekday())}
    ${spendingHtml()}`);
  onClick('#close-page', onClose);
}
