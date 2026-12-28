/** La dieta: a che punto si è, la settimana tipo da correggere, gli strumenti. */
import { FAILED, shareFile } from '../device/share-file.js';
import { ICONS } from '../data/icons.js';
import { dietLength, rotationName } from '../domain/calendar.js';
import { dietToText } from '../domain/diet-text.js';
import {
  duplicateWeek,
  editDietDetails,
  removeWeek,
  restorePreviousDiet,
} from '../domain/diets.js';
import { averageValues } from '../domain/nutrition.js';
import { completeDays, streak, trainingCount } from '../domain/progress.js';
import { state } from '../state.js';
import { onClick } from '../ui/dom.js';
import { segmentedHtml } from '../ui/form.js';
import { render, renderSliding, showPage } from '../ui/router.js';
import { askSheet, closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import { fullDate, WEEKDAYS } from '../utils/dates.js';
import { formatInteger } from '../utils/numbers.js';
import { countText, escapeHtml } from '../utils/text.js';
import { plannedValuesText } from './amounts.js';
import { renderFoods } from './foods-page.js';
import { headerHtml } from './header.js';
import { dietFieldsHtml, openImport, readDietFields } from './import-diet.js';
import { linkHtml } from './links.js';
import { openPauses } from './pause-sheet.js';
import { renderProgress } from './progress-page.js';
import { openReminders } from './reminders-sheet.js';
import { renderTemplateDay } from './template-day.js';
import { bindWelcome, welcomeHtml } from './welcome.js';

/** Pagina aperta dentro la scheda: `{ name, weekday? }` oppure niente. */
let openPage = null;
/** La settimana tipo che si sta guardando, quando ce n'è più di una. */
let shownRotation = 0;

/* ---------- Pagina principale ---------- */

function statsHtml() {
  const { kcal, protein, days } = averageValues();
  const stats = [
    [`${completeDays()}<small>/${dietLength()}</small>`, 'giorni completi'],
    [streak(), 'di fila'],
    days && [formatInteger(kcal), 'kcal in media'],
    days && [formatInteger(protein), 'g proteine in media'],
  ].filter(Boolean);
  return `<div class="stats">${stats.map(([value, label]) => `<div class="card"><b class="numeric">${value}</b><span>${label}</span></div>`).join('')}</div>`;
}

function rotationHtml(weeks) {
  if (weeks.length < 2) return '';
  const options = weeks.map((_, index) => [index, rotationName(index)]);
  return segmentedHtml('rotation', options, shownRotation);
}

function templateRowHtml(day, index) {
  const details = [day.training, plannedValuesText(day)].filter(Boolean).join(' · ');
  return linkHtml(`template-${index}`, WEEKDAYS[index], escapeHtml(details));
}

function toolsHtml() {
  const { diet, previousDiet, pauses } = state;
  const hasMore = diet.weeks.length > 1;
  return `
    <div class="section-title">Seguirla</div>
    <div class="card list">
      ${linkHtml('open-progress', 'Andamento', 'Giorni, pasti saltati, fame ed energia, spesa')}
      ${linkHtml('open-foods', 'Alimenti', 'Quantità, valori, sostituzioni, cosa eviti')}
      ${linkHtml('open-pauses', 'Pausa', pauses.length ? countText(pauses.length, 'pausa', 'pause') : 'Malattia, viaggio, feste')}
      ${linkHtml('open-reminders', 'Promemoria nel calendario', 'Pasti, spesa, scongelare, uova')}
    </div>
    <div class="section-title">Cambiarla</div>
    <div class="card list">
      ${linkHtml('import-diet', 'Carica un’altra dieta')}
      ${linkHtml('export-diet', 'Esporta la dieta', 'Testo da mandare o modificare e ricaricare')}
      ${linkHtml('duplicate-week', 'Aggiungi una settimana alternata', 'Copia questa, poi la modifichi')}
      ${hasMore ? linkHtml('remove-week', `Togli la settimana ${rotationName(shownRotation)}`) : ''}
      ${previousDiet ? linkHtml('restore-diet', 'Torna alla dieta di prima', escapeHtml(previousDiet.name)) : ''}
    </div>`;
}

function renderMain() {
  const { diet } = state;
  const week = diet.weeks[shownRotation];
  const training = trainingCount();
  const title =
    diet.weeks.length > 1 ? `${diet.weeks.length} settimane che si alternano` : 'Settimana tipo';
  const editButton = `<button class="icon-button" id="edit-diet" aria-label="Nome e date">${ICONS.edit}</button>`;
  showPage(`
    ${headerHtml('Dieta', `${escapeHtml(diet.name)} · ${fullDate(diet.start)} – ${fullDate(diet.end)}`, editButton)}
    ${statsHtml()}
    <div class="section-title">${title}${training ? ` · ${countText(training, 'allenamento', 'allenamenti')} in tutto` : ''}</div>
    ${rotationHtml(diet.weeks)}
    <div class="card list">${week.map(templateRowHtml).join('')}</div>
    ${toolsHtml()}`);

  week.forEach((_, weekday) =>
    onClick(`#template-${weekday}`, () => openInner({ name: 'day', weekday })),
  );
  onClick('[data-rotation]', ({ dataset }) => {
    shownRotation = Number(dataset.rotation);
    render();
  });
  onClick('#edit-diet', openDetails);
  onClick('#open-progress', () => openInner({ name: 'progress' }));
  onClick('#open-foods', () => openInner({ name: 'foods' }));
  onClick('#open-pauses', openPauses);
  onClick('#open-reminders', openReminders);
  onClick('#import-diet', openImport);
  onClick('#export-diet', exportDiet);
  onClick('#duplicate-week', () =>
    changeWithUndo('Settimana aggiunta', () => {
      shownRotation = duplicateWeek(shownRotation);
    }),
  );
  onClick('#remove-week', () => changeWithUndo('Settimana tolta', () => removeWeek(shownRotation)));
  onClick('#restore-diet', askToRestore);
}

function openInner(page) {
  openPage = page;
  renderSliding('right');
}

function closeInner() {
  openPage = null;
  renderSliding('left');
}

/* ---------- Azioni ---------- */

function openDetails() {
  openSheet(`
    <h3>Nome e date</h3>
    <div class="sheet-subtitle">Se cambi le date, giorni e spesa si ricalcolano.</div>
    ${dietFieldsHtml(state.diet)}
    <button class="button is-primary" id="save-details">Salva</button>`);
  onClick('#save-details', () => {
    const fields = readDietFields();
    if (!fields) return;
    editDietDetails(fields);
    closeSheet();
    render();
  });
}

function askToRestore() {
  askSheet({
    title: 'Tornare alla dieta di prima?',
    text: `Si torna a «${escapeHtml(state.previousDiet.name)}». Quella di adesso resta da parte.`,
    actions: [
      {
        label: 'Torna alla dieta di prima',
        style: 'is-primary',
        onClick: () => changeWithUndo('Dieta cambiata', restorePreviousDiet),
      },
      { label: 'Annulla' },
    ],
  });
}

async function exportDiet() {
  const file = new Blob([dietToText(state.diet)], { type: 'text/plain' });
  if ((await shareFile(file, 'dieta-yolk.txt')) === FAILED) toast('Non riuscito');
}

/* ---------- Scelta della pagina ---------- */

const PAGES = {
  day: ({ weekday }) => renderTemplateDay({ week: shownRotation, weekday }, closeInner),
  foods: () => renderFoods(closeInner),
  progress: () => renderProgress(closeInner),
};

export const dietView = {
  render() {
    if (!state.diet) {
      showPage(`${headerHtml('Dieta')}${welcomeHtml()}`);
      bindWelcome();
      return;
    }
    shownRotation = Math.min(shownRotation, state.diet.weeks.length - 1);
    if (openPage) PAGES[openPage.name](openPage);
    else renderMain();
  },
  reset() {
    openPage = null;
  },
  goBack() {
    if (!openPage) return false;
    closeInner();
    return true;
  },
};
