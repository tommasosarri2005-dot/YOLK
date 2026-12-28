/** In fondo a una giornata: fuori programma, acqua, com'è andata. */
import { ICONS } from '../data/icons.js';
import {
  addEaten,
  diaryOf,
  eatenOn,
  FEELING_LEVELS,
  FEELINGS,
  glassesOn,
  removeEaten,
  setGlasses,
  writeDiary,
} from '../domain/diary.js';
import { parseMeal, resolveMeal } from '../domain/meal-text.js';
import { mealValues } from '../domain/nutrition.js';
import { state } from '../state.js';
import { $, inputValue, markActive, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import { longDate } from '../utils/dates.js';
import { capitalize, escapeHtml } from '../utils/text.js';
import { mealValuesText } from './amounts.js';
import { previewHtml } from './meal-editor.js';

/* ---------- Le righe ---------- */

function waterHtml(date) {
  if (!state.settings.countsWater) return '';
  const count = glassesOn(date);
  const goal = Math.max(state.settings.waterGoal, count);
  const glasses = Array.from(
    { length: goal },
    (_, index) =>
      `<button class="glass ${index < count ? 'is-full' : ''}" data-glass="${index + 1}" aria-label="${index + 1} bicchieri">${ICONS.glass}</button>`,
  );
  return `
    <div class="section-title">Acqua · ${count} di ${state.settings.waterGoal} bicchieri</div>
    <div class="card water">${glasses.join('')}</div>`;
}

function eatenRowHtml({ id, text, meal }) {
  const values = mealValuesText(mealValues(meal));
  return `
    <div class="row">
      <div class="row-body"><span class="row-text"><b>${escapeHtml(capitalize(text))}</b>${values ? `<span>${values}</span>` : ''}</span></div>
      <button class="row-detail" data-remove-eaten="${id}" aria-label="Togli ${escapeHtml(text)}">${ICONS.close}</button>
    </div>`;
}

function diaryText(date) {
  const entry = diaryOf(date);
  const feelings = FEELINGS.filter(({ id }) => entry[id]).map(
    ({ id, name }) => `${name} ${entry[id]} su 5`,
  );
  return [...feelings, entry.note].filter(Boolean).join(' · ');
}

export function dayExtrasHtml(date) {
  const diary = diaryText(date);
  return `
    ${waterHtml(date)}
    <div class="section-title">Altro da segnare</div>
    <div class="card list">
      ${eatenOn(date).map(eatenRowHtml).join('')}
      <button class="row row-body" id="add-eaten"><span class="row-text"><b>Fuori programma</b><span>Qualcosa mangiato in più</span></span>${ICONS.plus}</button>
      <button class="row row-body" id="write-diary"><span class="row-text"><b>Com’è andata</b><span>${escapeHtml(diary) || 'Fame, energia e una nota'}</span></span>${ICONS.edit}</button>
    </div>`;
}

export function bindDayExtras(date) {
  onClick('[data-glass]', ({ dataset }) => {
    setGlasses(date, Number(dataset.glass));
    render();
  });
  onClick('#add-eaten', () => openEaten(date));
  onClick('#write-diary', () => openDiary(date));
  onClick('[data-remove-eaten]', ({ dataset }) =>
    changeWithUndo('Tolto', () => removeEaten(date, dataset.removeEaten)),
  );
}

/* ---------- Fuori programma ---------- */

function openEaten(date) {
  const emptyText =
    'Con la quantità, per esempio «30 g cioccolato fondente», stima anche le calorie.';
  openSheet(`
    <h3>Fuori programma</h3>
    <div class="sheet-subtitle">Capita. Segnarlo serve solo ad avere conti giusti, il resto della dieta non cambia.</div>
    <textarea id="eaten-text" rows="2" aria-label="Cosa hai mangiato" placeholder="1 gelato"></textarea>
    <div id="eaten-preview">${previewHtml(null, emptyText)}</div>
    <button class="button is-primary" id="save-eaten">Segna</button>`);
  const input = $('#eaten-text');
  input.oninput = () => {
    $('#eaten-preview').innerHTML = previewHtml(parseMeal(input.value), emptyText);
  };
  onClick('#save-eaten', () => {
    const text = inputValue('#eaten-text');
    if (!text) {
      toast('Scrivi cosa hai mangiato');
      return;
    }
    changeWithUndo('Segnato', () => addEaten(date, text, resolveMeal(parseMeal(text))));
  });
}

/* ---------- Com'è andata ---------- */

function openDiary(date) {
  const entry = { ...diaryOf(date) };
  const scales = FEELINGS.map(
    ({ id, name, low, high }) => `
      <div class="feeling">
        <div><b>${name}</b><span>1 ${low}, 5 ${high}</span></div>
        <div class="segmented">
          ${FEELING_LEVELS.map((level) => `<button class="${entry[id] === level ? 'is-active' : ''}" data-feeling="${id}" data-level="${level}">${level}</button>`).join('')}
        </div>
      </div>`,
  );
  openSheet(`
    <h3>Com’è andata</h3>
    <div class="sheet-subtitle">${capitalize(longDate(date))}. Si vede nell’andamento.</div>
    ${scales.join('')}
    <textarea id="diary-note" rows="3" maxlength="300" aria-label="Nota" placeholder="Una nota, se vuoi">${escapeHtml(entry.note)}</textarea>
    <button class="button is-primary" id="save-diary">Salva</button>`);
  onClick('[data-feeling]', ({ dataset }) => {
    const { feeling } = dataset;
    const level = Number(dataset.level);
    entry[feeling] = entry[feeling] === level ? null : level;
    markActive(`[data-feeling="${feeling}"]`, (data) => Number(data.level) === entry[feeling]);
  });
  onClick('#save-diary', () => {
    writeDiary(date, { ...entry, note: inputValue('#diary-note') });
    closeSheet();
    render();
  });
}
