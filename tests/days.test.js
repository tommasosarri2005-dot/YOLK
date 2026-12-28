import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DIET } from './diet.js';
import { loadDiet, resetState, setNow } from './setup.js';

const store = await import('../js/state.js');
const calendar = await import('../js/domain/calendar.js');
const meals = await import('../js/domain/meals.js');
const kitchen = await import('../js/domain/kitchen.js');
const progress = await import('../js/domain/progress.js');
const { parseMeal } = await import('../js/domain/meal-text.js');
const { shoppingList } = await import('../js/domain/shopping.js');
const { createBackup, eraseEverything, restoreBackup } = await import('../js/domain/backup.js');
const { createCalendarFile, upcomingReminders } = await import('../js/domain/reminders.js');
const { dayValues } = await import('../js/domain/nutrition.js');
const { parseDiet } = await import('../js/domain/diet-text.js');
const { editDietDetails, restorePreviousDiet, useDiet } = await import('../js/domain/diets.js');
const dates = await import('../js/utils/dates.js');

const taskIds = (date) => kitchen.tasksOf(date).map(({ id }) => id);

beforeEach(() => {
  setNow('2027-01-11T12:00');
  loadDiet(DIET);
});

test('la giornata cambia alle 4 del mattino', () => {
  setNow('2027-01-12T00:30');
  assert.equal(dates.today(), '2027-01-11');
  setNow('2027-01-12T04:00');
  assert.equal(dates.today(), '2027-01-12');
});

test('la giornata cambia alle 4 anche nelle notti del cambio dell’ora', () => {
  const day = (time) => {
    setNow(time);
    return dates.today();
  };
  assert.equal(day('2027-03-28T03:30'), '2027-03-27');
  assert.equal(day('2027-03-28T04:30'), '2027-03-28');
  assert.equal(day('2027-10-31T03:30'), '2027-10-30');
  assert.equal(day('2027-01-01T00:30'), '2026-12-31');
});

test('settimane, giorni e fasi della dieta', () => {
  assert.deepEqual(calendar.dietWeeks(), ['2027-01-04', '2027-01-11', '2027-01-18']);
  assert.equal(calendar.weekDietDates('2027-01-04').length, 5);
  assert.equal(calendar.dietLength(), 18);
  assert.equal(calendar.dayNumber('2027-01-11'), 6);
  assert.deepEqual(
    ['2027-01-05', '2027-01-06', '2027-01-23', '2027-01-24'].map(calendar.dietPhase),
    ['before', 'during', 'during', 'after'],
  );
});

test('il cambio dell’ora non sposta le date', () => {
  assert.equal(dates.addDays('2027-03-27', 2), '2027-03-29');
  assert.equal(dates.daysBetween('2027-03-27', '2027-03-29'), 2);
  assert.equal(dates.mondayOf('2027-03-28'), '2027-03-22');
});

test('giorno della spesa: dalla domenica si vede la settimana dopo', () => {
  assert.equal(calendar.shoppingDate('2027-01-11'), '2027-01-10');
  assert.equal(calendar.shoppingWeek('2027-01-01'), '2027-01-04');
  assert.equal(calendar.shoppingWeek('2027-01-09'), '2027-01-04');
  assert.equal(calendar.shoppingWeek('2027-01-10'), '2027-01-11');
  assert.equal(calendar.shoppingWeek('2027-01-22'), '2027-01-18');
  store.state.settings.shopDay = 5;
  assert.equal(
    calendar.shoppingWeek('2027-01-09'),
    '2027-01-11',
    'sabato, dopo la spesa del venerdì',
  );
  for (const [day, date] of [
    [5, '2027-01-08'],
    [6, '2027-01-09'],
    [1, '2027-01-11'],
  ]) {
    store.state.settings.shopDay = day;
    assert.equal(calendar.shoppingDate('2027-01-11'), date);
  }
});

test('cambiare un pasto vale per un giorno e fa sparire i valori', () => {
  assert.equal(dayValues('2027-01-11').kcal, 1800);
  meals.changeMeal('2027-01-11', 'lunch', parseMeal('100 g riso'));
  assert.equal(dayValues('2027-01-11').isEstimate, true);
  assert.equal(dayValues('2027-01-18').kcal, 1800);
  meals.restoreMeal('2027-01-11', 'lunch');
  assert.equal(dayValues('2027-01-11').kcal, 1800);
  assert.deepEqual(store.state.changes, {});
});

test('scambiare due volte rimette tutto a posto', () => {
  meals.swapMeals('dinner', '2027-01-11', '2027-01-12');
  assert.equal(meals.mealOf('2027-01-12', 'dinner').items[0].food, 'cod');
  meals.swapMeals('dinner', '2027-01-12', '2027-01-11');
  assert.deepEqual(store.state.changes, {});
});

test('cambiare la dieta vale per tutte le settimane', () => {
  meals.editTemplateMeal({ week: 0, weekday: 0 }, 'lunch', parseMeal('100 g riso'));
  assert.equal(meals.mealOf('2027-01-18', 'lunch').items[0].food, 'basmati');
  assert.equal(dayValues('2027-01-18').isEstimate, true);
  meals.editTemplateMeal({ week: 0, weekday: 0 }, 'lunch', null);
  assert.equal(meals.mealOf('2027-01-18', 'lunch'), null);
});

