import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DIET } from './diet.js';
import { loadDiet, resetState, setNow } from './setup.js';

const store = await import('../js/state.js');
const calendar = await import('../js/domain/calendar.js');
const meals = await import('../js/domain/meals.js');
const nutrition = await import('../js/domain/nutrition.js');
const swaps = await import('../js/domain/swaps.js');
const shopping = await import('../js/domain/shopping.js');
const pantryModule = await import('../js/domain/pantry.js');
const prices = await import('../js/domain/prices.js');
const cooking = await import('../js/domain/cooking.js');
const diary = await import('../js/domain/diary.js');
const progress = await import('../js/domain/progress.js');
const diets = await import('../js/domain/diets.js');
const saved = await import('../js/domain/saved-meals.js');
const { getFood } = await import('../js/domain/foods.js');
const { parseMeal, resolveMeal } = await import('../js/domain/meal-text.js');
const { dietToText, parseDiet, resolveDiet } = await import('../js/domain/diet-text.js');
const { menuText } = await import('../js/domain/menu-text.js');
const { createCalendarFile, upcomingReminders } = await import('../js/domain/reminders.js');
const { FOODS } = await import('../js/data/foods.js');
const { NUTRITION, FAMILIES } = await import('../js/data/nutrition.js');
const { COOKING } = await import('../js/data/cooking.js');
const { hourText, parseHour } = await import('../js/utils/dates.js');

const MONDAY = '2027-01-11';
const row = (monday, id) => shopping.shoppingList(monday).find(({ food }) => food.id === id);
const inPantry = (id) => pantryModule.pantryRow(id)?.amount ?? 0;
const meal = (text) => resolveMeal(parseMeal(text));

beforeEach(() => {
  setNow('2027-01-11T12:00');
  loadDiet(DIET);
});

/* ---------- Catalogo ---------- */

test('ogni alimento ha i valori, e le tabelle non nominano alimenti che non esistono', () => {
  const ids = Object.keys(FOODS);
  assert.deepEqual(
    ids.filter((id) => !NUTRITION[id]),
    [],
  );
  const named = [
    ...Object.keys(NUTRITION),
    ...Object.keys(COOKING),
    ...Object.values(FAMILIES).flat(),
  ];
  assert.deepEqual(
    named.filter((id) => !FOODS[id]),
    [],
  );
});

test('le calorie del catalogo tornano con i macronutrienti', () => {
  for (const [id, [kcal, protein, carbs, fat]] of Object.entries(NUTRITION)) {
    const computed = protein * 4 + carbs * 4 + fat * 9;
    // Fibre e arrotondamenti spostano poco: oltre è un errore di battitura.
    assert.ok(
      Math.abs(computed - kcal) <= Math.max(12, kcal * 0.15),
      `${id}: ${kcal} e ${computed}`,
    );
  }
});

test('ogni alimento che si conta ha il peso di un pezzo', () => {
  const counted = Object.entries(FOODS).filter(([, food]) => food.unit === 'pz');
  assert.deepEqual(
    counted.filter(([, food]) => !food.pieceGrams).map(([id]) => id),
    [],
  );
});

/* ---------- Valori ---------- */

test('i valori scritti nella dieta restano quelli finché non si cambia un pasto', () => {
  const planned = nutrition.dayValues(MONDAY);
  assert.deepEqual([planned.kcal, planned.protein, planned.isEstimate], [1800, 140.5, false]);
  meals.changeMeal(MONDAY, 'lunch', { kind: 'skip', text: 'Saltato', items: [] });
  const without = nutrition.dayValues(MONDAY);
  const lunch = nutrition.mealValues(meals.templateMeal(MONDAY, 'lunch'));
  assert.equal(Math.round(without.kcal), Math.round(1800 - lunch.kcal));
  assert.equal(without.isEstimate, true);
});

test('un pasto senza quantità rende incompleta la stima', () => {
  const tuesday = nutrition.dayValues('2027-01-12');
  assert.equal(tuesday.isComplete, false);
  assert.ok(tuesday.kcal > 0);
  assert.equal(nutrition.averageValues().days, 10, 'lunedì, giovedì, venerdì e domenica');
});

