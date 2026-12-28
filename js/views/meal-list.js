/** I pasti di un giorno in elenco, con la spunta. */
import { ICONS } from '../data/icons.js';
import { slotName } from '../data/slots.js';
import { amountText, dietName, getFood, weightText } from '../domain/foods.js';
import { mealDetail, mealTitle } from '../domain/meal-text.js';
import { isChanged, isMealDone, mealsOf, toggleMeal } from '../domain/meals.js';
import { checkHtml } from '../ui/check.js';
import { onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { formatInteger, formatNumber } from '../utils/numbers.js';
import { escapeHtml } from '../utils/text.js';
import { eggHtml } from './egg.js';
import { openMeal } from './meal-sheet.js';

/** Gli ingredienti in una riga, per le liste. */
const mealSummary = (meal) =>
  meal.items.length
    ? meal.items
        .map((item) => {
          const food = getFood(item.food);
          return food.unit === 'pz'
            ? amountText(food, item.amount)
            : `${item.amount == null ? '' : `${weightText(item.amount, food.unit)} `}${dietName(food)}`;
        })
        .join(', ')
    : mealDetail(meal);

export function mealRowHtml(date, { slot, meal }, { canCheck = true } = {}) {
  const isDone = isMealDone(date, slot);
  const label = [slotName(slot), meal.label && meal.label.toLowerCase()]
    .filter(Boolean)
    .join(' · ');
  const changed = isChanged(date, slot) ? ' <em>Modificato</em>' : '';
  return `
    <div class="row meal-row ${isDone ? 'is-done' : ''}">
      ${canCheck ? checkHtml(isDone, `data-check-meal="${slot}" data-date="${date}"`, `${slotName(slot)} fatto`) : ''}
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

export const mealListHtml = (date, options) =>
  mealsOf(date).length === 0
    ? '<p class="card meal-note">Nessun pasto in questo giorno.</p>'
    : `<div class="card list">${mealsOf(date)
        .map((entry) => mealRowHtml(date, entry, options))
        .join('')}</div>`;

export function bindMeals() {
  onClick('[data-check-meal]', ({ dataset }) => {
    toggleMeal(dataset.date, dataset.checkMeal);
    render();
  });
  onClick('[data-open-meal]', ({ dataset }) => openMeal(dataset.date, dataset.openMeal));
}

export const dayEggHtml = (date) => {
  const slices = mealsOf(date).map(({ slot }) => isMealDone(date, slot));
  return eggHtml(slices, `${slices.filter(Boolean).length} pasti su ${slices.length}`);
};

/** "1.770 kcal · 138 g proteine", oppure niente se la dieta non li indica. */
export const valuesText = ({ kcal, protein }) =>
  [kcal && `${formatInteger(kcal)} kcal`, protein && `${formatNumber(protein)} g proteine`]
    .filter(Boolean)
    .join(' · ');
