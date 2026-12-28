/** Un pasto di un giorno: ingredienti, consigli e tutti i modi di cambiarlo. */
import { ICONS } from '../data/icons.js';
import { slotName } from '../data/slots.js';
import { alternativesTo, getFood } from '../domain/foods.js';
import { mealDetail, mealTitle } from '../domain/meal-text.js';
import {
  changeMeal,
  isChanged,
  isMealDone,
  mealOf,
  replaceFood,
  restoreMeal,
  swapDates,
  swapMeals,
  toggleMeal,
} from '../domain/meals.js';
import { onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { longDate, mondayOf, today, weekdayName } from '../utils/dates.js';
import { capitalize, escapeHtml } from '../utils/text.js';
import { ingredientParts } from './ingredients.js';
import { openMealEditor } from './meal-editor.js';

const OUT_MEAL = { kind: 'out', text: 'Fuori casa', items: [] };

const finish = (message) => {
  closeSheet();
  render();
  if (message) toast(message);
};

/* ---------- Il pasto ---------- */

function ingredientHtml(item, index) {
  const food = getFood(item.food);
  const { amount, name } = ingredientParts(item);
  const canReplace = alternativesTo(item.food).length > 0;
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

export function openMeal(date, slot) {
  const meal = mealOf(date, slot);
  const isDone = isMealDone(date, slot);
  const subtitle = [slotName(slot), longDate(date), meal.label?.toLowerCase()].filter(Boolean);
  const buttons = [
    date <= today() &&
      `<button class="button is-primary" id="finish-meal">${isDone ? 'Togli la spunta' : 'Fatto'}</button>`,
    swapDates(mondayOf(date), date, slot).length > 0 &&
      '<button class="button" id="swap-meal">Scambia con un altro giorno</button>',
    meal.kind !== 'out' && '<button class="button" id="eat-out">Mangio fuori</button>',
    '<button class="button" id="edit-meal">Modifica</button>',
    isChanged(date, slot) &&
      '<button class="button" id="restore-meal">Rimetti il pasto della dieta</button>',
  ];
  openSheet(`
    <h3>${escapeHtml(mealTitle(meal))}</h3>
    <div class="sheet-subtitle">${escapeHtml(subtitle.join(' · '))}${isChanged(date, slot) ? ' · modificato' : ''}</div>
    ${ingredientListHtml(meal)}
    <div class="sheet-actions">${buttons.filter(Boolean).join('')}</div>`);

  onClick('[data-ingredient]', ({ dataset }) =>
    openAlternatives(date, slot, Number(dataset.ingredient)),
  );
  onClick('#finish-meal', () => {
    toggleMeal(date, slot);
    finish();
  });
  onClick('#swap-meal', () => openSwap(date, slot));
  onClick('#eat-out', () => {
    changeMeal(date, slot, OUT_MEAL);
    finish('Tolto dalla spesa');
  });
  onClick('#edit-meal', () => openMealEditor({ date, slot }));
  onClick('#restore-meal', () => {
    restoreMeal(date, slot);
    finish('Rimesso il pasto della dieta');
  });
}

/* ---------- Cambiare un alimento ---------- */

function openAlternatives(date, slot, index) {
  const meal = mealOf(date, slot);
  const item = meal.items[index];
  const options = alternativesTo(item.food).map((food) => {
    const replaced = replaceFood(meal, index, food.id);
    const { amount, name } = ingredientParts(replaced.items[index]);
    return `<button class="row row-body" data-alternative="${food.id}"><b class="numeric amount">${amount}</b><span class="row-text"><b>${escapeHtml(capitalize(name))}</b></span></button>`;
  });
  openSheet(`
    <h3>Al posto di ${escapeHtml(ingredientParts(item).name)}</h3>
    <div class="sheet-subtitle">Solo per ${longDate(date)}. Stesso peso: calorie e proteine sono simili, non identiche.</div>
    <div class="list">${options.join('')}</div>`);
  onClick('[data-alternative]', ({ dataset }) => {
    changeMeal(date, slot, replaceFood(meal, index, dataset.alternative));
    finish('Spesa aggiornata');
  });
}

/* ---------- Scambiare due giorni ---------- */

function openSwap(date, slot) {
  const options = swapDates(mondayOf(date), date, slot).map(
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
  onClick('[data-swap]', ({ dataset }) => {
    swapMeals(slot, date, dataset.swap);
    finish('Pasti scambiati');
  });
}
