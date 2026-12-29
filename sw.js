const CACHE_NAME = 'arcade-hub-v185';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/main.css',
  './core/app.js',
  './core/thumbnails.js',
  './core/firebase.js',
  './core/auth.js',
  './core/leaderboard.js',
  './core/ui-auth.js',
  './core/ui-admin.js',
  './core/ui-leaderboard.js',
  './core/game-interface.js',
  './core/storage.js',
  './core/sound.js',
  './core/orientation.js',
  './games/_shared/sfx.js',
  './games/_shared/loop.js',
  './games/_shared/canvas.js',
  './games/_shared/label.js',
  './games/_shared/sheet.js',
  './games/registry.js',
  './games/ns-stairs/index.js',
  './games/big-two/index.js',
  './games/big-two/art.js',
  './games/big-two/brain.js',
  './games/big-two/rules.js',
  './games/mosquito-defense/index.js',
  './games/mosquito-defense/art.js',
  './games/mosquito-defense/rules.js',
  './games/gold-miner/index.js',
  './games/gold-miner/art.js',
  './games/alishan-train/index.js',
  './games/alishan-train/art.js',
  './games/alishan-train/maps.js',
  './games/bowling/index.js',
  './games/bowling/alley.js',
  './games/bowling/film.js',
  './games/bowling/physics.js',
  './games/bowling/score.js',
  './games/dark-chess/index.js',
  './games/dark-chess/brain.js',
  './games/dark-chess/rules.js',
  './games/dark-chess/table.js',
  './games/shrimp-pond/index.js',
  './games/shrimp-pond/art.js',
  './games/alley-cars/index.js',
  './games/alley-cars/art.js',
  './games/alley-cars/levels.js',
  './games/alley-cars/solver.js',
  './games/new-year-fireworks/index.js',
  './games/new-year-fireworks/city.js',
  './games/home-run/index.js',
  './games/home-run/flight.js',
  './games/home-run/players.js',
  './games/home-run/stadium.js',
  './games/billiards/index.js',
  './games/billiards/physics.js',
  './games/billiards/balls.js',
  './games/snack-link/index.js',
  './games/snack-link/art.js',
  './games/snack-link/market.js',
  './games/minesweeper/index.js',
  './games/minesweeper/logic.js',
  './games/minesweeper/view.js',
  './games/fruit-slice/index.js',
  './games/mahjong-merge/index.js',
  './games/pipe-garden/index.js',
  './games/temple-drum/index.js',
  './games/chick-home/index.js',
  './games/sheep-count/index.js',
  './games/rubber-band/index.js',
  './games/sky-lantern/index.js',
  './games/coin-pusher/index.js',
  './games/traffic-police/index.js',
  './games/bento-rush/index.js',
  './games/bubble-wrap/index.js',
  './games/pendulum-cup/index.js',
  './games/monkey-swing/index.js',
  './games/fishball-spin/index.js',
  './games/claw-machine/index.js',
  './games/night-change/index.js',
  './games/takoyaki-flip/index.js',
  './games/pancake-cut/index.js',
  './games/night-elevator/index.js',
  './games/night-elevator/scene.js',
  './games/night-elevator/audio.js',
  './games/boba-merge/index.js',
  './games/night-mouse/index.js',
  './games/goldfish-scoop/index.js',
  './games/soft-serve/index.js',
  './games/soft-serve/ink.js',
  './games/soft-serve/sim.js',
  './games/soft-serve/view.js',
  './games/snake/index.js',
  './games/snake/core.js',
  './games/snake/art.js',
  './games/brick-breaker/index.js',
  './games/candy-crush/index.js',
  './games/candy-crush/art.js',
  './games/candy-crush/levels.js',
  './games/arcade-hoops/index.js',
  './games/arcade-hoops/scene.js',
  './games/burger-stack/index.js',
  './games/snack-hole/index.js',
  './games/snack-hole/art.js',
  './vendor/three.module.min.js',
  './games/taipei-street/audio.js',
  './games/taipei-street/city/blocks.js',
  './games/taipei-street/city/metro.js',
  './games/taipei-street/city/net.js',
  './games/taipei-street/city/piers.js',
  './games/taipei-street/city/roads.js',
  './games/taipei-street/city/sites.js',
  './games/taipei-street/city/shops.js',
  './games/taipei-street/config.js',
  './games/taipei-street/data/metro.json',
  './games/taipei-street/data/people.bin',
  './games/taipei-street/data/real.json',
  './games/taipei-street/data/shops.json',
  './games/taipei-street/data/south-roads.json',
  './games/taipei-street/data/south-scenery.json',
  './games/taipei-street/data/south-shops.json',
  './games/taipei-street/index.js',
  './games/taipei-street/sim/cars.js',
  './games/taipei-street/sim/city.js',
  './games/taipei-street/sim/damage.js',
  './games/taipei-street/sim/drive.js',
  './games/taipei-street/sim/fight.js',
  './games/taipei-street/sim/jobs.js',
  './games/taipei-street/sim/makes.js',
  './games/taipei-street/sim/peds.js',
  './games/taipei-street/sim/talk.js',
  './games/taipei-street/sim/police.js',
  './games/taipei-street/sim/shove.js',
  './games/taipei-street/sim/trains.js',
  './games/taipei-street/view/chunks.js',
  './games/taipei-street/view/cockpit.js',
  './games/taipei-street/view/crowd.js',
  './games/taipei-street/view/hud.js',
  './games/taipei-street/view/map.js',
  './games/taipei-street/view/mesher.js',
  './games/taipei-street/view/metro.js',
  './games/taipei-street/view/models.js',
  './games/taipei-street/view/people.js',
  './games/taipei-street/view/rides.js',
  './games/taipei-street/view/road.js',
  './games/taipei-street/view/scene.js',
  './games/taipei-street/view/signs.js',
  './games/taipei-street/view/skeleton.js',
  './games/taipei-street/view/sky.js',
  './games/taipei-street/view/style.js',
  './games/taipei-street/view/textures.js',
  './games/taipei-street/view/fists.js',
  './games/taipei-street/view/fuxing.js',
  './games/taipei-street/view/grime.js',
  './games/taipei-street/view/post.js',
  './games/taipei-street/view/trees.js',
  './games/taipei-street/view/wreck.js',
  './games/taipei-commute/audio.js',
  './games/taipei-commute/config.js',
  './games/taipei-commute/index.js',
  './games/taipei-commute/data/taipei-roads.json',
  './games/taipei-commute/data/taipei-scenery.json',
  './games/taipei-commute/map/geom.js',
  './games/taipei-commute/map/graph.js',
  './games/taipei-commute/map/loader.js',
  './games/taipei-commute/map/osm.js',
  './games/taipei-commute/map/pathfind.js',
  './games/taipei-commute/map/projection.js',
  './games/taipei-commute/sim/collision.js',
  './games/taipei-commute/sim/rules.js',
  './games/taipei-commute/sim/scooter.js',
  './games/taipei-commute/sim/signals.js',
  './games/taipei-commute/sim/traffic.js',
  './games/taipei-commute/sim/world.js',
  './games/taipei-commute/view/camera.js',
  './games/taipei-commute/view/hud.js',
  './games/taipei-commute/view/minimap.js',
  './games/taipei-commute/view/picker.js',
  './games/taipei-commute/view/renderer.js',
  './games/taipei-commute/view/sprites.js',
  './games/taipei-commute/view/style.js',
  './games/xinhai-tunnel/index.js',
  './games/xinhai-tunnel/game.js',
  './games/tetris/index.js',
  './games/fc-bubble-bobble/index.js',
  './games/fc-bubble-bobble/sprites.js',
  './games/fc-bubble-bobble/audio.js',
  './games/fc-bubble-bobble/levels.js',
  './games/bubble-bobble/index.js',
  './games/bubble-bobble/art.js',
  './games/bubble-bobble/stages.js',
  './games/retro-pinball/index.js',
  './games/retro-pinball/art.js',
  './games/battle-city/index.js',
  './games/battle-city/art.js',
  './games/pac-maze/index.js',
  './games/space-invaders/index.js',
  './games/reflex-duel/index.js',
  './games/speed-mash/index.js',
  './games/road-fighter/index.js',
  './games/_shared/quiz.js',
  './games/_shared/taiwan-art.js',
  './games/taiwan-trivia/index.js',
  './games/taiwan-trivia/questions.js',
  './games/taiwan-shop-guess/index.js',
  './games/taiwan-shop-guess/shops.js',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    // no-cache：向伺服器確認過才存，避免把瀏覽器暫存的舊檔存進新版本
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS.map((url) => new Request(url, { cache: 'no-cache' }))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

const CORE_URLS = new Set(CORE_ASSETS.map((url) => new URL(url, self.location.href).href));

function fetchAndStore(request) {
  return fetch(request, { cache: 'no-cache' }).then((response) => {
    if (response && response.status === 200) {
      const clone = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
    }
    return response;
  });
}

// 大廳檔案：先用已存的版本立刻開啟，同時在背景更新；其他同網域檔案（例如水族箱）仍以網路為主
// NEVER intercept cross-origin APIs (Firebase/Firestore streaming)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (!event.request.url.startsWith(self.location.origin)) return;

  if (CORE_URLS.has(event.request.url)) {
    const fresh = fetchAndStore(event.request);
    event.waitUntil(fresh.catch(() => {}));
    event.respondWith(
      caches
        .open(CACHE_NAME)
        .then((cache) => cache.match(event.request))
        .then((cached) => cached || fresh)
    );
    return;
  }

  event.respondWith(fetchAndStore(event.request).catch(() => caches.match(event.request)));
});
