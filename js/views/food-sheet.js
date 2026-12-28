/** Tutto su un alimento: quando si usa, come si conserva, quanto ce n'è, che confezione si compra. */
import { AISLES } from '../data/foods.js';
import { slotName } from '../data/slots.js';
import { amountText, editFood, getFood, isCustomFood, weightText } from '../domain/foods.js';
import { purchaseText } from '../domain/packs.js';
import { boughtLabel, setStock, shoppingList, stockOf } from '../domain/shopping.js';
import { $, inputValue, onClick } from '../ui/dom.js';
import { bigInputHtml, bindQuickSteps, fieldHtml, selectHtml } from '../ui/form.js';
import { render } from '../ui/router.js';
import { closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { weekdayName } from '../utils/dates.js';
import { formatNumber, parseNumber } from '../utils/numbers.js';
import { escapeHtml } from '../utils/text.js';

const UNIT_NAMES = [
  ['g', 'Grammi'],
  ['ml', 'Millilitri'],
  ['pz', 'Pezzi'],
];

const unitText = (food) => (food.unit === 'pz' ? 'pezzi' : food.unit);

/* ---------- Dettagli ---------- */

function usesHtml(food, uses) {
  if (!uses?.length) return '';
  const lines = uses.map(
    ({ date, slot, amount }) =>
      `<li><span>${weekdayName(date)}, ${slotName(slot).toLowerCase()}</span><b class="numeric">${amount == null ? 'a piacere' : amountText(food, amount)}</b></li>`,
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

function tipsHtml(food) {
  const tips = [
    ['Conservazione', [durationsText(food), food.keep].filter(Boolean).join(' ')],
    ['Cottura', food.cook],
  ].filter(([, text]) => text);
  return tips
    .map(([title, text]) => `<p class="tip"><b>${title}</b>${escapeHtml(text)}</p>`)
    .join('');
}

const subtitleOf = (food, row, monday) => {
  if (!row) return 'Non serve in questa settimana';
  if (row.purchase) return `Da comprare: ${purchaseText(food, row.purchase)}`;
  if (row.bought) return `Preso: ${boughtLabel(monday, food.id)}`;
  return row.need ? `Serve ${amountText(food, row.need)}, c’è già` : 'A piacere';
};

/** @param {string} monday la settimana della lista da cui si è aperto */
export function openFood(id, monday) {
  const food = getFood(id);
  const row = shoppingList(monday).find((item) => item.food.id === id);
  openSheet(`
    <h3>${escapeHtml(food.name)}</h3>
    <div class="sheet-subtitle">${escapeHtml(subtitleOf(food, row, monday))}</div>
    ${tipsHtml(food)}
    ${usesHtml(food, row?.uses)}
    <div class="button-pair">
      <button class="button" id="edit-stock">Scorta in casa</button>
      <button class="button" id="edit-food">Confezione</button>
    </div>`);
  onClick('#edit-stock', () => openStock(food, monday, row));
  onClick('#edit-food', () => openFoodEditor(food, monday));
}

/* ---------- Quanto ce n'è in casa ---------- */

function openStock(food, monday, row) {
  const known = stockOf(food.id, monday);
  const steps = food.unit === 'pz' ? [-1, 1, 5, 10] : [-50, 50, 100, 500];
  openSheet(`
    <h3>${escapeHtml(food.name)} in casa</h3>
    <div class="sheet-subtitle">Quanto ce n’è prima di fare questa spesa? Scrivi 0 se è finito.</div>
    ${bigInputHtml({ id: 'stock', value: formatNumber(known ?? row?.atHome ?? 0), unit: unitText(food), label: 'Quantità in casa', steps })}
    <button class="button is-primary" id="save-stock">Salva</button>
    ${known == null ? '' : '<button class="button" id="clear-stock">Torna al conto automatico</button>'}`);
  bindQuickSteps('#stock');
  const finish = (amount) => {
    setStock(food.id, monday, amount);
    closeSheet();
    render();
    toast('Lista aggiornata');
  };
  onClick('#save-stock', () => finish(Math.max(0, parseNumber(inputValue('#stock')) || 0)));
  onClick('#clear-stock', () => finish(null));
}

/* ---------- Confezione e reparto ---------- */

const packLabel = (food, pack) =>
  food.unit === 'pz' ? `${formatNumber(pack.amount)}` : weightText(pack.amount, food.unit);

function customFieldsHtml(food) {
  if (!isCustomFood(food.id)) return '';
  return `
    ${fieldHtml({ id: 'food-name', label: 'Nome', value: food.name })}
    ${selectHtml({ id: 'food-unit', label: 'Si misura in', options: UNIT_NAMES, active: food.unit })}`;
}

function openFoodEditor(food, monday) {
  const pack = food.packs?.[0];
  openSheet(`
    <h3>${escapeHtml(food.name)}</h3>
    <div class="sheet-subtitle">Come lo compri di solito.</div>
    ${customFieldsHtml(food)}
    ${fieldHtml({ id: 'pack-amount', label: `Contenuto di una confezione (${unitText(food)})`, value: pack ? formatNumber(pack.amount) : '', inputMode: 'decimal', hint: 'Vuoto se lo compri sfuso' })}
    ${fieldHtml({ id: 'food-lasts', label: 'Quanti giorni dura quello che avanza', value: String(food.lasts), inputMode: 'numeric' })}
    ${selectHtml({ id: 'food-aisle', label: 'Reparto', options: AISLES.map(({ id, name }) => [id, name]), active: food.aisle })}
    <button class="button is-primary" id="save-food">Salva</button>
    <button class="button" id="reset-food">Rimetti i valori di partenza</button>`);

  onClick('#save-food', () => {
    editFood(food.id, readFoodForm(food, pack));
    openFood(food.id, monday);
    render();
  });
  onClick('#reset-food', () => {
    editFood(food.id, { packs: undefined, lasts: undefined, aisle: undefined });
    openFood(food.id, monday);
    render();
  });
}

/** Solo i campi cambiati: gli altri continuano a seguire il catalogo. */
function readFoodForm(food, pack) {
  const fields = {};
  const amount = parseNumber(inputValue('#pack-amount'));
  const lasts = Math.round(parseNumber(inputValue('#food-lasts')) || 0);
  const aisle = $('#food-aisle').value;
  if (amount !== (pack?.amount ?? null)) {
    fields.packs =
      amount > 0
        ? [{ amount, one: 'confezione', many: 'confezioni', size: packLabel(food, { amount }) }]
        : [];
  }
  if (lasts > 0 && lasts !== food.lasts) fields.lasts = lasts;
  if (aisle !== food.aisle) fields.aisle = aisle;
  if (!isCustomFood(food.id)) return fields;

  const name = inputValue('#food-name') || food.name;
  return {
    ...fields,
    name,
    unit: $('#food-unit').value,
    one: name.toLowerCase(),
    many: name.toLowerCase(),
  };
}