test('il fuori programma si somma alla giornata', () => {
  diary.addEaten(MONDAY, '30 g cioccolato', meal('30 g cioccolato'));
  assert.equal(Math.round(nutrition.dayValues(MONDAY).kcal), 1968);
  diary.removeEaten(MONDAY, diary.eatenOn(MONDAY)[0].id);
  assert.deepEqual(store.state.eaten, {});
});

/* ---------- Sostituzioni ---------- */

test('le alternative simili tengono il peso, le altre le proteine o i carboidrati', () => {
  const { similar, equivalent } = swaps.alternativesFor({ food: 'chicken', amount: 200 });
  assert.deepEqual(
    similar.map(({ item }) => item),
    [{ food: 'turkey', amount: 200 }],
  );
  for (const { item } of equivalent) {
    const ratio =
      nutrition.itemValues(item).protein /
      nutrition.itemValues({ food: 'chicken', amount: 200 }).protein;
    assert.ok(ratio > 0.8 && ratio < 1.2, `${item.food} ${ratio}`);
  }
  assert.ok(equivalent.every(({ item }) => item.amount <= 500));
});

test('gli alimenti da evitare non vengono proposti e si vede se sono nella dieta', () => {
  swaps.toggleAvoided('turkey');
  swaps.toggleAvoided('cod');
  const { similar } = swaps.alternativesFor({ food: 'chicken', amount: 200 });
  assert.equal(similar.length, 0);
  assert.deepEqual(swaps.avoidedInDiet(), ['cod']);
});

test('"non l’ho trovato" cambia solo i pasti ancora da fare della settimana', () => {
  setNow('2027-01-13T12:00');
  meals.toggleMeal('2027-01-13', 'lunch');
  const count = swaps.replaceInWeek(MONDAY, 'chicken', 'turkey');
  assert.equal(count, 2, 'giovedì e domenica');
  assert.equal(meals.mealOf('2027-01-13', 'lunch').items[0].food, 'chicken');
  assert.equal(meals.mealOf('2027-01-14', 'lunch').items[1].food, 'turkey');
  assert.equal(meals.mealOf('2027-01-21', 'lunch').items[1].food, 'chicken');
  assert.equal(row(MONDAY, 'turkey').need, 400);
});

test('sostituire ovunque cambia la dieta e fa decadere i valori scritti', () => {
  assert.equal(swaps.replaceEverywhere('penne', 'basmati'), 2);
  assert.equal(row(MONDAY, 'penne'), undefined);
  assert.equal(meals.templateDay(MONDAY).kcal, null);
});

/* ---------- Giorni ---------- */

test('scambiare due giornate sposta pasti, allenamento e modifiche', () => {
  meals.changeMeal('2027-01-14', 'dinner', meal('100 g riso'));
  meals.swapDays('2027-01-13', '2027-01-14');
  assert.equal(meals.templateDay('2027-01-13').training, 'Palestra');
  assert.equal(meals.mealOf('2027-01-13', 'dinner').items[0].food, 'basmati');
  assert.equal(meals.mealOf('2027-01-14', 'lunch').items[1].food, 'salad');
  meals.swapDays('2027-01-13', '2027-01-14');
  assert.deepEqual(store.state.movedDays, {});
  assert.deepEqual(Object.keys(store.state.changes), ['2027-01-14']);
});

test('tre scambi di fila restano coerenti: ogni giorno compare una volta sola', () => {
  meals.swapDays('2027-01-13', '2027-01-14');
  meals.swapDays('2027-01-14', '2027-01-15');
  meals.swapDays('2027-01-13', '2027-01-15');
  const sources = calendar
    .weekDietDates(MONDAY)
    .map((date) => meals.templatePlace(date).weekday)
    .sort();
  assert.deepEqual(sources, [0, 1, 2, 3, 4, 5, 6]);
});

test('un giorno già cominciato o passato non si scambia', () => {
  meals.toggleMeal(MONDAY, 'breakfast');
  assert.deepEqual(meals.swappableDays(MONDAY), []);
  assert.ok(!meals.swappableDays('2027-01-14').includes(MONDAY));
  assert.deepEqual(meals.swappableDays('2027-01-08'), []);
});

