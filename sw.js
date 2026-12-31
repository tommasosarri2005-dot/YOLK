/**
 * Service worker: fa funzionare l'app senza rete e la tiene aggiornata.
 *
 * Ogni versione scarica tutti i suoi file in una cache propria e li usa solo quando ci sono tutti:
 * così non si mescolano mai file di versioni diverse. Al momento del cambio la pagina si ricarica.
 *
 * A ogni pubblicazione va aumentato VERSION, qui e in js/config.js. Se si aggiunge un file va messo nell'elenco
 * (lo controlla `npm test`).
 */
const VERSION = 9;
const CACHE_NAME = `yolk-v${VERSION}`;
const PAGE = './index.html';

const FILES = [
  './index.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './intro/egg.webp',
  './intro/intro.mp4',
  './intro/poster.jpg',
  './css/base.css',
  './css/components.css',
  './css/controls.css',
  './css/cook.css',
  './css/diet.css',
  './css/home.css',
  './css/intro.css',
  './css/layout.css',
  './css/rows.css',
  './css/shopping.css',
  './css/week.css',
  './css/weight.css',
  './js/config.js',
  './js/data/cooking.js',
  './js/data/example-diet.js',
  './js/data/foods.js',
  './js/data/group.js',
  './js/data/icons.js',
  './js/data/nutrition.js',
  './js/data/slots.js',
  './js/data/starter-diet.js',
  './js/device/service-worker.js',
  './js/device/share-file.js',
  './js/device/share-text.js',
  './js/device/sound.js',
  './js/device/wake-lock.js',
  './js/domain/backup.js',
  './js/domain/calendar.js',
  './js/domain/cooking.js',
  './js/domain/diary.js',
  './js/domain/diet-text.js',
  './js/domain/diets.js',
  './js/domain/foods.js',
  './js/domain/kitchen.js',
  './js/domain/leftovers.js',
  './js/domain/meal-text.js',
  './js/domain/meals.js',
  './js/domain/menu-text.js',
  './js/domain/nutrition.js',
  './js/domain/packs.js',
  './js/domain/pantry.js',
  './js/domain/prices.js',
  './js/domain/progress.js',
  './js/domain/reminders.js',
  './js/domain/saved-meals.js',
  './js/domain/shopping.js',
  './js/domain/stock.js',
  './js/domain/swaps.js',
  './js/domain/weight.js',
  './js/main.js',
  './js/opening-check.js',
  './js/state.js',
  './js/stormo/link-sheet.js',
  './js/stormo/shared-file.js',
  './js/stormo/weight-link.js',
  './js/stormo/weight-merge.js',
  './js/ui/check.js',
  './js/ui/dom.js',
  './js/ui/form.js',
  './js/ui/intro.js',
  './js/ui/router.js',
  './js/ui/sheet.js',
  './js/ui/toast.js',
  './js/ui/undo.js',
  './js/ui/viewport.js',
  './js/ui/weight-chart.js',
  './js/utils/dates.js',
  './js/utils/numbers.js',
  './js/utils/objects.js',
  './js/utils/text.js',
  './js/views/amounts.js',
  './js/views/cook-sheet.js',
  './js/views/day-extras.js',
  './js/views/day.js',
  './js/views/diet.js',
  './js/views/egg.js',
  './js/views/food-forms.js',
  './js/views/food-sheet.js',
  './js/views/foods-page.js',
  './js/views/forgotten-sheet.js',
  './js/views/guide-sheet.js',
  './js/views/header.js',
  './js/views/home.js',
  './js/views/import-diet.js',
  './js/views/ingredients.js',
  './js/views/links.js',
  './js/views/meal-editor.js',
  './js/views/meal-list.js',
  './js/views/meal-sheet.js',
  './js/views/pantry.js',
  './js/views/pause-sheet.js',
  './js/views/preferences.js',
  './js/views/progress-page.js',
  './js/views/reminders-sheet.js',
  './js/views/settings.js',
  './js/views/shopping-list.js',
  './js/views/shopping-text.js',
  './js/views/shopping.js',
  './js/views/storage-tips.js',
  './js/views/task-list.js',
  './js/views/template-day.js',
  './js/views/values-sheet.js',
  './js/views/week-nav.js',
  './js/views/week.js',
  './js/views/weight-sheet.js',
  './js/views/weight.js',
  './js/views/welcome.js',
];

async function install() {
  const cache = await caches.open(CACHE_NAME);
  // "reload" salta la cache del browser: servono i file appena pubblicati.
  await cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })));
  await self.skipWaiting();
}

async function activate() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)));
  await self.clients.claim();
}

/** Safari chiede i video a pezzi ("Range") e vuole indietro proprio quel pezzo. */
async function cutRange(response, range) {
  const file = await response.blob();
  const [, from, to] = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = from ? Number(from) : Math.max(0, file.size - Number(to));
  const end = from && to ? Math.min(Number(to), file.size - 1) : file.size - 1;
  return new Response(file.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': response.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${file.size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

async function respond(request) {
  const cache = await caches.open(CACHE_NAME);
  const isPage = request.mode === 'navigate';
  const saved = await cache.match(isPage ? PAGE : request, { ignoreSearch: true });
  const range = request.headers.get('Range');
  if (saved && range) return cutRange(saved, range);
  return saved || fetch(request);
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const isOwnFile = new URL(event.request.url).origin === self.location.origin;
  if (event.request.method === 'GET' && isOwnFile) event.respondWith(respond(event.request));
});
