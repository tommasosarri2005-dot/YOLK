/** Il grafico del peso: i punti sono le pesate, la linea è la media dei sette giorni. */
import { DAY_MS } from '../config.js';
import { addDays, daysBetween, parseDateKey, shortDate } from '../utils/dates.js';
import { formatNumber } from '../utils/numbers.js';

const HEIGHT = 230;
const MARGIN = { left: 36, right: 12, top: 14, bottom: 28 };
/** Oltre questa pausa la linea si interrompe: in mezzo non si sa com'è andata. */
const GAP_DAYS = 21;
const DATE_LABELS = 3;
const STEPS = [0.5, 1, 2, 5, 10, 20, 50];
const MAX_LINES = 5;

function valueScale(values) {
  const low = Math.min(...values) - 0.3;
  const high = Math.max(...values) + 0.3;
  const step = STEPS.find((size) => (high - low) / size <= MAX_LINES) ?? STEPS.at(-1);
  return { step, min: Math.floor(low / step) * step, max: Math.ceil(high / step) * step };
}

const linePath = (points) =>
  points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/** Divide le medie dove ci sono pause lunghe. */
function splitAtGaps(points) {
  const runs = [];
  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (!previous || daysBetween(previous.date, point.date) > GAP_DAYS) runs.push([]);
    runs.at(-1).push(point);
  });
  return runs;
}

/**
 * @param {number} width
 * @param {{from: string, to: string, goal: number, points: Array<{date, kg, average}>}} options
 *   `points` in ordine di data e solo del periodo mostrato
 */
export function weightChartSvg(width, { from, to, goal, points }) {
  const values = points.flatMap(({ kg, average }) => [kg, average]);
  const { min, max, step } = valueScale(goal ? [...values, goal] : values);
  const right = width - MARGIN.right;
  const bottom = HEIGHT - MARGIN.bottom;
  const start = parseDateKey(from).getTime();
  const days = Math.max(1, (parseDateKey(to) - start) / DAY_MS);
  const x = (date) =>
    MARGIN.left + ((parseDateKey(date) - start) / DAY_MS / days) * (right - MARGIN.left);
  const y = (kg) => bottom - ((kg - min) / (max - min)) * (bottom - MARGIN.top);

  const grid = [];
  for (let kg = min; kg <= max + 1e-9; kg += step) {
    grid.push(
      `<line x1="${MARGIN.left}" x2="${right}" y1="${y(kg)}" y2="${y(kg)}" class="chart-grid"/><text x="${MARGIN.left - 8}" y="${y(kg) + 4}" text-anchor="end">${formatNumber(kg)}</text>`,
    );
  }
  const dates = Array.from({ length: DATE_LABELS }, (_, index) => {
    const date = addDays(from, Math.round((days * index) / (DATE_LABELS - 1)));
    const anchor = ['start', 'middle', 'end'][index];
    return `<text x="${x(date)}" y="${HEIGHT - 8}" text-anchor="${anchor}">${shortDate(date)}</text>`;
  });
  const dots = points.map(
    ({ date, kg }) => `<circle cx="${x(date)}" cy="${y(kg)}" r="3" class="chart-dot"/>`,
  );
  const lines = splitAtGaps(points).map((run) => {
    const path = linePath(run.map(({ date, average }) => [x(date), y(average)]));
    return `<path d="${path}" class="chart-line"/>`;
  });
  const goalLine = goal
    ? `<line x1="${MARGIN.left}" x2="${right}" y1="${y(goal)}" y2="${y(goal)}" class="chart-goal"/>`
    : '';
  return `<svg viewBox="0 0 ${width} ${HEIGHT}" height="${HEIGHT}" role="img" aria-label="Il peso dal ${shortDate(from)} al ${shortDate(to)}">${[...grid, ...dates, goalLine, ...dots, ...lines].join('')}</svg>`;
}