test('un pasto saltato non si spunta e la giornata non risulta completa', () => {
  meals.toggleMeal(MONDAY, 'lunch');
  meals.changeMeal(MONDAY, 'lunch', { kind: 'skip', text: 'Saltato', items: [] });
  assert.equal(meals.isMealDone(MONDAY, 'lunch'), false);
  meals.toggleDay(MONDAY);
  assert.equal(meals.isDayComplete(MONDAY), false);
  assert.equal(meals.isDayFilled(MONDAY), true);
  assert.equal(meals.currentSlot(), null);
  meals.toggleDay(MONDAY);
  assert.deepEqual(store.state.done, {});
});

test('un pasto aggiunto a un giorno entra nella spesa e si può togliere', () => {
  assert.ok(meals.emptySlots('2027-01-13').includes('dinner'));
  meals.changeMeal('2027-01-13', 'dinner', meal('100 g salmone'));
  assert.equal(row(MONDAY, 'salmon').need, 100);
  meals.restoreMeal('2027-01-13', 'dinner');
  assert.equal(row(MONDAY, 'salmon'), undefined);
});

test('ripetere un pasto lo mette nei giorni scelti', () => {
  const dinner = meals.mealOf(MONDAY, 'dinner');
  const dates = meals.copyDates(MONDAY, 'dinner', dinner);
  assert.ok(!dates.includes('2027-01-18'), 'lunedì prossimo è già così');
  meals.copyMeal('dinner', dinner, ['2027-01-13', '2027-01-15']);
  assert.equal(row(MONDAY, 'cod').need, 750);
});

test('gli orari scelti decidono il pasto di adesso', () => {
  setNow('2027-01-11T14:50');
  assert.equal(meals.currentSlot(), 'lunch');
  store.state.settings.times = { lunch: 12, snack: 16 };
  assert.equal(meals.currentSlot(), 'snack');
  assert.equal(parseHour('00:30'), 24.5);
  assert.equal(parseHour('13:30'), 13.5);
  assert.equal(parseHour(''), null);
  assert.equal(hourText(24.5), '00:30');
});

/* ---------- Pause ---------- */

test('la pausa toglie pasti e spesa e allunga la dieta', () => {
  const before = calendar.dietLength();
  calendar.addPause({ start: '2027-01-12', end: '2027-01-14', reason: '', extendsDiet: true });
  assert.equal(store.state.diet.end, '2027-01-26');
  assert.equal(calendar.dietLength(), before);
  assert.deepEqual(meals.mealsOf('2027-01-13'), []);
  assert.equal(row(MONDAY, 'chicken').need, 400, 'restano lunedì e domenica');
  assert.equal(calendar.dietPhase('2027-01-13'), 'paused');
  assert.equal(calendar.dayNumber('2027-01-15'), calendar.dayNumber(MONDAY) + 1);
  calendar.removePause(0);
  assert.equal(store.state.diet.end, '2027-01-23');
});

test('riprendere prima restituisce solo i giorni non usati', () => {
  calendar.addPause({ start: '2027-01-12', end: '2027-01-15', reason: '', extendsDiet: true });
  assert.equal(store.state.diet.end, '2027-01-27');
  setNow('2027-01-14T12:00');
  calendar.endPauseNow();
  assert.equal(store.state.pauses[0].end, '2027-01-13');
  assert.equal(store.state.diet.end, '2027-01-25');
  assert.equal(calendar.dietPhase(), 'during');
});

test('una pausa di una settimana intera non rompe spesa e settimane', () => {
  calendar.addPause({ start: MONDAY, end: '2027-01-17', reason: 'Viaggio', extendsDiet: false });
  assert.deepEqual(shopping.shoppingList(MONDAY), []);
  assert.equal(calendar.weekRangeDates(MONDAY).length, 7);
  assert.deepEqual(shopping.listProgress(MONDAY), { bought: 0, total: 0 });
});

