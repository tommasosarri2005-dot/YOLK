import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DIET } from './diet.js';
import { loadDiet, setNow } from './setup.js';

const store = await import('../js/state.js');
const { choosePacks, planPurchase, purchaseText } = await import('../js/domain/packs.js');
const { editFood, getFood } = await import('../js/domain/foods.js');
const { changeMeal, swapMeals } = await import('../js/domain/meals.js');
const { parseMeal } = await import('../js/domain/meal-text.js');
const shopping = await import('../js/domain/shopping.js');

const WEEKS = ['2027-01-04', '2027-01-11', '2027-01-18'];
const row = (monday, id) => shopping.shoppingList(monday).find(({ food }) => food.id === id);
const buy = (monday, id) => shopping.toggleBought(monday, row(monday, id));

beforeEach(() => {
  setNow('2027-01-05T12:00');
  loadDiet(DIET);
});

test('sceglie le confezioni con meno avanzo, poi il numero minore', () => {
  const eggs = getFood('eggs').packs;
  const counts = (amount) =>
    choosePacks(eggs, amount).map(({ pack, count }) => [pack.amount, count]);
  assert.deepEqual(counts(10), [[10, 1]]);
  assert.deepEqual(counts(5), [[6, 1]]);
  assert.deepEqual(counts(12), [[6, 2]]);
  assert.deepEqual(counts(16), [
    [10, 1],
    [6, 1],
  ]);
});

test('la verdura si compra con lo scarto, arrotondata a 50 g', () => {
  const plan = planPurchase(getFood('fennel'), 300);
  assert.equal(plan.gross, 550);
  assert.equal(plan.net, 300);
  assert.equal(purchaseText(getFood('fennel'), plan), 'circa 550 g');
  assert.equal(
    purchaseText(getFood('oliveOil'), planPurchase(getFood('oliveOil'), 105)),
    '1 bottiglia da 750 ml',
  );
  assert.equal(purchaseText(getFood('apple'), planPurchase(getFood('apple'), 2)), '2');
});

test('la prima settimana conta solo i giorni della dieta', () => {
  // Da mercoledì a domenica: pollo mercoledì, giovedì e domenica.
  assert.equal(row(WEEKS[0], 'chicken').need, 600);
  assert.equal(row(WEEKS[0], 'cod'), undefined);
  assert.equal(row(WEEKS[1], 'chicken').need, 800);
});

test('quello che dura non torna in lista finché non è finito', () => {
  assert.equal(row(WEEKS[0], 'penne').purchase.packs[0].count, 1);
  assert.equal(row(WEEKS[0], 'penne').lastsUntilEnd, true);
  for (const monday of WEEKS.slice(1)) {
    assert.equal(row(monday, 'penne').purchase, null);
    assert.ok(shopping.isAtHome(row(monday, 'penne')));
  }
  assert.ok(row(WEEKS[1], 'zucchini').purchase, 'il fresco si ricompra');
});

test('spuntare registra l’acquisto e togliere la spunta lo annulla', () => {
  buy(WEEKS[0], 'chicken');
  assert.ok(shopping.isBought(row(WEEKS[0], 'chicken')));
  assert.deepEqual(store.state.bought[WEEKS[0]].chicken, { amount: 600, label: '600 g' });
  buy(WEEKS[0], 'chicken');
  assert.ok(shopping.isToBuy(row(WEEKS[0], 'chicken')));
  assert.deepEqual(store.state.bought, {});
});

test('se dopo la spesa serve di più, chiede solo la differenza', () => {
  buy(WEEKS[0], 'chicken');
  changeMeal('2027-01-08', 'dinner', parseMeal('250 g petto di pollo'));
  const changed = row(WEEKS[0], 'chicken');
  assert.ok(shopping.isToBuy(changed));
  assert.equal(changed.purchase.gross, 250);
  shopping.toggleBought(WEEKS[0], changed);
  assert.deepEqual(store.state.bought[WEEKS[0]].chicken, { amount: 850, label: '600 g + 250 g' });
});

test('mangiare fuori toglie gli ingredienti', () => {
  changeMeal('2027-01-08', 'dinner', { kind: 'out', text: 'Fuori casa', items: [] });
  assert.equal(row(WEEKS[0], 'beefBurger'), undefined);
});

