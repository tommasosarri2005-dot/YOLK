import { APP_DATE, APP_VERSION } from '../config.js';
import { GROUP_MARK } from '../data/group.js';
import { CANCELLED, SHARED, shareFile } from '../device/share-file.js';
import { COPIED, copyText } from '../device/share-text.js';
import { createBackup, eraseEverything, markBackupDone, restoreBackup } from '../domain/backup.js';
import { save, state } from '../state.js';
import { disconnect, forgetAgreement } from '../stormo/weight-link.js';
import { $, onClick } from '../ui/dom.js';
import { selectHtml, switchHtml } from '../ui/form.js';
import { openTab, render } from '../ui/router.js';
import { askSheet, closeSheet, openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { fullDate, toDateKey } from '../utils/dates.js';
import { openGuide } from './guide-sheet.js';
import { linkHtml } from './links.js';
import { openAisles, openTimes } from './preferences.js';

/** Valori come `Date.getDay()`: 0 = domenica. */
const SHOP_DAYS = [
  [5, 'Venerdì, per la settimana dopo'],
  [6, 'Sabato, per la settimana dopo'],
  [0, 'Domenica, per la settimana dopo'],
  [1, 'Lunedì, per la stessa settimana'],
];

export function openSettings() {
  openSheet(`
    <h3>Impostazioni</h3>
    <div class="sheet-subtitle">I dati restano su questo telefono.</div>
    ${selectHtml({ id: 'shop-day', label: 'Quando fai la spesa', options: SHOP_DAYS, active: state.settings.shopDay })}
    <div class="list">
      ${linkHtml('open-times', 'Orari dei pasti e degli avvisi')}
      ${linkHtml('open-aisles', 'Ordine dei reparti')}
      ${linkHtml('open-guide', 'Come funziona')}
    </div>
    ${switchHtml('water-switch', 'Conta i bicchieri d’acqua', state.settings.countsWater)}
    ${switchHtml('weight-switch', 'Ricordami la pesata al mattino', state.settings.asksWeight)}
    <div class="section-title">Backup</div>
    <button class="button" id="backup-export">Esporta backup</button>
    <button class="button" id="backup-import">Importa backup</button>
    <input type="file" id="backup-file" accept=".json,application/json" hidden>
    <div class="section-title">Zona pericolosa</div>
    <button class="button is-danger" id="erase-all">Cancella tutti i dati</button>
    <div class="app-version">YOLK versione <b class="numeric">${APP_VERSION}</b> · ${fullDate(APP_DATE)}<br>${GROUP_MARK}</div>`);

  $('#shop-day').onchange = (event) => {
    state.settings.shopDay = Number(event.target.value);
    save();
    render();
  };
  onClick('#open-times', openTimes);
  onClick('#open-aisles', openAisles);
  onClick('#open-guide', openGuide);
  onClick('#water-switch', (element) => toggleSetting('countsWater', element));
  onClick('#weight-switch', (element) => toggleSetting('asksWeight', element));
  onClick('#backup-export', exportBackup);
  onClick('#backup-import', () => $('#backup-file').click());
  $('#backup-file').onchange = (event) => importBackup(event.target.files[0]);
  onClick('#erase-all', askToErase);
}

function toggleSetting(key, element) {
  state.settings[key] = !state.settings[key];
  save();
  element.classList.toggle('is-active', state.settings[key]);
  element.setAttribute('aria-checked', state.settings[key]);
  render();
}

export async function exportBackup() {
  const now = Date.now();
  const data = createBackup(now);
  const file = new Blob([data], { type: 'application/json' });
  const result = await shareFile(file, `YOLK-backup-${toDateKey(now)}.json`);
  if (result === CANCELLED) {
    toast('Backup annullato');
    return;
  }
  const isSaved = result === SHARED || (await copyText(data)) === COPIED;
  if (isSaved) markBackupDone(now);
  if (result !== SHARED) {
    toast(isSaved ? 'Backup copiato negli appunti' : 'Esportazione non riuscita');
  }
}

async function importBackup(file) {
  if (!file) return;
  try {
    restoreBackup(await file.text(), () => openTab('home'));
    forgetAgreement();
    closeSheet();
    toast('Backup importato');
  } catch {
    render();
    toast('File non valido: non ho cambiato niente');
  }
}

function askToErase() {
  askSheet({
    title: 'Cancellare tutto?',
    text: 'Dieta, pasti spuntati, spesa, pesate e alimenti aggiunti verranno eliminati. Fai prima un backup.',
    actions: [
      {
        label: 'Cancella tutto',
        style: 'is-danger',
        onClick: () => {
          // Prima si scollega: cancellare qui non deve cancellare le pesate di IRON.
          disconnect();
          eraseEverything();
          closeSheet();
          openTab('home');
          toast('Dati cancellati');
        },
      },
      { label: 'Annulla' },
    ],
  });
}
