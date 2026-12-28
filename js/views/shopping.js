/** La schermata Spesa: la lista di ogni settimana e quello che c'è in casa. */
import { ICONS } from '../data/icons.js';
import { dietWeeks, shoppingWeek } from '../domain/calendar.js';
import { state } from '../state.js';
import { onClick } from '../ui/dom.js';
import { segmentedHtml } from '../ui/form.js';
import { render, renderSliding, showPage } from '../ui/router.js';
import { headerHtml } from './header.js';
import { bindPantry, pantryHtml } from './pantry.js';
import { bindShoppingList, sendList, shoppingListHtml } from './shopping-list.js';
import { bindWeekNav, weekNavHtml } from './week-nav.js';
import { bindWelcome, welcomeHtml } from './welcome.js';

const MODES = [
  ['list', 'Lista'],
  ['pantry', 'In casa'],
];

let mode = 'list';
let shownWeek = null;

/** Sceglie la settimana da mostrare; va chiamata prima di aprire la scheda. */
export function showShoppingWeek(monday) {
  mode = 'list';
  shownWeek = monday;
}

const selectedWeek = () => (dietWeeks().includes(shownWeek) ? shownWeek : shoppingWeek());

function renderList() {
  const weeks = dietWeeks();
  const monday = selectedWeek();
  const shareButton = `<button class="icon-button" id="share-list" aria-label="Manda la lista">${ICONS.share}</button>`;
  showPage(`
    ${headerHtml('Spesa', '', shareButton)}
    ${segmentedHtml('mode', MODES, mode)}
    ${weekNavHtml(weeks, monday)}
    ${shoppingListHtml(monday)}`);
  bindWeekNav(weeks, monday, (next, direction) => {
    shownWeek = next;
    renderSliding(direction);
  });
  onClick('#share-list', () => sendList(monday));
  bindShoppingList(monday);
}

function renderPantry() {
  showPage(`
    ${headerHtml('Spesa')}
    ${segmentedHtml('mode', MODES, mode)}
    ${pantryHtml()}`);
  bindPantry();
}

export const shoppingView = {
  render() {
    if (!state.diet) {
      showPage(`${headerHtml('Spesa')}${welcomeHtml()}`);
      bindWelcome();
      return;
    }
    if (mode === 'list') renderList();
    else renderPantry();
    onClick('[data-mode]', ({ dataset }) => {
      mode = dataset.mode;
      render();
    });
  },
  reset() {
    mode = 'list';
    shownWeek = null;
  },
};
