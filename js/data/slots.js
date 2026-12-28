/**
 * I pasti della giornata, in ordine.
 * `until` è l'ora in cui il pasto smette di essere "quello di adesso" (dopo mezzanotte: 24 + ora).
 */
export const SLOTS = [
  { id: 'breakfast', name: 'Colazione', until: 11, aliases: ['colazione'] },
  { id: 'lunch', name: 'Pranzo', until: 15.5, aliases: ['pranzo'] },
  {
    id: 'snack',
    name: 'Spuntino',
    until: 19,
    aliases: ['spuntino pomeridiano', 'spuntino', 'merenda'],
  },
  { id: 'dinner', name: 'Cena', until: 23, aliases: ['cena'] },
  {
    id: 'night',
    name: 'Spuntino di mezzanotte',
    until: 28,
    aliases: ['spuntino di mezzanotte', 'spuntino notte', 'mezzanotte', 'notte'],
  },
];

export const SLOT_IDS = SLOTS.map((slot) => slot.id);
export const slotName = (id) => SLOTS.find((slot) => slot.id === id).name;
