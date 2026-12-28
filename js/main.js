/** Punto di partenza: collega le schermate e disegna. */
import { registerServiceWorker } from './device/service-worker.js';
import { MINUTE_MS } from './config.js';
import { runningCooking } from './domain/cooking.js';
import { currentSlot } from './domain/meals.js';
import { onSaveError, save, state } from './state.js';
import { today } from './utils/dates.js';
import { registerViews, render } from './ui/router.js';
import { isSheetOpen } from './ui/sheet.js';
import { toast } from './ui/toast.js';
import { watchViewport } from './ui/viewport.js';
import { followCooking } from './views/cook-sheet.js';
import { dietView } from './views/diet.js';
import { homeView } from './views/home.js';
import { shoppingView } from './views/shopping.js';
import { weekView } from './views/week.js';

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

/** Chiede al browser di non cancellare i dati quando gli serve spazio. */
function protectStorage() {
  navigator.storage?.persist?.().catch(() => {});
}

watchViewport();
onSaveError(() => setTimeout(() => toast('Memoria piena: esporta un backup'), 50));
save();
protectStorage();
registerViews({ home: homeView, week: weekView, shopping: shoppingView, diet: dietView });
render();
followClock();
followCooking();
registerServiceWorker(() => !isBusy() && !runningCooking());
