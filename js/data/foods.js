/**
 * Il catalogo degli alimenti: come si comprano, quanto durano, dove si tengono.
 *
 * Campi di un alimento:
 * - `unit`      "g", "ml" oppure "pz" (si contano: uova, fette, frutti)
 * - `one/many`  singolare e plurale, per quelli che si contano
 * - `short`     nome breve per i titoli dei pasti; senza, l'alimento non entra nel titolo
 * - `aliases`   altri modi in cui può essere scritto in una dieta
 * - `packs`     confezioni in vendita, vedi `pack`; senza, si compra a peso o a pezzi
 * - `lasts`     giorni in cui quello che avanza si può ancora usare (dal giorno della spesa)
 * - `fridge`    giorni in cui si può tenere in frigo; oltre va congelato, se `freeze`
 * - `opened`    giorni in cui va finito dopo l'apertura, indicativi: comanda l'etichetta
 * - `frozen`    è già surgelato: va spostato in frigo la sera prima (se `thaw`)
 * - `yield`     parte che resta dopo la pulizia (0.59 = se ne butta il 41%)
 * - `pieceGrams` peso di un pezzo, indicativo: serve per leggere "1 zucchina" o "3 noci"
 * - `measures`  peso indicativo di una fetta, una tazza…
 * - `group`     alimenti simili, scambiabili a parità di peso
 * - `keep`      come conservarlo; `cook` come cuocerlo
 *
 * Fonti dei tempi in frigo: decalogo del Ministero della Salute (macinata e pesce 24 ore, pollo e
 * tacchino 48 ore, affettati sfusi e carne fresca 3 giorni) e, per uova e surgelati, FoodSafety.gov.
 * Parti edibili: tabelle CREA. Formati: quelli più comuni nei supermercati italiani; si cambiano dall'app.
 */

const YEAR = 365;
const FREEZER = 90;

/** Una confezione: quanto contiene (nell'unità dell'alimento) e come si chiama. */
const pack = (amount, one, many, size) => ({ amount, one, many, size });
const box = (amount, size = `${amount} g`) => pack(amount, 'confezione', 'confezioni', size);

export const AISLES = [
  { id: 'produce', name: 'Frutta e verdura' },
  { id: 'bakery', name: 'Pane' },
  { id: 'meat', name: 'Carne' },
  { id: 'fish', name: 'Pesce fresco' },
  { id: 'deli', name: 'Salumi' },
  { id: 'dairy', name: 'Uova e latticini' },
  { id: 'pantry', name: 'Dispensa' },
  { id: 'frozen', name: 'Surgelati' },
  { id: 'other', name: 'Altro' },
];

/* ---------- Modelli comuni a più alimenti ---------- */

const vegetable = (fields) => ({
  aisle: 'produce',
  unit: 'g',
  lasts: 6,
  fridge: 5,
  group: 'verdura',
  ...fields,
});
const fruit = (one, many, pieceGrams, fields = {}) => ({
  aisle: 'produce',
  unit: 'pz',
  one,
  many,
  pieceGrams,
  short: one,
  lasts: 10,
  fridge: 10,
  group: 'frutta',
  ...fields,
});
const pantry = (fields) => ({ aisle: 'pantry', unit: 'g', lasts: YEAR, ...fields });
const poultry = (fields) => ({
  aisle: 'meat',
  unit: 'g',
  lasts: FREEZER,
  fridge: 2,
  freeze: true,
  thaw: true,
  group: 'carne bianca',
  cook: 'Cuocilo bene: dentro non deve restare rosa.',
  ...fields,
});
const redMeat = (fields) => ({
  aisle: 'meat',
  unit: 'g',
  lasts: FREEZER,
  fridge: 3,
  freeze: true,
  thaw: true,
  group: 'carne rossa',
  ...fields,
});
const mince = (fields) =>
  redMeat({ fridge: 1, cook: 'Cotto fino al centro, senza parti rosa.', ...fields });
