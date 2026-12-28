/** Quanto costa la spesa, con i prezzi scritti dall'utente. */
import { save, state } from '../state.js';
import { sum, tidy } from '../utils/numbers.js';
import { setEntry } from '../utils/objects.js';
import { dietWeeks } from './calendar.js';

/** Il prezzo si scrive come sullo scaffale: a confezione, a pezzo oppure al chilo. */
export function priceUnit(food) {
  const [pack] = food.packs || [];
  if (pack) {
    return { amount: pack.amount, label: `${pack.one}${pack.size ? ` da ${pack.size}` : ''}` };
  }
  if (food.unit === 'pz') return { amount: 1, label: food.one || 'pezzo' };
  return { amount: 1000, label: food.unit === 'ml' ? 'litro' : 'chilo' };
}

export const priceOf = (foodId) => state.prices[foodId] || null;

/** `value` in euro per l'unità di `priceUnit`; `null` toglie il prezzo. */
export function setPrice(food, value) {
  setEntry(state.prices, food.id, value > 0 ? { value, amount: priceUnit(food).amount } : null);
  save();
}

/** Costo di un acquisto; `null` se il prezzo non si sa. */
export function purchaseCost(food, gross) {
  const price = priceOf(food.id);
  return price ? tidy((price.value / price.amount) * gross) : null;
}

/** @returns {{spent: number, toSpend: number, unknown: number}} per una settimana */
export function weekCost(rows) {
  const costs = rows
    .filter(({ purchase }) => purchase)
    .map(({ food, purchase }) => purchaseCost(food, purchase.gross));
  const bought = rows.filter((row) => row.bought && row.cost != null);
  const unpriced = rows.filter((row) => row.bought && row.cost == null).length;
  return {
    spent: tidy(sum(bought, ({ cost }) => cost)),
    toSpend: tidy(sum(costs, (cost) => cost || 0)),
    unknown: costs.filter((cost) => cost == null).length + unpriced,
  };
}

/** Speso in ogni settimana, solo quello di cui si conosce il prezzo. */
export const spendingByWeek = () =>
  dietWeeks().map((monday) => ({
    monday,
    spent: tidy(sum(Object.values(state.bought[monday] || {}), ({ cost }) => cost || 0)),
  }));
