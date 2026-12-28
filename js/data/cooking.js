/**
 * Come si cuoce ogni alimento: cosa fare, quanti minuti, quanto pesa dopo.
 *
 * `cooked` è il peso cotto per ogni grammo crudo, dalla tabella di conversione di ATS Brescia per la
 * ristorazione scolastica (pasta corta 1,88, spaghetti 2,1, riso 2,6, carne bianca in padella 0,84…).
 * I minuti sono indicativi e contano anche il tempo per scaldare acqua, padella o forno (`heat`).
 */
const boil = (minutes, cooked) => ({
  minutes,
  heat: 8,
  cooked,
  action: 'in acqua bollente salata',
});
const pan = (minutes, cooked, action = 'in padella ben calda') => ({
  minutes,
  heat: 2,
  cooked,
  action,
});
const oven = (minutes, cooked, action) => ({ minutes, heat: 10, cooked, action });
const vegetables = (minutes, action) => pan(minutes, 0.53, action);

export const COOKING = {
  penne: boil(11, 1.88),
  fusilli: boil(11, 1.88),
  pasta: boil(11, 1.88),
  wholePasta: boil(12, 1.88),
  spaghetti: boil(10, 2.1),
  basmati: boil(11, 2.6),
  spelt: boil(25, 2.28),
  couscous: {
    minutes: 5,
    heat: 5,
    cooked: 2.25,
    action: 'coperto, con pari peso di acqua bollente',
  },
  chicken: pan(12, 0.84, 'in padella, 6 minuti per lato'),
  turkey: pan(8, 0.84, 'in padella, 4 minuti per lato'),
  beefBurger: pan(12, 0.79, 'in padella, 6 minuti per lato, cotto fino al centro'),
  beef: pan(6, 0.79),
  pork: pan(10, 0.79, 'in padella, 5 minuti per lato'),
  cod: oven(14, 0.72, 'in forno a 180 °C, finché si sfalda'),
  plaice: oven(12, 0.72, 'in forno a 180 °C'),
  seaBass: oven(25, 0.72, 'in forno a 180 °C'),
  salmon: oven(15, 0.72, 'in forno a 180 °C'),
  prawns: pan(5, 0.64),
  eggs: pan(6, null, 'in padella a fuoco medio'),
  eggWhites: pan(6, null, 'in padella insieme alle uova'),
  potatoes: oven(40, 0.75, 'a spicchi in forno a 200 °C, girale a metà'),
  spinach: vegetables(10, 'in padella coperti, ancora surgelati'),
  zucchini: vegetables(10, 'a rondelle in padella'),
  mushrooms: vegetables(10, 'in padella'),
  peppers: vegetables(18, 'a strisce in padella'),
  eggplant: vegetables(15, 'a cubetti in padella'),
  chard: vegetables(10, 'in padella'),
  frozenVegetables: vegetables(12, 'in padella, ancora surgelate'),
  broccoli: { minutes: 10, heat: 5, cooked: 0.96, action: 'al vapore' },
  cauliflower: { minutes: 12, heat: 5, cooked: 0.96, action: 'al vapore' },
  greenBeans: { minutes: 12, heat: 6, cooked: 0.87, action: 'in acqua bollente' },
  artichokes: vegetables(20, 'in padella con un po’ d’acqua'),
  pumpkin: oven(30, 0.65, 'a fette in forno a 200 °C'),
};

/** Cotture scritte nella dieta che cambiano il modo di preparare un alimento. */
export const COOKING_STYLES = [
  {
    food: 'eggs',
    pattern: /sod[eo]/i,
    minutes: 9,
    heat: 5,
    cooked: null,
    action: 'da quando l’acqua bolle, poi sotto l’acqua fredda',
  },
  {
    food: null,
    pattern: /lesse?|bollit/i,
    minutes: 20,
    heat: 8,
    cooked: 0.94,
    action: 'in acqua bollente',
  },
  {
    food: null,
    pattern: /al forno/i,
    minutes: 25,
    heat: 10,
    cooked: 0.78,
    action: 'in forno a 200 °C',
  },
  { food: null, pattern: /vapore/i, minutes: 15, heat: 6, cooked: 0.86, action: 'al vapore' },
];
