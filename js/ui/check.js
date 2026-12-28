import { ICONS } from '../data/icons.js';

/** Il cerchio da spuntare. */
export const checkHtml = (isDone, attributes, label) =>
  `<button class="check ${isDone ? 'is-done' : ''}" ${attributes} aria-pressed="${isDone}" aria-label="${label}">
    <i>${ICONS.check}</i>
  </button>`;
