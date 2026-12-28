/** La prima schermata: cosa si mangia adesso e cosa c'è da preparare. */
import { ICONS } from '../data/icons.js';
import { slotName } from '../data/slots.js';
import { isBackupDue, snoozeBackup } from '../domain/backup.js';
import { dayNumber, dietLength, dietPhase, dietWeeks, shoppingDate } from '../domain/calendar.js';
import { mealTitle } from '../domain/meal-text.js';
import { currentSlot, dayInfo, mealOf, mealsOf, toggleMeal } from '../domain/meals.js';
import { completeDays, mealTotals, streak } from '../domain/progress.js';
import { save, state } from '../state.js';
import { onClick } from '../ui/dom.js';
import { openTab, render, showPage } from '../ui/router.js';
import { isInstalled } from '../ui/viewport.js';
import { addDays, daysBetween, inDaysText, longDate, today } from '../utils/dates.js';
import { capitalize, countText, escapeHtml } from '../utils/text.js';
import { mainHeaderHtml } from './header.js';
import { openImport } from './import-diet.js';
import { ingredientsHtml } from './ingredients.js';
import { bindMeals, dayEggHtml, mealListHtml, valuesText } from './meal-list.js';
import { exportBackup, openSettings } from './settings.js';
import { showShoppingWeek } from './shopping.js';
import { bindTasks, tasksHtml } from './task-list.js';
import { welcomeHtml, bindWelcome } from './welcome.js';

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
  if (!slot) {
    const hasMeals = mealsOf(date).length > 0;
    return featuredHtml({
      kicker: `Giorno ${dayNumber(date)} di ${dietLength()}`,
      title: hasMeals ? 'Giornata completa' : 'Oggi nessun pasto',
      body: hasMeals ? `<p>${streakText()}</p>` : '',
      egg,
    });
  }
  const meal = mealOf(date, slot);
  const label = meal.label ? `, ${meal.label.toLowerCase()}` : '';
  return featuredHtml({
    kicker: escapeHtml(`Adesso · ${slotName(slot).toLowerCase()}${label}`),
    title: escapeHtml(mealTitle(meal)),
    body: ingredientsHtml(meal),
    action: actionHtml(`data-finish="${slot}"`, 'Fatto', ICONS.check),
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

/* ---------- Le fasi ---------- */

function dayLineHtml(date) {
  const info = dayInfo(date);
  const parts = [`Giorno ${dayNumber(date)} di ${dietLength()}`, escapeHtml(info.training)];
  return `<p class="day-line">${[...parts, valuesText(info)].filter(Boolean).join(' · ')}</p>`;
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
    ${tasksHtml(date)}
    <div class="section-title">La giornata</div>
    ${mealListHtml(date)}
    ${dayLineHtml(date)}
    ${currentSlot(date) ? '' : tomorrowHtml(date)}`,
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
    ${phase === 'none' ? welcomeHtml() : PHASES[phase](date)}`);

  bindMeals();
  bindTasks(openList);
  bindWelcome();
  onClick('[data-list]', ({ dataset }) => openList(dataset.list));
  onClick('[data-new-diet]', openImport);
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
