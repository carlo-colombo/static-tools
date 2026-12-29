const CACHE_NAME = 'static-tools-v16';
const ASSETS = [
  './',
  './index.html',
  './scoundrel/',
  './scoundrel/index.html',
  './the-mind/',
  './the-mind/index.html',
  './mint-works/',
  './mint-works/index.html',
  './pcparts/',
  './pcparts/index.html',
  './pcparts/css/app.css',
  './pcparts/vendor/vue.esm-browser.prod.js',
  './pcparts/js/main.js',
  './pcparts/js/store.js',
  './pcparts/js/engine-client.js',
  './pcparts/js/food.js',
  './pcparts/js/cards-data.js',
  './pcparts/js/engine/rules.js',
  './pcparts/js/worker/game-worker.js',
  './pcparts/js/components/App.js',
  './pcparts/js/components/StatusBar.js',
  './pcparts/js/components/ActionBar.js',
  './pcparts/js/components/CardFace.js',
  './pcparts/js/components/RigGrid.js',
  './pcparts/js/components/ReservePanel.js',
  './pcparts/js/components/SupplyBoard.js',
  './pcparts/js/components/AutomaPanel.js',
  './pcparts/js/components/Leaderboard.js',
  './pcparts/js/components/modals/BaseModal.js',
  './pcparts/js/components/modals/SetupModal.js',
  './pcparts/js/components/modals/PlayModal.js',
  './pcparts/js/components/modals/DrawModal.js',
  './pcparts/js/components/modals/ScrewsModal.js',
  './pcparts/js/components/modals/PowersModal.js',
  './pcparts/js/components/modals/GameOverModal.js',
  './split-flap/',
  './split-flap/index.html',
  './mini-rogue/',
  './mini-rogue/index.html',
  './mutuo/',
  './mutuo/index.html',
  './mutuo/calc.mjs',
  './manifest.json',
  './icon-192.svg',
  './icon-512.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
