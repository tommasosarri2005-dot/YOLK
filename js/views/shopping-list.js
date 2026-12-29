/** La lista della spesa di una settimana. */
import { COPIED, shareText } from '../device/share-text.js';
import { FAILED } from '../device/share-file.js';
import { ICONS } from '../data/icons.js';
import { shoppingDate } from '../domain/calendar.js';
import { countOrWeight } from '../domain/foods.js';
import { weekCost } from '../domain/prices.js';
import {
  addExtra,
  boughtLabel,
  buyEverything,
  extrasOf,
  extraSuggestions,
  isAtHome,
  isBought,
  listProgress,
  removeExtra,
  shoppingList,
  toggleBought,
  toggleExtra,
} from '../domain/shopping.js';
import { save, state } from '../state.js';
import { checkHtml } from '../ui/check.js';
import { $, inputValue, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import {
  daysBetween,
  inDaysText,
  longDate,
  shortDate,
  today,
  weekdayName,
} from '../utils/dates.js';
import { formatMoney } from '../utils/numbers.js';
import { countText, escapeHtml } from '../utils/text.js';
import { openFood } from './food-sheet.js';
import { bindForgotten, forgottenHtml } from './forgotten-sheet.js';
import {
  atHomeRows,
  groupByAisle,
  leftoverText,
  listAsText,
  noteText,
  quantityText,
} from './shopping-text.js';
import { storageHtml } from './storage-tips.js';

/* ---------- Riepilogo ---------- */

function whenText(monday) {
  const date = shoppingDate(monday);
  const days = daysBetween(today(), date);
  if (days < 0) return `La spesa era ${weekdayName(date).toLowerCase()} ${shortDate(date)}`;
  return `Spesa ${days <= 1 ? inDaysText(days) : longDate(date)}`;
}

/** "Circa 38 € in tutto, mancano 4 prezzi"; niente se non è stato scritto nessun prezzo. */
function costText(rows) {
  const { spent, toSpend, unknown } = weekCost(rows);
  const total = spent + toSpend;
  if (!total) return '';
  const missing = unknown
    ? `, ${unknown === 1 ? 'manca' : 'mancano'} ${countText(unknown, 'prezzo', 'prezzi')}`
    : '';
  const already = spent && toSpend ? ` (${formatMoney(spent)} già spesi)` : '';
  return `Circa ${formatMoney(total)}${already}${missing}`;
}

function summaryHtml(monday, rows, { bought, total }) {
  const count = bought === total && total ? 'Preso tutto' : `${bought} di ${total} presi`;
  const cost = costText(rows);
  return `
    <div class="shop-summary">
      <div><b>${count}</b><span>${whenText(monday)}</span></div>
      <div class="bar"><i style="width:${total ? (bought / total) * 100 : 0}%"></i></div>
      ${cost ? `<p>${cost}</p>` : ''}
    </div>`;
}

/* ---------- Prodotti ---------- */

function rowHtml(monday, row) {
  const { id, name } = row.food;
  const isDone = isBought(row);
  const note = isDone && row.uses.length ? '' : noteText(row);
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
  groupByAisle(rows)
    .map(
      ({ name, rows: items }) => `
        <div class="section-title">${name}</div>
        <div class="card list">${items.map((row) => rowHtml(monday, row)).join('')}</div>`,
    )
    .join('');

function atHomeHtml(rows) {
  const items = atHomeRows(rows);
  if (!items.length) return '';
  const lines = items.map((row) => {
    const left = row.left ? `dopo ne resta ${countOrWeight(row.food, row.left)}` : 'poi è finito';
    const uses = row.need ? `ne usi ${countOrWeight(row.food, row.need)}, ${left}` : 'a piacere';
    const text = [uses, leftoverText(row)].filter(Boolean).join(' · ');
    return `
      <button class="row row-body" data-food="${row.food.id}">
        <span class="row-text"><b>${escapeHtml(row.food.name)}</b><span>${text}</span></span>
        ${ICONS.chevronRight}
      </button>`;
  });
  return `<div class="section-title">Già in casa</div><div class="card list">${lines.join('')}</div>`;
}

/* ---------- Altre cose ---------- */

function extrasHtml(monday, extras) {
  const rows = extras.map(
    ({ id, name, isDone }) => `
      <div class="row shop-row ${isDone ? 'is-done' : ''}">
        ${checkHtml(isDone, `data-extra="${id}"`, `${escapeHtml(name)} preso`)}
        <button class="row-body" data-extra="${id}" tabindex="-1"><span class="row-text"><b>${escapeHtml(name)}</b></span></button>
        <button class="row-detail" data-remove-extra="${id}" aria-label="Togli ${escapeHtml(name)}">${ICONS.close}</button>
      </div>`,
  );
  const suggestions = extraSuggestions(monday).map(
    (name) =>
      `<button class="chip" data-suggestion="${escapeHtml(name)}">${escapeHtml(name)}</button>`,
  );
  return `
    <div class="section-title">Altre cose</div>
    <div class="card list">
      ${rows.join('')}
      <form class="row add-row" id="add-extra">
        <input id="extra-name" placeholder="Aggiungi un prodotto" maxlength="60" enterkeyhint="done" autocomplete="off" aria-label="Altra cosa da comprare">
        <button class="icon-button" aria-label="Aggiungi">${ICONS.plus}</button>
      </form>
    </div>
    ${suggestions.length ? `<div class="chips">${suggestions.join('')}</div>` : ''}`;
}

function bindExtras(monday) {
  onClick('[data-extra]', ({ dataset }) => {
    toggleExtra(dataset.extra, monday);
    render();
  });
  onClick('[data-remove-extra]', ({ dataset }) =>
    changeWithUndo('Tolto dalla lista', () => removeExtra(dataset.removeExtra)),
  );
  onClick('[data-suggestion]', ({ dataset }) => {
    addExtra(monday, dataset.suggestion);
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

/* ---------- La lista ---------- */

export function shoppingListHtml(monday) {
  const rows = shoppingList(monday);
  const extras = extrasOf(monday);
  const progress = listProgress(monday, rows);
  const { hidesBought } = state.settings;
  const shown = rows.filter((row) => !isAtHome(row) && !(hidesBought && isBought(row)));
  const shownExtras = extras.filter(({ isDone }) => !(hidesBought && isDone));
  const hasMissing = progress.bought < progress.total;
  return `
    ${summaryHtml(monday, rows, progress)}
    ${hasMissing ? forgottenHtml(monday) : ''}
    ${progress.bought ? `<button class="text-button" id="toggle-bought">${hidesBought ? 'Mostra anche i presi' : 'Nascondi i presi'}</button>` : ''}
    ${groupsHtml(monday, shown)}
    ${extrasHtml(monday, shownExtras)}
    ${hasMissing ? '<button class="button" id="buy-everything">Segna tutto come preso</button>' : ''}
    ${storageHtml(rows)}
    ${atHomeHtml(rows)}`;
}

export function bindShoppingList(monday) {
  onClick('[data-buy]', ({ dataset }) => {
    toggleBought(
      monday,
      shoppingList(monday).find(({ food }) => food.id === dataset.buy),
    );
    render();
  });
  onClick('[data-food]', ({ dataset }) => openFood(dataset.food, monday));
  onClick('#buy-everything', () =>
    changeWithUndo('Segnato tutto come preso', () => buyEverything(monday)),
  );
  onClick('#toggle-bought', () => {
    state.settings.hidesBought = !state.settings.hidesBought;
    save();
    render();
  });
  bindForgotten(monday);
  bindExtras(monday);
}

export async function sendList(monday) {
  const rows = shoppingList(monday);
  const { bought, total } = listProgress(monday, rows);
  if (bought === total) {
    toast('Non manca niente');
    return;
  }
  const result = await shareText(listAsText(monday, rows));
  if (result === COPIED) toast('Lista copiata');
  else if (result === FAILED) toast('Non riesco a mandare la lista');
}
