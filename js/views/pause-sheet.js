/** Le pause: fermare la dieta per qualche giorno e riprenderla. */
import { ICONS } from '../data/icons.js';
import { addPause, isInDiet, removePause } from '../domain/calendar.js';
import { state } from '../state.js';
import { $, inputValue, onClick } from '../ui/dom.js';
import { fieldHtml, switchHtml } from '../ui/form.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import { addDays, isDateKey, rangeText, today } from '../utils/dates.js';
import { escapeHtml } from '../utils/text.js';

const DEFAULT_DAYS = 3;

const pauseRowHtml = ({ start, end, reason }, index) => `
  <div class="row">
    <div class="row-body"><span class="row-text"><b>${rangeText(start, end)}</b>${reason ? `<span>${escapeHtml(reason)}</span>` : ''}</span></div>
    <button class="row-detail" data-remove-pause="${index}" aria-label="Togli la pausa">${ICONS.trash}</button>
  </div>`;

export function openPauses() {
  const { diet, pauses } = state;
  const start = today() > diet.start ? today() : diet.start;
  let extendsDiet = true;
  openSheet(`
    <h3>Pausa</h3>
    <div class="sheet-subtitle">Nei giorni di pausa non ci sono pasti e la spesa si riduce da sola.</div>
    ${pauses.length ? `<div class="list">${pauses.map(pauseRowHtml).join('')}</div>` : ''}
    <div class="section-title">Nuova pausa</div>
    <div class="field-pair">
      ${fieldHtml({ id: 'pause-start', label: 'Dal', value: start, type: 'date' })}
      ${fieldHtml({ id: 'pause-end', label: 'Al', value: addDays(start, DEFAULT_DAYS - 1), type: 'date' })}
    </div>
    ${fieldHtml({ id: 'pause-reason', label: 'Motivo, se vuoi', hint: 'Viaggio, influenza…' })}
    ${switchHtml('pause-extends', 'Recupera i giorni alla fine', extendsDiet)}
    <button class="button is-primary" id="save-pause">Metti in pausa</button>`);

  onClick('#pause-extends', (element) => {
    extendsDiet = !extendsDiet;
    element.classList.toggle('is-active', extendsDiet);
    element.setAttribute('aria-checked', extendsDiet);
  });
  onClick('[data-remove-pause]', ({ dataset }) =>
    changeWithUndo('Pausa tolta', () => removePause(Number(dataset.removePause))),
  );
  onClick('#save-pause', () => {
    const pause = {
      start: inputValue('#pause-start'),
      end: inputValue('#pause-end'),
      reason: inputValue('#pause-reason').slice(0, 40),
      extendsDiet,
    };
    if (!isDateKey(pause.start) || !isDateKey(pause.end) || pause.end < pause.start) {
      toast('Controlla le date');
    } else if (!isInDiet(pause.start) && !isInDiet(pause.end)) {
      toast('Quei giorni non fanno parte della dieta');
      $('#pause-start').focus();
    } else {
      changeWithUndo('Dieta in pausa', () => addPause(pause));
    }
  });
}
