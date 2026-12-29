/** La prima schermata: cosa si mangia adesso e cosa c'è da preparare. */
import { ICONS } from '../data/icons.js';
import { slotName } from '../data/slots.js';
import { isBackupDue, snoozeBackup } from '../domain/backup.js';
import {
  dayNumber,
  dietLength,
  dietPhase,
  dietWeeks,
  endPauseNow,
  pauseOf,
  shoppingDate,
} from '../domain/calendar.js';
import { needsCooking } from '../domain/cooking.js';
import { foodText, getFood } from '../domain/foods.js';
import { mealTitle } from '../domain/meal-text.js';
import { currentSlot, dayProgress, mealOf, templateDay, toggleMeal } from '../domain/meals.js';
import { dayValues } from '../domain/nutrition.js';
import { pantry } from '../domain/pantry.js';
import { completeDays, mealTotals, streak } from '../domain/progress.js';
import { avoidedInDiet } from '../domain/swaps.js';
import { needsWeighIn } from '../domain/weight.js';
import { save, state } from '../state.js';
import { onClick } from '../ui/dom.js';
import { openTab, render, showPage } from '../ui/router.js';
import { changeWithUndo } from '../ui/undo.js';
import { isInstalled } from '../ui/viewport.js';
import { addDays, daysBetween, inDaysText, longDate, today } from '../utils/dates.js';
import { capitalize, countText, escapeHtml, listText } from '../utils/text.js';
import { dayValuesText } from './amounts.js';
import { cookingTitle, openCooking, openRunning } from './cook-sheet.js';
import { bindDayExtras, dayExtrasHtml } from './day-extras.js';
import { mainHeaderHtml } from './header.js';
import { openImport } from './import-diet.js';
import { ingredientsHtml } from './ingredients.js';
import { bindMeals, dayEggHtml, mealListHtml } from './meal-list.js';
import { exportBackup, openSettings } from './settings.js';
import { showShoppingWeek } from './shopping.js';
import { bindTasks, tasksHtml } from './task-list.js';
import { openValues } from './values-sheet.js';
import { openWeighIn } from './weight-sheet.js';
import { bindWelcome, welcomeHtml } from './welcome.js';

/* ---------- Avvisi ---------- */

function installHintHtml() {
  const isEmbedded = window.top !== window.self;
  if (isInstalled() || state.settings.hideInstallHint || isEmbedded) return '';
  return `
    <div class="notice">
      <div><b>Mettila sulla Home</b><br>In Safari tocca Condividi, poi «Aggiungi alla schermata Home».</div>
      <button id="hide-install-hint" aria-label="Chiudi">${ICONS.close}</button>
    </div>`;
}

function backupReminderHtml() {
  if (!isBackupDue()) return '';
  return `
    <div class="notice">
      <div>
        <b>È ora del backup</b><br>È passato più di un mese: salva una copia dei tuoi dati.
        <button class="small-button" id="backup-now">Esporta backup</button>
      </div>
      <button id="backup-later" aria-label="Più tardi">${ICONS.close}</button>
    </div>`;
}

/* ---------- La scheda grande ---------- */

const featuredHtml = ({ kicker, title, body = '', action = '', egg = '' }) => `
  <div class="featured">
    <div class="featured-top">
      <div>
        <span class="kicker">${kicker}</span>
        <h2>${title}</h2>
      </div>
      ${egg}
    </div>
    ${body}
    ${action}
  </div>`;

const actionHtml = (attributes, label, icon) =>
  `<button class="featured-action" ${attributes}>${label}${icon}</button>`;

function nowCardHtml(date) {
  const slot = currentSlot(date);
  const egg = dayEggHtml(date);
  if (!slot) return finishedCardHtml(date, egg);
  const meal = mealOf(date, slot);
  const label = meal.label ? `, ${meal.label.toLowerCase()}` : '';
  const cook = needsCooking(meal)
    ? `<button class="featured-action is-light" data-cook="${slot}">${ICONS.flame}Cucina</button>`
    : '';
  return featuredHtml({
    kicker: escapeHtml(`Adesso · ${slotName(slot).toLowerCase()}${label}`),
    title: escapeHtml(mealTitle(meal)),
    body: ingredientsHtml(meal),
    action: `<div class="featured-actions">${cook}${actionHtml(`data-finish="${slot}"`, 'Fatto', ICONS.check)}</div>`,
    egg,
  });
}

function finishedCardHtml(date, egg) {
  const { total, skipped } = dayProgress(date);
  const kicker = `Giorno ${dayNumber(date)} di ${dietLength()}`;
  if (!total) return featuredHtml({ kicker, title: 'Oggi nessun pasto', egg });
  return featuredHtml({
    kicker,
    title: skipped ? 'Giornata finita' : 'Giornata completa',
    body: `<p>${skipped ? `${countText(skipped, 'pasto saltato', 'pasti saltati')}, domani si riparte.` : streakText()}</p>`,
    egg,
  });
}

function streakText() {
  const days = streak();
  return days > 1 ? `${days} giorni completi di fila.` : 'Tutti i pasti sono spuntati.';
}

function firstShoppingText(date, shopDate) {
  if (shopDate < date) return 'Ti serve la spesa della prima settimana.';
  const when = shopDate === date ? 'Oggi' : capitalize(longDate(shopDate));
  return `${when} si fa la spesa per la prima settimana.`;
}

function beforeCardHtml(date) {
  const { start } = state.diet;
  const [firstWeek] = dietWeeks();
  return featuredHtml({
    kicker: capitalize(inDaysText(daysBetween(date, start))),
    title: `Si comincia ${longDate(start)}`,
    body: `<p>${firstShoppingText(date, shoppingDate(firstWeek))}</p>`,
    action: actionHtml(`data-list="${firstWeek}"`, 'Guarda la lista', ICONS.chevronRight),
    egg: dayEggHtml(start),
  });
}

