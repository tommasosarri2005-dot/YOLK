/** Scrivere un pasto: per un giorno solo oppure nella dieta, cioè per tutte le settimane. */
import { slotName } from '../data/slots.js';
import { mealToText, parseMeal, resolveMeal } from '../domain/meal-text.js';
import { changeMeal, editTemplateMeal, mealOf } from '../domain/meals.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { longDate, WEEKDAYS, weekdayIndex } from '../utils/dates.js';
import { formatNumber } from '../utils/numbers.js';
import { capitalize, escapeHtml } from '../utils/text.js';
import { ingredientParts } from './ingredients.js';

/** "tutti i lunedì", "tutte le domeniche" */
const everyDayText = (weekday) =>
  weekday === 6
    ? 'tutte le domeniche'
    : `tutti i ${WEEKDAYS[weekday].toLowerCase().replace(/o$/, 'i')}`;

/* ---------- Anteprima di quello che l'app ha capito ---------- */

function previewItemHtml(item) {
  if (item.food) {
    const { amount, name } = ingredientParts(item);
    return `<li><b class="numeric">${amount}</b><span>${escapeHtml(capitalize(name))}</span></li>`;
  }
  const amount =
    item.amount == null
      ? ''
      : `${formatNumber(item.amount)}${item.unit === 'pz' ? '' : ` ${item.unit}`}`;
  return `<li class="is-new"><b class="numeric">${amount}</b><span>${escapeHtml(capitalize(item.name))} <em>nuovo</em></span></li>`;
}

function previewHtml(meal) {
  if (!meal) return '<p class="meal-note">Vuoto: il pasto verrà tolto.</p>';
  if (meal.kind) return '<p class="meal-note">Senza quantità: non entra nella spesa.</p>';
  return `<ul class="ingredients">${meal.items.map(previewItemHtml).join('')}</ul>`;
}

/* ---------- La finestra ---------- */

/**
 * @param {{date?: string, weekday?: number, slot: string}} target con `date` si può scegliere se
 *   cambiare solo quel giorno; con `weekday` si cambia la dieta
 */
export function openMealEditor({ date, weekday = weekdayIndex(date), slot }) {
  const current = date ? mealOf(date, slot) : state.diet.week[weekday].meals[slot];
  const buttons = date
    ? `<button class="button is-primary" id="save-day">Salva solo per questo giorno</button>
       <button class="button" id="save-diet">Salva per ${everyDayText(weekday)}</button>`
    : `<button class="button is-primary" id="save-diet">Salva per ${everyDayText(weekday)}</button>`;
  openSheet(`
    <h3>${slotName(slot)}</h3>
    <div class="sheet-subtitle">${date ? capitalize(longDate(date)) : WEEKDAYS[weekday]}. Prima la quantità, poi l’alimento, separati da +.</div>
    <textarea id="meal-text" rows="4" aria-label="Il pasto" placeholder="90 g penne + 200 g petto di pollo">${escapeHtml(current ? mealToText(current) : '')}</textarea>
    <div id="meal-preview">${previewHtml(current || null)}</div>
    ${buttons}`);

  const input = $('#meal-text');
  input.oninput = () => {
    $('#meal-preview').innerHTML = previewHtml(parseMeal(input.value));
  };
  const read = () => resolveMeal(parseMeal(input.value));
  onClick('#save-day', () => {
    const meal = read();
    if (!meal) {
      toast('Scrivi almeno un alimento');
      return;
    }
    changeMeal(date, slot, meal);
    finish();
  });
  onClick('#save-diet', () => {
    if (date) changeMeal(date, slot, null);
    editTemplateMeal(weekday, slot, read());
    finish();
  });
}

function finish() {
  closeSheet();
  render();
  toast('Pasto e spesa aggiornati');
}