test('la pausa non interrompe i giorni di fila', () => {
  ['2027-01-08', '2027-01-09'].forEach(meals.toggleDay);
  calendar.addPause({ start: '2027-01-10', end: '2027-01-10', reason: '', extendsDiet: false });
  meals.toggleDay(MONDAY);
  assert.equal(progress.streak(), 3);
  assert.equal(progress.bestStreak(), 3);
});

/* ---------- Settimane alternate ---------- */

const TWO_WEEKS = `Alternata
dal 04/01/2027 al 31/01/2027

SETTIMANA A
Lunedì
Pranzo: 90 g penne

SETTIMANA B
Lunedì
Pranzo: 90 g riso basmati`;

test('due settimane si alternano, anche nell’esportazione', () => {
  loadDiet(TWO_WEEKS);
  const foods = ['2027-01-04', '2027-01-11', '2027-01-18'].map(
    (date) => meals.mealOf(date, 'lunch').items[0].food,
  );
  assert.deepEqual(foods, ['penne', 'basmati', 'penne']);
  const copy = resolveDiet(parseDiet(dietToText(store.state.diet)).diet);
  assert.deepEqual(copy, store.state.diet);
});

test('aggiungere e togliere una settimana alternata', () => {
  assert.equal(diets.duplicateWeek(0), 1);
  meals.editTemplateMeal({ week: 1, weekday: 0 }, 'lunch', meal('100 g farro'));
  assert.equal(meals.mealOf(MONDAY, 'lunch').items[0].food, 'spelt');
  assert.equal(meals.mealOf('2027-01-18', 'lunch').items[0].food, 'penne');
  diets.removeWeek(1);
  diets.removeWeek(0);
  assert.equal(store.state.diet.weeks.length, 1, 'l’ultima non si toglie');
});

test('copiare un giorno della settimana tipo non li lega tra loro', () => {
  diets.copyTemplateDay(0, 0, 1);
  meals.editTemplateMeal({ week: 0, weekday: 1 }, 'lunch', null);
  assert.ok(store.state.diet.weeks[0][0].meals.lunch);
  assert.equal(store.state.diet.weeks[0][1].meals.lunch, undefined);
});

/* ---------- In casa ---------- */

test('la dispensa contiene solo quello che è stato spuntato e cala con i pasti', () => {
  assert.equal(inPantry('chicken'), 0);
  assert.equal(pantryModule.isPantryUnknown(), true);
  shopping.toggleBought(MONDAY, row(MONDAY, 'chicken'));
  assert.equal(inPantry('chicken'), 800);
  meals.toggleMeal(MONDAY, 'lunch');
  assert.equal(inPantry('chicken'), 600);
  setNow('2027-01-14T08:00');
  assert.equal(inPantry('chicken'), 400, 'mercoledì è passato');
});

test('contare a mano fa ripartire i conti da lì', () => {
  shopping.buyEverything(MONDAY);
  pantryModule.countFood('chicken', 100);
  assert.equal(inPantry('chicken'), 100);
  assert.equal(row(MONDAY, 'chicken').missing, 700);
  shopping.toggleBought(MONDAY, row(MONDAY, 'chicken'));
  assert.equal(inPantry('chicken'), 800, 'si aggiunge solo l’acquisto nuovo');
  pantryModule.clearCount('chicken');
  assert.equal(inPantry('chicken'), 1500);
});

test('un pasto spuntato dopo il conto si scala, uno prima no', () => {
  shopping.buyEverything(MONDAY);
  meals.toggleMeal(MONDAY, 'breakfast');
  pantryModule.countFood('greekYogurt', 170);
  assert.equal(inPantry('greekYogurt'), 170, 'la colazione era già stata mangiata');
  pantryModule.countFood('cod', 250);
  meals.toggleMeal(MONDAY, 'dinner');
  assert.equal(inPantry('cod'), 0);
});

test('la spesa della domenica per la settimana dopo è già in casa', () => {
  setNow('2027-01-17T18:00');
  shopping.toggleBought('2027-01-18', row('2027-01-18', 'cod'));
  assert.equal(inPantry('cod'), 250);
  pantryModule.countFood('cod', 200);
  assert.equal(inPantry('cod'), 250, 'il conto non toglie la spesa appena fatta');
});

