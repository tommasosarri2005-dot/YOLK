/** Le parole della lista della spesa: note sotto i prodotti e lista da mandare. */
import { AISLES } from '../data/foods.js';
import { slotOrigin } from '../data/slots.js';
import { storagePlan } from '../domain/kitchen.js';
import { countOrWeight, weightText } from '../domain/foods.js';
import { purchaseShort } from '../domain/packs.js';
import { extrasOf, isAtHome, isToBuy } from '../domain/shopping.js';
import { state } from '../state.js';
import { weekdayName } from '../utils/dates.js';
import { sum } from '../utils/numbers.js';
import { weekRangeText } from './week-nav.js';

/** "circa 550 g", "1 × 500 g"; vuoto per quello che è a piacere. */
export const quantityText = (row) => (row.purchase ? purchaseShort(row.food, row.purchase) : '');

/** Quante settimane dura quello che si compra, solo se più di una. */
function durationText({ lastsUntilEnd, lastsWeeks }) {
  if (lastsUntilEnd) return 'basta fino alla fine';
  return lastsWeeks > 1 ? `basta per ${lastsWeeks} settimane` : '';
}

const freezerText = (row) => {
  const [plan] = storagePlan([row]);
  if (!plan) return '';
  return `${weightText(
    sum(plan.freezer, ({ amount }) => amount),
    row.food.unit,
  )} da congelare`;
};

/** "avanza dal pranzo di lunedì"; vuoto se non dipende da un pasto non mangiato. */
export function leftoverText({ uneaten = [] }) {
  if (!uneaten.length) return '';
  if (uneaten.length > 1) return `avanza da ${uneaten.length} pasti non mangiati`;
  const [{ date, slot }] = uneaten;
  return `avanza ${slotOrigin(slot)} di ${weekdayName(date).toLowerCase()}`;
}

/** La riga piccola sotto il nome del prodotto. */
export function noteText(row) {
  if (row.bought && !row.uses.length) return 'non serve più in questa settimana';
  if (row.bought && row.missing > 0) return 'ne serve ancora: hai cambiato i pasti';
  const isPacked = row.purchase?.packs.length > 0;
  const leftover = leftoverText(row);
  const notes = [
    (isPacked || leftover) &&
      row.atHome > 0 &&
      `ne hai ancora ${countOrWeight(row.food, row.atHome)}`,
    leftover,
    durationText(row),
    freezerText(row),
    row.wasted > 0 && `ne avanza ${countOrWeight(row.food, row.wasted)}`,
  ].filter(Boolean);
  if (!notes.length && isPacked && row.need) {
    notes.push(`ne usi ${countOrWeight(row.food, row.need)}`);
  }
  return notes.join(' · ');
}

/** I reparti nell'ordine scelto nelle impostazioni; quelli non spostati restano in coda. */
export function sortedAisles() {
  const position = ({ id }) => {
    const index = state.settings.aisles.indexOf(id);
    return index < 0 ? AISLES.length : index;
  };
  return [...AISLES].sort((a, b) => position(a) - position(b));
}

/** I prodotti divisi per reparto. */
export const groupByAisle = (rows) =>
  sortedAisles()
    .map((aisle) => ({
      ...aisle,
      rows: rows
        .filter(({ food }) => food.aisle === aisle.id)
        .sort((a, b) => a.food.name.localeCompare(b.food.name, 'it')),
    }))
    .filter((aisle) => aisle.rows.length);

/** La lista come testo, solo con quello che manca. */
export function listAsText(monday, rows) {
  const groups = groupByAisle(rows.filter(isToBuy)).map(({ name, rows: items }) => {
    const lines = items.map(
      (row) => `- ${[row.food.name, quantityText(row)].filter(Boolean).join(': ')}`,
    );
    return [name.toUpperCase(), ...lines].join('\n');
  });
  const extras = extrasOf(monday)
    .filter(({ isDone }) => !isDone)
    .map(({ name }) => `- ${name}`);
  if (extras.length) groups.push(['ALTRE COSE', ...extras].join('\n'));
  return [`Spesa ${weekRangeText(monday)} (${state.diet.name})`, ...groups].join('\n\n');
}

export const atHomeRows = (rows) =>
  rows.filter(isAtHome).sort((a, b) => a.food.name.localeCompare(b.food.name, 'it'));
