/** Un giorno della settimana tipo: pasti, allenamento e valori, per tutte le settimane. */
import { ICONS } from '../data/icons.js';
import { SLOTS } from '../data/slots.js';
import { rotationName } from '../domain/calendar.js';
import { copyTemplateDay, editDayDetails } from '../domain/diets.js';
import { mealTitle } from '../domain/meal-text.js';
import { state } from '../state.js';
import { inputValue, onClick } from '../ui/dom.js';
import { fieldHtml } from '../ui/form.js';
import { render, showPage } from '../ui/router.js';
import { closeSheet, openSheet } from '../ui/sheet.js';
import { changeWithUndo } from '../ui/undo.js';
import { WEEKDAYS } from '../utils/dates.js';
import { formatNumber, parseNumber } from '../utils/numbers.js';
import { escapeHtml } from '../utils/text.js';
import { plannedValuesText } from './amounts.js';
import { headerHtml } from './header.js';
import { backButtonHtml, linkHtml } from './links.js';
import { openMealEditor } from './meal-editor.js';

const slotRowHtml = ({ id, name }, meal) => `
  <button class="row row-body" data-slot="${id}">
    <span class="row-text"><small>${name}</small><b class="${meal ? '' : 'is-empty'}">${meal ? escapeHtml(mealTitle(meal)) : 'Aggiungi'}</b></span>
    ${meal ? ICONS.edit : ICONS.plus}
  </button>`;

/** @param {{week: number, weekday: number}} place */
export function renderTemplateDay(place, onClose) {
  const day = state.diet.weeks[place.week][place.weekday];
  const scope =
    state.diet.weeks.length > 1
      ? `Vale per tutte le settimane ${rotationName(place.week)}`
      : 'Vale per tutte le settimane';
  showPage(`
    ${backButtonHtml('Dieta')}
    ${headerHtml(WEEKDAYS[place.weekday], scope)}
    <div class="card list">
      ${linkHtml('day-details', escapeHtml(day.training) || 'Tipo di giornata', plannedValuesText(day) || 'Allenamento, calorie e proteine')}
    </div>
    <div class="section-title">Pasti</div>
    <div class="card list">${SLOTS.map((slot) => slotRowHtml(slot, day.meals[slot.id])).join('')}</div>
    <button class="button" id="copy-day">Copia da un altro giorno</button>`);
  onClick('#close-page', onClose);
  onClick('#day-details', () => openDayDetails(place));
  onClick('[data-slot]', ({ dataset }) => openMealEditor({ place, slot: dataset.slot }));
  onClick('#copy-day', () => openCopyDay(place));
}

function openDayDetails(place) {
  const { training, kcal, protein } = state.diet.weeks[place.week][place.weekday];
  const number = (value) => (value == null ? '' : formatNumber(value));
  openSheet(`
    <h3>${WEEKDAYS[place.weekday]}</h3>
    <div class="sheet-subtitle">Scrivi calorie e proteine solo se la dieta le indica: altrimenti le stima l’app.</div>
    ${fieldHtml({ id: 'day-training', label: 'Tipo di giornata', value: training, hint: 'Palestra, riposo…' })}
    <div class="field-pair">
      ${fieldHtml({ id: 'day-kcal', label: 'Calorie', value: number(kcal), inputMode: 'decimal' })}
      ${fieldHtml({ id: 'day-protein', label: 'Proteine (g)', value: number(protein), inputMode: 'decimal' })}
    </div>
    <button class="button is-primary" id="save-day-details">Salva</button>`);
  onClick('#save-day-details', () => {
    editDayDetails(place, {
      training: inputValue('#day-training'),
      kcal: parseNumber(inputValue('#day-kcal')),
      protein: parseNumber(inputValue('#day-protein')),
    });
    closeSheet();
    render();
  });
}

function openCopyDay({ week, weekday }) {
  const options = WEEKDAYS.map((name, index) => {
    const titles = Object.values(state.diet.weeks[week][index].meals).map(mealTitle);
    return index === weekday
      ? ''
      : `<button class="row row-body" data-copy-from="${index}"><span class="row-text"><b>${name}</b><span>${escapeHtml(titles.join(', '))}</span></span></button>`;
  });
  openSheet(`
    <h3>Copia in ${WEEKDAYS[weekday].toLowerCase()}</h3>
    <div class="sheet-subtitle">Prende pasti, allenamento e valori del giorno che scegli.</div>
    <div class="list">${options.join('')}</div>`);
  onClick('[data-copy-from]', ({ dataset }) =>
    changeWithUndo('Giorno copiato', () =>
      copyTemplateDay(week, Number(dataset.copyFrom), weekday),
    ),
  );
}
