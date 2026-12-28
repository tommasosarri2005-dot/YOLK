/** Un pasto di un giorno: ingredienti, consigli e tutti i modi di cambiarlo. */
import { ICONS } from '../data/icons.js';
import { slotName } from '../data/slots.js';
import { needsCooking } from '../domain/cooking.js';
import { mealDetail, mealTitle, mealToText } from '../domain/meal-text.js';
import {
  canBeDone,
  changeMeal,
  copyDates,
  copyMeal,
  isChanged,
  isMealDone,
  mealOf,
  restoreMeal,
  swapDates,
  swapMeals,
  templateMeal,
  toggleMeal,
} from '../domain/meals.js';
import { mealValues } from '../domain/nutrition.js';
import { isSaved, mealIdeas, removeSavedMeal, saveMeal } from '../domain/saved-meals.js';
import { alternativesFor, hasAlternatives, replaceItem } from '../domain/swaps.js';
import { getFood } from '../domain/foods.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import { longDate, today, weekdayName } from '../utils/dates.js';
import { capitalize, escapeHtml } from '../utils/text.js';
import { kcalDifference, mealValuesText } from './amounts.js';
import { openCooking } from './cook-sheet.js';
import { ingredientParts } from './ingredients.js';
import { openMealEditor } from './meal-editor.js';

const OUT_MEAL = { kind: 'out', text: 'Fuori casa', items: [] };
const SKIPPED_MEAL = { kind: 'skip', text: 'Saltato', items: [] };

/* ---------- Il pasto ---------- */

function ingredientHtml(item, index) {
  const food = getFood(item.food);
  const { amount, name } = ingredientParts(item);
  const canReplace = hasAlternatives(item);
  return `
    <button class="row row-body" ${canReplace ? `data-ingredient="${index}"` : 'disabled'}>
      <b class="numeric amount">${amount}</b>
      <span class="row-text"><b>${escapeHtml(capitalize(name))}</b>${food.cook ? `<span>${escapeHtml(food.cook)}</span>` : ''}</span>
      ${canReplace ? ICONS.swap : ''}
    </button>`;
}

const ingredientListHtml = (meal) =>
  meal.items.length
    ? `<div class="list">${meal.items.map(ingredientHtml).join('')}</div>`
    : `<p class="meal-note">${escapeHtml(capitalize(mealDetail(meal)))}</p>`;

/** I modi di cambiare il pasto; quelli che non hanno senso adesso non si vedono. */
function mealActions(date, slot, meal) {
  const hasItems = meal.items.length > 0;
  return [
    { id: 'edit', label: 'Modifica', icon: 'edit' },
    { id: 'ideas', label: 'Metti un altro pasto', icon: 'plus' },
    swapDates(date, slot).length > 0 && { id: 'swap', label: 'Scambia giorno', icon: 'swap' },
    meal.kind !== 'out' && { id: 'out', label: 'Mangio fuori', icon: 'cart' },
    meal.kind !== 'skip' && { id: 'skip', label: 'Lo salto', icon: 'close' },
    copyDates(date, slot, meal).length > 0 && {
      id: 'copy',
      label: 'Ripeti altri giorni',
      icon: 'calendar',
    },
    hasItems && !isSaved(meal) && { id: 'save', label: 'Salva tra i miei', icon: 'star' },
    isChanged(date, slot) && {
      id: 'restore',
      label: templateMeal(date, slot) ? 'Rimetti l’originale' : 'Togli il pasto',
      icon: templateMeal(date, slot) ? 'chevronLeft' : 'trash',
    },
  ].filter(Boolean);
}

