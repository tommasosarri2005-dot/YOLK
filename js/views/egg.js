/** L'uovo della giornata: il tuorlo ha uno spicchio per pasto e si riempie man mano. */
const CENTER_X = 58;
const CENTER_Y = 54;
const RADIUS = 25;
const GAP_DEGREES = 7;
const WHITE =
  'M56 8C82 4 104 20 108 44c4 22-6 34-22 44-14 9-20 14-38 12C24 98 6 82 8 58 9 42 18 36 26 26 34 16 42 10 56 8z';

function pointAt(degrees, radius = RADIUS) {
  const angle = ((degrees - 90) * Math.PI) / 180;
  const x = CENTER_X + radius * Math.cos(angle);
  const y = CENTER_Y + radius * Math.sin(angle);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

function sliceShape(index, total, className) {
  if (total === 1) {
    return `<circle cx="${CENTER_X}" cy="${CENTER_Y}" r="${RADIUS}" class="${className}"/>`;
  }
  const size = 360 / total;
  const start = index * size + GAP_DEGREES / 2;
  const end = (index + 1) * size - GAP_DEGREES / 2;
  const middle = pointAt((start + end) / 2, 2.6);
  const isLarge = end - start > 180 ? 1 : 0;
  return `<path class="${className}" d="M${middle}L${pointAt(start)}A${RADIUS} ${RADIUS} 0 ${isLarge} 1 ${pointAt(end)}z"/>`;
}

const SLICE_CLASS = { done: 'is-done', skipped: 'is-skipped' };

const wholeYolk = `
  <circle cx="${CENTER_X}" cy="${CENTER_Y}" r="${RADIUS + 1}" class="yolk-slice is-done"/>
  <path d="M43 46a17 17 0 019-9" class="yolk-shine"/>`;

/** @param {string[]} slices uno per pasto: "done", "skipped" oppure vuoto se è ancora da fare */
export function eggHtml(slices, label) {
  const isWhole = slices.length > 0 && slices.every((slice) => slice === 'done');
  const yolk = isWhole
    ? wholeYolk
    : slices
        .map((slice, index) =>
          sliceShape(index, slices.length, `yolk-slice ${SLICE_CLASS[slice] || ''}`),
        )
        .join('');
  return `
    <svg class="egg" viewBox="0 0 116 108" role="img" aria-label="${label}">
      <path d="${WHITE}" class="egg-white"/>
      ${yolk}
    </svg>`;
}