test('avvisa di quello che scade senza essere usato', () => {
  shopping.buyEverything(MONDAY);
  meals.changeMeal('2027-01-15', 'dinner', { kind: 'out', text: 'Fuori casa', items: [] });
  setNow('2027-01-15T12:00');
  const zucchini = pantryModule.pantryRow('zucchini');
  assert.equal(zucchini.isUrgent, true);
  assert.equal(zucchini.unused, 200);
  assert.equal(pantryModule.pantryRow('penne').isUrgent, false);
});

test('una quantità diversa da quella proposta cambia le scorte', () => {
  shopping.setBoughtAmount(MONDAY, getFood('chicken'), 1200);
  assert.ok(shopping.isBought(row(MONDAY, 'chicken')));
  assert.equal(row('2027-01-18', 'chicken').atHome, 400);
  shopping.setBoughtAmount(MONDAY, getFood('chicken'), 500);
  assert.equal(row(MONDAY, 'chicken').missing, 300);
  shopping.setBoughtAmount(MONDAY, getFood('chicken'), 0);
  assert.deepEqual(store.state.bought, {});
});

test('quello comprato e poi non più previsto resta in lista e in casa', () => {
  shopping.toggleBought(MONDAY, row(MONDAY, 'beefBurger'));
  meals.changeMeal('2027-01-15', 'dinner', meal('100 g salmone'));
  assert.equal(row(MONDAY, 'beefBurger').need, 0);
  assert.equal(inPantry('beefBurger'), 200);
});

/* ---------- Prezzi ---------- */

test('il costo si calcola a confezione, a pezzo o al chilo', () => {
  prices.setPrice(getFood('chicken'), 10);
  prices.setPrice(getFood('penne'), 1.2);
  prices.setPrice(getFood('banana'), 0.3);
  const rows = shopping.shoppingList(MONDAY).filter(({ food }) => store.state.prices[food.id]);
  // 800 g di pollo e una banana; le penne ci sono già.
  assert.deepEqual(prices.weekCost(rows), { spent: 0, toSpend: 8.3, unknown: 0 });
  rows.filter(shopping.isToBuy).forEach((item) => shopping.toggleBought(MONDAY, item));
  assert.equal(prices.spendingByWeek().find(({ monday }) => monday === MONDAY).spent, 8.3);
  prices.setPrice(getFood('chicken'), 0);
  assert.equal(prices.priceOf('chicken'), null);
});

/* ---------- Cucina ---------- */

test('in cucina comincia chi ci mette di più e tutto finisce insieme', () => {
  const plan = cooking.cookingPlan(
    meal('200 g hamburger + 350 g patate al forno + 150 g insalata'),
  );
  assert.equal(plan.steps[0].item.food, 'potatoes');
  assert.equal(plan.steps[0].startsAt, 0);
  for (const { startsAt, minutes, heat } of plan.steps) {
    assert.equal(startsAt + minutes + heat, plan.total);
  }
  assert.deepEqual(
    plan.cold.map(({ food }) => food),
    ['salad'],
  );
  assert.equal(cooking.cookingPlan(meal('90 g penne'), 3).steps[0].item.amount, 270);
});

test('la cottura scritta nella dieta vince su quella solita', () => {
  const [boiled] = cooking.cookingPlan(meal('2 uova sode')).steps;
  assert.equal(boiled.minutes, 9);
  assert.match(cooking.cookingPlan(meal('200 g petto di pollo al forno')).steps[0].action, /forno/);
  assert.match(cooking.cookingPlan(meal('300 g patate lesse')).steps[0].action, /acqua/);
  assert.equal(cooking.needsCooking(meal('100 g bresaola')), false);
});

test('peso crudo e cotto si convertono avanti e indietro', () => {
  assert.equal(cooking.rawToCooked(getFood('basmati'), 90), 234);
  assert.equal(cooking.cookedToRaw(getFood('basmati'), 234), 90);
  assert.equal(cooking.cookedWeight({ food: 'chicken', amount: 200 }), 170);
});

/* ---------- Diario, pasti salvati, menu, promemoria ---------- */

