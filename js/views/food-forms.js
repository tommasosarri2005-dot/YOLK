/**
 * Le finestre che cambiano un alimento. Ricevono tutte `{ food, row, stock, monday, reopen }`:
 * la riga della spesa, la scorta di adesso e come tornare al dettaglio.
 */
import { AISLES } from '../data/foods.js';
import { countOrWeight, editFood, getFood, isCustomFood, weightText } from '../domain/foods.js';
import { clearCount, countFood, hasCount } from '../domain/pantry.js';
import { priceOf, priceUnit, setPrice } from '../domain/prices.js';
import { setBoughtAmount, suggestedGross } from '../domain/shopping.js';
import { alternativesFor, replaceEverywhere, replaceInWeek } from '../domain/swaps.js';
import { itemValues } from '../domain/nutrition.js';
import { $, inputValue, onClick } from '../ui/dom.js';
import { bigInputHtml, bindQuickSteps, fieldHtml, selectHtml } from '../ui/form.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import { formatNumber, parseNumber } from '../utils/numbers.js';
import { capitalize, countText, escapeHtml } from '../utils/text.js';
import { kcalDifference } from './amounts.js';
import { ingredientParts } from './ingredients.js';

const UNIT_NAMES = [
  ['g', 'Grammi'],
  ['ml', 'Millilitri'],
  ['pz', 'Pezzi'],
];

const unitText = (food) => (food.unit === 'pz' ? 'pezzi' : food.unit);
const stepsFor = (food) => (food.unit === 'pz' ? [-1, 1, 5, 10] : [-50, 50, 100, 500]);
const readAmount = (selector) => Math.max(0, parseNumber(inputValue(selector)) || 0);

/* ---------- Quanto ce n'è ---------- */

export function openStock({ food, stock, reopen }) {
  openSheet(`
    <h3>${escapeHtml(food.name)} in casa</h3>
    <div class="sheet-subtitle">Quanto ce n’è adesso, pulito? Scrivi 0 se è finito. La spesa si ricalcola da qui.</div>
    ${bigInputHtml({ id: 'stock', value: formatNumber(stock?.amount ?? 0), unit: unitText(food), label: 'Quantità in casa', steps: stepsFor(food) })}
    <button class="button is-primary" id="save-stock">Salva</button>
    ${hasCount(food.id) ? '<button class="button" id="clear-stock">Torna al conto automatico</button>' : ''}`);
  bindQuickSteps('#stock');
  onClick('#save-stock', () => {
    countFood(food.id, readAmount('#stock'));
    reopen();
  });
  onClick('#clear-stock', () => {
    clearCount(food.id);
    reopen();
  });
}

/* ---------- Quanto ne ho preso davvero ---------- */

export function openBoughtAmount({ food, row, monday, reopen }) {
  const note = food.yield ? ' Scrivi il peso con lo scarto, come sullo scontrino.' : '';
  openSheet(`
    <h3>Quanto ne hai preso?</h3>
    <div class="sheet-subtitle">${escapeHtml(food.name)}.${note} Quello che avanza passa alle settimane dopo.</div>
    ${bigInputHtml({ id: 'bought-amount', value: formatNumber(suggestedGross(food, row)), unit: unitText(food), label: 'Quantità presa', steps: stepsFor(food) })}
    <button class="button is-primary" id="save-bought">Salva</button>`);
  bindQuickSteps('#bought-amount');
  onClick('#save-bought', () => {
    setBoughtAmount(monday, food, readAmount('#bought-amount'));
    reopen();
  });
}

/* ---------- Prezzo ---------- */

export function openPrice({ food, reopen }) {
  const price = priceOf(food.id);
  openSheet(`
    <h3>Quanto costa?</h3>
    <div class="sheet-subtitle">${escapeHtml(food.name)}, prezzo per ${escapeHtml(priceUnit(food).label)}. Serve a stimare la spesa.</div>
    ${bigInputHtml({ id: 'price', value: price ? formatNumber(price.value) : '', unit: '€', label: 'Prezzo in euro', steps: [-1, -0.1, 0.1, 1] })}
    <button class="button is-primary" id="save-price">Salva</button>`);
  bindQuickSteps('#price');
  onClick('#save-price', () => {
    setPrice(food, readAmount('#price'));
    reopen();
  });
}

/* ---------- Sostituirlo ---------- */

/** L'uso più grande dà la quantità di esempio con cui confrontare le alternative. */
function exampleItem(food, row) {
  const amounts = (row?.uses || []).map(({ amount }) => amount).filter(Boolean);
  const usual = food.unit === 'pz' ? 1 : 100;
  return { food: food.id, amount: amounts.length ? Math.max(...amounts) : usual };
}

function optionsHtml(item) {
  const { similar, equivalent } = alternativesFor(item);
  const options = [...similar, ...equivalent];
  if (!options.length) return '<p class="meal-note">Non conosco un’alternativa equivalente.</p>';
  const rows = options.map((option) => {
    const { amount, name } = ingredientParts(option.item);
    return `
      <button class="row row-body" data-replacement="${option.food.id}">
        <b class="numeric amount">${amount}</b><span class="row-text"><b>${escapeHtml(capitalize(name))}</b></span>
        <span class="numeric kcal-difference">${kcalDifference(option.kcal)}</span>
      </button>`;
  });
  return `<div class="list">${rows.join('')}</div>`;
}