test('scambiare due cene della stessa settimana non cambia la spesa', () => {
  const before = shopping
    .shoppingList(WEEKS[1])
    .map(({ food, need }) => [food.id, need])
    .sort();
  swapMeals('dinner', '2027-01-11', '2027-01-15');
  const after = shopping
    .shoppingList(WEEKS[1])
    .map(({ food, need }) => [food.id, need])
    .sort();
  assert.deepEqual(after, before);
});

test('"ce l’ho già" riduce la spesa e vale anche per le settimane dopo', () => {
  shopping.setStock('penne', WEEKS[0], 100);
  assert.equal(row(WEEKS[0], 'penne').purchase, null);
  assert.ok(row(WEEKS[1], 'penne').purchase, 'finita la scorta si ricompra');
  shopping.setStock('penne', WEEKS[0], null);
  assert.ok(row(WEEKS[0], 'penne').purchase);
});

test('settimana passata: se la lista è stata usata, le voci non spuntate non sono in casa', () => {
  buy(WEEKS[0], 'chicken');
  setNow('2027-01-12T12:00');
  assert.ok(row(WEEKS[1], 'penne').purchase, 'le penne non erano state prese');
  assert.ok(shopping.isToBuy(row(WEEKS[0], 'penne')), 'si possono ancora spuntare');
  store.state.bought = {};
  assert.equal(row(WEEKS[1], 'penne').purchase, null, 'lista mai usata: si dà per fatta');
});

test('confezione cambiata a mano', () => {
  editFood('penne', { packs: [{ amount: 100, one: 'pacco', many: 'pacchi', size: '100 g' }] });
  assert.equal(row(WEEKS[0], 'penne').purchase.packs[0].count, 1);
  assert.ok(row(WEEKS[1], 'penne').purchase);
});

test('un alimento a piacere si compra e si spunta', () => {
  const salad = row(WEEKS[0], 'salad');
  assert.equal(salad.need, 0);
  assert.ok(shopping.isToBuy(salad));
  shopping.toggleBought(WEEKS[0], salad);
  assert.ok(shopping.isBought(row(WEEKS[0], 'salad')));
});

test('"segna tutto come preso" completa la lista', () => {
  shopping.addExtra(WEEKS[0], 'Sale');
  shopping.buyEverything(WEEKS[0]);
  const { bought, total } = shopping.listProgress(WEEKS[0]);
  assert.equal(bought, total);
});

test('le aggiunte non comprate passano alla settimana dopo', () => {
  shopping.addExtra(WEEKS[0], 'Carta forno');
  const [extra] = shopping.extrasOf(WEEKS[1]);
  assert.equal(extra.name, 'Carta forno');
  shopping.toggleExtra(extra.id, WEEKS[0]);
  assert.equal(shopping.extrasOf(WEEKS[1]).length, 0);
  assert.equal(shopping.extrasOf(WEEKS[0]).length, 1);
});

test('l’avanzamento conta prodotti e aggiunte', () => {
  const { total } = shopping.listProgress(WEEKS[0]);
  shopping.addExtra(WEEKS[0], 'Sale');
  buy(WEEKS[0], 'chicken');
  assert.deepEqual(shopping.listProgress(WEEKS[0]), { bought: 1, total: total + 1 });
});

/** Numeri casuali ma sempre gli stessi, così un errore si può rivedere. */
function createRandom(seed) {
  let value = seed;
  return (max) => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return value % max;
  };
}

test('comprando ogni settimana quello che c’è in lista non manca mai niente', () => {
  const foods = [
    'penne',
    'chicken',
    'eggs',
    'potatoes',
    'salad',
    'banana',
    'greekYogurt',
    'loafBread',
  ];
  for (let seed = 1; seed <= 40; seed++) {
    loadDiet(DIET);
    const random = createRandom(seed);
    for (const [index, day] of store.state.diet.weeks[0].entries()) {
      const items = [1, 2, 3].map(() => {
        const food = foods[random(foods.length)];
        return { food, amount: getFood(food).unit === 'pz' ? 1 + random(9) : 10 + random(700) };
      });
      day.meals = { lunch: { items } };
      if (index % 3 === 0) day.meals.dinner = { items: items.slice(0, 1) };
    }
    for (const monday of WEEKS) {
      for (const item of shopping.shoppingList(monday)) {
        if (shopping.isToBuy(item)) shopping.toggleBought(monday, item);
      }
      const rows = shopping.shoppingList(monday);
      assert.ok(!rows.some(shopping.isToBuy), `seme ${seed}, ${monday}`);
      assert.ok(
        rows.every(({ missing, left, wasted }) => missing === 0 && left >= 0 && wasted >= 0),
      );
    }
  }
});
