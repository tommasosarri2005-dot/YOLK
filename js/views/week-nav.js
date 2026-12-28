/** Il passaggio da una settimana all'altra, uguale in Settimana e Spesa. */
import { ICONS } from '../data/icons.js';
import { weekRangeDates } from '../domain/calendar.js';
import { onClick } from '../ui/dom.js';
import { rangeText } from '../utils/dates.js';

/** Le date della dieta in quella settimana, "4 – 10 gen". */
export function weekRangeText(monday) {
  const dates = weekRangeDates(monday);
  return rangeText(dates[0], dates.at(-1));
}

export function weekNavHtml(weeks, monday) {
  const index = weeks.indexOf(monday);
  const button = (step, icon, label) =>
    `<button class="icon-button" data-week-step="${step}" aria-label="${label}" ${weeks[index + step] ? '' : 'disabled'}>${icon}</button>`;
  return `
    <div class="week-nav">
      ${button(-1, ICONS.chevronLeft, 'Settimana prima')}
      <div><b>Settimana ${index + 1} di ${weeks.length}</b><span>${weekRangeText(monday)}</span></div>
      ${button(1, ICONS.chevronRight, 'Settimana dopo')}
    </div>`;
}

/** @param {(monday: string, direction: 'left' | 'right') => void} onChange */
export function bindWeekNav(weeks, monday, onChange) {
  onClick('[data-week-step]', ({ dataset }) => {
    const step = Number(dataset.weekStep);
    onChange(weeks[weeks.indexOf(monday) + step], step > 0 ? 'right' : 'left');
  });
}
