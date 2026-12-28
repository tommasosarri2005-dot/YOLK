/** Cucinare un pasto: cosa mettere sul fuoco e quando, con il tempo che scorre. */
import { MINUTE_MS } from '../config.js';
import { ICONS } from '../data/icons.js';
import { beep, unlockAudio } from '../device/sound.js';
import { keepScreenOn, letScreenSleep } from '../device/wake-lock.js';
import {
  cookedWeight,
  cookingPlan,
  runningCooking,
  startCooking,
  stopCooking,
} from '../domain/cooking.js';
import { mealTitle } from '../domain/meal-text.js';
import { $, onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { closeSheet, isSheetOpen, openSheet } from '../ui/sheet.js';
import { countdown } from '../utils/dates.js';
import { capitalize, countText, escapeHtml } from '../utils/text.js';
import { ingredientParts } from './ingredients.js';

const MAX_PORTIONS = 8;
const TICK_MS = 500;

let timer = 0;
/** Quanti avvisi hanno già suonato. */
let announced = 0;

export function cookingTitle() {
  const running = runningCooking();
  return running ? mealTitle(running.meal) : '';
}

/* ---------- Testi ---------- */

function stepHtml({ item, heat, minutes, action, startsAt }, index) {
  const { amount, name } = ingredientParts(item);
  const cooked = cookedWeight(item);
  const notes = [
    capitalize(action),
    `${minutes} min${heat >= 5 ? `, più ${heat} per scaldare` : ''}`,
    cooked && `cotto pesa circa ${cooked} g`,
  ].filter(Boolean);
  return `
    <li class="cook-step" data-step-index="${index}">
      <span class="cook-time numeric">${startsAt ? `${startsAt}′` : 'Via'}</span>
      <span class="row-text"><b>${escapeHtml(`${amount} ${name}`.trim())}</b><span>${escapeHtml(notes.join(' · '))}</span></span>
      <i>${ICONS.check}</i>
    </li>`;
}

const coldHtml = (items) =>
  items.length
    ? `<p class="tip"><b>Senza cottura</b>${escapeHtml(
        items
          .map(ingredientParts)
          .map(({ amount, name }) => `${amount} ${name}`.trim())
          .join(', '),
      )}</p>`
    : '';

/* ---------- La finestra ---------- */

/** Se c'è già qualcosa sul fuoco si apre quello. */
export function openCooking(meal, portions = 1) {
  if (runningCooking()) {
    openRunning();
    return;
  }
  const plan = cookingPlan(meal, portions);
  openSheet(`
    <h3>${escapeHtml(mealTitle(meal))}</h3>
    <div class="sheet-subtitle">${countText(plan.total, 'minuto', 'minuti')} in tutto, se parti nell’ordine giusto finisce tutto insieme.</div>
    <div class="stepper">
      <button data-portion="-1" aria-label="Una porzione in meno">−</button>
      <span><b class="numeric">${portions}</b>${portions === 1 ? 'porzione' : 'porzioni'}</span>
      <button data-portion="1" aria-label="Una porzione in più">+</button>
    </div>
    <ul class="cook-steps">${plan.steps.map(stepHtml).join('')}</ul>
    ${coldHtml(plan.cold)}
    ${portions > 1 ? '<p class="meal-note">La spesa resta calcolata per te solo.</p>' : ''}
    <button class="button is-primary" id="start-cooking">Inizia a cucinare</button>`);
  onClick('[data-portion]', ({ dataset }) => {
    const next = portions + Number(dataset.portion);
    openCooking(meal, Math.min(MAX_PORTIONS, Math.max(1, next)));
  });
  onClick('#start-cooking', () => {
    unlockAudio();
    startCooking(meal, portions);
    followCooking();
    render();
    openRunning();
  });
}

export function openRunning() {
  const running = runningCooking();
  if (!running) {
    render();
    return;
  }
  const { meal, plan } = running;
  unlockAudio();
  openSheet(`
    <h3>${escapeHtml(mealTitle(meal))}</h3>
    <div class="cook-clock"><b class="numeric" id="cook-clock"></b><span id="cook-next"></span></div>
    <ul class="cook-steps">${plan.steps.map(stepHtml).join('')}</ul>
    ${coldHtml(plan.cold)}
    <button class="button" id="stop-cooking">Finito</button>`);
  onClick('#stop-cooking', () => {
    endCooking();
    closeSheet();
    render();
  });
  draw(running);
}

/* ---------- Il tempo che scorre ---------- */

/** Segue la cottura in corso, anche quella rimasta da prima che l'app venisse chiusa. */
export function followCooking() {
  const running = runningCooking();
  if (!running) return;
  announced = running.due;
  keepScreenOn();
  clearInterval(timer);
  timer = setInterval(tick, TICK_MS);
}

function endCooking() {
  clearInterval(timer);
  stopCooking();
  letScreenSleep();
}

/** "Tra 4:30 metti: 200 g spinaci" */
function nextText({ plan, minutes }) {
  const next = plan.steps.find(({ startsAt }) => startsAt > minutes);
  if (!next) return minutes < plan.total ? 'È tutto sul fuoco' : 'Pronto in tavola';
  const { amount, name } = ingredientParts(next.item);
  return `Tra ${countdown((next.startsAt - minutes) * MINUTE_MS)} metti ${amount} ${name}`;
}

function draw(running) {
  const clock = $('#cook-clock');
  if (!clock || !isSheetOpen()) return;
  const { plan, minutes } = running;
  clock.textContent = countdown(Math.max(0, plan.total - minutes) * MINUTE_MS);
  $('#cook-next').textContent = nextText(running);
  plan.steps.forEach(({ startsAt }, index) => {
    const element = $(`[data-step-index="${index}"]`);
    element.classList.toggle('is-started', startsAt <= minutes);
  });
}

/** Suona quando tocca a un altro ingrediente e quando è tutto pronto. */
function tick() {
  const running = runningCooking();
  if (!running) {
    endCooking();
    if ($('#cook-clock') && isSheetOpen()) closeSheet();
    $('[data-cook-running]')?.remove();
    return;
  }
  if (running.due > announced) beep();
  announced = running.due;
  draw(running);
}
