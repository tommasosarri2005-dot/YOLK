/** La schermata Peso: la pesata del mattino, la media della settimana e l'andamento. */
import { ICONS } from '../data/icons.js';
import {
  averageAt,
  currentAverage,
  dietChange,
  weeklyAverages,
  weighIns,
} from '../domain/weight.js';
import { state } from '../state.js';
import { linkStatusText, linkTitle, openWeightLink } from '../stormo/link-sheet.js';
import { $, onClick } from '../ui/dom.js';
import { segmentedHtml } from '../ui/form.js';
import { render, showPage } from '../ui/router.js';
import { weightChartSvg } from '../ui/weight-chart.js';
import { addDays, fullDate, longDate, rangeText, today, weekdayName } from '../utils/dates.js';
import { formatNumber } from '../utils/numbers.js';
import { countText } from '../utils/text.js';
import { headerHtml } from './header.js';
import { openWeighIn, openWeightGoal } from './weight-sheet.js';

const ALL_TIME = 0;
const PERIODS = [
  [30, '1M'],
  [91, '3M'],
  [182, '6M'],
  [365, '1A'],
  [ALL_TIME, 'Tutto'],
];
/** Con poche pesate il grafico mostra almeno questi giorni. */
const MIN_CHART_DAYS = 14;
const SHORT_LIST = 7;
const ENOUGH_FOR_AVERAGE = 3;
/** Sotto questa differenza il peso è lo stesso. */
const SAME_KG = 0.05;

let period = 91;
let showsAll = false;

const round1 = (kg) => Math.round(kg * 10) / 10;
const kgText = (kg) => `${formatNumber(round1(kg))} kg`;

/** "+0,3 kg", "−0,4 kg", "uguale" */
function changeText(change) {
  if (Math.abs(change) < SAME_KG) return 'uguale';
  return `${change > 0 ? '+' : '−'}${kgText(Math.abs(change))}`;
}

/** Si colora solo quando ci si avvicina all'obiettivo. */
function isTowardsGoal(change, kg) {
  const { weightGoal } = state.settings;
  if (!weightGoal || Math.abs(change) < SAME_KG) return false;
  return weightGoal < kg - change ? change < 0 : change > 0;
}

/* ---------- La media di adesso ---------- */

function averageNote({ count, change }) {
  if (!count) return 'Negli ultimi 7 giorni non ti sei pesato.';
  const weighed = countText(count, 'pesata', 'pesate');
  if (count < ENOUGH_FOR_AVERAGE) {
    return `Solo ${weighed} in 7 giorni: da ${ENOUGH_FOR_AVERAGE} in su la media è affidabile.`;
  }
  const compared = change == null ? '' : `, ${changeText(change)} rispetto ai 7 giorni prima`;
  return `${weighed}${compared}.`;
}

function averageCardHtml() {
  const now = currentAverage();
  const last = weighIns().at(-1);
  const isWeighedToday = state.weights[today()] != null;
  return `
    <div class="featured">
      <span class="kicker">${now.count ? 'Media degli ultimi 7 giorni' : `Ultima pesata, ${fullDate(last.date)}`}</span>
      <h2 class="numeric">${kgText(now.count ? now.kg : last.kg)}</h2>
      <p>${averageNote(now)}</p>
      <button class="featured-action" id="weigh-today">${isWeighedToday ? 'Correggi la pesata di oggi' : 'Pesata di oggi'}${isWeighedToday ? ICONS.edit : ICONS.plus}</button>
    </div>`;
}

const emptyHtml = () => `
  <div class="featured">
    <h2>La prima pesata</h2>
    <p>Al mattino, prima di colazione. Da un giorno all’altro il peso cambia per acqua e sale: YOLK guarda la media della settimana.</p>
    <button class="featured-action" id="weigh-today">Scrivi il peso${ICONS.plus}</button>
  </div>`;

/* ---------- Numeri ---------- */

function statsHtml() {
  const last = weighIns().at(-1);
  const { weightGoal } = state.settings;
  const diet = dietChange();
  const missing = weightGoal ? round1((currentAverage().kg ?? last.kg) - weightGoal) : 0;
  const goalNote = missing
    ? `obiettivo, mancano ${kgText(Math.abs(missing))}`
    : 'obiettivo raggiunto';
  const stats = [
    [kgText(last.kg), last.date === today() ? 'stamattina' : longDate(last.date)],
    diet && [changeText(diet.change), 'dall’inizio della dieta'],
    diet?.pace != null && [changeText(diet.pace), 'in media a settimana'],
  ].filter(Boolean);
  return `
    <div class="stats weight-stats">
      ${stats.map(([value, label]) => `<div class="card"><b class="numeric">${value}</b><span>${label}</span></div>`).join('')}
      <button class="card" id="weight-goal"><b class="numeric">${weightGoal ? kgText(weightGoal) : 'Scegli'}</b><span>${weightGoal ? goalNote : 'il tuo obiettivo'}</span></button>
    </div>
    ${diet?.isTooFast ? '<p class="card notice-line">' + ICONS.info + '<span><b>Stai scendendo in fretta</b>Più dell’1% del peso a settimana di solito è troppo. Parlane con chi ti segue la dieta.</span></p>' : ''}`;
}

