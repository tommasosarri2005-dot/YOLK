/** La dieta: a che punto si è, la settimana tipo da correggere, importare ed esportare. */
import { ICONS } from '../data/icons.js';
import { SLOTS } from '../data/slots.js';
import { shareFile, FAILED, SHARED } from '../device/share-file.js';
import { dietLength, dietPhase, shoppingWeek } from '../domain/calendar.js';
import { dietToText } from '../domain/diet-text.js';
import { editDayDetails, editDietDetails, restorePreviousDiet } from '../domain/diets.js';
import { amountText } from '../domain/foods.js';
import { mealTitle } from '../domain/meal-text.js';
import {
  completeDays,
  dietAverages,
  streak,
  trainingCount,
  weeklyProgress,
} from '../domain/progress.js';
import { createCalendarFile, upcomingReminders } from '../domain/reminders.js';
import { dietFoods } from '../domain/shopping.js';
import { state } from '../state.js';
import { inputValue, onClick } from '../ui/dom.js';
import { fieldHtml } from '../ui/form.js';
import { render, renderSliding, showPage } from '../ui/router.js';
import { askSheet, closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { fullDate, today, WEEKDAYS } from '../utils/dates.js';
import { formatInteger, formatNumber, parseNumber } from '../utils/numbers.js';
import { countText, escapeHtml } from '../utils/text.js';
import { openFood } from './food-sheet.js';
import { headerHtml } from './header.js';
import { dietFieldsHtml, openImport, readDietFields } from './import-diet.js';
import { openMealEditor } from './meal-editor.js';
import { valuesText } from './meal-list.js';
import { bindWelcome, welcomeHtml } from './welcome.js';

/** Pagina aperta dentro la scheda: il numero di un giorno, "foods" oppure niente. */
let openPage = null;

const linkHtml = (id, label, detail = '') =>
  `<button class="row row-body" id="${id}"><span class="row-text"><b>${label}</b>${detail ? `<span>${detail}</span>` : ''}</span>${ICONS.chevronRight}</button>`;

/* ---------- Pagina principale ---------- */

function statsHtml() {
  const { kcal, protein } = dietAverages();
  const stats = [
    [`${completeDays()}<small>/${dietLength()}</small>`, 'giorni completi'],
    [streak(), 'di fila'],
    kcal && [formatInteger(kcal), 'kcal in media'],
    protein && [formatInteger(protein), 'g proteine in media'],
  ].filter(Boolean);
  return `<div class="stats">${stats.map(([value, label]) => `<div class="card"><b class="numeric">${value}</b><span>${label}</span></div>`).join('')}</div>`;
}

/** Una colonna per settimana: quanto è pieno il tuorlo dice quanti pasti sono stati seguiti. */
function weeksHtml() {
  if (dietPhase() === 'before') return '';
  const columns = weeklyProgress().map(
    ({ monday, done, total }, index) => `
      <div class="week-column">
        <div class="column"><i style="height:${total ? (done / total) * 100 : 0}%"></i></div>
        <b class="numeric">${monday > today() ? '–' : `${total ? Math.round((done / total) * 100) : 0}%`}</b>
        <span>Sett. ${index + 1}</span>
      </div>`,
  );
  return `<div class="section-title">Pasti seguiti</div><div class="card week-columns">${columns.join('')}</div>`;
}

function templateRowHtml(day, index) {
  const details = [day.training, valuesText(day)].filter(Boolean).join(' · ');
  return linkHtml(`template-${index}`, WEEKDAYS[index], escapeHtml(details));
}

function renderMain() {
  const { diet, previousDiet } = state;
  const editButton = `<button class="icon-button" id="edit-diet" aria-label="Nome e date">${ICONS.edit}</button>`;
  const training = trainingCount();
  showPage(`
    ${headerHtml('Dieta', `${escapeHtml(diet.name)} · ${fullDate(diet.start)} – ${fullDate(diet.end)}`, editButton)}
    ${statsHtml()}
    ${weeksHtml()}
    <div class="section-title">Settimana tipo${training ? ` · ${countText(training, 'allenamento', 'allenamenti')} in tutto` : ''}</div>
    <div class="card list">${diet.week.map(templateRowHtml).join('')}</div>
    <div class="section-title">Strumenti</div>
    <div class="card list">
      ${linkHtml('open-foods', 'Alimenti', 'Quanto ne serve in tutta la dieta')}
      ${linkHtml('add-reminders', 'Promemoria nel calendario', 'Spesa, scongelare, uova e spuntino di mezzanotte')}
      ${linkHtml('import-diet', 'Carica un’altra dieta')}
      ${linkHtml('export-diet', 'Esporta la dieta', 'Testo da mandare o modificare e ricaricare')}
      ${previousDiet ? linkHtml('restore-diet', 'Torna alla dieta di prima', escapeHtml(previousDiet.name)) : ''}
    </div>`);

  diet.week.forEach((_, index) => onClick(`#template-${index}`, () => openInner(index)));
  onClick('#edit-diet', openDetails);
  onClick('#open-foods', () => openInner('foods'));
  onClick('#add-reminders', askReminders);
  onClick('#import-diet', openImport);
  onClick('#export-diet', exportDiet);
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

const backButtonHtml = `<button class="back-button" id="close-page">${ICONS.chevronLeft}Dieta</button>`;

/* ---------- Un giorno della settimana tipo ---------- */

function renderTemplateDay(index) {
  const day = state.diet.week[index];
  const rows = SLOTS.map(({ id, name }) => {
    const meal = day.meals[id];
    return `
      <button class="row row-body" data-slot="${id}">
        <span class="row-text"><small>${name}</small><b class="${meal ? '' : 'is-empty'}">${meal ? escapeHtml(mealTitle(meal)) : 'Aggiungi'}</b></span>
        ${meal ? ICONS.edit : ICONS.plus}
      </button>`;
  });
  showPage(`
    ${backButtonHtml}
    ${headerHtml(WEEKDAYS[index], 'Vale per tutte le settimane')}
    <div class="card list">
      ${linkHtml('day-details', escapeHtml(day.training) || 'Tipo di giornata', valuesText(day) || 'Allenamento, calorie e proteine')}
    </div>
    <div class="section-title">Pasti</div>
    <div class="card list">${rows.join('')}</div>`);
  onClick('#close-page', closeInner);
  onClick('#day-details', () => openDayDetails(index));
  onClick('[data-slot]', ({ dataset }) => openMealEditor({ weekday: index, slot: dataset.slot }));
}

function openDayDetails(index) {
  const { training, kcal, protein } = state.diet.week[index];
  const number = (value) => (value == null ? '' : formatNumber(value));
  openSheet(`
    <h3>${WEEKDAYS[index]}</h3>
    <div class="sheet-subtitle">Scrivi calorie e proteine solo se la dieta le indica.</div>
    ${fieldHtml({ id: 'day-training', label: 'Tipo di giornata', value: training, hint: 'Palestra, riposo…' })}
    <div class="field-pair">
      ${fieldHtml({ id: 'day-kcal', label: 'Calorie', value: number(kcal), inputMode: 'decimal' })}
      ${fieldHtml({ id: 'day-protein', label: 'Proteine (g)', value: number(protein), inputMode: 'decimal' })}
    </div>
    <button class="button is-primary" id="save-day-details">Salva</button>`);
  onClick('#save-day-details', () => {
    editDayDetails(index, {
      training: inputValue('#day-training'),
      kcal: parseNumber(inputValue('#day-kcal')),
      protein: parseNumber(inputValue('#day-protein')),
    });
    closeSheet();
    render();
  });
}

/* ---------- Alimenti di tutta la dieta ---------- */

function renderFoods() {
  const rows = dietFoods().map(
    ({ food, amount }) => `
      <button class="row row-body" data-food="${food.id}">
        <span class="row-text"><b>${escapeHtml(food.name)}</b></span>
        <span class="numeric">${amount ? amountText(food, amount) : 'a piacere'}</span>${ICONS.chevronRight}
      </button>`,
  );
  showPage(`
    ${backButtonHtml}
    ${headerHtml('Alimenti', `Quanto ne serve in ${countText(dietLength(), 'giorno', 'giorni')}`)}
    <div class="card list">${rows.join('')}</div>`);
  onClick('#close-page', closeInner);
  onClick('[data-food]', ({ dataset }) => openFood(dataset.food, shoppingWeek()));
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
        onClick: () => {
          restorePreviousDiet();
          closeSheet();
          render();
        },
      },
      { label: 'Annulla' },
    ],
  });
}

