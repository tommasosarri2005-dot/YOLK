/** Tiene acceso lo schermo mentre si cucina. */
let lock = null;
let isWanted = false;

async function requestLock() {
  const isVisible = document.visibilityState === 'visible';
  if (!isWanted || lock || !isVisible || !('wakeLock' in navigator)) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => {
      lock = null;
    });
  } catch {
    // Succede con la batteria scarica: lo schermo si spegnerà come al solito.
  }
}

export function keepScreenOn() {
  isWanted = true;
  requestLock();
}

export function letScreenSleep() {
  isWanted = false;
  lock?.release().catch(() => {});
  lock = null;
}

/** Il sistema toglie il blocco quando l'app va in secondo piano: al ritorno va richiesto. */
document.addEventListener('visibilitychange', requestLock);
