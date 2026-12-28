/** Tutto su un alimento: quando si usa, come si conserva, quanto ce n'è, quanto costa. */
import { ICONS } from '../data/icons.js';
import { slotName } from '../data/slots.js';
import { canConvertWeight, cookedToRaw, rawToCooked } from '../domain/cooking.js';
import { amountText, countOrWeight, getFood } from '../domain/foods.js';
import { foodValues } from '../domain/nutrition.js';
import { purchaseText } from '../domain/packs.js';
import { pantryRow } from '../domain/pantry.js';
import { priceOf, priceUnit } from '../domain/prices.js';
import { boughtLabel, isAtHome, shoppingList } from '../domain/shopping.js';
import { toggleAvoided } from '../domain/swaps.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { openSheet } from '../ui/sheet.js';
import { today, weekdayName } from '../utils/dates.js';
import { formatInteger, formatMoney, formatNumber, parseNumber } from '../utils/numbers.js';
import { escapeHtml } from '../utils/text.js';
import {
  openBoughtAmount,
  openFoodEditor,
  openNotFound,
  openPrice,
  openReplaceEverywhere,
  openStock,
} from './food-forms.js';

/* ---------- Dettagli ---------- */

function usesHtml(food, uses) {
  if (!uses?.length) return '';
  const lines = uses.map(
    ({ date, slot, amount }) =>
      `<li class="${date < today() ? 'is-past' : ''}"><span>${weekdayName(date)}, ${slotName(slot).toLowerCase()}</span><b class="numeric">${amount == null ? 'a piacere' : amountText(food, amount)}</b></li>`,
  );
  return `<div class="section-title">In questa settimana</div><ul class="uses">${lines.join('')}</ul>`;
}

function durationsText(food) {
  const parts = [];
  if (food.frozen) {
    parts.push('Si tiene in freezer.');
  } else if (food.freeze) {
    const days =
      food.fridge === 1 ? 'il giorno dopo la spesa' : `${food.fridge} giorni dalla spesa`;
    parts.push(`Fresco fino a ${days}, poi va congelato.`);
  } else if (food.fridge) {
    parts.push(`In frigo dura circa ${food.fridge} giorni.`);
  }
  if (food.opened) parts.push(`Aperto, circa ${food.opened} giorni.`);
  return parts.join(' ');
}

function valuesText(food) {
  const values = foodValues(food);
  if (!values) return '';
  const { kcal, protein, carbs, fat } = values;
  return `${formatInteger(kcal)} kcal, proteine ${formatNumber(protein)} g, carboidrati ${formatNumber(carbs)} g, grassi ${formatNumber(fat)} g`;
}

const tipsHtml = (food) =>
  [
    ['Conservazione', [durationsText(food), food.keep].filter(Boolean).join(' ')],
    ['Cottura', food.cook],
    [`Per 100 ${food.unit === 'ml' ? 'ml' : 'g'}, in media`, valuesText(food)],
  ]
    .filter(([, text]) => text)
    .map(([title, text]) => `<p class="tip"><b>${title}</b>${escapeHtml(text)}</p>`)
    .join('');

const converterHtml = (food) =>
  canConvertWeight(food)
    ? `
      <div class="section-title">Da crudo a cotto</div>
      <div class="converter">
        <label><span>Crudo</span><input id="raw-weight" inputmode="decimal" value="100" class="numeric"></label>
        <label><span>Cotto, circa</span><input id="cooked-weight" inputmode="decimal" class="numeric"></label>
      </div>`
    : '';

function bindConverter(food) {
  const raw = $('#raw-weight');
  const cooked = $('#cooked-weight');
  if (!raw) return;
  const write = (input, convert, value) => {
    const grams = parseNumber(value);
    input.value = grams == null ? '' : formatNumber(convert(food, grams));
  };
  raw.oninput = () => write(cooked, rawToCooked, raw.value);
  cooked.oninput = () => write(raw, cookedToRaw, cooked.value);
  raw.oninput();
}

function subtitleOf(food, row, monday) {
  if (!row) return 'Non serve in questa settimana';
  if (row.purchase) return `Da comprare: ${purchaseText(food, row.purchase)}`;
  if (row.bought) return `Preso: ${boughtLabel(monday, food.id)}`;
  return row.need ? `Ne servono ${countOrWeight(food, row.need)}, ci sono già` : 'A piacere';
}

/* ---------- Azioni ---------- */

function foodActions(food, row, stock) {
  const price = priceOf(food.id);
  const isAvoided = state.avoided.includes(food.id);
  const isNeeded = row?.uses.some(({ date }) => date >= today());
  return [
    { id: 'stock', label: 'In casa', value: stock ? countOrWeight(food, stock.amount) : 'niente' },
    {
      id: 'price',
      label: 'Prezzo',
      value: price ? `${formatMoney(price.value)} per ${priceUnit(food).label}` : 'non scritto',
    },
    row && !isAtHome(row) && { id: 'amount', label: 'Ne ho preso di più o di meno' },
    isNeeded && { id: 'missing', label: 'Non l’ho trovato' },
    { id: 'edit', label: 'Confezione, durata e reparto' },
    { id: 'replace', label: 'Sostituisci in tutta la dieta' },
    { id: 'avoid', label: isAvoided ? 'Torna a mangiarlo' : 'Non lo mangio' },
  ].filter(Boolean);
}

const actionHtml = ({ id, label, value = '' }) => `
  <button class="row row-body" data-food-action="${id}">
    <span class="row-text"><b>${label}</b></span><span class="row-value">${escapeHtml(value)}</span>${ICONS.chevronRight}
  </button>`;

/** @param {string} monday la settimana della lista da cui si è aperto */
export function openFood(id, monday) {
  const food = getFood(id);
  const row = shoppingList(monday).find((item) => item.food.id === id);
  const stock = pantryRow(id);
  const reopen = () => {
    render();
    openFood(id, monday);
  };
  openSheet(`
    <h3>${escapeHtml(food.name)}</h3>
    <div class="sheet-subtitle">${escapeHtml(subtitleOf(food, row, monday))}</div>
    <div class="list">${foodActions(food, row, stock).map(actionHtml).join('')}</div>
    ${usesHtml(food, row?.uses)}
    ${converterHtml(food)}
    <div class="food-tips">${tipsHtml(food)}</div>`);
  bindConverter(food);
  const context = { food, row, stock, monday, reopen };
  const actions = {
    stock: openStock,
    price: openPrice,
    amount: openBoughtAmount,
    missing: openNotFound,
    edit: openFoodEditor,
    replace: openReplaceEverywhere,
    avoid() {
      toggleAvoided(id);
      reopen();
    },
  };
  onClick('[data-food-action]', ({ dataset }) => actions[dataset.foodAction](context));
}
