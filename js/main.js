/** Punto di partenza: collega le schermate e disegna. */
import { registerServiceWorker } from './device/service-worker.js';
import { onSaveError, save } from './state.js';
import { registerViews, render } from './ui/router.js';
import { isSheetOpen } from './ui/sheet.js';
import { toast } from './ui/toast.js';
import { watchViewport } from './ui/viewport.js';
import { dietView } from './views/diet.js';
import { homeView } from './views/home.js';
import { shoppingView } from './views/shopping.js';
import { weekView } from './views/week.js';

const isTyping = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
const isBusy = () => isSheetOpen() || isTyping();

/** Riaprendo l'app cambiano il pasto di adesso e, dopo le 4, il giorno. */
function refreshOnReturn() {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isBusy()) render();
  });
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
refreshOnReturn();
registerServiceWorker(() => !isBusy());
