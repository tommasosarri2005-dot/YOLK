/** Come funziona l'app, per le cose che non si vedono a colpo d'occhio. */
import { openSheet } from '../ui/sheet.js';

const TOPICS = [
  [
    'La spesa tiene il conto',
    'Spunta quello che compri: pasta, olio e miele non tornano in lista finché non sono finiti. In «Spesa, In casa» vedi cosa c’è e fino a quando basta.',
  ],
  [
    'Hai già qualcosa in casa',
    'Tocca il prodotto nella lista e scrivi quanto ce n’è: si compra solo quello che manca.',
  ],
  [
    'Al supermercato non c’è',
    'Tocca il prodotto, «Non l’ho trovato», e scegli il sostituto. Cambiano i pasti della settimana, con la quantità giusta.',
  ],
  [
    'Cambi programma',
    'Da un pasto puoi scambiarlo con un altro giorno, mangiare fuori, saltarlo o ripeterlo. Dalla Settimana si scambia una giornata intera, allenamento compreso.',
  ],
  [
    'Stai via o non stai bene',
    'In «Dieta, Pausa» fermi tutto per qualche giorno e, se vuoi, li recuperi alla fine.',
  ],
  [
    'I valori con «≈»',
    'Sono stime dell’app: compaiono quando la dieta non scrive le calorie o hai cambiato un pasto. I numeri della dieta restano com’erano.',
  ],
  [
    'Settimane diverse',
    'Se la dieta alterna più settimane, aggiungile da «Dieta» oppure scrivi SETTIMANA A e SETTIMANA B nel testo da caricare.',
  ],
  [
    'Il peso',
    'Pesati al mattino, prima di colazione. Il numero di un giorno balla per acqua e sale: guarda la media di 7 giorni.',
  ],
  [
    'Pasti saltati',
    'Segna «Lo salto» e quello che avanza accorcia la spesa dopo. Prima di farla, la lista chiede dei pasti rimasti senza spunta.',
  ],
  [
    'Dopo mezzanotte',
    'La giornata finisce alle 4: lo spuntino di mezzanotte resta nel giorno giusto.',
  ],
];

export function openGuide() {
  openSheet(`
    <h3>Come funziona</h3>
    <div class="sheet-subtitle">Quello che non si vede subito.</div>
    ${TOPICS.map(([title, text]) => `<p class="tip"><b>${title}</b>${text}</p>`).join('')}`);
}
