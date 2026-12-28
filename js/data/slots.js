/**
 * I pasti della giornata, in ordine.
 * `aliases` sono i modi in cui può essere scritto in una dieta, senza accenti.
 * `time` è l'ora di solito, modificabile dalle impostazioni; dopo mezzanotte è 24 + ora.
 */
export const SLOTS = [
  { id: 'breakfast', name: 'Colazione', time: 8, aliases: ['colazione'] },
  {
    id: 'morning',
    name: 'Spuntino del mattino',
    time: 10.5,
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
  { id: 'lunch', name: 'Pranzo', time: 13, aliases: ['pranzo'] },
  {
    id: 'snack',
    name: 'Spuntino',
    time: 17,
    aliases: [
      'spuntino',
      'merenda',
      'spuntino pomeridiano',
      'spuntino pomeriggio',
      'spuntino del pomeriggio',
      'pomeriggio',
    ],
  },
  { id: 'dinner', name: 'Cena', time: 20, aliases: ['cena'] },
  {
    id: 'night',
    name: 'Spuntino di mezzanotte',
    time: 24,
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
