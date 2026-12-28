/** Il dettaglio dei valori di una giornata, pasto per pasto. */
import { slotName } from '../data/slots.js';
import { eatenOn } from '../domain/diary.js';
import { mealTitle } from '../domain/meal-text.js';
import { mealsOf, templateDay } from '../domain/meals.js';
import { dayValues, mealValues } from '../domain/nutrition.js';
import { openSheet } from '../ui/sheet.js';
import { longDate } from '../utils/dates.js';
import { formatInteger } from '../utils/numbers.js';
import { escapeHtml } from '../utils/text.js';
import { plannedValuesText } from './amounts.js';

const MACROS = [
  { key: 'protein', name: 'Proteine', kcal: 4 },
  { key: 'carbs', name: 'Carboidrati', kcal: 4 },
  { key: 'fat', name: 'Grassi', kcal: 9 },
];

function macrosHtml(values) {
  const total = MACROS.reduce((sum, { key, kcal }) => sum + values[key] * kcal, 0) || 1;
  return `
    <div class="macros">
      ${MACROS.map(({ key, name, kcal }) => {
        const share = Math.round(((values[key] * kcal) / total) * 100);
        return `<div><b class="numeric">${formatInteger(values[key])} g</b><span>${name}</span><div class="bar"><i style="width:${share}%"></i></div></div>`;
      }).join('')}
    </div>`;
}

function mealLineHtml(label, meal) {
  const { kcal, protein, isComplete } = mealValues(meal);
  const value = kcal
    ? `${isComplete ? '' : 'almeno '}${formatInteger(kcal)} kcal<small>${formatInteger(protein)} g prot.</small>`
    : isComplete
      ? '0 kcal'
      : 'non si sa';
  return `<li><span><small>${label}</small>${escapeHtml(mealTitle(meal))}</span><b class="numeric">${value}</b></li>`;
}

export function openValues(date) {
  const values = dayValues(date);
  const planned = plannedValuesText(templateDay(date));
  const lines = [
    ...mealsOf(date).map(({ slot, meal }) => mealLineHtml(slotName(slot), meal)),
    ...eatenOn(date).map(({ meal }) => mealLineHtml('Fuori programma', meal)),
  ];
  openSheet(`
    <h3>${values.isEstimate ? '≈ ' : ''}${formatInteger(values.kcal)} kcal</h3>
    <div class="sheet-subtitle">${longDate(date)}${planned ? `. La dieta dice ${planned}` : ''}</div>
    ${macrosHtml(values)}
    <ul class="uses value-lines">${lines.join('')}</ul>
    <p class="meal-note">I singoli pasti sono stimati sui pesi a crudo con valori medi: la marca cambia qualcosa. ${values.isComplete ? '' : 'I pasti senza quantità non sono contati.'}</p>`);
}
