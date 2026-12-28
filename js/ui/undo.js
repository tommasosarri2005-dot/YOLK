import { replaceState, save, state } from '../state.js';
import { clone, isSame } from '../utils/objects.js';
import { render } from './router.js';
import { closeSheet } from './sheet.js';
import { toast } from './toast.js';

/**
 * Fa una modifica, chiude la finestra e mostra il risultato, con la possibilità di annullare.
 * @param {string | ((result: any) => string)} message
 */
export function changeWithUndo(message, change) {
  const before = clone(state);
  const result = change();
  closeSheet();
  render();
  const text = typeof message === 'function' ? message(result) : message;
  if (isSame(before, state)) {
    toast(text);
    return;
  }
  toast(text, {
    label: 'Annulla',
    onClick() {
      replaceState(before);
      save();
      render();
    },
  });
}
