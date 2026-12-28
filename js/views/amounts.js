/** Come si scrivono i valori nutrizionali. */
import { slotName } from '../data/slots.js';
import { eatenOn } from '../domain/diary.js';
import { mealsOf } from '../domain/meals.js';
import { mealValues } from '../domain/nutrition.js';
import { formatInteger, formatNumber } from '../utils/numbers.js';
import { listText } from '../utils/text.js';

const rounded = (value) => formatInteger(value);

/** Quelli scritti nella dieta: "1.770 kcal · 138 g proteine", oppure niente. */
export const plannedValuesText = ({ kcal, protein }) =>
  [kcal && `${formatInteger(kcal)} kcal`, protein && `${formatNumber(protein)} g proteine`]
    .filter(Boolean)
    .join(' · ');

export const mealValuesText = ({ kcal, protein }) =>
  kcal >= 1 ? `≈ ${rounded(kcal)} kcal · ${rounded(protein)} g proteine` : '';

/** Quello che non si può contare: "pranzo e cena". */
function uncountedMeals(date) {
  const slots = mealsOf(date)
    .filter(({ meal }) => !mealValues(meal).isComplete)
    .map(({ slot }) => slotName(slot).toLowerCase());
  const hasUnknownExtras = eatenOn(date).some(({ meal }) => !mealValues(meal).isComplete);
  return listText([...slots, ...(hasUnknownExtras ? ['fuori programma'] : [])]);
}

/** I valori di un giorno; "≈" se sono una stima, e quali pasti restano fuori dal conto. */
export function dayValuesText(date, { kcal, protein, isEstimate, isComplete }) {
  if (!kcal) return '';
  const values = `${isEstimate ? '≈ ' : ''}${rounded(kcal)} kcal · ${rounded(protein)} g proteine`;
  const uncounted = isComplete ? '' : uncountedMeals(date);
  return uncounted ? `${values}, senza ${uncounted}` : values;
}

/** Differenza di calorie: "+30 kcal", "−20 kcal", "stesse kcal". */
export function kcalDifference(kcal) {
  if (kcal == null) return '';
  if (Math.abs(kcal) < 5) return 'stesse kcal';
  return `${kcal > 0 ? '+' : '−'}${Math.abs(kcal)} kcal`;
}
