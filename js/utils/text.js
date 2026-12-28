const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Da usare per ogni testo scritto dall'utente che finisce nell'HTML. */
export const escapeHtml = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]);

/** Per cercare e confrontare senza badare a maiuscole e accenti. */
export const normalizeText = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export const plural = (count, one, many) => (count === 1 ? one : many);

/** "1 pasto", "4 pasti" */
export const countText = (count, one, many) => `${count} ${plural(count, one, many)}`;

/** ["pane", "olio", "uova"] -> "pane, olio e uova" */
export const listText = (list) =>
  list.length > 1 ? `${list.slice(0, -1).join(', ')} e ${list.at(-1)}` : list[0] || '';
