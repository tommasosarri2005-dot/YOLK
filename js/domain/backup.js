/** Esportazione, importazione e cancellazione dei dati. */
import { APP_VERSION, DAY_MS } from '../config.js';
import { createEmptyState, replaceState, save, state } from '../state.js';
import { clone } from '../utils/objects.js';

const REMIND_AFTER_MS = 30 * DAY_MS;
const SNOOZE_MS = 7 * DAY_MS;

export function isBackupDue(now = Date.now()) {
  if (!Object.keys(state.done).length) return false;
  const { backupSnoozedAt, lastBackup, since } = state.settings;
  if (backupSnoozedAt && now - backupSnoozedAt < SNOOZE_MS) return false;
  return now - (lastBackup || since) > REMIND_AFTER_MS;
}

export function snoozeBackup() {
  state.settings.backupSnoozedAt = Date.now();
  save();
}

export function markBackupDone(time) {
  Object.assign(state.settings, { lastBackup: time, backupSnoozedAt: 0 });
  save();
}

export function createBackup(time) {
  const settings = { ...state.settings, lastBackup: time, backupSnoozedAt: 0 };
  return JSON.stringify({
    app: 'YOLK',
    version: APP_VERSION,
    at: new Date(time).toISOString(),
    ...state,
    settings,
  });
}

/**
 * Sostituisce i dati con quelli del backup, poi chiama `check` (di solito il ridisegno).
 * Se qualcosa va storto rimette tutto com'era e lancia l'errore.
 */
export function restoreBackup(text, check) {
  const previous = clone(state);
  try {
    const { app, version, at, ...data } = JSON.parse(text);
    if (app !== 'YOLK') throw new Error('Non è un backup di YOLK');
    replaceState(data);
    check();
    save();
  } catch (error) {
    replaceState(previous);
    save();
    throw error;
  }
}

/** Toglie tutto, anche la dieta: si riparte dalla schermata di benvenuto. */
export function eraseEverything() {
  replaceState(createEmptyState());
  save();
}