/* ---------- Grafico ---------- */

function chartData() {
  const all = weighIns();
  const to = today();
  const first = all[0].date;
  const shortest = addDays(to, -MIN_CHART_DAYS);
  const start = first < shortest ? first : shortest;
  const wanted = period ? addDays(to, -period) : start;
  const from = wanted > start ? wanted : start;
  const points = all
    .filter(({ date }) => date >= from)
    .map((weighIn) => ({ ...weighIn, average: averageAt(weighIn.date, all).kg }));
  return { from, to, goal: state.settings.weightGoal, points };
}

function drawChart() {
  const box = $('#weight-chart');
  if (!box) return;
  const data = chartData();
  box.innerHTML = data.points.length
    ? weightChartSvg(box.clientWidth, data)
    : '<p>Nessuna pesata in questo periodo.</p>';
}

const chartHtml = () => `
  <div class="section-title">Andamento</div>
  ${segmentedHtml('period', PERIODS, period)}
  <div class="card weight-chart">
    <div id="weight-chart"></div>
    <p><i class="is-dot"></i>pesate <i class="is-line"></i>media di 7 giorni${state.settings.weightGoal ? ' <i class="is-goal"></i>obiettivo' : ''}</p>
  </div>`;

/* ---------- Elenchi ---------- */

const shorten = (list) => (showsAll ? list : list.slice(0, SHORT_LIST));

function weeksHtml() {
  const rows = shorten(weeklyAverages()).map(
    ({ monday, kg, count, change }) => `
      <div class="row row-body">
        <span class="row-text"><b>${rangeText(monday, addDays(monday, 6))}</b><span>${countText(count, 'pesata', 'pesate')}${change == null ? '' : `, <em class="${isTowardsGoal(change, kg) ? 'is-good' : ''}">${changeText(change)}</em>`}</span></span>
        <span class="numeric">${kgText(kg)}</span>
      </div>`,
  );
  return `<div class="section-title">Media di ogni settimana</div><div class="card list weight-weeks">${rows.join('')}</div>`;
}

function historyHtml() {
  const all = weighIns().reverse();
  const rows = shorten(all).map(
    ({ date, kg }) => `
      <button class="row row-body" data-weigh-in="${date}">
        <span class="row-text"><b>${fullDate(date)}</b><span>${weekdayName(date)}</span></span>
        <span class="numeric">${kgText(kg)}</span>${ICONS.chevronRight}
      </button>`,
  );
  return `
    <div class="section-title">Tutte le pesate</div>
    <div class="card list">${rows.join('')}</div>
    ${all.length > SHORT_LIST ? `<button class="text-button" id="toggle-all">${showsAll ? 'Mostra meno' : `Mostra tutte, ${all.length}`}</button>` : ''}`;
}

const linkRowHtml = () => `
  <div class="section-title">STORMO</div>
  <div class="card list">
    <button class="row row-body" id="weight-link">
      <span class="row-text"><b data-link-title>${linkTitle()}</b><span data-link-status>${linkStatusText()}</span></span>${ICONS.chevronRight}
    </button>
  </div>`;

/* ---------- La schermata ---------- */

function renderWeight() {
  const hasWeighIns = weighIns().length > 0;
  showPage(`
    ${headerHtml('Peso', 'Al mattino, prima di colazione')}
    ${hasWeighIns ? averageCardHtml() + statsHtml() + chartHtml() + weeksHtml() + historyHtml() : emptyHtml()}
    ${linkRowHtml()}`);
  drawChart();
  onClick('#weigh-today', () => openWeighIn());
  onClick('[data-weigh-in]', ({ dataset }) => openWeighIn(dataset.weighIn));
  onClick('#weight-goal', openWeightGoal);
  onClick('#weight-link', openWeightLink);
  onClick('[data-period]', ({ dataset }) => {
    period = Number(dataset.period);
    render();
  });
  onClick('#toggle-all', () => {
    showsAll = !showsAll;
    render();
  });
}

addEventListener('resize', drawChart);

export const weightView = {
  render: renderWeight,
  reset() {
    showsAll = false;
  },
};