async function sendFile(text, type, name) {
  const result = await shareFile(new Blob([text], { type }), name);
  if (result === FAILED) toast('Non riuscito');
  return result === SHARED;
}

const exportDiet = () => sendFile(dietToText(state.diet), 'text/plain', 'dieta-yolk.txt');

function askReminders() {
  const reminders = upcomingReminders();
  if (!reminders.length) {
    toast('Non ci sono più promemoria');
    return;
  }
  askSheet({
    title: 'Promemoria nel calendario',
    text: `${countText(reminders.length, 'avviso', 'avvisi')} fino al ${fullDate(state.diet.end)}: spesa alle 10, uova e spuntino alle 18, scongelare alle 21. Se cambi la dieta vanno tolti a mano, quindi conviene metterli in un calendario a parte.`,
    actions: [
      {
        label: 'Crea il file per il calendario',
        style: 'is-primary',
        onClick: () => {
          closeSheet();
          sendFile(createCalendarFile(reminders), 'text/calendar', 'yolk-promemoria.ics');
        },
      },
      { label: 'Annulla' },
    ],
  });
}

/* ---------- Scelta della pagina ---------- */

export const dietView = {
  render() {
    if (!state.diet) {
      showPage(`${headerHtml('Dieta')}${welcomeHtml()}`);
      bindWelcome();
    } else if (openPage === 'foods') {
      renderFoods();
    } else if (openPage == null) {
      renderMain();
    } else {
      renderTemplateDay(openPage);
    }
  },
  reset() {
    openPage = null;
  },
  goBack() {
    if (openPage == null) return false;
    closeInner();
    return true;
  },
};
