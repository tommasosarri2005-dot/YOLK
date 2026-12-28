/** La settimana giorno per giorno e, dentro, la pagina di un giorno. */
import { ICONS } from '../data/icons.js';
import {
  currentWeek,
  dayNumber,
  dietLength,
  dietWeeks,
  weekDietDates,
} from '../domain/calendar.js';
import { mealTitle } from '../domain/meal-text.js';
import { dayInfo, dayProgress, isDayComplete, mealsOf, toggleDay } from '../domain/meals.js';
import { state } from '../state.js';
import { onClick } from '../ui/dom.js';
import { openTab, render, renderSliding, showPage } from '../ui/router.js';
import { addDays, longDate, parseDateKey, today, weekdayName } from '../utils/dates.js';
import { capitalize, escapeHtml } from '../utils/text.js';
import { eggHtml } from './egg.js';
import { headerHtml } from './header.js';
import { bindMeals, dayEggHtml, mealListHtml, valuesText } from './meal-list.js';
import { showShoppingWeek } from './shopping.js';
import { bindTasks, tasksHtml } from './task-list.js';
import { bindWeekNav, weekNavHtml } from './week-nav.js';
import { bindWelcome, welcomeHtml } from './welcome.js';

let shownWeek = null;
let openDay = null;

/** Dopo un cambio di dieta la settimana scelta potrebbe non esserci più. */
const selectedWeek = () => (dietWeeks().includes(shownWeek) ? shownWeek : currentWeek());

/* ---------- La settimana ---------- */

const MAIN_SLOTS = ['lunch', 'dinner'];

function dayCardHtml(date) {
  const { training } = dayInfo(date);
  const meals = mealsOf(date);
  const main = meals.filter(({ slot }) => MAIN_SLOTS.includes(slot));
  const slices = meals.map(({ slot }) => Boolean(state.done[date]?.includes(slot)));
  return `
    <button class="card day-card ${date === today() ? 'is-today' : ''}" data-day="${date}">
      <span class="day-date"><small>${weekdayName(date).slice(0, 3)}</small><b class="numeric">${parseDateKey(date).getDate()}</b></span>
      <span class="day-meals">
        ${training ? `<small>${escapeHtml(training)}</small>` : ''}
        ${(main.length ? main : meals).map(({ meal }) => `<span>${escapeHtml(mealTitle(meal))}</span>`).join('') || '<span>Nessun pasto</span>'}
      </span>
      ${eggHtml(slices, `${dayProgress(date).done} pasti su ${dayProgress(date).total}`)}
    </button>`;
}

function renderWeek() {
  const weeks = dietWeeks();
  const monday = selectedWeek();
  showPage(`
    ${headerHtml('Settimana')}
    ${weekNavHtml(weeks, monday)}
    ${weekDietDates(monday).map(dayCardHtml).join('')}`);

  bindWeekNav(weeks, monday, (next, direction) => {
    shownWeek = next;
    renderSliding(direction);
  });
  onClick('[data-day]', ({ dataset }) => {
    shownWeek = monday;
    openDay = dataset.day;
    renderSliding('right');
  });
}

/* ---------- Un giorno ---------- */

function renderDay() {
  const date = openDay;
  const info = dayInfo(date);
  const isComplete = isDayComplete(date);
  const canCheck = date <= today();
  const hasMeals = mealsOf(date).length > 0;
  const lines = [info.training, valuesText(info)].filter(Boolean).join(' · ');
  showPage(`
    <button class="back-button" id="close-day">${ICONS.chevronLeft}Settimana</button>
    <div class="day-header">
      <div>
        <h1>${capitalize(longDate(date))}</h1>
        <p>Giorno ${dayNumber(date)} di ${dietLength()}${lines ? `<br>${escapeHtml(lines)}` : ''}</p>
      </div>
      ${dayEggHtml(date)}
    </div>
    ${mealListHtml(date, { canCheck })}
    ${canCheck && hasMeals ? `<button class="button" id="finish-day">${isComplete ? 'Togli tutte le spunte' : 'Segna tutta la giornata'}</button>` : ''}
    ${tasksHtml(date, 'Da preparare in questo giorno')}
    ${tasksHtml(addDays(date, -1), 'Da preparare il giorno prima')}`);

  bindMeals();
  bindTasks((monday) => {
    showShoppingWeek(monday);
    openTab('shopping');
  });
  onClick('#close-day', closeDay);
  onClick('#finish-day', () => {
    toggleDay(date);
    render();
  });
}

function closeDay() {
  openDay = null;
  renderSliding('left');
}

function renderView() {
  if (!state.diet) {
    showPage(`${headerHtml('Settimana')}${welcomeHtml()}`);
    bindWelcome();
    return;
  }
  if (openDay && !weekDietDates(selectedWeek()).includes(openDay)) openDay = null;
  if (openDay) renderDay();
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
