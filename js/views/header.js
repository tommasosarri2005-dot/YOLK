import { GROUP_MARK } from '../data/group.js';

/** L'intestazione delle schermate; `side` è l'HTML del pulsante a destra. */
export const headerHtml = (title, subtitle = '', side = '') => `
  <div class="page-header">
    <div>
      <h1>${title}</h1>
      ${subtitle ? `<p>${subtitle}</p>` : ''}
    </div>
    ${side}
  </div>`;

/** Quella della prima schermata, con la firma del gruppo. */
export const mainHeaderHtml = (date, side) => `
  <div class="page-header">
    <div>
      <h1>YOLK</h1>
      <p class="header-line">${GROUP_MARK}<span>${date}</span></p>
    </div>
    ${side}
  </div>`;
