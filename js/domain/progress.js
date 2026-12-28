/** Come sta andando: giorni completati, serie di giorni, pasti più saltati. */
import { SLOTS } from '../data/slots.js';
import { state } from '../state.js';
import { addDays, today, WEEKDAYS, weekdayIndex } from '../utils/dates.js';
import { average, sum } from '../utils/numbers.js';
import { dietDates, isInDiet, pauseOf } from './calendar.js';
import { dayProgress, isDayComplete, isMealDone, mealsOf, templateDay } from './meals.js';

export const completeDays = () => dietDates().filter(isDayComplete).length;

/** Il giorno di dieta prima di `date`, saltando le pause; `null` se non ce ne sono. */
function previousDietDay(date) {
  let day = addDays(date, -1);
  while (pauseOf(day)) day = addDays(day, -1);
  return isInDiet(day) ? day : null;
}

/** Giorni completi di fila fino a oggi, o fino alla fine; oggi conta solo se è già completo. */
export function streak(date = today()) {
  let day = date > state.diet.end ? state.diet.end : date;
  if (!isInDiet(day) || (day === date && !isDayComplete(date))) day = previousDietDay(day);
  let count = 0;
  while (day && isDayComplete(day)) {
    count++;
    day = previousDietDay(day);
  }
  return count;
}

export function bestStreak() {
  let best = 0;
  let current = 0;
  for (const date of dietDates()) {
    current = isDayComplete(date) ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best;
}

const countDays = (days) => ({
  done: sum(days, ({ done }) => done),
  total: sum(days, ({ total }) => total),
});

/** Pasti spuntati in tutta la dieta. */
export const mealTotals = () => countDays(dietDates().map(dayProgress));

/** I giorni già passati, oggi compreso solo se finito: su questi si fanno le statistiche. */
const pastDates = () =>
  dietDates().filter((date) => date < today() || (date === today() && isDayComplete(date)));

export const pastTotals = () => countDays(pastDates().map(dayProgress));

/** Quante volte è stato rispettato ogni pasto della giornata. */
export function progressBySlot() {
  const dates = pastDates();
  return SLOTS.map(({ id, name }) => {
    const planned = dates.filter((date) => mealsOf(date).some(({ slot }) => slot === id));
    return {
      name,
      done: planned.filter((date) => isMealDone(date, id)).length,
      total: planned.length,
    };
  }).filter(({ total }) => total > 0);
}

/** Quanto si rispetta la dieta in ogni giorno della settimana. */
export function progressByWeekday() {
  const dates = pastDates();
  return WEEKDAYS.map((name, index) => ({
    name,
    ...countDays(dates.filter((date) => weekdayIndex(date) === index).map(dayProgress)),
  })).filter(({ total }) => total > 0);
}

/** Media di fame o energia nei giorni in cui è stata scritta. */
export function feelingAverages(id) {
  const written = dietDates().filter((date) => state.diary[date]?.[id]);
  const averageOf = (dates) => average(dates.map((date) => state.diary[date][id]));
  return { count: written.length, average: averageOf(written) };
}

export function averageGlasses() {
  const counts = dietDates()
    .filter((date) => state.water[date])
    .map((date) => state.water[date]);
  return average(counts);
}

const isTraining = (training) => Boolean(training) && !/riposo/i.test(training);

export const trainingCount = () =>
  dietDates().filter((date) => isTraining(templateDay(date).training)).length;