test('il pasto di adesso segue l’orario e salta quelli fatti', () => {
  assert.equal(meals.currentSlot(), 'lunch');
  meals.toggleMeal('2027-01-11', 'lunch');
  assert.equal(meals.currentSlot(), 'snack');
  setNow('2027-01-12T00:10');
  assert.equal(meals.currentSlot(), 'night');
  meals.toggleDay('2027-01-11');
  assert.equal(meals.currentSlot(), null);
  assert.ok(meals.isDayComplete('2027-01-11'));
  meals.toggleDay('2027-01-11');
  assert.deepEqual(store.state.done, {});
});

test('giorni di fila: oggi conta solo se è completo', () => {
  meals.toggleDay('2027-01-09');
  meals.toggleDay('2027-01-10');
  assert.equal(progress.streak(), 2);
  meals.toggleDay('2027-01-11');
  assert.equal(progress.streak(), 3);
  assert.equal(progress.completeDays(), 3);
  meals.toggleDay('2027-01-23');
  setNow('2027-02-10T12:00');
  assert.equal(progress.streak(), 1, 'dopo la fine conta gli ultimi giorni');
});

test('cosa congelare: quello che si usa oltre i giorni di frigo', () => {
  const plan = kitchen.storagePlan(shoppingList('2027-01-11'));
  const chicken = plan.find(({ food }) => food.id === 'chicken');
  // Spesa domenica 10: fresco lunedì, in freezer per mercoledì, giovedì e domenica.
  assert.equal(chicken.fridge, 200);
  assert.deepEqual(
    chicken.freezer.map(({ date }) => date),
    ['2027-01-13', '2027-01-14', '2027-01-17'],
  );
  assert.ok(!plan.some(({ food }) => food.id === 'cod'), 'è già surgelato');
});

test('la sera prima: scongelare; il pane si tosta congelato', () => {
  const [thaw] = kitchen.tasksOf('2027-01-12').filter(({ id }) => id === 'thaw');
  assert.match(thaw.title, /200 g di petto di pollo/);
  assert.match(thaw.detail, /pranzo di domani/);
  const saturday = kitchen.tasksOf('2027-01-16').find(({ id }) => id === 'thaw');
  assert.doesNotMatch(saturday.title, /pane/);
});

test('uova da bollire per stanotte e per domani, insieme', () => {
  const eggs = kitchen.tasksOf('2027-01-11').find(({ id }) => id === 'eggs');
  assert.match(eggs.title, /4 uova/);
  assert.deepEqual(taskIds('2027-01-11'), ['eggs', 'night']);
  assert.ok(taskIds('2027-01-10').includes('shop'));
  assert.ok(taskIds('2027-01-10').includes('thaw'), 'il merluzzo del lunedì');
  assert.ok(taskIds('2027-01-10').includes('store'), 'il pollo da congelare');
  assert.deepEqual(taskIds('2027-01-23'), [], 'l’ultimo giorno non prepara il giorno dopo');
});

test('il calendario ha un evento per ogni cosa da preparare, con righe corte', () => {
  const reminders = upcomingReminders();
  const file = createCalendarFile(reminders);
  assert.equal(file.match(/BEGIN:VEVENT/g).length, reminders.length);
  assert.ok(reminders.every(({ date }) => date >= '2027-01-11'));
  assert.ok(
    file.split('\r\n').every((line) => Buffer.byteLength(line) <= 75),
    'righe oltre 75 byte',
  );
  assert.equal(new Set(file.match(/UID:.+/g)).size, reminders.length);
});

test('il backup si riprende uguale e un file sbagliato non cambia niente', () => {
  meals.toggleDay('2027-01-10');
  const backup = createBackup(Date.now());
  const before = structuredClone(store.state);
  resetState();
  restoreBackup(backup, () => {});
  assert.deepEqual({ ...store.state, settings: null }, { ...before, settings: null });
  assert.throws(() => restoreBackup('{"app":"IRON"}', () => {}));
  assert.throws(() => restoreBackup('ciao', () => {}));
  assert.equal(store.state.diet.name, 'Prova');
  eraseEverything();
  assert.equal(store.state.diet, null);
});

test('i dati rovinati si aggiustano da soli', () => {
  store.replaceState({ diet: { week: [] }, done: 'x', extras: {}, settings: null });
  assert.equal(store.state.diet, null);
  assert.deepEqual([store.state.done, store.state.extras], [{}, []]);
  assert.equal(store.state.settings.shopDay, 0);
});

test('cambiare dieta tiene la storia e si può annullare', () => {
  meals.toggleDay('2027-01-10');
  meals.changeMeal('2027-01-12', 'dinner', parseMeal('100 g riso'));
  useDiet(
    parseDiet('Nuova\ndal 12/01/2027 al 20/01/2027\n\nTutti i giorni\nPranzo: 90 g pasta').diet,
  );
  assert.deepEqual(store.state.changes, {});
  assert.ok(store.state.done['2027-01-10']);
  assert.equal(store.state.diet.name, 'Nuova');
  restorePreviousDiet();
  assert.equal(store.state.diet.name, 'Prova');
  assert.equal(store.state.previousDiet.name, 'Nuova');
});

test('una dieta non può finire prima di iniziare né durare più di un anno', () => {
  editDietDetails({ name: 'A', start: '2027-01-10', end: '2027-01-01' });
  assert.equal(store.state.diet.end, '2027-01-10');
  editDietDetails({ name: 'A', start: '2027-01-10', end: '2035-01-01' });
  assert.equal(calendar.dietLength(), 366);
});
