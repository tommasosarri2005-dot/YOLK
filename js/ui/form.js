/** Pezzi di modulo usati in più finestre. */
import { formatNumber, parseNumber } from '../utils/numbers.js';
import { escapeHtml } from '../utils/text.js';
import { $, onClick } from './dom.js';

export const fieldHtml = ({
  id,
  label,
  value = '',
  type = 'text',
  inputMode = 'text',
  hint = '',
}) => `
  <label class="field">
    <span>${label}</span>
    <input id="${id}" type="${type}" inputmode="${inputMode}" value="${escapeHtml(value)}"
      placeholder="${hint}" autocomplete="off">
  </label>`;

/** `options` è una lista di [valore, testo]. */
export const selectHtml = ({ id, label, options, active }) => `
  <label class="field">
    <span>${label}</span>
    <select id="${id}">
      ${options
        .map(
          ([value, text]) =>
            `<option value="${value}" ${value === active ? 'selected' : ''}>${text}</option>`,
        )
        .join('')}
    </select>
  </label>`;

export const segmentedHtml = (name, options, active) => `
  <div class="segmented">
    ${options.map(([value, text]) => `<button data-${name}="${value}" class="${value === active ? 'is-active' : ''}">${text}</button>`).join('')}
  </div>`;

export const switchHtml = (id, label, isOn) => `
  <div class="switch-row">
    <span>${label}</span>
    <button class="switch ${isOn ? 'is-active' : ''}" id="${id}" role="switch" aria-checked="${isOn}" aria-label="${label}"></button>
  </div>`;

/* ---------- Numero grande con i pulsanti rapidi ---------- */

/** `steps` sono testi come "−50" o "+100". */
export const bigInputHtml = ({ id, value, unit, label, steps }) => `
  <div class="big-input">
    <input class="numeric" id="${id}" inputmode="decimal" value="${value}" placeholder="0" aria-label="${label}">
    <span>${unit}</span>
  </div>
  <div class="quick-steps">
    ${steps.map((step) => `<button class="numeric" data-quick-step="${step}">${step > 0 ? '+' : '−'}${formatNumber(Math.abs(step))}</button>`).join('')}
  </div>`;

/** Ogni tocco somma il passo al numero scritto, senza scendere sotto zero. */
export function bindQuickSteps(selector) {
  onClick('[data-quick-step]', ({ dataset }) => {
    const input = $(selector);
    const value = (parseNumber(input.value) || 0) + Number(dataset.quickStep);
    input.value = formatNumber(Math.max(0, value));
  });
}
