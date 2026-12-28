/** Dalle quantità della dieta a quello che si compra davvero: confezioni, pesi lordi, pezzi. */
import { roundUpTo, sum, tidy } from '../utils/numbers.js';
import { capitalize } from '../utils/text.js';
import { weightText } from './foods.js';

const LOOSE_STEP = 50;
/** Con meno di così si arrotonda più fine: 70 g di prosciutto non diventano 100. */
const SMALL_AMOUNT = 100;
const SMALL_STEP = 10;

/** Il peso pulito che si ricava da quello comprato, e viceversa. */
export const toNet = (food, gross) => tidy(gross * (food.yield || 1));
const toGross = (food, net) => net / (food.yield || 1);

/**
 * Le confezioni che coprono la quantità con il minore avanzo possibile; a pari avanzo, il minor
 * numero di confezioni. Con 340 g di yogurt sceglie due vasetti da 170, non uno da 500.
 * @returns {Array<{pack: object, count: number}>}
 */
export function choosePacks(packs, amount) {
  const [first, second] = packs;
  const needed = (pack, missing) => Math.max(0, Math.ceil(tidy(missing) / pack.amount));
  if (!second) return [{ pack: first, count: needed(first, amount) }];
  let best = null;
  for (let count = needed(first, amount); count >= 0; count--) {
    const others = needed(second, amount - count * first.amount);
    const total = count * first.amount + others * second.amount;
    const size = count + others;
    if (!best || total < best.total || (total === best.total && size < best.size)) {
      best = { total, size, counts: [count, others] };
    }
  }
  return [first, second]
    .map((pack, index) => ({ pack, count: best.counts[index] }))
    .filter(({ count }) => count > 0);
}

/**
 * Cosa comprare per avere `net` (già pulito) di un alimento.
 * @returns {{net: number, gross: number, packs: Array}} `net` è quanto se ne ricava
 */
export function planPurchase(food, net) {
  const gross = toGross(food, net);
  if (food.packs?.length) {
    const packs = choosePacks(food.packs, gross);
    const total = sum(packs, ({ pack, count }) => pack.amount * count);
    return { net: toNet(food, total), gross: total, packs };
  }
  const step = food.unit === 'pz' ? 1 : gross < SMALL_AMOUNT ? SMALL_STEP : LOOSE_STEP;
  const total = roundUpTo(gross, step);
  // Il po' in più dovuto all'arrotondamento non si conta come scorta.
  return { net, gross: total, packs: [] };
}

/** "2 confezioni da 500 g", "1 bottiglia da 750 ml", "3 scatolette da 80 g" */
function packText({ pack, count }) {
  const name = count === 1 ? pack.one : pack.many;
  return `${count} ${name}${pack.size ? ` da ${pack.size}` : ''}`;
}

const looseText = (food, gross) =>
  food.unit === 'pz' ? `${gross}` : `${food.yield ? 'circa ' : ''}${weightText(gross, food.unit)}`;

/** Quanto comprare, per esteso: "1 confezione da 500 g". */
export const purchaseText = (food, { gross, packs }) =>
  packs.length ? capitalize(packs.map(packText).join(' + ')) : looseText(food, gross);

/** Quanto comprare, da leggere al volo: "1 × 500 g". */
export const purchaseShort = (food, { gross, packs }) =>
  packs.length
    ? packs
        .map(({ pack, count }) => `${count} × ${(pack.size || pack.one).replace('circa ', '')}`)
        .join(' + ')
    : looseText(food, gross);
