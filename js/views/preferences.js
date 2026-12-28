/** Le preferenze dentro le Impostazioni: orari, acqua, ordine dei reparti. */
import { DEFAULT_SETTINGS } from '../config.js';
import { ICONS } from '../data/icons.js';
import { SLOTS } from '../data/slots.js';
import { mealTime } from '../domain/meals.js';
import { save, state } from '../state.js';
import { $$, onClick } from '../ui/dom.js';
import { fieldHtml } from '../ui/form.js';
import { render } from '../ui/router.js';
import { closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { hourText, parseHour } from '../utils/dates.js';
import { sortedAisles } from './shopping-text.js';

/* ---------- Orari ---------- */

const timeField = (id, label, hour) =>
  fieldHtml({ id: `time-${id}`, label, value: hourText(hour), type: 'time' });

export function openTimes() {
  const { shopHour, prepHour } = state.settings;
  openSheet(`
    <h3>Orari</h3>
    <div class="sheet-subtitle">Decidono qual è il pasto di adesso e quando arrivano gli avvisi nel calendario.</div>
    <div class="field-pair">${SLOTS.map(({ id, name }) => timeField(id, name, mealTime(id))).join('')}</div>
    <div class="section-title">Avvisi</div>
    <div class="field-pair">
      ${timeField('shop', 'Spesa', shopHour)}
      ${timeField('prep', 'Cose da preparare', prepHour)}
    </div>
    <button class="button is-primary" id="save-times">Salva</button>
    <button class="button" id="reset-times">Rimetti gli orari di partenza</button>`);
  onClick('#save-times', () => {
    const hours = Object.fromEntries(
      $$('[id^="time-"]').map(({ id, value }) => [id.replace('time-', ''), parseHour(value)]),
    );
    const mealHours = SLOTS.map(({ id }) => hours[id]);
    const isOrdered = mealHours.every((hour, index) => !index || hour > mealHours[index - 1]);
    if (Object.values(hours).includes(null) || !isOrdered) {
      toast('I pasti devono essere in ordine di orario');
      return;
    }
    const { shop, prep, ...times } = hours;
    finish({ times, shopHour: shop, prepHour: prep });
  });
  onClick('#reset-times', () => {
    const { shopHour: shop, prepHour: prep } = DEFAULT_SETTINGS;
    finish({ times: {}, shopHour: shop, prepHour: prep });
  });
}

function finish(settings) {
  Object.assign(state.settings, settings);
  save();
  closeSheet();
  render();
  toast('Orari salvati');
}

/* ---------- Ordine dei reparti ---------- */

export function openAisles() {
  const aisles = sortedAisles();
  const rows = aisles.map(
    ({ id, name }, index) => `
      <div class="row">
        <div class="row-body"><span class="row-text"><b>${name}</b></span></div>
        <button class="icon-button is-flat" data-move="${id}" data-step="-1" aria-label="${name} più su" ${index ? '' : 'disabled'}>${ICONS.up}</button>
        <button class="icon-button is-flat" data-move="${id}" data-step="1" aria-label="${name} più giù" ${index < aisles.length - 1 ? '' : 'disabled'}>${ICONS.down}</button>
      </div>`,
  );
  openSheet(`
    <h3>Ordine dei reparti</h3>
    <div class="sheet-subtitle">Mettili come li incontri nel tuo supermercato.</div>
    <div class="list">${rows.join('')}</div>`);
  onClick('[data-move]', ({ dataset }) => {
    const order = aisles.map(({ id }) => id);
    const from = order.indexOf(dataset.move);
    const to = from + Number(dataset.step);
    [order[from], order[to]] = [order[to], order[from]];
    state.settings.aisles = order;
    save();
    render();
    openAisles();
  });
}
