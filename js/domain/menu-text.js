/** Il menu di un giorno o di una settimana come testo, da mandare a chi cucina. */
import { slotName } from '../data/slots.js';
import { longDate } from '../utils/dates.js';
import { capitalize } from '../utils/text.js';
import { mealToText } from './meal-text.js';
import { mealsOf, templateDay } from './meals.js';

function dayText(date) {
  const { training } = templateDay(date);
  const title = `${longDate(date).toUpperCase()}${training ? ` (${training})` : ''}`;
  const meals = mealsOf(date).map(
    ({ slot, meal }) => `${slotName(slot)}: ${capitalize(mealToText(meal))}`,
  );
  return [title, ...(meals.length ? meals : ['Nessun pasto'])].join('\n');
}

export const menuText = (dates) => [...dates.map(dayText), 'I pesi sono a crudo.'].join('\n\n');
