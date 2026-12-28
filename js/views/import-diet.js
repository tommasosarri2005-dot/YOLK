/** Caricare una dieta: testo incollato o file, controllo, conferma. */
import { CONVERT_PROMPT, EXAMPLE_DIET } from '../data/example-diet.js';
import { COPIED, copyText } from '../device/share-text.js';
import { parseDiet } from '../domain/diet-text.js';
import { endAfter, useDiet } from '../domain/diets.js';
import { $, inputValue, onClick } from '../ui/dom.js';
import { fieldHtml } from '../ui/form.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import { addDays, isDateKey, mondayOf, today } from '../utils/dates.js';
import { countText, escapeHtml, listText } from '../utils/text.js';

const DEFAULT_DAYS = 28;

export function openImport() {
  openSheet(`
    <h3>Carica una dieta</h3>
    <div class="sheet-subtitle">Incolla il testo, un blocco per ogni giorno. La dieta di adesso resta recuperabile.</div>
    <textarea id="diet-text" rows="9" aria-label="Testo della dieta" placeholder="${escapeHtml(EXAMPLE_DIET)}"></textarea>
    <input type="file" id="diet-file" accept=".txt,text/plain" hidden>
    <div class="sheet-actions">
      <button class="button is-primary" id="read-diet">Controlla</button>
      <button class="button" id="choose-file">Scegli un file di testo</button>
    </div>
    <div class="section-title">Hai un PDF o una foto?</div>
    <p class="meal-note">Copia la richiesta qui sotto, mandala a Claude con la dieta allegata e incolla qui la risposta.</p>
    <button class="button" id="copy-prompt">Copia la richiesta per Claude</button>`);

  onClick('#read-diet', () => checkText(inputValue('#diet-text')));
  onClick('#choose-file', () => $('#diet-file').click());
  $('#diet-file').onchange = async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    $('#diet-text').value = await file.text();
    checkText(inputValue('#diet-text'));
  };
  onClick('#copy-prompt', async () => {
    const result = await copyText(CONVERT_PROMPT);
    toast(result === COPIED ? 'Richiesta copiata' : 'Copia non riuscita');
  });
}

function checkText(text) {
  const result = parseDiet(text);
  if (!result.mealCount) {
    toast(text ? 'Non trovo giorni e pasti' : 'Incolla prima la dieta');
    return;
  }
  openPreview(result);
}

/** Senza date nel testo si parte dal prossimo lunedì. */
function defaultDates({ start, end }) {
  if (start) return { start, end };
  const nextMonday = addDays(mondayOf(today()), 7);
  return { start: nextMonday, end: endAfter(nextMonday, DEFAULT_DAYS) };
}

function openPreview({ diet, mealCount, unknown, unweighed, emptyDays }) {
  const { start, end } = defaultDates(diet);
  const notes = [
    unknown.length &&
      `Alimenti nuovi: <b>${escapeHtml(listText(unknown))}</b>. Li aggiungo; confezione e reparto si scelgono dalla spesa.`,
    unweighed.length &&
      `Senza peso: <b>${escapeHtml(listText(unweighed))}</b>. Saranno in lista, ma senza quantità.`,
    emptyDays.length && `Giorni senza pasti: <b>${listText(emptyDays).toLowerCase()}</b>.`,
  ].filter(Boolean);
  openSheet(`
    <h3>${countText(mealCount, 'pasto trovato', 'pasti trovati')}</h3>
    ${diet.weeks.length > 1 ? `<p class="warning">${diet.weeks.length} settimane diverse, si alterneranno.</p>` : ''}
    <div class="sheet-subtitle">Controlla nome e date, poi conferma.</div>
    ${notes.map((note) => `<p class="warning">${note}</p>`).join('')}
    ${dietFieldsHtml({ name: diet.name, start, end })}
    <button class="button is-primary" id="use-diet">Usa questa dieta</button>`);
  onClick('#use-diet', () => {
    const fields = readDietFields();
    if (!fields) return;
    changeWithUndo('Dieta caricata', () => useDiet({ ...diet, ...fields }));
  });
}

/* ---------- Nome e date, usati anche per cambiare la dieta in corso ---------- */

export const dietFieldsHtml = ({ name, start, end }) => `
  ${fieldHtml({ id: 'diet-name', label: 'Nome', value: name })}
  <div class="field-pair">
    ${fieldHtml({ id: 'diet-start', label: 'Dal', value: start, type: 'date' })}
    ${fieldHtml({ id: 'diet-end', label: 'Al', value: end, type: 'date' })}
  </div>`;

/** @returns i valori scritti, oppure `null` (con un avviso) se le date non vanno bene */
export function readDietFields() {
  const start = inputValue('#diet-start');
  const end = inputValue('#diet-end');
  if (!isDateKey(start) || !isDateKey(end) || end < start) {
    toast('Controlla le date');
    return null;
  }
  const lastDay = endAfter(start, Infinity);
  return {
    name: inputValue('#diet-name') || 'La mia dieta',
    start,
    end: end > lastDay ? lastDay : end,
  };
}
