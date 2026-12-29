/** Scrivere una pesata e l'obiettivo. */
import {
  deleteWeighIn,
  isTooLate,
  isValidWeight,
  saveWeighIn,
  setWeightGoal,
  surprisingChange,
  weighIns,
} from '../domain/weight.js';
import { state } from '../state.js';
import { $, inputValue, onClick } from '../ui/dom.js';
import { bigInputHtml, bindQuickSteps, fieldHtml } from '../ui/form.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { changeWithUndo } from '../ui/undo.js';
import { isDateKey, longDate, today } from '../utils/dates.js';
import { formatNumber, parseNumber } from '../utils/numbers.js';
import { capitalize } from '../utils/text.js';

const FIRST_KG = 70;
const STEPS = [-1, -0.1, 0.1, 1];

function warningHtml(date, isNew) {
  if (!isNew || date !== today() || !isTooLate()) return '';
  return '<p class="warning">Hai già mangiato o è passata la mattina: adesso pesi più che a digiuno. Per confrontare i numeri conviene aspettare domattina.</p>';
}

export function openWeighIn(date = today()) {
  const saved = state.weights[date];
  const isNew = saved == null;
  const kg = saved ?? weighIns().at(-1)?.kg ?? FIRST_KG;
  openSheet(`
    <h3>${isNew ? 'Pesata' : 'Correggi la pesata'}</h3>
    <div class="sheet-subtitle">Al mattino, prima di colazione e sempre sulla stessa bilancia.</div>
    ${warningHtml(date, isNew)}
    ${bigInputHtml({ id: 'weight-kg', value: formatNumber(kg), unit: 'kg', label: 'Peso', steps: STEPS })}
    ${fieldHtml({ id: 'weight-date', label: 'Giorno', value: date, type: 'date' })}
    <div id="weight-doubt" role="alert"></div>
    <button class="button is-primary" id="save-weight">Salva</button>
    ${isNew ? '' : '<button class="button is-danger" id="delete-weight">Elimina la pesata</button>'}`);
  bindQuickSteps('#weight-kg');
  $('#weight-date').max = today();
  let confirmed = '';
  onClick('#save-weight', () => {
    const newKg = parseNumber(inputValue('#weight-kg'));
    const newDate = inputValue('#weight-date');
    if (newKg == null || !isValidWeight(newKg)) {
      toast('Peso non valido');
      return;
    }
    if (!isDateKey(newDate) || newDate > today()) {
      toast('Giorno non valido');
      return;
    }
    const other = surprisingChange(newDate, newKg);
    const answer = `${newDate} ${newKg}`;
    if (other && confirmed !== answer) {
      confirmed = answer;
      $('#weight-doubt').innerHTML =
        `<p class="warning">${capitalize(longDate(other.date))} eri ${formatNumber(other.kg)} kg. Se ${formatNumber(newKg)} è giusto tocca ancora Salva.</p>`;
      return;
    }
    changeWithUndo(isNew ? 'Pesata salvata' : 'Pesata corretta', () =>
      saveWeighIn(newDate, newKg, isNew ? newDate : date),
    );
  });
  onClick('#delete-weight', () => changeWithUndo('Pesata eliminata', () => deleteWeighIn(date)));
}

export function openWeightGoal() {
  const kg = state.settings.weightGoal || weighIns().at(-1)?.kg || FIRST_KG;
  openSheet(`
    <h3>Obiettivo</h3>
    <div class="sheet-subtitle">È la linea tratteggiata del grafico.</div>
    ${bigInputHtml({ id: 'goal-kg', value: formatNumber(kg), unit: 'kg', label: 'Obiettivo', steps: STEPS })}
    <button class="button is-primary" id="save-goal">Salva</button>`);
  bindQuickSteps('#goal-kg');
  onClick('#save-goal', () => {
    const goal = parseNumber(inputValue('#goal-kg'));
    if (goal == null || !isValidWeight(goal)) {
      toast('Peso non valido');
      return;
    }
    changeWithUndo('Obiettivo salvato', () => setWeightGoal(goal));
  });
}
