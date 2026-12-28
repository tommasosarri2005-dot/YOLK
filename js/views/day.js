/** La pagina di un giorno, dentro la Settimana. */
import { shareText, COPIED } from '../device/share-text.js';
import { FAILED } from '../device/share-file.js';
import { ICONS } from '../data/icons.js';
import { dayNumber, dietLength } from '../domain/calendar.js';
import { menuText } from '../domain/menu-text.js';
import {
  isDayFilled,
  isMoved,
  mealsOf,
  swapDays,
  swappableDays,
  templateDay,
  toggleDay,
} from '../domain/meals.js';
import { mealTitle } from '../domain/meal-text.js';
import { dayValues } from '../domain/nutrition.js';
import { onClick } from '../ui/dom.js';
import { render, showPage } from '../ui/router.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import { addDays, longDate, today, weekdayName } from '../utils/dates.js';
import { capitalize, escapeHtml } from '../utils/text.js';
import { dayValuesText } from './amounts.js';
import { bindDayExtras, dayExtrasHtml } from './day-extras.js';
import { bindMeals, dayEggHtml, mealListHtml } from './meal-list.js';
import { bindTasks, tasksHtml } from './task-list.js';
import { openValues } from './values-sheet.js';

/** Manda il menu di uno o più giorni a chi cucina. */
export async function sendMenu(dates) {
  const result = await shareText(menuText(dates));
  if (result === COPIED) toast('Menu copiato');
  else if (result === FAILED) toast('Non riesco a mandare il menu');
}

function headerHtml(date) {
  const { training } = templateDay(date);
  const values = dayValuesText(date, dayValues(date));
  return `
    <div class="day-header">
      <div>
        <h1>${capitalize(longDate(date))}</h1>
        <p>Giorno ${dayNumber(date)} di ${dietLength()}${training ? ` · ${escapeHtml(training)}` : ''}${isMoved(date) ? ' · scambiato' : ''}</p>
      </div>
      ${dayEggHtml(date)}
    </div>
    ${values ? `<button class="value-line" id="open-values">${values}${ICONS.chevronRight}</button>` : ''}`;
}

/**
 * @param {string} date
 * @param {{onClose: Function, openList: (monday: string) => void}} actions
 */
export function renderDay(date, { onClose, openList }) {
  const canCheck = date <= today();
  const hasMeals = mealsOf(date).length > 0;
  const finishLabel = isDayFilled(date) ? 'Togli tutte le spunte' : 'Segna tutta la giornata';
  showPage(`
    <button class="back-button" id="close-day">${ICONS.chevronLeft}Settimana</button>
    ${headerHtml(date)}
    ${mealListHtml(date, { canCheck, canAdd: true })}
    <div class="button-row">
      ${canCheck && hasMeals ? `<button class="button" id="finish-day">${finishLabel}</button>` : ''}
      ${swappableDays(date).length ? `<button class="button" id="swap-day">${ICONS.swap}Scambia tutta la giornata</button>` : ''}
      <button class="button" id="send-day">${ICONS.share}Manda il menu</button>
    </div>
    ${tasksHtml(date, 'Da preparare in questo giorno')}
    ${tasksHtml(addDays(date, -1), 'Da preparare il giorno prima')}
    ${canCheck ? dayExtrasHtml(date) : ''}`);

  bindMeals();
  bindTasks(openList);
  bindDayExtras(date);
  onClick('#close-day', onClose);
  onClick('#open-values', () => openValues(date));
  onClick('#send-day', () => sendMenu([date]));
  onClick('#swap-day', () => openSwapDay(date));
  onClick('#finish-day', () => {
    toggleDay(date);
    render();
  });
}

function openSwapDay(date) {
  const options = swappableDays(date).map((other) => {
    const titles = mealsOf(other)
      .filter(({ slot }) => slot === 'lunch' || slot === 'dinner')
      .map(({ meal }) => mealTitle(meal));
    return `
      <button class="row row-body" data-swap-day="${other}">
        <span class="row-text"><small>${escapeHtml(templateDay(other).training)}</small><b>${weekdayName(other)}</b><span>${escapeHtml(titles.join(' · '))}</span></span>
        ${ICONS.swap}
      </button>`;
  });
  openSheet(`
    <h3>Scambia ${weekdayName(date).toLowerCase()} con</h3>
    <div class="sheet-subtitle">Si scambiano pasti e allenamento, solo in questa settimana.</div>
    <div class="list">${options.join('')}</div>`);
  onClick('[data-swap-day]', ({ dataset }) =>
    changeWithUndo('Giornate scambiate', () => swapDays(date, dataset.swapDay)),
  );
}
