/** Prima della spesa: i pasti rimasti senza spunta sono stati mangiati o saltati? */
import { ICONS } from '../data/icons.js';
import { slotName } from '../data/slots.js';
import { forgottenMeals, settleMeals } from '../domain/leftovers.js';
import { mealTitle } from '../domain/meal-text.js';
import { markActive, onClick } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { changeWithUndo } from '../ui/undo.js';
import { weekdayName } from '../utils/dates.js';
import { countText, escapeHtml } from '../utils/text.js';

export function forgottenHtml(monday) {
  const count = forgottenMeals(monday).length;
  if (!count) return '';
  return `
    <button class="card banner" id="settle-meals">${ICONS.info}
      <span><b>${countText(count, 'pasto senza spunta', 'pasti senza spunta')}</b> della settimana prima: mangiati o saltati? Cambia cosa hai in casa.</span>${ICONS.chevronRight}
    </button>`;
}

export function bindForgotten(monday) {
  onClick('#settle-meals', () => openForgotten(monday));
}

function openForgotten(monday) {
  const answers = forgottenMeals(monday).map((meal) => ({ ...meal, isEaten: true }));
  const rows = answers.map(
    ({ date, slot, meal }, index) => `
      <div class="forgotten">
        <span class="row-text"><small>${weekdayName(date)}, ${slotName(slot).toLowerCase()}</small><b>${escapeHtml(mealTitle(meal))}</b></span>
        <div class="segmented">
          <button data-forgotten="${index}" data-eaten="yes" class="is-active">Mangiato</button>
          <button data-forgotten="${index}" data-eaten="no">Saltato</button>
        </div>
      </div>`,
  );
  openSheet(`
    <h3>Mangiati o saltati?</h3>
    <div class="sheet-subtitle">Quello dei pasti saltati resta in casa e la spesa si accorcia.</div>
    ${rows.join('')}
    <div class="sticky-actions"><button class="button is-primary" id="save-forgotten">Salva</button></div>`);
  onClick('[data-forgotten]', ({ dataset }) => {
    const { forgotten, eaten } = dataset;
    answers[forgotten].isEaten = eaten === 'yes';
    markActive(`[data-forgotten="${forgotten}"]`, (data) => data.eaten === eaten);
  });
  onClick('#save-forgotten', () =>
    changeWithUndo('Pasti e spesa aggiornati', () => settleMeals(answers)),
  );
}
