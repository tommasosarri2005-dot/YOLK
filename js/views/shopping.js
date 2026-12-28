/** La lista della spesa, una per settimana. */
import { ICONS } from '../data/icons.js';
import { dietWeeks, shoppingDate, shoppingWeek } from '../domain/calendar.js';
import { countOrWeight, foodText, weightText } from '../domain/foods.js';
import { longOpened, storagePlan } from '../domain/kitchen.js';
import {
  addExtra,
  boughtLabel,
  buyEverything,
  extrasOf,
  isAtHome,
  isBought,
  listProgress,
  removeExtra,
  shoppingList,
  toggleBought,
  toggleExtra,
} from '../domain/shopping.js';
import { FAILED } from '../device/share-file.js';
import { COPIED, shareText } from '../device/share-text.js';
import { state } from '../state.js';
import { checkHtml } from '../ui/check.js';
import { $, inputValue, onClick } from '../ui/dom.js';
import { render, renderSliding, showPage } from '../ui/router.js';
import { toast } from '../ui/toast.js';
import {
  daysBetween,
  inDaysText,
  longDate,
  shortDate,
  today,
  weekdayName,
} from '../utils/dates.js';
import { sum } from '../utils/numbers.js';
import { capitalize, escapeHtml, listText } from '../utils/text.js';
import { openFood } from './food-sheet.js';
import { headerHtml } from './header.js';
import { atHomeRows, groupByAisle, listAsText, noteText, quantityText } from './shopping-text.js';
import { bindWeekNav, weekNavHtml } from './week-nav.js';
import { bindWelcome, welcomeHtml } from './welcome.js';

let shownWeek = null;

/** Sceglie la settimana da mostrare; va chiamata prima di aprire la scheda. */
export function showShoppingWeek(monday) {
  shownWeek = monday;
}

const selectedWeek = () => (dietWeeks().includes(shownWeek) ? shownWeek : shoppingWeek());

/* ---------- Righe ---------- */

function rowHtml(monday, row) {
  const { id, name } = row.food;
  const isDone = isBought(row);
  const note = isDone ? '' : noteText(row);
  return `
    <div class="row shop-row ${isDone ? 'is-done' : ''}">
      ${checkHtml(isDone, `data-buy="${id}"`, `${escapeHtml(name)} preso`)}
      <button class="row-body" data-buy="${id}" tabindex="-1">
        <span class="row-text"><b>${escapeHtml(name)}</b>${note ? `<span>${escapeHtml(note)}</span>` : ''}</span>
      </button>
      <button class="row-detail" data-food="${id}" aria-label="Dettagli di ${escapeHtml(name)}">
        <span class="numeric">${escapeHtml(isDone ? boughtLabel(monday, id) : quantityText(row))}</span>${ICONS.chevronRight}
      </button>
    </div>`;
}

const groupsHtml = (monday, rows) =>
  groupByAisle(rows.filter((row) => !isAtHome(row)))
    .map(
      ({ name, rows: items }) => `
        <div class="section-title">${name}</div>
        <div class="card list">${items.map((row) => rowHtml(monday, row)).join('')}</div>`,
    )
    .join('');

function atHomeHtml(rows) {
  const items = atHomeRows(rows);
  if (!items.length) return '';
  const lines = items.map(
    (row) => `
      <button class="row row-body is-plain" data-food="${row.food.id}">
        <span class="row-text"><b>${escapeHtml(row.food.name)}</b><span>ne usi ${countOrWeight(row.food, row.need)}, ${row.left ? `dopo ne resta ${countOrWeight(row.food, row.left)}` : 'poi è finito'}</span></span>
        ${ICONS.chevronRight}
      </button>`,
  );
  return `<div class="section-title">Già in casa</div><div class="card list">${lines.join('')}</div>`;
}

function extrasHtml(monday) {
  const rows = extrasOf(monday).map(
    ({ id, name, isDone }) => `
      <div class="row shop-row ${isDone ? 'is-done' : ''}">
        ${checkHtml(isDone, `data-extra="${id}"`, `${escapeHtml(name)} preso`)}
        <button class="row-body" data-extra="${id}" tabindex="-1"><span class="row-text"><b>${escapeHtml(name)}</b></span></button>
        <button class="row-detail" data-remove-extra="${id}" aria-label="Togli ${escapeHtml(name)}">${ICONS.close}</button>
      </div>`,
  );
  return `
    <div class="section-title">Altre cose</div>
    <div class="card list">
      ${rows.join('')}
      <form class="row add-row" id="add-extra">
        <input id="extra-name" placeholder="Aggiungi un prodotto" maxlength="60" enterkeyhint="done" autocomplete="off" aria-label="Altra cosa da comprare">
        <button class="icon-button" aria-label="Aggiungi">${ICONS.plus}</button>
      </form>
    </div>`;
}

/* ---------- Quando torni a casa ---------- */

/** "2 porzioni da 200 g, da 250 g e 100 g": prima si contano quelle uguali. */
function portionsText(food, freezer) {
  const counts = new Map();
  for (const { amount } of freezer) counts.set(amount, (counts.get(amount) || 0) + 1);
  return listText(
    [...counts].map(([amount, count]) => {
      const size = weightText(amount, food.unit);
      return count === 1 ? `una da ${size}` : `${count} da ${size}`;
    }),
  );
}

