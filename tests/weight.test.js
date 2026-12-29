import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { loadDiet, resetState, setNow } from './setup.js';

const store = await import('../js/state.js');
const weight = await import('../js/domain/weight.js');
const leftovers = await import('../js/domain/leftovers.js');
const meals = await import('../js/domain/meals.js');
const shopping = await import('../js/domain/shopping.js');
const { leftoverText } = await import('../js/views/shopping-text.js');
const { upcomingReminders } = await import('../js/domain/reminders.js');
const { addDays } = await import('../js/utils/dates.js');

const MONDAY = '2027-01-04';
const NEXT = '2027-01-11';
const DIET = `Prova
dal 04/01/2027 al 31/01/2027

LUNEDÌ
Colazione: 170 g yogurt greco
Pranzo: 200 g petto di pollo + 10 g olio
Cena: 250 g merluzzo

MERCOLEDÌ
Pranzo: 200 g petto di pollo`;

const row = (id) => shopping.shoppingList(NEXT).find(({ food }) => food.id === id);
const skip = (date, slot) => meals.changeMeal(date, slot, meals.SKIPPED_MEAL);

beforeEach(() => {
  resetState();
  setNow('2027-01-05T07:30');
});

/* ---------- Pesate ---------- */

test('una pesata al giorno: riscriverla la sostituisce, cambiare giorno la sposta', () => {
  weight.saveWeighIn('2027-01-04', 78.04);
  weight.saveWeighIn('2027-01-04', 78.26);
  assert.deepEqual(weight.weighIns(), [{ date: '2027-01-04', kg: 78.3 }]);
  weight.saveWeighIn('2027-01-05', 78.3, '2027-01-04');
  assert.deepEqual(weight.weighIns(), [{ date: '2027-01-05', kg: 78.3 }]);
});

test('la chiede al mattino, solo prima di colazione e a chi si è già pesato', () => {
  loadDiet(DIET);
  assert.equal(weight.needsWeighIn(), false);
  weight.saveWeighIn('2027-01-03', 78);
  setNow('2027-01-04T07:30');
  assert.equal(weight.needsWeighIn(), true);
  meals.toggleMeal(MONDAY, 'breakfast');
  assert.equal(weight.needsWeighIn(), false);
  meals.toggleMeal(MONDAY, 'breakfast');
  setNow('2027-01-04T12:30');
  assert.equal(weight.needsWeighIn(), false);
  setNow('2027-01-05T01:30');
  assert.equal(weight.needsWeighIn(), false);
  setNow('2027-01-04T08:00');
  weight.saveWeighIn(MONDAY, 77.9);
  assert.equal(weight.needsWeighIn(), false);
});

test('la media di 7 giorni e il confronto con i 7 prima', () => {
  for (let day = 0; day < 14; day++) {
    weight.saveWeighIn(addDays('2027-01-04', day), day < 7 ? 80 : 79.5);
  }
  setNow('2027-01-17T09:00');
  const { kg, count, change } = weight.currentAverage();
  assert.deepEqual([kg, count, change], [79.5, 7, -0.5]);
  const [latest, first] = weight.weeklyAverages();
  assert.deepEqual(latest, { monday: NEXT, kg: 79.5, count: 7, change: -0.5 });
  assert.equal(first.change, null);
});

test('un numero che stona con quelli vicini va confermato', () => {
  weight.saveWeighIn('2027-01-04', 78);
  assert.equal(weight.surprisingChange('2027-01-05', 87)?.kg, 78);
  assert.equal(weight.surprisingChange('2027-01-05', 77), null);
  assert.equal(weight.surprisingChange('2027-03-05', 87), null);
});

test('il cambiamento durante la dieta e il ritmo a settimana', () => {
  loadDiet(DIET);
  assert.equal(weight.dietChange(), null);
  weight.saveWeighIn(MONDAY, 80);
  weight.saveWeighIn('2027-01-07', 79.8);
  assert.equal(weight.dietChange(), null);
  weight.saveWeighIn('2027-01-25', 78.5);
  const { change, pace, isTooFast } = weight.dietChange();
  assert.deepEqual([change, pace, isTooFast], [-1.5, -0.5, false]);
  weight.saveWeighIn('2027-01-25', 76);
  assert.equal(weight.dietChange().isTooFast, true);
});

test('pesate e impostazioni rovinate si scartano', () => {
  store.replaceState({ ...store.state, weights: { '2027-01-01': 'x', '2027-01-02': 80 } });
  assert.deepEqual(store.state.weights, { '2027-01-02': 80 });
});

test('il promemoria della pesata arriva prima di colazione', () => {
  loadDiet(DIET);
  const reminders = upcomingReminders(['weight']);
  assert.equal(reminders.length, 27);
  assert.equal(reminders[0].hour, 7.75);
});

/* ---------- Avanzi ---------- */

test('dice da quale pasto saltato avanza qualcosa, solo se cambia la spesa', () => {
  setNow('2027-01-03T10:00');
  loadDiet(DIET);
  shopping.buyEverything(MONDAY);
  assert.equal(leftoverText(row('chicken')), '');
  setNow('2027-01-04T21:00');
  skip(MONDAY, 'lunch');
  assert.equal(leftoverText(row('chicken')), 'avanza dal pranzo di lunedì');
  assert.equal(leftoverText(row('oliveOil')), '');
  meals.changeMeal('2027-01-06', 'lunch', meals.OUT_MEAL);
  assert.equal(leftoverText(row('chicken')), 'avanza da 2 pasti non mangiati');
});

test('prima della spesa chiede dei pasti senza spunta e sistema i conti', () => {
  setNow('2027-01-03T10:00');
  loadDiet(DIET);
  shopping.buyEverything(MONDAY);
  const toBuy = row('chicken').purchase.gross;
  setNow('2027-01-07T10:00');
  assert.equal(leftovers.forgottenMeals(NEXT).length, 0);
  setNow('2027-01-10T09:00');
  meals.toggleMeal(MONDAY, 'breakfast');
  const forgotten = leftovers.forgottenMeals(NEXT);
  assert.deepEqual(
    forgotten.map(({ date, slot }) => `${date} ${slot}`),
    ['2027-01-04 lunch', '2027-01-04 dinner', '2027-01-06 lunch'],
  );
  leftovers.settleMeals(forgotten.map((meal, index) => ({ ...meal, isEaten: index !== 2 })));
  assert.equal(leftovers.forgottenMeals(NEXT).length, 0);
  assert.ok((row('chicken').purchase?.gross ?? 0) < toBuy);
  assert.equal(leftoverText(row('chicken')), 'avanza dal pranzo di mercoledì');
});