export function openMeal(date, slot) {
  const meal = mealOf(date, slot);
  const isDone = isMealDone(date, slot);
  const subtitle = [
    slotName(slot),
    longDate(date),
    meal.label?.toLowerCase(),
    isChanged(date, slot) && 'modificato',
  ];
  const values = mealValuesText(mealValues(meal));
  const actions = mealActions(date, slot, meal).map(
    ({ id, label, icon }) =>
      `<button class="tile" data-action="${id}">${ICONS[icon]}<span>${label}</span></button>`,
  );
  openSheet(`
    <h3>${escapeHtml(mealTitle(meal))}</h3>
    <div class="sheet-subtitle">${escapeHtml(subtitle.filter(Boolean).join(' · '))}${values ? `<br>${values}` : ''}</div>
    ${ingredientListHtml(meal)}
    <div class="sheet-actions">
      ${needsCooking(meal) ? `<button class="button" id="cook-meal">${ICONS.flame}Cucina</button>` : ''}
      ${date <= today() && canBeDone(meal) ? `<button class="button is-primary" id="finish-meal">${isDone ? 'Togli la spunta' : 'Fatto'}</button>` : ''}
    </div>
    <div class="tiles">${actions.join('')}</div>`);

  onClick('[data-ingredient]', ({ dataset }) =>
    openAlternatives(date, slot, Number(dataset.ingredient)),
  );
  onClick('#cook-meal', () => openCooking(meal));
  onClick('#finish-meal', () => {
    toggleMeal(date, slot);
    closeSheet();
    render();
  });
  onClick('[data-action]', ({ dataset }) => ACTIONS[dataset.action](date, slot, meal));
}

const ACTIONS = {
  edit: (date, slot) => openMealEditor({ date, slot }),
  ideas: openIdeas,
  swap: openSwap,
  copy: openCopy,
  out: (date, slot) => changeWithUndo('Tolto dalla spesa', () => changeMeal(date, slot, OUT_MEAL)),
  skip: (date, slot) => changeWithUndo('Pasto saltato', () => changeMeal(date, slot, SKIPPED_MEAL)),
  save(date, slot, meal) {
    saveMeal(meal);
    toast('Salvato tra i tuoi pasti');
    openMeal(date, slot);
  },
  restore: (date, slot) =>
    changeWithUndo('Tornato come nella dieta', () => restoreMeal(date, slot)),
};

/* ---------- Cambiare un alimento ---------- */

function optionHtml({ item, kcal }) {
  const { amount, name } = ingredientParts(item);
  return `
    <button class="row row-body" data-alternative="${item.food}">
      <b class="numeric amount">${amount}</b>
      <span class="row-text"><b>${escapeHtml(capitalize(name))}</b></span>
      <span class="numeric kcal-difference">${kcalDifference(kcal)}</span>
    </button>`;
}

const optionsHtml = (title, options) =>
  options.length
    ? `<div class="section-title">${title}</div><div class="list">${options.map(optionHtml).join('')}</div>`
    : '';

function openAlternatives(date, slot, index) {
  const meal = mealOf(date, slot);
  const { similar, equivalent } = alternativesFor(meal.items[index]);
  openSheet(`
    <h3>Al posto di ${escapeHtml(ingredientParts(meal.items[index]).name)}</h3>
    <div class="sheet-subtitle">Solo per ${longDate(date)}. Le calorie sono stime.</div>
    ${optionsHtml('Simili, stesso peso', similar)}
    ${optionsHtml('Diversi, con la quantità ricalcolata', equivalent)}`);
  onClick('[data-alternative]', ({ dataset }) => {
    const { item } = [...similar, ...equivalent].find(
      ({ food }) => food.id === dataset.alternative,
    );
    changeWithUndo('Pasto e spesa aggiornati', () =>
      changeMeal(date, slot, replaceItem(meal, index, item)),
    );
  });
}

/* ---------- Un altro pasto al suo posto ---------- */

function ideaHtml(meal, index, group, name) {
  const remove =
    group === 'saved'
      ? `<button class="row-detail" data-remove-saved="${index}" aria-label="Togli dai miei pasti">${ICONS.trash}</button>`
      : '';
  return `
    <div class="row">
      <button class="row-body" data-idea="${group}-${index}">
        <span class="row-text"><b>${escapeHtml(name)}</b><span>${escapeHtml(mealToText(meal))}</span></span>
      </button>
      ${remove}
    </div>`;
}

