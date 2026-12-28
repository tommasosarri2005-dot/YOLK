/** Tiene acceso lo schermo mentre si cucina. */
let lock = null;
let isWanted = false;

async function requestLock() {
  const isVisible = document.visibilityState === 'visible';
  if (!isWanted || lock || !isVisible || !('wakeLock' in navigator)) return;
  try {
    const granted = await navigator.wakeLock.request('screen');
    // Nel frattempo si può aver finito di cucinare, o averne già ottenuto un altro.
    if (!isWanted || lock) {
      await granted.release();
      return;
    }
    lock = granted;
    granted.addEventListener('release', () => {
      if (lock === granted) lock = null;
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
