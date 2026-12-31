/** Punto di partenza: collega le schermate e disegna. */
import { registerServiceWorker } from './device/service-worker.js';
import { LINK_KEY, MINUTE_MS } from './config.js';
import { runningCooking } from './domain/cooking.js';
import { currentSlot } from './domain/meals.js';
import { onSave, onSaveError, save, state } from './state.js';
import { showLinkStatus } from './stormo/link-sheet.js';
import { noticeWeights, startWeightLink } from './stormo/weight-link.js';
import { today } from './utils/dates.js';
import { playIntro } from './ui/intro.js';
import { registerViews, render } from './ui/router.js';
import { isSheetOpen } from './ui/sheet.js';
import { toast } from './ui/toast.js';
import { watchViewport } from './ui/viewport.js';
import { followCooking } from './views/cook-sheet.js';
import { dietView } from './views/diet.js';
import { homeView } from './views/home.js';
import { shoppingView } from './views/shopping.js';
import { weekView } from './views/week.js';
import { weightView } from './views/weight.js';

const isTyping = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
const isBusy = () => isSheetOpen() || isTyping();

/** Il pasto di adesso cambia con l'ora e il giorno alle 4, anche se l'app resta aperta. */
function followClock() {
  const readMoment = () => `${today()} ${state.diet ? currentSlot() : ''}`;
  let shown = readMoment();
  const refresh = () => {
    if (document.hidden || isBusy()) return;
    const moment = readMoment();
    if (moment !== shown) render();
    shown = moment;
  };
  document.addEventListener('visibilitychange', refresh);
  setInterval(refresh, MINUTE_MS);
}

const RENDER_RETRY_MS = 1000;

/** I dati arrivati da IRON si mostrano appena chi usa l'app ha finito di scrivere. */
function renderWhenFree() {
  if (isBusy()) setTimeout(renderWhenFree, RENDER_RETRY_MS);
  else render();
}

/** Il peso è lo stesso in IRON e in YOLK. */
function linkWeight() {
  onSave(noticeWeights);
  startWeightLink({
    storageKey: LINK_KEY,
    read: () => ({ days: state.weights, goal: state.settings.weightGoal || null }),
    write({ days, goal }) {
      state.weights = days;
      if (goal) state.settings.weightGoal = goal;
      save();
      renderWhenFree();
    },
    onStatus: showLinkStatus,
  });
}

/** Chiede al browser di non cancellare i dati quando gli serve spazio. */
function protectStorage() {
  navigator.storage?.persist?.().catch(() => {});
}

watchViewport();
const introEnd = playIntro();
onSaveError(() => setTimeout(() => toast('Memoria piena: esporta un backup'), 50));
save();
protectStorage();
registerViews({
  home: homeView,
  week: weekView,
  shopping: shoppingView,
  weight: weightView,
  diet: dietView,
});
render();
followClock();
followCooking();
linkWeight();
registerServiceWorker(() => !isBusy() && !runningCooking(), introEnd);
