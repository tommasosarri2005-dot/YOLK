import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DIET } from './diet.js';
import { resetState } from './setup.js';

const { state } = await import('../js/state.js');
const { itemText, mealTitle, mealToText, parseMeal, resolveMeal, unknownNames, unweighedNames } =
  await import('../js/domain/meal-text.js');
const { dietToText, parseDiet, resolveDiet } = await import('../js/domain/diet-text.js');
const { EXAMPLE_DIET } = await import('../js/data/example-diet.js');
const { getFood } = await import('../js/domain/foods.js');

beforeEach(() => resetState());

const items = (text) => parseMeal(text).items;

test('legge quantità, unità e alimento, scegliendo il nome più lungo', () => {
  assert.deepEqual(items('200 g petto di pollo + 70 g fesa di tacchino + 90g riso Basmati'), [
    { food: 'chicken', amount: 200 },
    { food: 'turkeyHam', amount: 70 },
    { food: 'basmati', amount: 90 },
  ]);
  assert.deepEqual(items('60 g pan bauletto integrale + 100 g pane integrale'), [
    { food: 'loafBread', amount: 60 },
    { food: 'wholeBread', amount: 100 },
  ]);
});

test('conta uova, fette e frutti; tiene la cottura e il peso scritto', () => {
  assert.deepEqual(items('2 uova sode + 4 fette biscottate + 1 mela (200 g) + un kiwi'), [
    { food: 'eggs', amount: 2, how: 'sode' },
    { food: 'rusks', amount: 4 },
    { food: 'apple', amount: 1, grams: 200 },
    { food: 'kiwi', amount: 1 },
  ]);
  assert.equal(items('350 g patate al forno')[0].how, 'al forno');
});

test('capisce virgole, chili, litri e "di"', () => {
  assert.deepEqual(items('0,2 kg di zucchine + 0.25 l di latte + 7,5 g di olio'), [
    { food: 'zucchini', amount: 200 },
    { food: 'milk', amount: 250 },
    { food: 'oliveOil', amount: 7.5 },
  ]);
});

test('quantità in fondo e altri modi di separare', () => {
  const expected = [
    { food: 'penne', amount: 90 },
    { food: 'chicken', amount: 200 },
    { food: 'oliveOil', amount: 7.5 },
  ];
  for (const text of [
    'penne 90 g + petto di pollo 200 g + olio 7,5 g',
    '90 g penne, 200 g petto di pollo e 7,5 g olio',
    'Penne: 90g; petto di pollo (200 g); olio 7.5 g',
  ]) {
    assert.deepEqual(items(text), expected, text);
  }
  assert.deepEqual(items('mela (180 g)'), [{ food: 'apple', amount: 1 }]);
  assert.equal(parseMeal('Mensa (primo, 2 uova)').kind, 'note');
});

test('capisce mezze porzioni, intervalli e cucchiai', () => {
  assert.deepEqual(
    items('mezzo avocado + 2-3 noci + n. 2 uova + 1 cucchiaio di olio + 2 cucchiaini miele'),
    [
      { food: 'avocado', amount: 0.5 },
      { food: 'walnuts', amount: 15 },
      { food: 'eggs', amount: 2 },
      { food: 'oliveOil', amount: 10 },
      { food: 'honey', amount: 10 },
    ],
  );
  assert.deepEqual(unweighedNames(parseMeal('1 manciata di insalata + pomodori a piacere')), [
    'insalata',
  ]);
});

test('i frutti scritti a peso diventano pezzi', () => {
  assert.deepEqual(items('360 g mele'), [{ food: 'apple', amount: 2 }]);
  assert.deepEqual(items('200 g mela'), [{ food: 'apple', amount: 1, grams: 200 }]);
});