function storageLineHtml({ food, fridge, freezer }) {
  const days = [...new Set(freezer.map(({ date }) => weekdayName(date).toLowerCase()))];
  const fresh = fridge
    ? `${capitalize(foodText(food, fridge))} ${food.aisle === 'bakery' ? 'fuori' : 'in frigo'}. `
    : '';
  const what = fridge
    ? 'Il resto in freezer'
    : `${capitalize(
        foodText(
          food,
          sum(freezer, ({ amount }) => amount),
        ),
      )} in freezer`;
  return `<li>${ICONS.snow}<span><b>${escapeHtml(food.name)}</b>${escapeHtml(fresh)}${escapeHtml(what)}, porzioni: ${escapeHtml(portionsText(food, freezer))} (${listText(days)}).</span></li>`;
}

/** Le confezioni che restano aperte troppo a lungo, tutte in un consiglio solo. */
function openedLineHtml(rows) {
  if (!rows.length) return '';
  const spans = rows.map(({ food, uses }) => {
    const [first, last] = [uses[0], uses.at(-1)].map(({ date }) => weekdayName(date).toLowerCase());
    return `${food.name} da ${first} a ${last}`;
  });
  const days = [...new Set(rows.map(({ food }) => food.opened))].sort((a, b) => a - b);
  return `<li>${ICONS.drop}<span><b>Confezioni aperte</b>${escapeHtml(listText(spans))}: una volta aperti durano circa ${days.join('-')} giorni, guarda l’etichetta. Se ci sono, prendi confezioni più piccole.</span></li>`;
}

function storageHtml(rows) {
  const lines = storagePlan(rows).map(storageLineHtml).join('') + openedLineHtml(longOpened(rows));
  if (!lines) return '';
  return `
    <div class="section-title">Quando torni a casa</div>
    <ul class="card tips">${lines}</ul>`;
}

/* ---------- La schermata ---------- */

function summaryHtml(monday, { bought, total }) {
  const date = shoppingDate(monday);
  const days = daysBetween(today(), date);
  const when =
    days < 0
      ? `La spesa era ${weekdayName(date).toLowerCase()} ${shortDate(date)}`
      : `Spesa ${days <= 1 ? inDaysText(days) : longDate(date)}`;
  const count = bought === total && total ? 'Preso tutto' : `${bought} di ${total} presi`;
  return `
    <div class="shop-summary">
      <div><b>${count}</b><span>${when}</span></div>
      <div class="bar"><i style="width:${total ? (bought / total) * 100 : 0}%"></i></div>
    </div>`;
}

function renderList() {
  const weeks = dietWeeks();
  const monday = selectedWeek();
  const rows = shoppingList(monday);
  const progress = listProgress(monday, rows);
  const hasMissing = progress.bought < progress.total;
  const shareButton = `<button class="icon-button" id="share-list" aria-label="Manda la lista">${ICONS.share}</button>`;
  showPage(`
    ${headerHtml('Spesa', '', shareButton)}
    ${weekNavHtml(weeks, monday)}
    ${summaryHtml(monday, progress)}
    ${groupsHtml(monday, rows)}
    ${extrasHtml(monday)}
    ${hasMissing ? '<button class="button" id="buy-everything">Segna tutto come preso</button>' : ''}
    ${storageHtml(rows)}
    ${atHomeHtml(rows)}`);

  bindWeekNav(weeks, monday, (next, direction) => {
    shownWeek = next;
    renderSliding(direction);
  });
  onClick('[data-buy]', ({ dataset }) => {
    toggleBought(
      monday,
      rows.find(({ food }) => food.id === dataset.buy),
    );
    render();
  });
  onClick('[data-food]', ({ dataset }) => openFood(dataset.food, monday));
  onClick('#share-list', () => sendList(monday, rows, hasMissing));
  onClick('#buy-everything', () => {
    buyEverything(monday);
    render();
  });
  bindExtras(monday);
}

function bindExtras(monday) {
  onClick('[data-extra]', ({ dataset }) => {
    toggleExtra(dataset.extra, monday);
    render();
  });
  onClick('[data-remove-extra]', ({ dataset }) => {
    removeExtra(dataset.removeExtra);
    render();
  });
  $('#add-extra').onsubmit = (event) => {
    event.preventDefault();
    const name = inputValue('#extra-name');
    if (!name) return;
    addExtra(monday, name);
    render();
    // Di solito se ne scrive più di una di fila.
    $('#extra-name').focus();
  };
}

async function sendList(monday, rows, hasMissing) {
  if (!hasMissing) {
    toast('Non manca niente');
    return;
  }
  const result = await shareText(listAsText(monday, rows));
  if (result === COPIED) toast('Lista copiata');
  else if (result === FAILED) toast('Non riesco a mandare la lista');
}

export const shoppingView = {
  render() {
    if (state.diet) {
      renderList();
      return;
    }
    showPage(`${headerHtml('Spesa')}${welcomeHtml()}`);
    bindWelcome();
  },
  reset() {
    shownWeek = null;
  },
};
