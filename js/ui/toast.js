import { $ } from './dom.js';

const VISIBLE_MS = 1800;
const ACTION_VISIBLE_MS = 6000;
let hideTimer;

function hide() {
  clearTimeout(hideTimer);
  $('#toast').classList.remove('is-active', 'has-action');
}

/**
 * Messaggio breve in basso, che sparisce da solo.
 * @param {{label: string, onClick: Function}} [action] un pulsante, per esempio "Annulla"
 */
export function toast(message, action) {
  const element = $('#toast');
  hide();
  element.textContent = message;
  if (action) {
    const button = document.createElement('button');
    button.textContent = action.label;
    button.onclick = () => {
      hide();
      action.onClick();
    };
    element.append(button);
  }
  element.classList.toggle('has-action', Boolean(action));
  element.classList.add('is-active');
  hideTimer = setTimeout(hide, action ? ACTION_VISIBLE_MS : VISIBLE_MS);
}

/** Dopo un'altra modifica "Annulla" non vale più: cancellerebbe anche quella. */
export function dismissAction() {
  if ($('#toast').classList.contains('has-action')) hide();
}
