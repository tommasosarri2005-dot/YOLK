/** Al posto delle schermate, quando non c'è ancora una dieta. */
import { hasStarterDiet, useStarterDiet } from '../domain/diets.js';
import { onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { eggHtml } from './egg.js';
import { openImport } from './import-diet.js';

export const welcomeHtml = () => `
  <div class="featured welcome">
    ${eggHtml([true, true, true, true], 'Uovo')}
    <h2>Carica la tua dieta</h2>
    <p>Incolla il testo o scegli un file: YOLK prepara i pasti di ogni giorno e la spesa di ogni settimana.</p>
    <button class="featured-action" data-import>Carica la dieta</button>
    ${hasStarterDiet() ? '<button class="featured-action is-light" data-starter>Rimetti la dieta di partenza</button>' : ''}
  </div>`;

export function bindWelcome() {
  onClick('[data-import]', openImport);
  onClick('[data-starter]', () => {
    useStarterDiet();
    render();
  });
}