const coldCut = (fields) => ({
  aisle: 'deli',
  unit: 'g',
  lasts: 6,
  fridge: 6,
  opened: 3,
  measures: { fetta: 15 },
  group: 'affettati magri',
  keep: 'Prendilo in vaschetta sigillata, non al banco: si apre solo quando serve.',
  ...fields,
});
const freshFish = (fields) => ({
  aisle: 'fish',
  unit: 'g',
  lasts: FREEZER,
  fridge: 1,
  freeze: true,
  thaw: true,
  group: 'pesce',
  ...fields,
});
const frozenFood = (fields) => ({
  aisle: 'frozen',
  unit: 'g',
  lasts: FREEZER,
  frozen: true,
  ...fields,
});
const dairy = (fields) => ({ aisle: 'dairy', unit: 'g', lasts: 7, fridge: 7, ...fields });
const pasta = (name, short, aliases) =>
  pantry({
    name,
    short,
    aliases,
    packs: [box(500)],
    group: 'pasta e riso',
    cook: 'Pesala a crudo; il tempo di cottura è sulla confezione.',
  });

/* ---------- Catalogo ---------- */

export const FOODS = {
  /* Frutta e verdura */
  spinach: frozenFood({
    name: 'Spinaci surgelati',
    short: 'spinaci',
    aliases: ['spinaci'],
    packs: [box(450)],
    group: 'verdura',
    cook: 'In padella ancora surgelati, coperti, 8-10 minuti.',
    keep: 'Vanno bene anche freschi: tolti i gambi, da 240 g ne restano circa 200.',
  }),
  zucchini: vegetable({
    pieceGrams: 200,
    name: 'Zucchine',
    short: 'zucchine',
    aliases: ['zucchine', 'zucchina'],
    yield: 0.88,
    cook: 'In padella o alla griglia, 8-10 minuti.',
  }),
  fennel: vegetable({
    pieceGrams: 200,
    name: 'Finocchi',
    short: 'finocchi',
    aliases: ['finocchi', 'finocchio'],
    yield: 0.59,
    lasts: 8,
    fridge: 7,
    keep: 'Se ne scarta parecchio: per 300 g puliti ne servono circa 500.',
  }),
  salad: vegetable({
    name: 'Insalata',
    short: 'insalata',
    aliases: ['insalata', 'insalata mista', 'lattuga', 'insalata verde'],
    yield: 0.8,
    lasts: 8,
    fridge: 7,
    keep: 'Meglio un cespo intero: dura tutta la settimana, le buste aperte pochi giorni.',
  }),
  potatoes: vegetable({
    pieceGrams: 150,
    name: 'Patate',
    short: 'patate',
    aliases: ['patate', 'patata'],
    yield: 0.83,
    lasts: 28,
    fridge: null,
    group: null,
    packs: [pack(1500, 'sacchetto', 'sacchetti', '1,5 kg')],
    cook: 'A spicchi in forno a 200 °C per 35-40 minuti, girandole a metà.',
    keep: 'Al buio e al fresco, non in frigo.',
  }),
  tomatoes: vegetable({
    pieceGrams: 100,
    name: 'Pomodori',
    short: 'pomodori',
    aliases: ['pomodori', 'pomodorini'],
  }),
  carrots: vegetable({
    pieceGrams: 80,
    name: 'Carote',
    short: 'carote',
    aliases: ['carote', 'carota'],
    yield: 0.9,
    lasts: 21,
    fridge: 21,
  }),
  broccoli: vegetable({
    name: 'Broccoli',
    short: 'broccoli',
    aliases: ['broccoli', 'broccolo'],
    yield: 0.6,
  }),
  cauliflower: vegetable({
    name: 'Cavolfiore',
    short: 'cavolfiore',
    aliases: ['cavolfiore'],
    yield: 0.65,
  }),
  peppers: vegetable({
    pieceGrams: 200,
    name: 'Peperoni',
    short: 'peperoni',
    aliases: ['peperoni', 'peperone'],
    yield: 0.8,
  }),
  eggplant: vegetable({
    pieceGrams: 300,
    name: 'Melanzane',
    short: 'melanzane',
    aliases: ['melanzane', 'melanzana'],
    yield: 0.92,
  }),
  mushrooms: vegetable({
    name: 'Funghi',
    short: 'funghi',
    aliases: ['funghi', 'champignon'],
    fridge: 4,
  }),
  greenBeans: vegetable({
    name: 'Fagiolini',
    short: 'fagiolini',
    aliases: ['fagiolini'],
    yield: 0.95,
  }),
  cucumber: vegetable({
    pieceGrams: 200,
    name: 'Cetrioli',
    short: 'cetrioli',
    aliases: ['cetrioli', 'cetriolo'],
    yield: 0.8,
  }),
  rocket: vegetable({ name: 'Rucola', short: 'rucola', aliases: ['rucola'], fridge: 4 }),
  chard: vegetable({ name: 'Bietole', short: 'bietole', aliases: ['bietole', 'bieta'], fridge: 4 }),
  artichokes: vegetable({
    pieceGrams: 60,
    name: 'Carciofi',
    short: 'carciofi',
    aliases: ['carciofi', 'carciofo'],
    yield: 0.35,
  }),
  pumpkin: vegetable({ name: 'Zucca', short: 'zucca', aliases: ['zucca'], yield: 0.8, lasts: 14 }),
  onions: vegetable({
    pieceGrams: 100,
    name: 'Cipolle',
    aliases: ['cipolle', 'cipolla'],
    yield: 0.85,
    lasts: 28,
    fridge: null,
    group: null,
  }),
  apple: fruit('mela', 'mele', 180, { name: 'Mele', lasts: 21, fridge: 21 }),
  pear: fruit('pera', 'pere', 180, { name: 'Pere' }),
  banana: fruit('banana', 'banane', 150, {
    name: 'Banane',
    lasts: 5,
    fridge: null,
    keep: 'Prendile ancora un po’ verdi e tienile fuori dal frigo.',
  }),
  kiwi: fruit('kiwi', 'kiwi', 80, { name: 'Kiwi' }),
  orange: fruit('arancia', 'arance', 180, { name: 'Arance', lasts: 21, fridge: 14 }),
  clementine: fruit('clementina', 'clementine', 70, {
    name: 'Clementine',
    aliases: ['mandarini', 'mandarino'],
  }),
  peach: fruit('pesca', 'pesche', 150, { name: 'Pesche', lasts: 6 }),
  strawberries: vegetable({
    name: 'Fragole',
    short: 'fragole',
    aliases: ['fragole'],
    lasts: 3,
    fridge: 3,
    group: null,
  }),
  berries: vegetable({
    name: 'Frutti di bosco',
    short: 'frutti di bosco',
    aliases: ['frutti di bosco', 'mirtilli', 'lamponi'],
    lasts: 4,
    fridge: 4,
    group: null,
  }),
  avocado: fruit('avocado', 'avocado', 150, { name: 'Avocado', lasts: 5, group: null }),

  /* Pane */
  wholeBread: {
    name: 'Pane integrale',
    short: 'pane',
    aliases: ['pane integrale', 'pane', 'pane di segale'],
    measures: { fetta: 40 },
    aisle: 'bakery',
    unit: 'g',
    lasts: 30,
    fridge: 2,
    freeze: true,
    group: 'pane',
    keep: 'Congelalo già a porzioni e passalo nel tostapane senza scongelarlo.',
  },
  loafBread: {
    name: 'Pan bauletto integrale',
    short: 'pan bauletto',
    measures: { fetta: 25 },
    aliases: [
      'pan bauletto integrale',
      'pan bauletto',
      'pane in cassetta',
      'pancarrè',
      'pane bauletto integrale',
    ],
    aisle: 'bakery',
    unit: 'g',
    lasts: 30,
    packs: [box(400)],
    group: 'pane',
    keep: 'Aperto dura circa una settimana: metti in freezer le fette che avanzano e tostale.',
  },

  /* Carne */
  chicken: poultry({
    name: 'Petto di pollo',
    short: 'pollo',
    aliases: ['petto di pollo', 'pollo', 'petti di pollo'],
  }),
  turkey: poultry({
    name: 'Petto di tacchino',
    short: 'tacchino',
    aliases: ['petto di tacchino', 'tacchino', 'fettine di tacchino'],
  }),
  beefBurger: mince({
    name: 'Hamburger di manzo magro',
    short: 'hamburger',
    aliases: [
      'hamburger di manzo magro',
      'hamburger di manzo',
      'hamburger',
      'macinato magro di manzo',
    ],
  }),
  beef: redMeat({
    name: 'Manzo magro',
    short: 'manzo',
    aliases: ['manzo magro', 'manzo', 'fettine di manzo', 'bistecca di manzo', 'vitello'],
  }),
  pork: redMeat({
    name: 'Lonza di maiale',
    short: 'maiale',
    aliases: ['lonza di maiale', 'lonza', 'maiale', 'filetto di maiale'],
  }),

  /* Pesce */
  cod: frozenFood({
    name: 'Merluzzo surgelato',
    short: 'merluzzo',
    aliases: ['merluzzo', 'filetti di merluzzo', 'nasello'],
    thaw: true,
    packs: [box(250), box(400)],
    group: 'pesce bianco',
    cook: 'In forno a 180 °C o in padella, circa 12 minuti: deve sfaldarsi.',
    keep: 'Se lo prendi fresco, cucinalo entro il giorno dopo.',
  }),
  plaice: frozenFood({
    name: 'Platessa surgelata',
    short: 'platessa',
    aliases: ['platessa', 'filetti di platessa', 'sogliola'],
    thaw: true,
    packs: [box(400)],
    group: 'pesce bianco',
  }),
  seaBass: freshFish({
    name: 'Orata o branzino',
    short: 'orata',
    aliases: ['orata', 'branzino', 'spigola', 'orata o branzino'],
    group: 'pesce bianco',
  }),
  salmon: freshFish({
    name: 'Salmone',
    short: 'salmone',
    aliases: ['salmone', 'filetto di salmone'],
  }),
  prawns: frozenFood({
    name: 'Gamberi surgelati',
    short: 'gamberi',
    aliases: ['gamberi', 'gamberetti', 'mazzancolle'],
    thaw: true,
    packs: [box(250)],
  }),

  /* Salumi */
  turkeyHam: coldCut({
    name: 'Fesa di tacchino',
    short: 'fesa di tacchino',
    aliases: ['fesa di tacchino', 'affettato di tacchino', 'tacchino affettato'],
  }),
  bresaola: coldCut({ name: 'Bresaola', short: 'bresaola', aliases: ['bresaola'] }),
  ham: coldCut({
    name: 'Prosciutto cotto magro',
    short: 'prosciutto cotto',
    aliases: ['prosciutto cotto magro', 'prosciutto cotto'],
  }),
  rawHam: coldCut({
    name: 'Prosciutto crudo sgrassato',
    short: 'prosciutto crudo',
    aliases: ['prosciutto crudo sgrassato', 'prosciutto crudo', 'speck'],
  }),

  /* Uova e latticini */
  eggs: {
    name: 'Uova',
    one: 'uovo',
    many: 'uova',
    short: 'uova',
    aliases: ['uova', 'uovo'],
    aisle: 'dairy',
    unit: 'pz',
    pieceGrams: 60,
    lasts: 21,
    fridge: 21,
    packs: [box(10, '10 uova'), box(6, '6 uova')],
    cook: 'Sode: 9 minuti da quando bolle l’acqua.',
    keep: 'Sode e con il guscio stanno in frigo fino a una settimana.',
  },
  eggWhites: dairy({
    name: 'Albume',
    short: 'albume',
    aliases: ['albume', 'albumi', 'albume d’uovo'],
    pieceGrams: 35,
    unit: 'ml',
    packs: [pack(500, 'brik', 'brik', '500 ml')],
    opened: 3,
    keep: 'Quanti giorni dura da aperto è scritto sulla confezione.',
  }),
  greekYogurt: dairy({
    name: 'Yogurt greco 0%',
    short: 'yogurt',
    aliases: ['yogurt greco 0%', 'yogurt greco', 'yogurt greco magro', 'yogurt'],
    packs: [box(500), pack(170, 'vasetto', 'vasetti', '170 g')],
    opened: 4,
    keep: 'Tre vasetti da 170 g restano freschi più a lungo di uno grande.',
  }),
  cottageCheese: dairy({
    name: 'Fiocchi di latte light',
    short: 'fiocchi di latte',
    aliases: ['fiocchi di latte light', 'fiocchi di latte'],
    packs: [box(200)],
    opened: 3,
    keep: 'Dopo l’apertura richiudili bene.',
  }),
  milk: dairy({
    name: 'Latte scremato',
    short: 'latte',
    aliases: ['latte scremato', 'latte parzialmente scremato', 'latte'],
    unit: 'ml',
    measures: { tazza: 200, bicchiere: 200 },
    packs: [pack(1000, 'litro', 'litri', '')],
  }),
  ricotta: dairy({
    name: 'Ricotta',
    short: 'ricotta',
    aliases: ['ricotta', 'ricotta light'],
    fridge: 3,
  }),
  mozzarella: dairy({
    name: 'Mozzarella light',
    short: 'mozzarella',
    aliases: ['mozzarella light', 'mozzarella'],
    packs: [box(125)],
  }),
  parmesan: dairy({
    name: 'Parmigiano',
    aliases: ['parmigiano', 'grana', 'parmigiano reggiano', 'grana padano'],
    lasts: 40,
    fridge: 40,
  }),
  skyr: dairy({ name: 'Skyr', short: 'skyr', aliases: ['skyr'], packs: [box(450)] }),

  /* Dispensa */
  penne: pasta('Penne', 'penne', ['penne']),
  spaghetti: pasta('Spaghetti', 'spaghetti', ['spaghetti', 'linguine']),
  fusilli: pasta('Fusilli', 'fusilli', ['fusilli']),
  pasta: pasta('Pasta', 'pasta', ['pasta', 'pasta di semola', 'rigatoni', 'farfalle']),
  wholePasta: pasta('Pasta integrale', 'pasta integrale', ['pasta integrale']),
  basmati: pantry({
    name: 'Riso basmati',
    short: 'riso',
    aliases: ['riso basmati', 'riso'],
    packs: [box(1000, '1 kg')],
    group: 'pasta e riso',
    cook: 'Pesalo a crudo. Circa 11 minuti in acqua bollente, poi scolalo bene.',
  }),
  spelt: pantry({ name: 'Farro', short: 'farro', aliases: ['farro', 'orzo'], packs: [box(500)] }),
  couscous: pantry({
    name: 'Cous cous',
    short: 'cous cous',
    aliases: ['cous cous', 'couscous'],
    packs: [box(500)],
  }),
  oats: pantry({
    name: 'Fiocchi d’avena',
    short: 'avena',
    aliases: ['fiocchi d’avena', 'fiocchi di avena', 'avena'],
    packs: [box(500)],
  }),
  rusks: pantry({
    name: 'Fette biscottate integrali',
    short: 'fette biscottate',
    aliases: ['fette biscottate integrali', 'fette biscottate', 'fetta biscottata'],
    unit: 'pz',
    one: 'fetta biscottata integrale',
    many: 'fette biscottate integrali',
    pieceGrams: 10,
    packs: [box(32, '32 fette')],
  }),
  cornCakes: pantry({
    name: 'Gallette di mais',
    short: 'gallette',
    aliases: ['gallette di mais', 'gallette'],
    unit: 'pz',
    one: 'galletta di mais',
    many: 'gallette di mais',
    pieceGrams: 7,
    packs: [box(18, 'circa 18 gallette')],
    keep: 'Richiudi bene il sacchetto: all’aria diventano gommose.',
  }),
  riceCakes: pantry({
    name: 'Gallette di riso',
    short: 'gallette',
    aliases: ['gallette di riso'],
    unit: 'pz',
    one: 'galletta di riso',
    many: 'gallette di riso',
    pieceGrams: 9,
    packs: [box(16, 'circa 16 gallette')],
  }),
  honey: pantry({
    name: 'Miele',
    aliases: ['miele'],
    packs: [pack(250, 'vasetto', 'vasetti', '250 g')],
  }),
  jam: pantry({
    name: 'Marmellata senza zuccheri aggiunti',
    aliases: ['marmellata', 'confettura'],
    packs: [pack(250, 'vasetto', 'vasetti', '250 g')],
  }),
  oliveOil: pantry({
    name: 'Olio extravergine',
    aliases: [
      'olio EVO',
      'olio extravergine',
      'olio extravergine di oliva',
      'olio d’oliva',
      'olio',
    ],
    // 750 ml pesano circa 690 g.
    packs: [pack(690, 'bottiglia', 'bottiglie', '750 ml')],
    keep: 'Pesalo o usa un cucchiaio: 10 g sono circa un cucchiaio.',
  }),
  tuna: pantry({
    name: 'Tonno al naturale',
    short: 'tonno',
    aliases: ['tonno al naturale', 'tonno'],
    packs: [pack(56, 'scatoletta', 'scatolette', '80 g')],
    keep: 'Una scatoletta da 80 g sgocciolata dà 56 g.',
  }),
  chickpeas: pantry({
    name: 'Ceci in scatola',
    short: 'ceci',
    aliases: ['ceci', 'ceci in scatola'],
    packs: [pack(240, 'barattolo', 'barattoli', '400 g')],
    group: 'legumi',
  }),
  beans: pantry({
    name: 'Fagioli in scatola',
    short: 'fagioli',
    aliases: ['fagioli', 'fagioli in scatola', 'cannellini', 'borlotti'],
    packs: [pack(240, 'barattolo', 'barattoli', '400 g')],
    group: 'legumi',
  }),
  lentils: pantry({
    name: 'Lenticchie in scatola',
    short: 'lenticchie',
    aliases: ['lenticchie', 'lenticchie in scatola'],
    packs: [pack(240, 'barattolo', 'barattoli', '400 g')],
    group: 'legumi',
  }),
  almonds: pantry({
    pieceGrams: 1,
    name: 'Mandorle',
    short: 'mandorle',
    aliases: ['mandorle'],
    packs: [box(200)],
    group: 'frutta secca',
  }),
  walnuts: pantry({
    pieceGrams: 5,
    name: 'Noci',
    short: 'noci',
    aliases: ['noci', 'gherigli di noce'],
    packs: [box(200)],
    group: 'frutta secca',
  }),
  peanutButter: pantry({
    name: 'Burro di arachidi',
    aliases: ['burro di arachidi', 'burro d’arachidi'],
    packs: [pack(350, 'vasetto', 'vasetti', '350 g')],
  }),
  darkChocolate: pantry({
    name: 'Cioccolato fondente',
    short: 'cioccolato fondente',
    aliases: ['cioccolato fondente', 'cioccolato'],
    packs: [pack(100, 'tavoletta', 'tavolette', '100 g')],
  }),
  tomatoSauce: pantry({
    name: 'Passata di pomodoro',
    aliases: ['passata di pomodoro', 'passata', 'sugo di pomodoro'],
    packs: [pack(700, 'bottiglia', 'bottiglie', '700 g')],
  }),
  frozenVegetables: frozenFood({
    name: 'Verdure surgelate',
    short: 'verdure',
    aliases: ['verdure surgelate', 'verdure miste', 'minestrone', 'verdure'],
    packs: [box(450)],
    group: 'verdura',
  }),
};
