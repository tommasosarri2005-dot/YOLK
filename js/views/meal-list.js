/** I pasti di un giorno in elenco, con la spunta. */
import { ICONS } from '../data/icons.js';
import { slotName } from '../data/slots.js';
import { amountText, dietName, getFood, weightText } from '../domain/foods.js';
import { mealDetail, mealTitle } from '../domain/meal-text.js';
import {
  canBeDone,
  emptySlots,
  isChanged,
  isMealDone,
  mealsOf,
  toggleMeal,
} from '../domain/meals.js';
import { checkHtml } from '../ui/check.js';
import { onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { openSheet } from '../ui/sheet.js';
import { escapeHtml } from '../utils/text.js';
import { eggHtml } from './egg.js';
import { openMealEditor } from './meal-editor.js';
import { openMeal } from './meal-sheet.js';

/** Gli ingredienti in una riga, per le liste. */
const mealSummary = (meal) =>
  meal.items.length
    ? meal.items
        .map((item) => {
          const food = getFood(item.food);
          if (item.amount == null) return dietName(food);
          return food.unit === 'pz'
            ? amountText(food, item.amount)
            : `${weightText(item.amount, food.unit)} ${dietName(food)}`;
        })
        .join(', ')
    : mealDetail(meal);

function mealRowHtml(date, { slot, meal }, canCheck) {
  const isDone = isMealDone(date, slot);
  const label = [slotName(slot), meal.label?.toLowerCase()].filter(Boolean).join(' · ');
  const changed = isChanged(date, slot) ? ' <em>Modificato</em>' : '';
  const check = checkHtml(
    isDone,
    `data-check-meal="${slot}" data-date="${date}" ${canBeDone(meal) ? '' : 'disabled'}`,
    `${slotName(slot)} fatto`,
  );
  return `
    <div class="row meal-row ${isDone ? 'is-done' : ''}">
      ${canCheck ? check : ''}
      <button class="row-body" data-open-meal="${slot}" data-date="${date}">
        <span class="row-text">
          <small>${escapeHtml(label)}${changed}</small>
          <b>${escapeHtml(mealTitle(meal))}</b>
          <span>${escapeHtml(mealSummary(meal))}</span>
        </span>
        ${ICONS.chevronRight}
      </button>
    </div>`;
}

/** @param {{canCheck?: boolean, canAdd?: boolean}} options `canAdd` mostra "Aggiungi un pasto" */
export function mealListHtml(date, { canCheck = true, canAdd = false } = {}) {
  const meals = mealsOf(date);
  const add =
    canAdd && emptySlots(date).length
      ? `<button class="row row-body add-meal" data-add-meal="${date}"><span class="row-text"><b class="is-empty">Aggiungi un pasto</b></span>${ICONS.plus}</button>`
      : '';
  if (!meals.length && !add) return '<p class="card meal-note">Nessun pasto in questo giorno.</p>';
  return `<div class="card list">${meals.map((entry) => mealRowHtml(date, entry, canCheck)).join('')}${add}</div>`;
}

function openAddMeal(date) {
  const slots = emptySlots(date).map(
    (slot) =>
      `<button class="row row-body" data-new-slot="${slot}"><span class="row-text"><b>${slotName(slot)}</b></span>${ICONS.chevronRight}</button>`,
  );
  openSheet(`
    <h3>Che pasto aggiungi?</h3>
    <div class="sheet-subtitle">Vale solo per questo giorno, salvo che poi tu scelga altrimenti.</div>
    <div class="list">${slots.join('')}</div>`);
  onClick('[data-new-slot]', ({ dataset }) => openMealEditor({ date, slot: dataset.newSlot }));
}

export function bindMeals() {
  onClick('[data-check-meal]', ({ dataset }) => {
    toggleMeal(dataset.date, dataset.checkMeal);
    render();
  });
  onClick('[data-open-meal]', ({ dataset }) => openMeal(dataset.date, dataset.openMeal));
  onClick('[data-add-meal]', ({ dataset }) => openAddMeal(dataset.addMeal));
}

function daySlices(date) {
  return mealsOf(date).map(({ slot, meal }) =>
    canBeDone(meal) ? (isMealDone(date, slot) ? 'done' : '') : 'skipped',
  );
}

export function dayEggHtml(date) {
  const slices = daySlices(date);
  const done = slices.filter((slice) => slice === 'done').length;
  return eggHtml(slices, `${done} pasti su ${slices.length}`);
}
