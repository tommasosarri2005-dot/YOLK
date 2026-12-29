/* Icone SVG 24x24 dell'interfaccia, nello stesso tratto di IRON e Tartan. */
const outline = (shapes, width = 2) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`;

export const ICONS = {
  scale: outline(
    '<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M7.5 11.5a4.5 4.5 0 019 0zM12 11.5l1.4-2"/>',
  ),
  check: outline('<path d="M5 12.5l4.5 4.5L19 7"/>', 3),
  close: outline('<path d="M6 6l12 12M18 6L6 18"/>', 2.4),
  plus: outline('<path d="M12 5v14M5 12h14"/>', 2.6),
  edit: outline('<path d="M4 20h4L19 9l-4-4L4 16z"/>', 2.2),
  chevronLeft: outline('<path d="M15 5l-7 7 7 7"/>', 2.4),
  chevronRight: outline('<path d="M9 5l7 7-7 7"/>', 2.4),
  share: outline(
    '<path d="M12 15V4M8 7.5L12 3.5l4 4M5 12v6.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V12"/>',
  ),
  snow: outline(
    '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2"/>',
    1.8,
  ),
  drop: outline('<path d="M12 3.5c3.5 4 5.5 6.8 5.5 9.7a5.5 5.5 0 01-11 0c0-2.9 2-5.7 5.5-9.7z"/>'),
  egg: outline('<path d="M12 3.5c3.3 0 6 5.3 6 9.3a6 6 0 01-12 0c0-4 2.7-9.3 6-9.3z"/>'),
  moon: outline('<path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z"/>'),
  cart: outline(
    '<path d="M5 9h14l-1.2 9.3a2 2 0 01-2 1.7H8.2a2 2 0 01-2-1.7zM8.5 9V7.5a3.5 3.5 0 017 0V9"/>',
  ),
  swap: outline('<path d="M7 4L3.5 7.5 7 11M3.5 7.5H18M17 13l3.5 3.5L17 20M20.5 16.5H6"/>'),
  flame: outline(
    '<path d="M12 3c.5 3.5-4.5 5.5-4.5 10.5a4.8 4.8 0 009.6.3c0-2-1-3.3-1.8-4.3-.3 1.5-1 2.2-1.8 2.5.5-3-.2-6.5-1.5-9z"/>',
  ),
  star: outline('<path d="M12 4l2.4 5 5.5.7-4 3.8 1 5.5L12 16.3 7.1 19l1-5.5-4-3.8L9.6 9z"/>'),
  trash: outline('<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>'),
  clock: outline('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  info: outline('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>'),
  up: outline('<path d="M6 14l6-6 6 6"/>', 2.4),
  down: outline('<path d="M6 10l6 6 6-6"/>', 2.4),
  glass:
    '<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M3 2h18l-2 22a2 2 0 01-2 1.8H7A2 2 0 015 24z"/></svg>',
  calendar: outline(
    '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  ),
  settings: outline(
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  ),
};