test('acqua: si riempie fino al bicchiere toccato, l’ultimo si svuota', () => {
  diary.setGlasses(MONDAY, 4);
  diary.setGlasses(MONDAY, 4);
  assert.equal(diary.glassesOn(MONDAY), 3);
  diary.setGlasses(MONDAY, 1);
  diary.setGlasses(MONDAY, 1);
  assert.deepEqual(store.state.water, {});
});

test('il diario tiene solo quello che è stato scritto', () => {
  diary.writeDiary(MONDAY, { hunger: 4, energy: null, note: '' });
  assert.deepEqual(store.state.diary[MONDAY], { hunger: 4 });
  assert.deepEqual(progress.feelingAverages('hunger'), { count: 1, average: 4 });
  diary.writeDiary(MONDAY, { hunger: null, note: '' });
  assert.deepEqual(store.state.diary, {});
});

test('i pasti salvati si ripropongono senza doppioni', () => {
  const dinner = meals.mealOf(MONDAY, 'dinner');
  saved.saveMeal(dinner);
  saved.saveMeal(dinner);
  assert.equal(store.state.savedMeals.length, 1);
  assert.equal(saved.mealIdeas('dinner', dinner).saved.length, 0, 'è quello di adesso');
  assert.equal(saved.mealIdeas('dinner', null).saved.length, 1);
});

test('il menu da mandare contiene giorni, pasti e quantità', () => {
  const text = menuText([MONDAY, '2027-01-12']);
  assert.match(text, /LUNEDÌ 11 GENNAIO \(Palestra\)/);
  assert.match(text, /Cena: 250 g merluzzo/);
});

test('gli avvisi dei pasti hanno l’orario giusto, anche dopo mezzanotte', () => {
  const reminders = upcomingReminders(['meals']);
  const file = createCalendarFile(reminders);
  assert.match(file, /UID:yolk-20270111-lunch@stormo\r\nDTSTAMP:.+\r\nDTSTART:20270111T130000/);
  assert.match(file, /UID:yolk-20270111-night@stormo\r\nDTSTAMP:.+\r\nDTSTART:20270112T000000/);
  assert.deepEqual(upcomingReminders([]), []);
});

test('le statistiche contano solo i giorni passati', () => {
  setNow('2027-01-08T12:00');
  meals.toggleDay('2027-01-06');
  const lunch = progress.progressBySlot().find(({ name }) => name === 'Pranzo');
  assert.deepEqual([lunch.done, lunch.total], [1, 2]);
  assert.deepEqual(
    progress.progressByWeekday().map(({ name }) => name),
    ['Mercoledì', 'Giovedì'],
  );
});

/* ---------- Dati della versione 4 ---------- */

test('i dati della versione 4 si aprono senza perdere niente', () => {
  const { weeks, ...details } = store.state.diet;
  const old = {
    diet: { ...details, week: weeks[0] },
    previousDiet: null,
    done: { '2027-01-08': ['dinner'] },
    prepared: {},
    changes: { '2027-01-12': { lunch: { kind: 'out', text: 'Fuori casa', items: [] } } },
    bought: { [MONDAY]: { chicken: { amount: 800, label: '800 g' } } },
    stock: { penne: { monday: MONDAY, amount: 90 } },
    extras: [],
    foods: {},
    settings: { shopDay: 6, since: 1 },
  };
  store.replaceState(structuredClone(old));
  assert.equal(store.state.diet.week, undefined);
  assert.deepEqual(store.state.diet.weeks, weeks);
  assert.equal(store.state.settings.shopDay, 6);
  assert.equal(store.state.settings.waterGoal, 8);
  assert.ok(meals.isMealDone('2027-01-08', 'dinner'));
  assert.ok(shopping.isBought(row(MONDAY, 'chicken')));
});

