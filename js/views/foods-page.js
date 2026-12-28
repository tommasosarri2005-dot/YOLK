/** Gli alimenti: quelli della dieta con le quantità, e la ricerca in tutto il catalogo. */
import { ICONS } from '../data/icons.js';
import { dietLength, shoppingWeek } from '../domain/calendar.js';
import { allFoods, countOrWeight, getFood } from '../domain/foods.js';
import { foodValues } from '../domain/nutrition.js';
import { dietFoods } from '../domain/shopping.js';
import { avoidedInDiet } from '../domain/swaps.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { showPage } from '../ui/router.js';
import { formatInteger } from '../utils/numbers.js';
import { countText, escapeHtml, normalizeText } from '../utils/text.js';
import { openFood } from './food-sheet.js';
import { headerHtml } from './header.js';
import { backButtonHtml } from './links.js';

const MAX_RESULTS = 20;
let query = '';

const rowHtml = (food, value, note = '') => `
  <button class="row row-body" data-food="${food.id}">
    <span class="row-text"><b>${escapeHtml(food.name)}</b>${note ? `<span>${note}</span>` : ''}</span>
    <span class="numeric">${value}</span>${ICONS.chevronRight}
  </button>`;

const listHtml = (title, rows) =>
  rows.length
    ? `<div class="section-title">${title}</div><div class="card list">${rows.join('')}</div>`
    : '';

function planHtml() {
  const inDiet = avoidedInDiet();
  const avoided = state.avoided.map((id) =>
    rowHtml(
      getFood(id),
      '',
      inDiet.includes(id) ? 'È ancora nella dieta: aprilo e sostituiscilo' : '',
    ),
  );
  const foods = dietFoods().map(({ food, amount }) =>
    rowHtml(food, amount ? countOrWeight(food, amount) : 'a piacere'),
  );
  const days = countText(dietLength(), 'giorno', 'giorni');
  return `${listHtml('Non li mangi', avoided)}${listHtml(`Nella dieta, in ${days}`, foods)}`;
}

function resultsHtml() {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  const found = allFoods().filter((food) => {
    const names = normalizeText([food.name, ...food.aliases].join(' '));
    return words.every((word) => names.includes(word));
  });
  if (!found.length) {
    return '<p class="card meal-note">Non c’è. Si aggiunge da solo quando lo scrivi in un pasto.</p>';
  }
  const rows = found.slice(0, MAX_RESULTS).map((food) => {
    const values = foodValues(food);
    return rowHtml(food, values ? `${formatInteger(values.kcal)} kcal` : '');
  });
  return listHtml('Nel catalogo, per 100 g', rows);
}

function draw() {
  $('#food-results').innerHTML = query ? resultsHtml() : planHtml();
  onClick('[data-food]', ({ dataset }) => openFood(dataset.food, shoppingWeek()));
}

export function renderFoods(onClose) {
  showPage(`
    ${backButtonHtml('Dieta')}
    ${headerHtml('Alimenti')}
    <input id="food-search" type="search" enterkeyhint="search" autocomplete="off" placeholder="Cerca un alimento" aria-label="Cerca un alimento" value="${escapeHtml(query)}">
    <div id="food-results"></div>`);
  onClick('#close-page', () => {
    query = '';
    onClose();
  });
  const input = $('#food-search');
  input.oninput = () => {
    query = input.value.trim();
    draw();
  };
  draw();
}
