/** Gli ingredienti di un pasto, con le quantità da pesare. */
import { dietName, getFood, weightText } from '../domain/foods.js';
import { mealDetail, pieceWeight } from '../domain/meal-text.js';
import { formatNumber } from '../utils/numbers.js';
import { capitalize, escapeHtml } from '../utils/text.js';

/** La quantità da pesare e, accanto, il nome: "200 g · Petto di pollo". */
export function ingredientParts(item) {
  const food = getFood(item.food);
  const how = item.how ? ` ${item.how}` : '';
  if (item.amount == null) return { amount: '', name: `${dietName(food)}${how} a piacere` };
  if (food.unit !== 'pz') {
    return { amount: weightText(item.amount, food.unit), name: dietName(food) + how };
  }
  const grams = pieceWeight(item);
  return {
    amount: formatNumber(item.amount),
    name: `${item.amount === 1 ? food.one : food.many}${how}${grams ? ` (${formatNumber(grams)} g)` : ''}`,
  };
}

export const ingredientsHtml = (meal) =>
  meal.items.length
    ? `<ul class="ingredients">${meal.items
        .map(ingredientParts)
        .map(
          ({ amount, name }) =>
            `<li><b class="numeric">${amount}</b><span>${escapeHtml(capitalize(name))}</span></li>`,
        )
        .join('')}</ul>`
    : mealDetail(meal)
      ? `<p class="meal-detail">${escapeHtml(capitalize(mealDetail(meal)))}</p>`
      : '';
