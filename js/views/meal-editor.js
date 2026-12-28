/** Scrivere un pasto: per un giorno solo oppure nella dieta, cioè per tutte le settimane. */
import { slotName } from '../data/slots.js';
import { rotationName } from '../domain/calendar.js';
import { mealToText, parseMeal, resolveMeal } from '../domain/meal-text.js';
import {
  changeMeal,
  editTemplateMeal,
  mealOf,
  restoreMeal,
  templatePlace,
} from '../domain/meals.js';
import { mealValues } from '../domain/nutrition.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import { longDate, WEEKDAYS } from '../utils/dates.js';
import { formatNumber } from '../utils/numbers.js';
import { capitalize, escapeHtml } from '../utils/text.js';
import { mealValuesText } from './amounts.js';
import { ingredientParts } from './ingredients.js';

/** "tutti i lunedì", "tutte le domeniche", "tutti i lunedì B" se le settimane sono alternate */
function everyDayText({ week, weekday }) {
  const name = WEEKDAYS[weekday].toLowerCase();
  const days = weekday === 6 ? 'tutte le domeniche' : `tutti i ${name.replace(/o$/, 'i')}`;
  return state.diet.weeks.length > 1 ? `${days} ${rotationName(week)}` : days;
}

/* ---------- Anteprima di quello che l'app ha capito ---------- */

function previewItemHtml(item) {
  if (item.food) {
    const { amount, name } = ingredientParts(item);
    return `<li><b class="numeric">${amount}</b><span>${escapeHtml(capitalize(name))}</span></li>`;
  }
  const unit = item.unit === 'pz' ? '' : ` ${item.unit}`;
  const amount = item.amount == null ? '' : `${formatNumber(item.amount)}${unit}`;
  return `<li class="is-new"><b class="numeric">${amount}</b><span>${escapeHtml(capitalize(item.name))} <em>nuovo</em></span></li>`;
}

export function previewHtml(meal, emptyText) {
  if (!meal) return `<p class="meal-note">${emptyText}</p>`;
  if (meal.kind) return '<p class="meal-note">Senza quantità: non entra nella spesa.</p>';
  const known = { ...meal, items: meal.items.filter(({ food }) => food) };
  const values = mealValuesText(mealValues(known));
  return `
    <ul class="ingredients">${meal.items.map(previewItemHtml).join('')}</ul>
    ${values ? `<p class="meal-note">${values}</p>` : ''}`;
}

/* ---------- La finestra ---------- */

/**
 * @param {{date?: string, place?: {week, weekday}, slot: string}} target con `date` si può scegliere
 *   se cambiare solo quel giorno; con `place` si cambia la dieta
 */
export function openMealEditor({ date, place = templatePlace(date), slot }) {
  const current = date
    ? mealOf(date, slot)
    : state.diet.weeks[place.week][place.weekday].meals[slot];
  const everyDay = everyDayText(place);
  const buttons = date
    ? `<button class="button is-primary" id="save-day">Salva solo per questo giorno</button>
       <button class="button" id="save-diet">Salva per ${everyDay}</button>`
    : `<button class="button is-primary" id="save-diet">Salva per ${everyDay}</button>`;
  const emptyText = date ? 'Scrivi almeno un alimento.' : 'Vuoto: il pasto verrà tolto.';
  openSheet(`
    <h3>${slotName(slot)}</h3>
    <div class="sheet-subtitle">${date ? capitalize(longDate(date)) : WEEKDAYS[place.weekday]}. Prima la quantità, poi l’alimento, separati da +.</div>
    <textarea id="meal-text" rows="4" aria-label="Il pasto" placeholder="90 g penne + 200 g petto di pollo">${escapeHtml(current?.kind === 'skip' || !current ? '' : mealToText(current))}</textarea>
    <div id="meal-preview">${previewHtml(current || null, emptyText)}</div>
    ${buttons}`);

  const input = $('#meal-text');
  input.oninput = () => {
    $('#meal-preview').innerHTML = previewHtml(parseMeal(input.value), emptyText);
  };
  const saveWith = (change) => {
    const parsed = parseMeal(input.value);
    if (date && !parsed) {
      toast('Scrivi almeno un alimento');
      return;
    }
    changeWithUndo('Pasto e spesa aggiornati', () => change(resolveMeal(parsed)));
  };
  onClick('#save-day', () => saveWith((meal) => changeMeal(date, slot, meal)));
  onClick('#save-diet', () =>
    saveWith((meal) => {
      editTemplateMeal(place, slot, meal);
      if (date) restoreMeal(date, slot);
    }),
  );
}