function openReplacement({ food, row }, { title, subtitle, replace }) {
  const item = exampleItem(food, row);
  openSheet(`
    <h3>${title}</h3>
    <div class="sheet-subtitle">${subtitle} Al posto di ${countOrWeight(food, item.amount)}${itemValues(item) ? ', con la differenza di calorie' : ''}:</div>
    ${optionsHtml(item)}`);
  onClick('[data-replacement]', ({ dataset }) => {
    const name = getFood(dataset.replacement).name.toLowerCase();
    changeWithUndo(
      (count) =>
        count
          ? `${capitalize(name)} in ${countText(count, 'pasto', 'pasti')}`
          : 'Nessun pasto da cambiare',
      () => replace(dataset.replacement),
    );
  });
}

export const openNotFound = (context) =>
  openReplacement(context, {
    title: 'Non l’hai trovato',
    subtitle: 'Cambia i pasti di questa settimana ancora da fare.',
    replace: (id) => replaceInWeek(context.monday, context.food.id, id),
  });

export const openReplaceEverywhere = (context) =>
  openReplacement(context, {
    title: 'Sostituisci ovunque',
    subtitle: 'Cambia la dieta in tutte le settimane.',
    replace: (id) => replaceEverywhere(context.food.id, id),
  });

/* ---------- Confezione, durata e reparto ---------- */

const packLabel = (food, amount) =>
  food.unit === 'pz' ? formatNumber(amount) : weightText(amount, food.unit);

function customFieldsHtml(food) {
  if (!isCustomFood(food.id)) return '';
  const [kcal = '', protein = '', carbs = '', fat = ''] = food.nutrition || [];
  const values = [
    ['kcal', 'Calorie', kcal],
    ['protein', 'Proteine', protein],
    ['carbs', 'Carboidrati', carbs],
    ['fat', 'Grassi', fat],
  ].map(([id, label, value]) =>
    fieldHtml({
      id: `value-${id}`,
      label,
      value: value === '' ? '' : formatNumber(value),
      inputMode: 'decimal',
    }),
  );
  return `
    ${fieldHtml({ id: 'food-name', label: 'Nome', value: food.name })}
    ${selectHtml({ id: 'food-unit', label: 'Si misura in', options: UNIT_NAMES, active: food.unit })}
    ${fieldHtml({ id: 'food-piece', label: 'Peso di un pezzo in grammi, se si conta', value: food.pieceGrams ? formatNumber(food.pieceGrams) : '', inputMode: 'decimal' })}
    <div class="section-title">Valori per 100 g, dall’etichetta</div>
    <div class="field-pair">${values.join('')}</div>`;
}

export function openFoodEditor({ food, reopen }) {
  const pack = food.packs?.[0];
  openSheet(`
    <h3>${escapeHtml(food.name)}</h3>
    <div class="sheet-subtitle">Come lo compri di solito.</div>
    ${customFieldsHtml(food)}
    ${fieldHtml({ id: 'pack-amount', label: `Contenuto di una confezione (${unitText(food)})`, value: pack ? formatNumber(pack.amount) : '', inputMode: 'decimal', hint: 'Vuoto se lo compri sfuso' })}
    ${fieldHtml({ id: 'food-lasts', label: 'Quanti giorni dura quello che avanza', value: String(food.lasts), inputMode: 'numeric' })}
    ${selectHtml({ id: 'food-aisle', label: 'Reparto', options: AISLES.map(({ id, name }) => [id, name]), active: food.aisle })}
    <button class="button is-primary" id="save-food">Salva</button>
    <button class="button" id="reset-food">Rimetti i valori di partenza</button>`);

  onClick('#save-food', () => {
    editFood(food.id, readFoodForm(food, pack));
    reopen();
  });
  onClick('#reset-food', () => {
    editFood(food.id, { packs: undefined, lasts: undefined, aisle: undefined });
    toast('Valori di partenza rimessi');
    reopen();
  });
}

/** Solo i campi cambiati: gli altri continuano a seguire il catalogo. */
function readFoodForm(food, pack) {
  const fields = {};
  const amount = parseNumber(inputValue('#pack-amount'));
  const lasts = Math.round(parseNumber(inputValue('#food-lasts')) || 0);
  const aisle = $('#food-aisle').value;
  if (amount !== (pack?.amount ?? null)) {
    const own = { amount, one: 'confezione', many: 'confezioni', size: packLabel(food, amount) };
    fields.packs = amount > 0 ? [own] : [];
  }
  if (lasts > 0 && lasts !== food.lasts) fields.lasts = lasts;
  if (aisle !== food.aisle) fields.aisle = aisle;
  return isCustomFood(food.id) ? { ...fields, ...readCustomFields(food) } : fields;
}

function readCustomFields(food) {
  const name = inputValue('#food-name') || food.name;
  const values = ['kcal', 'protein', 'carbs', 'fat'].map((id) =>
    parseNumber(inputValue(`#value-${id}`)),
  );
  const pieceGrams = parseNumber(inputValue('#food-piece'));
  return {
    name,
    unit: $('#food-unit').value,
    one: name.toLowerCase(),
    many: name.toLowerCase(),
    pieceGrams: pieceGrams > 0 ? pieceGrams : undefined,
    // Senza calorie i valori non servono; gli altri, se mancano, contano zero.
    nutrition: values[0] == null ? undefined : values.map((value) => value ?? 0),
  };
}
