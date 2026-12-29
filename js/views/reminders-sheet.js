/** Scegliere gli avvisi da mettere nel calendario del telefono. */
import { FAILED, shareFile } from '../device/share-file.js';
import { ICONS } from '../data/icons.js';
import {
  createCalendarFile,
  REMINDER_KINDS,
  upcomingReminders,
  weighInHour,
} from '../domain/reminders.js';
import { state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { fullDate, hourText } from '../utils/dates.js';
import { countText } from '../utils/text.js';

const chosen = new Set(['shop', 'prep']);

const kindHtml = ({ id, name }) => `
  <button class="row row-body" data-kind="${id}" aria-pressed="${chosen.has(id)}">
    <span class="row-text"><b>${name}</b><span>${detailOf(id)}</span></span>
    <span class="check ${chosen.has(id) ? 'is-done' : ''}"><i>${ICONS.check}</i></span>
  </button>`;

function detailOf(id) {
  const { shopHour, prepHour } = state.settings;
  if (id === 'shop') return `Alle ${hourText(shopHour)}`;
  if (id === 'weight') return `Alle ${hourText(weighInHour())}, prima di colazione`;
  return id === 'prep' ? `Alle ${hourText(prepHour)}` : 'All’orario scritto nelle impostazioni';
}

export function openReminders() {
  openSheet(`
    <h3>Promemoria nel calendario</h3>
    <div class="sheet-subtitle">Fino al ${fullDate(state.diet.end)}. Gli orari si cambiano dalle impostazioni.</div>
    <div class="list">${REMINDER_KINDS.map(kindHtml).join('')}</div>
    <p class="meal-note">Se poi cambi la dieta gli avvisi vecchi vanno tolti a mano: conviene metterli in un calendario a parte.</p>
    <button class="button is-primary" id="create-calendar"></button>`);
  const button = $('#create-calendar');
  const refresh = () => {
    const count = upcomingReminders([...chosen]).length;
    button.disabled = !count;
    button.textContent = count ? `Crea ${countText(count, 'avviso', 'avvisi')}` : 'Nessun avviso';
  };
  refresh();
  onClick('[data-kind]', (element) => {
    const { kind } = element.dataset;
    if (!chosen.delete(kind)) chosen.add(kind);
    element.setAttribute('aria-pressed', chosen.has(kind));
    $('.check', element).classList.toggle('is-done', chosen.has(kind));
    refresh();
  });
  button.onclick = async () => {
    const text = createCalendarFile(upcomingReminders([...chosen]));
    closeSheet();
    const file = new Blob([text], { type: 'text/calendar' });
    if ((await shareFile(file, 'yolk-promemoria.ics')) === FAILED) toast('Non riuscito');
  };
}