test('voci rovinate dentro i dati non bloccano l’app', () => {
  store.replaceState({
    ...store.state,
    done: { '2027-01-08': 'x', '2027-01-07': ['lunch'] },
    changes: { '2027-01-12': { lunch: { text: 'senza items' } } },
    eaten: { '2027-01-12': [{ id: 1 }] },
    water: { '2027-01-12': 'tanta' },
    pauses: null,
    savedMeals: {},
  });
  assert.deepEqual(Object.keys(store.state.done), ['2027-01-07']);
  assert.deepEqual([store.state.changes, store.state.eaten, store.state.water], [{}, {}, {}]);
  assert.deepEqual([store.state.pauses, store.state.savedMeals], [[], []]);
  resetState();
});

/* ---------- Una dieta lunga ---------- */

test('una dieta di un anno resta veloce', () => {
  diets.editDietDetails({ name: 'Anno', start: '2027-01-04', end: '2028-01-04' });
  const start = performance.now();
  pantryModule.pantry();
  shopping.shoppingLists();
  nutrition.averageValues();
  progress.streak();
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 400, `${Math.round(elapsed)} ms`);
});

test('cambiare dieta a metà settimana non fa comparire un giorno due volte', () => {
  meals.swapDays(MONDAY, '2027-01-14');
  meals.swapDays('2027-01-19', '2027-01-20');
  setNow('2027-01-13T12:00');
  diets.useDiet(structuredClone(store.state.diet));
  const weekdays = calendar.weekDietDates(MONDAY).map((date) => meals.templatePlace(date).weekday);
  assert.equal(new Set(weekdays).size, 7);
  assert.deepEqual(Object.keys(store.state.movedDays).sort(), [MONDAY, '2027-01-14']);
});

test('prima della dieta si può dire cosa c’è già in casa', () => {
  setNow('2026-12-28T12:00');
  assert.equal(row('2027-01-04', 'penne').purchase.packs.length, 1);
  pantryModule.countFood('penne', 300);
  assert.equal(inPantry('penne'), 300);
  assert.equal(row('2027-01-04', 'penne').purchase, null);
  setNow('2027-01-03T18:00');
  shopping.toggleBought('2027-01-04', row('2027-01-04', 'chicken'));
  assert.equal(inPantry('chicken'), 600);
  pantryModule.countFood('chicken', 700);
  assert.equal(inPantry('chicken'), 700);
  pantryModule.clearCount('chicken');
  assert.equal(inPantry('chicken'), 600);
});

test('togliere e rimettere la spunta dopo un conto a mano funziona', () => {
  shopping.buyEverything(MONDAY);
  pantryModule.countFood('chicken', 0);
  shopping.toggleBought(MONDAY, row(MONDAY, 'chicken'));
  shopping.toggleBought(MONDAY, row(MONDAY, 'chicken'));
  assert.ok(shopping.isToBuy(row(MONDAY, 'chicken')));
  shopping.toggleBought(MONDAY, row(MONDAY, 'chicken'));
  assert.ok(shopping.isBought(row(MONDAY, 'chicken')));
});

test('un’impostazione rovinata torna a quella di partenza, le altre restano', () => {
  store.replaceState({
    ...store.state,
    settings: { times: null, aisles: 'x', shopDay: '5', prepHour: 17, hidesBought: true },
  });
  const { times, aisles, shopDay, prepHour, hidesBought } = store.state.settings;
  assert.deepEqual([times, aisles, shopDay, prepHour, hidesBought], [{}, [], 0, 17, true]);
});

test('la cottura in corso si ritrova riaprendo l’app e si chiude da sola se dimenticata', () => {
  setNow('2027-01-05T20:00');
  cooking.startCooking(meal('90 g penne'), 2);
  const { total } = cooking.runningCooking().plan;
  store.replaceState(JSON.parse(localStorage.getItem('yolk-v1')));
  setNow('2027-01-05T20:03');
  const running = cooking.runningCooking();
  assert.equal(running.minutes, 3);
  assert.equal(running.plan.steps[0].item.amount, 180);
  Date.now = (
    (start) => () =>
      start + (total + 16 - 3) * 60000
  )(Date.now());
  assert.equal(cooking.runningCooking(), null);
  cooking.stopCooking();
  store.replaceState({ ...store.state, cooking: { meal: 'x', portions: 1, startedAt: 1 } });
  assert.deepEqual(store.state.cooking, {});
});
