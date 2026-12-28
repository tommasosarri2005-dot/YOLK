/** Come sta andando: giorni completati, serie di giorni, medie della dieta. */
import { state } from '../state.js';
import { addDays, today, weekdayIndex } from '../utils/dates.js';
import { average, sum } from '../utils/numbers.js';
import { dietDates, dietWeeks, isInDiet, weekDietDates } from './calendar.js';
import { dayProgress, isDayComplete } from './meals.js';

export const completeDays = () => dietDates().filter(isDayComplete).length;

/** Giorni completi di fila fino a oggi, o fino alla fine; oggi conta solo se è già completo. */
export function streak(date = today()) {
  let day = date > state.diet.end ? state.diet.end : date;
  if (day === date && !isDayComplete(date)) day = addDays(date, -1);
  let count = 0;
  while (isInDiet(day) && isDayComplete(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

/** Pasti rispettati in ogni settimana, per il riepilogo. */
export const weeklyProgress = () =>
  dietWeeks().map((monday) => {
    const days = weekDietDates(monday).map(dayProgress);
    return { monday, done: sum(days, ({ done }) => done), total: sum(days, ({ total }) => total) };
  });

export const mealTotals = () => {
  const weeks = weeklyProgress();
  return { done: sum(weeks, ({ done }) => done), total: sum(weeks, ({ total }) => total) };
};

/** Medie sui soli giorni della dieta che hanno i valori, contando quante volte capitano. */
export function dietAverages() {
  const days = dietDates().map((date) => state.diet.week[weekdayIndex(date)]);
  const values = (key) => days.map((day) => day[key]).filter((value) => value != null);
  return { kcal: average(values('kcal')), protein: average(values('protein')) };
}

export const trainingCount = () =>
  dietDates().filter((date) => isTraining(state.diet.week[weekdayIndex(date)].training)).length;

const isTraining = (training) => Boolean(training) && !/riposo/i.test(training);