function openIdeas(date, slot, current) {
  const { planned, saved } = mealIdeas(slot, current);
  const plannedRows = planned.map((meal, index) =>
    ideaHtml(meal, index, 'planned', mealTitle(meal)),
  );
  const savedRows = saved.map(({ meal, name }, index) => ideaHtml(meal, index, 'saved', name));
  const section = (title, rows) =>
    rows.length
      ? `<div class="section-title">${title}</div><div class="list">${rows.join('')}</div>`
      : '';
  openSheet(`
    <h3>${slotName(slot)}</h3>
    <div class="sheet-subtitle">Solo per ${longDate(date)}.</div>
    ${section('I miei pasti', savedRows)}
    ${section('Dalla dieta', plannedRows)}
    <button class="button" id="write-meal">Scrivine uno nuovo</button>`);
  onClick('[data-idea]', ({ dataset }) => {
    const [group, index] = dataset.idea.split('-');
    const meal = group === 'saved' ? saved[index].meal : planned[index];
    changeWithUndo('Pasto e spesa aggiornati', () => changeMeal(date, slot, meal));
  });
  onClick('[data-remove-saved]', ({ dataset }) => {
    removeSavedMeal(saved[dataset.removeSaved].id);
    openIdeas(date, slot, current);
  });
  onClick('#write-meal', () => openMealEditor({ date, slot }));
}

/* ---------- Ripetere il pasto ---------- */

function openCopy(date, slot, meal) {
  const chosen = new Set();
  const options = copyDates(date, slot, meal).map(
    (other) => `
      <button class="row row-body" data-copy="${other}" aria-pressed="false">
        <span class="row-text"><small>${capitalize(longDate(other))}</small><b>${escapeHtml(mealOf(other, slot) ? mealTitle(mealOf(other, slot)) : 'Nessun pasto')}</b></span>
        <span class="check"><i>${ICONS.check}</i></span>
      </button>`,
  );
  openSheet(`
    <h3>Ripeti ${escapeHtml(mealTitle(meal))}</h3>
    <div class="sheet-subtitle">Prende il posto di questi pasti.</div>
    <div class="list">${options.join('')}</div>
    <div class="sticky-actions"><button class="button is-primary" id="copy-meal">Ripeti</button></div>`);
  onClick('[data-copy]', (element) => {
    const { copy } = element.dataset;
    if (!chosen.delete(copy)) chosen.add(copy);
    element.setAttribute('aria-pressed', chosen.has(copy));
    $('.check', element).classList.toggle('is-done', chosen.has(copy));
  });
  onClick('#copy-meal', () => {
    if (!chosen.size) {
      toast('Scegli almeno un giorno');
      return;
    }
    changeWithUndo('Pasti e spesa aggiornati', () => copyMeal(slot, meal, [...chosen]));
  });
}

/* ---------- Scambiare due giorni ---------- */

function openSwap(date, slot) {
  const options = swapDates(date, slot).map(
    (other) => `
      <button class="row row-body" data-swap="${other}">
        <span class="row-text"><small>${weekdayName(other)}</small><b>${escapeHtml(mealTitle(mealOf(other, slot)))}</b></span>
        ${ICONS.swap}
      </button>`,
  );
  openSheet(`
    <h3>Scambia con</h3>
    <div class="sheet-subtitle">${slotName(slot)} di ${longDate(date)}: ${escapeHtml(mealTitle(mealOf(date, slot)))}</div>
    <div class="list">${options.join('')}</div>`);
  onClick('[data-swap]', ({ dataset }) =>
    changeWithUndo('Pasti scambiati', () => swapMeals(slot, date, dataset.swap)),
  );
}
