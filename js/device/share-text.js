import { CANCELLED, FAILED, SHARED } from './share-file.js';

export const COPIED = 'copied';

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return COPIED;
  } catch {
    return FAILED;
  }
}

/** Apre il menu di condivisione o, dove non c'è, copia il testo. */
export async function shareText(text) {
  if (!navigator.share) return copyText(text);
  try {
    await navigator.share({ text });
    return SHARED;
  } catch (error) {
    return error?.name === 'AbortError' ? CANCELLED : copyText(text);
  }
}
