/**
 * I pasti della giornata, in ordine.
 * `aliases` sono i modi in cui può essere scritto in una dieta, senza accenti.
 * `until` è l'ora in cui il pasto smette di essere "quello di adesso" (dopo mezzanotte: 24 + ora).
 */
export const SLOTS = [
  { id: 'breakfast', name: 'Colazione', until: 10.5, aliases: ['colazione'] },
  {
    id: 'morning',
    name: 'Spuntino del mattino',
    until: 12,
    aliases: [
      'spuntino del mattino',
      'spuntino della mattina',
      'spuntino mattina',
      'spuntino mattutino',
      'spuntino di meta mattina',
      'spuntino meta mattina',
      'meta mattina',
    ],
  },
  { id: 'lunch', name: 'Pranzo', until: 15.5, aliases: ['pranzo'] },
  {
    id: 'snack',
    name: 'Spuntino',
    until: 19,
    aliases: [
      'spuntino',
      'merenda',
      'spuntino pomeridiano',
      'spuntino pomeriggio',
      'spuntino del pomeriggio',
      'pomeriggio',
    ],
  },
  { id: 'dinner', name: 'Cena', until: 23, aliases: ['cena'] },
  {
    id: 'night',
    name: 'Spuntino di mezzanotte',
    until: 28,
    aliases: [
      'spuntino di mezzanotte',
      'spuntino notte',
      'spuntino serale',
      'dopo cena',
      'mezzanotte',
      'notte',
    ],
  },
];

export const SLOT_IDS = SLOTS.map((slot) => slot.id);
export const slotName = (id) => SLOTS.find((slot) => slot.id === id).name;
