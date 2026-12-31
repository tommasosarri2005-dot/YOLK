/**
 * Decide se mostrare l'animazione di apertura. Sta fuori dai moduli perché deve girare
 * prima che la pagina si disegni: altrimenti si vedrebbe per un attimo la Home.
 */
(function () {
  const LONGEST_COOKING_MS = 3 * 60 * 60 * 1000;

  /** Con qualcosa sul fuoco si va dritti al timer. */
  function isCooking() {
    try {
      const { startedAt } = JSON.parse(localStorage.getItem('yolk-v1')).cooking;
      return Date.now() - startedAt < LONGEST_COOKING_MS;
    } catch {
      return false;
    }
  }

  const [navigation] = performance.getEntriesByType('navigation');
  // "reload" è l'app che si ricarica da sola dopo un aggiornamento.
  const isOpening = !navigation || navigation.type === 'navigate';
  const isPhoneShaped = matchMedia('(max-aspect-ratio: 3/4)').matches;
  const wantsMotion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isOpening && isPhoneShaped && wantsMotion && !isCooking()) {
    document.documentElement.classList.add('is-opening');
    // La prima immagine dell'animazione serve subito; senza animazione non si scarica.
    const poster = document.createElement('link');
    poster.rel = 'preload';
    poster.as = 'image';
    poster.href = 'intro/poster.jpg';
    document.head.appendChild(poster);
  }
})();
