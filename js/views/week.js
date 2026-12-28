/** La settimana giorno per giorno e, dentro, la pagina di un giorno. */
import { ICONS } from '../data/icons.js';
import {
  currentWeek,
  dietWeeks,
  isInDiet,
  pauseOf,
  rotationIndex,
  rotationName,
  weekDietDates,
  weekRangeDates,
} from '../domain/calendar.js';
import { mealTitle } from '../domain/meal-text.js';
import { isMoved, mealsOf, templateDay } from '../domain/meals.js';
import { state } from '../state.js';
import { onClick } from '../ui/dom.js';
import { openTab, renderSliding, showPage } from '../ui/router.js';
import { parseDateKey, today, weekdayName } from '../utils/dates.js';
import { escapeHtml } from '../utils/text.js';
import { renderDay, sendMenu } from './day.js';
import { headerHtml } from './header.js';
import { dayEggHtml } from './meal-list.js';
import { showShoppingWeek } from './shopping.js';
import { bindWeekNav, weekNavHtml } from './week-nav.js';
import { bindWelcome, welcomeHtml } from './welcome.js';

let shownWeek = null;
let openDay = null;

/** Dopo un cambio di dieta la settimana scelta potrebbe non esserci più. */
const selectedWeek = () => (dietWeeks().includes(shownWeek) ? shownWeek : currentWeek());

const MAIN_SLOTS = ['lunch', 'dinner'];

const dayDateHtml = (date) => `
  <span class="day-date"><small>${weekdayName(date).slice(0, 3)}</small><b class="numeric">${parseDateKey(date).getDate()}</b></span>`;

const pausedCardHtml = (date) => `
  <div class="card day-card is-paused">
    ${dayDateHtml(date)}
    <span class="day-meals"><span>In pausa${pauseOf(date).reason ? ` · ${escapeHtml(pauseOf(date).reason)}` : ''}</span></span>
  </div>`;

function dayCardHtml(date) {
  if (!isInDiet(date)) return pausedCardHtml(date);
  const { training } = templateDay(date);
  const meals = mealsOf(date);
  const main = meals.filter(({ slot }) => MAIN_SLOTS.includes(slot));
  const titles = (main.length ? main : meals).map(
    ({ meal }) => `<span>${escapeHtml(mealTitle(meal))}</span>`,
  );
  const label = [training, isMoved(date) && 'scambiato'].filter(Boolean).join(' · ');
  return `
    <button class="card day-card ${date === today() ? 'is-today' : ''}" data-day="${date}">
      ${dayDateHtml(date)}
      <span class="day-meals">
        ${label ? `<small>${escapeHtml(label)}</small>` : ''}
        ${titles.join('') || '<span>Nessun pasto</span>'}
      </span>
      ${dayEggHtml(date)}
    </button>`;
}

function renderWeek() {
  const weeks = dietWeeks();
  const monday = selectedWeek();
  const rotation =
    state.diet.weeks.length > 1 ? `Settimana tipo ${rotationName(rotationIndex(monday))}` : '';
  const shareButton = `<button class="icon-button" id="send-week" aria-label="Manda il menu">${ICONS.share}</button>`;
  showPage(`
    ${headerHtml('Settimana', rotation, shareButton)}
    ${weekNavHtml(weeks, monday)}
    ${weekRangeDates(monday).map(dayCardHtml).join('')}`);

  bindWeekNav(weeks, monday, (next, direction) => {
    shownWeek = next;
    renderSliding(direction);
  });
  onClick('#send-week', () => sendMenu(weekDietDates(monday)));
  onClick('[data-day]', ({ dataset }) => {
    shownWeek = monday;
    openDay = dataset.day;
    renderSliding('right');
  });
}

function closeDay() {
  openDay = null;
  renderSliding('left');
}

function openList(monday) {
  showShoppingWeek(monday);
  openTab('shopping');
}

function renderView() {
  if (!state.diet) {
    showPage(`${headerHtml('Settimana')}${welcomeHtml()}`);
    bindWelcome();
    return;
  }
  if (openDay && !weekDietDates(selectedWeek()).includes(openDay)) openDay = null;
  if (openDay) renderDay(openDay, { onClose: closeDay, openList });
  else renderWeek();
}

export const weekView = {
  render: renderView,
  reset() {
    shownWeek = null;
    openDay = null;
  },
  goBack() {
    if (!openDay) return false;
    closeDay();
    return true;
  },
};
