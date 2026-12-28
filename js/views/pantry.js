/** Cosa c'è in casa adesso, dentro la schermata Spesa. */
import { ICONS } from '../data/icons.js';
import { countOrWeight } from '../domain/foods.js';
import { isPantryUnknown, pantry, PLACES } from '../domain/pantry.js';
import { shoppingWeek } from '../domain/calendar.js';
import { onClick } from '../ui/dom.js';
import { daysBetween, inDaysText, shortDate, today, weekdayName } from '../utils/dates.js';
import { escapeHtml } from '../utils/text.js';
import { openFood } from './food-sheet.js';

/** "oggi", "domani", "giovedì", "12 gen" */
function dayText(date) {
  const days = daysBetween(today(), date);
  if (days <= 1) return inDaysText(days);
  return days < 7 ? weekdayName(date).toLowerCase() : shortDate(date);
}

function noteOf({ food, nextUse, missingFrom, isUrgent, unused, expires }) {
  if (isUrgent) return `ne avanza ${countOrWeight(food, unused)}, usalo entro ${dayText(expires)}`;
  if (missingFrom) return `manca da ${dayText(missingFrom)}`;
  if (!nextUse) return 'non serve più alla dieta';
  return `prossimo uso ${dayText(nextUse)}`;
}

const rowHtml = (row) => `
  <button class="row row-body" data-food="${row.food.id}">
    <span class="row-text"><b>${escapeHtml(row.food.name)}</b><span class="${row.isUrgent ? 'is-urgent' : ''}">${escapeHtml(noteOf(row))}</span></span>
    <span class="numeric">${countOrWeight(row.food, row.amount)}</span>${ICONS.chevronRight}
  </button>`;

const EMPTY_TEXT = {
  true: 'Spunta la lista quando fai la spesa: qui vedrai cosa c’è in casa, fino a quando basta e cosa usare prima.',
  false:
    'Per ora non c’è niente. Si riempie spuntando la lista della spesa e si svuota con i pasti.',
};

export function pantryHtml() {
  const rows = pantry();
  if (!rows.length) return `<p class="card meal-note">${EMPTY_TEXT[isPantryUnknown()]}</p>`;
  const groups = PLACES.map(({ id, name }) => {
    const items = rows.filter(({ place }) => place === id);
    return items.length
      ? `<div class="section-title">${name}</div><div class="card list">${items.map(rowHtml).join('')}</div>`
      : '';
  });
  return `
    ${groups.join('')}
    <p class="meal-note is-centered">Il conto segue i pasti previsti. Se qualcosa non torna, tocca il prodotto e scrivi quanto ce n’è.</p>`;
}

export const bindPantry = () =>
  onClick('[data-food]', ({ dataset }) => openFood(dataset.food, shoppingWeek()));
