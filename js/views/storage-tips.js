/** Quando torni a casa: cosa congelare e cosa non lasciare aperto troppo a lungo. */
import { ICONS } from '../data/icons.js';
import { foodText, weightText } from '../domain/foods.js';
import { longOpened, storagePlan } from '../domain/kitchen.js';
import { weekdayName } from '../utils/dates.js';
import { sum } from '../utils/numbers.js';
import { capitalize, escapeHtml, listText } from '../utils/text.js';

/** "2 porzioni da 200 g, da 250 g e 100 g": prima si contano quelle uguali. */
function portionsText(food, freezer) {
  const counts = new Map();
  for (const { amount } of freezer) counts.set(amount, (counts.get(amount) || 0) + 1);
  return listText(
    [...counts].map(([amount, count]) => {
      const size = weightText(amount, food.unit);
      return count === 1 ? `una da ${size}` : `${count} da ${size}`;
    }),
  );
}

function storageLineHtml({ food, fridge, freezer }) {
  const days = [...new Set(freezer.map(({ date }) => weekdayName(date).toLowerCase()))];
  const fresh = fridge
    ? `${capitalize(foodText(food, fridge))} ${food.aisle === 'bakery' ? 'fuori' : 'in frigo'}. `
    : '';
  const what = fridge
    ? 'Il resto in freezer'
    : `${capitalize(
        foodText(
          food,
          sum(freezer, ({ amount }) => amount),
        ),
      )} in freezer`;
  return `<li>${ICONS.snow}<span><b>${escapeHtml(food.name)}</b>${escapeHtml(fresh)}${escapeHtml(what)}, porzioni: ${escapeHtml(portionsText(food, freezer))} (${listText(days)}).</span></li>`;
}

/** Le confezioni che restano aperte troppo a lungo, tutte in un consiglio solo. */
function openedLineHtml(rows) {
  if (!rows.length) return '';
  const spans = rows.map(({ food, uses }) => {
    const [first, last] = [uses[0], uses.at(-1)].map(({ date }) => weekdayName(date).toLowerCase());
    return `${food.name} da ${first} a ${last}`;
  });
  const days = [...new Set(rows.map(({ food }) => food.opened))].sort((a, b) => a - b);
  return `<li>${ICONS.drop}<span><b>Confezioni aperte</b>${escapeHtml(listText(spans))}: una volta aperti durano circa ${days.join('-')} giorni, guarda l’etichetta. Se ci sono, prendi confezioni più piccole.</span></li>`;
}

export function storageHtml(rows) {
  const lines = storagePlan(rows).map(storageLineHtml).join('') + openedLineHtml(longOpened(rows));
  if (!lines) return '';
  return `
    <div class="section-title">Quando torni a casa</div>
    <ul class="card tips">${lines}</ul>`;
}
