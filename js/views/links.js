import { ICONS } from '../data/icons.js';

/** Una riga che apre qualcosa; titolo e dettaglio sono HTML già sicuro. */
export const linkHtml = (id, label, detail = '') => `
  <button class="row row-body" id="${id}">
    <span class="row-text"><b>${label}</b>${detail ? `<span>${detail}</span>` : ''}</span>${ICONS.chevronRight}
  </button>`;

export const backButtonHtml = (label) =>
  `<button class="back-button" id="close-page">${ICONS.chevronLeft}${label}</button>`;
