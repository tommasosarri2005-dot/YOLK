/**
 * I pasti della giornata, in ordine.
 * `from` serve per dire da dove avanza qualcosa.
 * `aliases` sono i modi in cui può essere scritto in una dieta, senza accenti.
 * `time` è l'ora di solito, modificabile dalle impostazioni; dopo mezzanotte è 24 + ora.
 */
export const SLOTS = [
  { id: 'breakfast', name: 'Colazione', from: 'dalla colazione', time: 8, aliases: ['colazione'] },
  {
    id: 'morning',
    name: 'Spuntino del mattino',
    from: 'dallo spuntino del mattino',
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
  { id: 'lunch', name: 'Pranzo', from: 'dal pranzo', time: 13, aliases: ['pranzo'] },
  {
    id: 'snack',
    name: 'Spuntino',
    from: 'dallo spuntino',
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
  { id: 'dinner', name: 'Cena', from: 'dalla cena', time: 20, aliases: ['cena'] },
  {
    id: 'night',
    name: 'Spuntino di mezzanotte',
    from: 'dallo spuntino di mezzanotte',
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
const findSlot = (id) => SLOTS.find((slot) => slot.id === id);
export const slotName = (id) => findSlot(id).name;
export const slotOrigin = (id) => findSlot(id).from;
