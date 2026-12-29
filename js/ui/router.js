/**
 * Decide quale delle schermate si vede.
 * Le schermate si registrano qui, così nessuna deve conoscere le altre.
 */
import { $, $$, markActive } from './dom.js';
import { dismissAction } from './toast.js';

const TAB_ORDER = ['home', 'week', 'shopping', 'weight', 'diet'];

/** @type {Object<string, {render: Function, reset?: Function, goBack?: () => boolean}>} */
const views = {};
const SLIDES = { left: 'slide-from-left', right: 'slide-from-right' };

let currentTab = 'home';
let pageAnimation = '';

export function registerViews(tabs) {
  Object.assign(views, tabs);
  $$('#tabs [data-tab]').forEach((button) => {
    button.onclick = () => switchTab(button.dataset.tab);
  });
  addEventListener('resize', moveTabPill);
}

export function render() {
  dismissAction();
  views[currentTab].render();
  requestAnimationFrame(moveTabPill);
}

/** Scrive la schermata, con l'animazione decisa da chi ha cambiato pagina. */
export function showPage(html) {
  $('#app').innerHTML = `<div class="view">${html}</div>`;
  if (pageAnimation) $('#app .view').classList.add(pageAnimation);
  pageAnimation = '';
}

/** Ridisegna facendo entrare la pagina da un lato, partendo dall'alto. */
export function renderSliding(direction) {
  pageAnimation = SLIDES[direction];
  $('#app').scrollTop = 0;
  render();
}

/** Apre una scheda, partendo dalla sua prima pagina. */
export function openTab(tab) {
  views[currentTab].reset?.();
  const isForward = TAB_ORDER.indexOf(tab) > TAB_ORDER.indexOf(currentTab);
  currentTab = tab;
  markActive('#tabs [data-tab]', (data) => data.tab === tab);
  renderSliding(isForward ? 'right' : 'left');
}

function switchTab(tab) {
  if (tab !== currentTab) openTab(tab);
  else if (!views[tab].goBack?.()) $('#app').scrollTo({ top: 0, behavior: 'smooth' });
}

/** L'evidenziatore che scorre dietro l'icona attiva. */
function moveTabPill() {
  const button = $('#tabs .is-active');
  const pill = $('#tabs .tab-pill');
  pill.style.width = `${button.offsetWidth}px`;
  pill.style.transform = `translateX(${button.offsetLeft}px)`;
}