function afterCardHtml() {
  const { done, total } = mealTotals();
  return featuredHtml({
    kicker: escapeHtml(state.diet.name),
    title: 'Dieta finita',
    body: `<p>${countText(completeDays(), 'giorno completo', 'giorni completi')} su ${dietLength()}, ${done} pasti spuntati su ${total}.</p>`,
    action: actionHtml('data-new-diet', 'Carica la prossima', ICONS.chevronRight),
  });
}

function pausedCardHtml(date) {
  const { end, reason } = pauseOf(date);
  return featuredHtml({
    kicker: reason ? escapeHtml(reason) : 'Dieta in pausa',
    title: `In pausa fino a ${longDate(end)}`,
    body: '<p>Niente pasti e niente spesa fino ad allora.</p>',
    action: actionHtml('data-end-pause', 'Riprendi da oggi', ICONS.chevronRight),
  });
}

/* ---------- Avvisi sulla giornata ---------- */

function cookingBannerHtml() {
  const title = cookingTitle();
  if (!title) return '';
  return `<button class="card banner" data-cook-running>${ICONS.flame}<span>In cottura: <b>${escapeHtml(title)}</b></span>${ICONS.chevronRight}</button>`;
}

const weighInBannerHtml = (date) =>
  needsWeighIn(date)
    ? `<button class="card banner" id="weigh-in">${ICONS.scale}<span><b>Pesati</b> prima di fare colazione</span>${ICONS.chevronRight}</button>`
    : '';

/** Quello che scade a giorni e nessun pasto previsto userà. */
function urgentHtml() {
  const rows = pantry().filter(({ isUrgent }) => isUrgent);
  if (!rows.length) return '';
  const names = rows.map(({ food, unused }) => foodText(food, unused));
  return `<p class="card notice-line">${ICONS.clock}<span><b>Da usare presto</b>${escapeHtml(capitalize(listText(names)))}</span></p>`;
}

function avoidedHtml() {
  const names = avoidedInDiet().map((id) => getFood(id).name.toLowerCase());
  if (!names.length) return '';
  return `<p class="card notice-line">${ICONS.info}<span><b>Nella dieta c’è qualcosa che eviti</b>${escapeHtml(capitalize(listText(names)))}. Si sostituisce da Dieta, Alimenti.</span></p>`;
}

/* ---------- Le fasi ---------- */

function dayLineHtml(date) {
  const { training } = templateDay(date);
  const values = dayValuesText(date, dayValues(date));
  const place = [`Giorno ${dayNumber(date)} di ${dietLength()}`, escapeHtml(training)];
  return `
    <p class="day-line">${place.filter(Boolean).join(' · ')}</p>
    ${values ? `<button class="value-line is-centered" id="open-values">${values}${ICONS.chevronRight}</button>` : ''}`;
}

/** Il giorno prima dell'inizio c'è già qualcosa da preparare. */
function tomorrowHtml(date) {
  const tomorrow = addDays(date, 1);
  if (dietPhase(tomorrow) !== 'during') return '';
  return `<div class="section-title">Domani</div>${mealListHtml(tomorrow, { canCheck: false })}`;
}

const PHASES = {
  before: (date) => `
    ${beforeCardHtml(date)}
    ${tasksHtml(date)}
    <div class="section-title">Il primo giorno</div>
    ${mealListHtml(state.diet.start, { canCheck: false })}`,
  during: (date) => `
    ${nowCardHtml(date)}
    ${urgentHtml()}
    ${avoidedHtml()}
    ${tasksHtml(date)}
    <div class="section-title">La giornata</div>
    ${mealListHtml(date, { canAdd: true })}
    ${dayLineHtml(date)}
    ${currentSlot(date) ? '' : tomorrowHtml(date)}
    ${dayExtrasHtml(date)}`,
  paused: (date) => `
    ${pausedCardHtml(date)}
    ${tasksHtml(date)}
    ${tomorrowHtml(date)}`,
  after: afterCardHtml,
};

function renderHome() {
  const date = today();
  const phase = dietPhase(date);
  const settingsButton = `<button class="icon-button" id="open-settings" aria-label="Impostazioni">${ICONS.settings}</button>`;
  showPage(`
    ${mainHeaderHtml(capitalize(longDate(date)), settingsButton)}
    ${installHintHtml()}
    ${backupReminderHtml()}
    ${weighInBannerHtml(date)}
    ${cookingBannerHtml()}
    ${phase === 'none' ? welcomeHtml() : PHASES[phase](date)}`);

  bindMeals();
  bindTasks(openList);
  bindWelcome();
  onClick('[data-list]', ({ dataset }) => openList(dataset.list));
  onClick('[data-new-diet]', openImport);
  onClick('[data-cook]', ({ dataset }) => openCooking(mealOf(date, dataset.cook)));
  onClick('[data-cook-running]', openRunning);
  onClick('[data-end-pause]', () => changeWithUndo('Si riparte', () => endPauseNow(date)));
  onClick('#weigh-in', () => openWeighIn(date));
  onClick('#open-values', () => openValues(date));
  bindDayExtras(date);
  onClick('[data-finish]', ({ dataset }) => {
    toggleMeal(date, dataset.finish);
    render();
  });
  onClick('#open-settings', openSettings);
  onClick('#hide-install-hint', () => {
    state.settings.hideInstallHint = true;
    save();
    render();
  });
  onClick('#backup-now', async () => {
    await exportBackup();
    render();
  });
  onClick('#backup-later', () => {
    snoozeBackup();
    render();
  });
}

function openList(monday) {
  showShoppingWeek(monday);
  openTab('shopping');
}

export const homeView = { render: renderHome };