test('riconosce etichetta, piatto e pasti senza quantità', () => {
  assert.equal(parseMeal('Pre-palestra: 1 banana').label, 'Pre-palestra');
  assert.equal(parseMeal('Ore 24:00: 2 uova').label, undefined);
  assert.equal(parseMeal('Frittata con 2 uova + 250 ml albume').dish, 'Frittata');
  assert.equal(parseMeal('Mensa (senza bis)').kind, 'note');
  assert.equal(parseMeal('SGARRO LIBERO (pizza)').kind, 'free');
  assert.equal(parseMeal(' - '), null);
  assert.deepEqual(items('100 g riso + insalata a piacere')[1], { food: 'salad', amount: null });
});

test('un alimento nuovo entra nel catalogo solo quando si salva', () => {
  const meal = parseMeal('150 g tempeh alla piastra + 100 g riso');
  assert.deepEqual(unknownNames(meal), ['tempeh alla piastra']);
  assert.deepEqual(state.foods, {});
  const [saved] = resolveMeal(meal).items;
  assert.equal(getFood(saved.food).name, 'Tempeh alla piastra');
  assert.deepEqual(parseMeal('80 g tempeh alla piastra').items, [{ food: saved.food, amount: 80 }]);
});

test('testo -> dati -> testo non perde niente', () => {
  const texts = [
    '170 g yogurt greco 0% + 4 fette biscottate integrali + 10 g miele',
    'Pre-palestra: 1 banana (150 g) + 2 gallette di mais',
    'Frittata con 2 uova intere + 250 ml albume + 200 g spinaci + 10 g olio EVO',
    'SGARRO LIBERO (pizza o cena fuori a piacere)',
    '7,5 g olio EVO + insalata a piacere',
  ];
  for (const text of texts) assert.equal(mealToText(parseMeal(text)), text);
});

test('ogni alimento del catalogo si riconosce dal testo che l’app stessa scrive', async () => {
  const { FOODS } = await import('../js/data/foods.js');
  for (const id of Object.keys(FOODS)) {
    const item = { food: id, amount: 3 };
    assert.equal(parseMeal(itemText(item)).items[0].food, id, itemText(item));
  }
});

test('il titolo del pasto è breve', () => {
  const title = (text) => mealTitle(parseMeal(text));
  assert.equal(
    title('90 g penne + 200 g petto di pollo + 200 g spinaci + 10 g olio EVO'),
    'Penne, pollo e spinaci',
  );
  assert.equal(title('Frittata con 2 uova + 250 ml albume'), 'Frittata con uova e albume');
  assert.equal(title('SGARRO LIBERO (pizza)'), 'Sgarro libero');
  assert.equal(title('10 g miele'), '10 g miele');
});

test('la dieta intera: date, giorni, valori', () => {
  const { diet, mealCount, unknown, emptyDays } = parseDiet(DIET);
  assert.deepEqual([diet.name, diet.start, diet.end], ['Prova', '2027-01-06', '2027-01-23']);
  assert.deepEqual([diet.weeks[0][0].kcal, diet.weeks[0][0].protein], [1800, 140.5]);
  assert.equal(diet.weeks[0][0].training, 'Palestra');
  assert.equal(diet.weeks[0][1].kcal, null);
  assert.equal(mealCount, 13);
  assert.deepEqual([unknown, emptyDays], [[], []]);
});

test('la dieta esportata e riletta è identica', () => {
  const diet = resolveDiet(parseDiet(DIET).diet);
  assert.deepEqual(resolveDiet(parseDiet(dietToText(diet)).diet), diet);
});

test('accetta righe spezzate, "tutti i giorni" e testo senza date', () => {
  const { diet } = parseDiet(
    'Tutti i giorni\nPranzo: 90 g pasta +\n200 g pollo\n\nDomenica:\nCena: pizza',
  );
  assert.equal(diet.weeks[0][3].meals.lunch.items.length, 2);
  assert.equal(diet.weeks[0][6].meals.dinner.text, 'pizza');
  assert.equal(diet.start, undefined);
  assert.equal(parseDiet('testo qualsiasi').mealCount, 0);
  assert.equal(parseDiet('Dal 40/13/2027 al 41/13/2027').diet.start, undefined);
});

