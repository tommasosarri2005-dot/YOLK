/**
 * Service worker: fa funzionare l'app senza rete e la tiene aggiornata.
 *
 * Ogni versione scarica tutti i suoi file in una cache propria e li usa solo quando ci sono tutti:
 * così non si mescolano mai file di versioni diverse. Al momento del cambio la pagina si ricarica.
 *
 * A ogni pubblicazione va aumentato VERSION, qui e in js/config.js. Se si aggiunge un file va messo nell'elenco
 * (lo controlla `npm test`).
 */
const VERSION = 3;
const CACHE_NAME = `yolk-v${VERSION}`;
const PAGE = './index.html';

const FILES = [
  './index.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './css/base.css',
  './css/components.css',
  './css/diet.css',
  './css/home.css',
  './css/layout.css',
  './css/rows.css',
  './css/shopping.css',
  './css/week.css',
  './js/config.js',
  './js/data/example-diet.js',
  './js/data/foods.js',
  './js/data/group.js',
  './js/data/icons.js',
  './js/data/slots.js',
  './js/data/starter-diet.js',
  './js/device/service-worker.js',
  './js/device/share-file.js',
  './js/device/share-text.js',
  './js/domain/backup.js',
  './js/domain/calendar.js',
  './js/domain/diet-text.js',
  './js/domain/diets.js',
  './js/domain/foods.js',
  './js/domain/kitchen.js',
  './js/domain/meal-text.js',
  './js/domain/meals.js',
  './js/domain/packs.js',
  './js/domain/progress.js',
  './js/domain/reminders.js',
  './js/domain/shopping.js',
  './js/main.js',
  './js/state.js',
  './js/ui/check.js',
  './js/ui/dom.js',
  './js/ui/form.js',
  './js/ui/router.js',
  './js/ui/sheet.js',
  './js/ui/toast.js',
  './js/ui/viewport.js',
  './js/utils/dates.js',
  './js/utils/numbers.js',
  './js/utils/objects.js',
  './js/utils/text.js',
  './js/views/diet.js',
  './js/views/egg.js',
  './js/views/food-sheet.js',
  './js/views/header.js',
  './js/views/home.js',
  './js/views/import-diet.js',
  './js/views/ingredients.js',
  './js/views/meal-editor.js',
  './js/views/meal-list.js',
  './js/views/meal-sheet.js',
  './js/views/settings.js',
  './js/views/shopping-text.js',
  './js/views/shopping.js',
  './js/views/task-list.js',
  './js/views/week-nav.js',
  './js/views/week.js',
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

async function respond(request) {
  const cache = await caches.open(CACHE_NAME);
  const isPage = request.mode === 'navigate';
  const saved = await cache.match(isPage ? PAGE : request, { ignoreSearch: true });
  return saved || fetch(request);
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const isOwnFile = new URL(event.request.url).origin === self.location.origin;
  if (event.request.method === 'GET' && isOwnFile) event.respondWith(respond(event.request));
});