test('accetta elenchi puntati, titoli formattati e lo spuntino del mattino', () => {
  const { diet, mealCount } = parseDiet(`## La mia dieta
**Lunedì** - Palestra
- **Colazione (ore 8):** 2 uova
- Spuntino mattina: 1 mela
**Pranzo**:
- 90 g penne
- 200 g petto di pollo
  al forno
Cena -
150 g merluzzo
200 g zucchine`);
  const { meals } = diet.weeks[0][0];
  assert.equal(diet.name, 'La mia dieta');
  assert.equal(mealCount, 4);
  assert.equal(meals.morning.items[0].food, 'apple');
  assert.deepEqual(meals.lunch.items, [
    { food: 'penne', amount: 90 },
    { food: 'chicken', amount: 200, how: 'al forno' },
  ]);
  assert.equal(meals.dinner.items.length, 2);
});

test('l’esempio mostrato nell’app si legge tutto', () => {
  const { unknown, mealCount } = parseDiet(EXAMPLE_DIET);
  assert.deepEqual([unknown, mealCount], [[], 7]);
});

test('non perde ingredienti uniti da "con", "e" o virgole', () => {
  const foods = (text) => items(text).map(({ food, name }) => food || name);
  assert.deepEqual(foods('150 g yogurt greco 0% con 30 g avena'), ['greekYogurt', 'oats']);
  assert.deepEqual(foods('80 g pasta con 100 g tonno e insalata'), ['pasta', 'tuna', 'salad']);
  assert.deepEqual(foods('un uovo e una mela'), ['eggs', 'apple']);
  const salad = 'Insalatona: 100 g tonno, 50 g pane, pomodorini q.b.';
  assert.equal(parseMeal(salad).dish, 'Insalatona');
  assert.deepEqual(foods(salad), ['tuna', 'wholeBread', 'tomatoes']);
});

test('fette, vasetti e migliaia diventano peso', () => {
  assert.deepEqual(
    items('2 fette di pane integrale + 1 vasetto di yogurt + 3 albumi + 1.200 g patate'),
    [
      { food: 'wholeBread', amount: 80 },
      { food: 'greekYogurt', amount: 170 },
      { food: 'eggWhites', amount: 105 },
      { food: 'potatoes', amount: 1200 },
    ],
  );
});

test('un prodotto diverso non si scambia per quello simile', () => {
  for (const name of ['hamburger vegetale', 'patate dolci', 'latte di soia', 'riso venere']) {
    assert.deepEqual(unknownNames(parseMeal(`100 g ${name}`)), [name]);
  }
});

test('più giorni insieme, abbreviazioni, due spuntini e righe di riepilogo', () => {
  const { diet } = parseDiet(`Ecco la dieta:
CUT
Dal 4 gennaio 2027 al 04/02/27
Tutti i giorni
Colazione: 2 uova
Martedì e giovedì
Pranzo 90 g riso
Dal venerdì alla domenica
Cena
1 mela
LUN
Spuntino: 1 mela
Pranzo: 90 g pasta
Spuntino: 1 pera
Totale: 1.800 kcal`);
  const slots = diet.weeks[0].map(({ meals }) => Object.keys(meals).join(' '));
  assert.deepEqual([diet.name, diet.start, diet.end], ['CUT', '2027-01-04', '2027-02-04']);
  assert.deepEqual(slots, [
    'breakfast morning lunch snack',
    'breakfast lunch',
    'breakfast',
    'breakfast lunch',
    'breakfast dinner',
    'breakfast dinner',
    'breakfast dinner',
  ]);
  assert.equal(diet.weeks[0][0].kcal, 1800);
  assert.equal(diet.weeks[0][0].meals.snack.items.length, 1);
});
