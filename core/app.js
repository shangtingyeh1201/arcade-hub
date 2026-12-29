import { GAMES } from '../games/registry.js';
import { validateGameInstance } from './game-interface.js';
import { storage } from './storage.js';
import { sound } from './sound.js';
import { sfx } from '../games/_shared/sfx.js';
import { fitCanvasToContainer } from '../games/_shared/canvas.js';
import { orientationManager } from './orientation.js';
import { authService } from './auth.js';
import { leaderboard } from './leaderboard.js';
import { initAuthUI } from './ui-auth.js';
import { initLeaderboardModal, renderLeaderboardRows } from './ui-leaderboard.js';
import { initAdminUI } from './ui-admin.js';
import { flattenThumbnail, renderGameThumbnail } from './thumbnails.js';

// ==================== DOM References ====================
const lobbyView = document.getElementById('lobby-view');
const gameView = document.getElementById('game-view');
const gameGrid = document.getElementById('game-grid');
const categoryFilter = document.getElementById('category-filter');
const viewTabs = document.getElementById('view-tabs');
const searchInput = document.getElementById('lobby-search');
const btnSearchClear = document.getElementById('btn-search-clear');
const hero = document.getElementById('hero');
const heroTitle = document.getElementById('hero-title');
const heroDesc = document.getElementById('hero-desc');
const heroArt = document.getElementById('hero-art');
const btnHeroPlay = document.getElementById('btn-hero-play');
const btnRandomGame = document.getElementById('btn-random-game');

const statGameCount = document.getElementById('stat-game-count');
const statTotalPlays = document.getElementById('stat-total-plays');
const statTotalScore = document.getElementById('stat-total-score');

const btnInstallPwa = document.getElementById('btn-install-pwa');
const btnSoundToggle = document.getElementById('btn-sound-toggle');
const btnGameSound = document.getElementById('btn-game-sound');
const btnToggleHint = document.getElementById('btn-toggle-hint');
const btnTogglePad = document.getElementById('btn-toggle-pad');
const btnBackLobby = document.getElementById('btn-back-lobby');
const btnRestartHud = document.getElementById('btn-restart-hud');
const btnPause = document.getElementById('btn-pause');

const hudGameTitle = document.getElementById('hud-game-title');
const hudScore = document.getElementById('hud-score');
const hudBest = document.getElementById('hud-best');
const gameHintBar = document.getElementById('game-hint-bar');
const gameContainer = document.getElementById('game-container');

const pauseOverlay = document.getElementById('pause-overlay');
const pauseGameHint = document.getElementById('pause-game-hint');
const btnResume = document.getElementById('btn-resume');
const btnRestartPause = document.getElementById('btn-restart-pause');
const btnExitPause = document.getElementById('btn-exit-pause');
const btnHomePause = document.getElementById('btn-home-pause');

const gameoverOverlay = document.getElementById('gameover-overlay');
const gameoverBadge = document.getElementById('gameover-badge');
const finalScoreEl = document.getElementById('final-score');
const finalBestEl = document.getElementById('final-best');
const gameoverMetaEl = document.getElementById('gameover-meta');
const gameoverLbList = document.getElementById('gameover-lb-list');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnExitGameover = document.getElementById('btn-exit-gameover');
const btnHomeGameover = document.getElementById('btn-home-gameover');

const orientationOverlay = document.getElementById('orientation-overlay');
const orientationTitle = document.getElementById('orientation-title');
const orientationDesc = document.getElementById('orientation-desc');
const btnDismissOrientation = document.getElementById('btn-dismiss-orientation');

const mobileControls = document.getElementById('mobile-controls');
const ctrlDpad = document.getElementById('ctrl-dpad');
const ctrlDpadAction = document.getElementById('ctrl-dpad-action');
const ctrlPlatformer = document.getElementById('ctrl-platformer');
const ctrlTetris = document.getElementById('ctrl-tetris');
const ctrlLr = document.getElementById('ctrl-lr');

// ==================== App State ====================
let activeGameMeta = null;
let activeGameInstance = null;
let activeCategory = 'all';
let activeView = 'all'; // 'all' | 'hot' | 'recent' | 'fav'
let searchQuery = '';
let isPaused = false;
let isGameOver = false;
let deferredInstallPrompt = null;
let overSeq = 0; // 排行榜結果只給最近一次結束的那一局

// 圖示定義在 index.html 的 SVG symbol
const icon = (name, cls = '') =>
  `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

const CATEGORY_LABELS = {
  retro: '紅白機',
  casual: '休閒小品',
  reflex: '反應競速',
  trivia: '台灣特色'
};

// ==================== Auth & Leaderboard UI ====================
const authUI = initAuthUI({
  onLoginSuccess: ({ user }) => {
    leaderboard.flushPending(user);
    renderLobby();
  }
});

const lbModal = initLeaderboardModal(GAMES, () => authService.getCurrentUser());
initAdminUI(GAMES);

// ==================== Sound UI ====================
function syncSoundButtons() {
  const enabled = storage.isSoundEnabled();
  const markup = icon(enabled ? 'sound' : 'mute');
  btnSoundToggle.innerHTML = markup;
  btnGameSound.innerHTML = markup;
}

function toggleSound() {
  const next = !storage.isSoundEnabled();
  storage.setSoundEnabled(next);
  syncSoundButtons();
  if (next) sound.playClick();
}

// ==================== Lobby Rendering ====================
function updateCategoryCounts() {
  const counts = { all: GAMES.length, retro: 0, casual: 0, reflex: 0, trivia: 0 };
  for (const g of GAMES) {
    if (g.category in counts) counts[g.category]++;
  }
  categoryFilter.querySelectorAll('.cat-count[data-count]').forEach((el) => {
    const key = el.dataset.count;
    el.textContent = String(counts[key] ?? 0);
  });
}

function getFilteredGames() {
  const q = searchQuery.trim().toLowerCase();
  const favSet = new Set(storage.getFavorites());

  let list = GAMES.filter((g) => {
    if (activeCategory !== 'all' && g.category !== activeCategory) return false;
    if (activeView === 'hot' && !g.hot) return false;
    if (activeView === 'fav' && !favSet.has(g.id)) return false;
    if (activeView === 'recent' && (storage.getGameStats(g.id).playCount || 0) === 0) return false;
    if (q) {
      const hay = `${g.title} ${g.description} ${CATEGORY_LABELS[g.category] || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (activeView === 'recent') {
    list = [...list].sort(
      (a, b) => (storage.getGameStats(b.id).lastPlayed || 0) - (storage.getGameStats(a.id).lastPlayed || 0)
    );
  }
  return list;
}

// 今日推薦：依日期從熱門遊戲輪流挑一款
function getFeaturedGame() {
  const hot = GAMES.filter((g) => g.hot);
  const now = new Date();
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return hot[day % hot.length] || GAMES[0];
}

let shownFeatured = null;
function renderHero() {
  hero.classList.toggle('hidden', Boolean(searchQuery.trim()));
  const game = getFeaturedGame();
  if (game === shownFeatured) return;
  shownFeatured = game;
  heroTitle.textContent = game.title;
  heroDesc.textContent = game.description;
  heroArt.innerHTML = renderGameThumbnail(game);
}

function openGame(game) {
  sound.playClick();
  if (game.externalUrl) {
    storage.recordPlay(game.id);
    window.location.href = game.externalUrl;
    return;
  }
  authUI.requireAuth(() => launchGame(game));
}

function renderLobby() {
  renderHero();
  const gameIds = GAMES.map((g) => g.id);
  const summary = storage.getSummary(gameIds);

  statGameCount.textContent = String(GAMES.length);
  statTotalPlays.textContent = summary.totalPlays.toLocaleString();
  statTotalScore.textContent = summary.totalHighScore.toLocaleString();
  updateCategoryCounts();

  const filtered = getFilteredGames();

  if (filtered.length === 0) {
    gameGrid.innerHTML = `
      <div class="empty-grid-state">
        <p>${activeView === 'fav' ? '還沒收藏任何遊戲，點卡片右上角的 ♡ 即可收藏！' : activeView === 'recent' ? '目前還沒有遊玩紀錄，快挑一款開玩吧！' : '找不到符合條件的遊戲，換個關鍵字試試看。'}</p>
      </div>
    `;
    return;
  }

  const cards = filtered.map(getGameCard);
  // 順序沒變就不動畫面
  const unchanged = cards.length === gameGrid.children.length && cards.every((card, i) => card === gameGrid.children[i]);
  if (!unchanged) gameGrid.replaceChildren(...cards);
  flattenCovers();
}

// 卡片只建立一次，之後只更新收藏與最高分
const gameCards = new Map();

// 首頁閒下來時，一張一張把封面拍成圖片，捲動才會順
const newCovers = [];
let flattening = false;

function flattenCovers() {
  if (flattening || !newCovers.length) return;
  flattening = true;
  const later = window.requestIdleCallback ? (fn) => window.requestIdleCallback(fn, { timeout: 2000 }) : (fn) => setTimeout(fn, 80);
  const step = async () => {
    // 玩遊戲或切到別的分頁時先不做
    if (document.hidden || document.body.classList.contains('in-game')) {
      setTimeout(step, 1500);
      return;
    }
    const img = newCovers.shift();
    if (!img) {
      flattening = false;
      return;
    }
    await flattenThumbnail(img).catch(() => {});
    later(step);
  };
  later(step);
}

function getGameCard(game) {
  let entry = gameCards.get(game.id);
  if (!entry) {
    entry = createGameCard(game);
    gameCards.set(game.id, entry);
  }
  const { card, favBtn, metaLabel } = entry;
  const { highScore } = storage.getGameStats(game.id);
  const fav = storage.isFavorite(game.id);
  favBtn.classList.toggle('is-fav', fav);
  favBtn.setAttribute('aria-label', `${fav ? '取消收藏' : '收藏'} ${game.title}`);
  favBtn.setAttribute('aria-pressed', String(fav));
  metaLabel.classList.toggle('card-best', highScore > 0);
  metaLabel.textContent = highScore > 0 ? `最高 ${highScore.toLocaleString()}` : CATEGORY_LABELS[game.category] || '街機';
  return card;
}

function createGameCard(game) {
  const card = document.createElement('div');
  card.className = 'game-card';
  card.setAttribute('role', 'listitem');
  card.tabIndex = 0;
  card.innerHTML = `
    <div class="game-card-banner">
      ${renderGameThumbnail(game)}
      <button class="card-fav-btn" type="button">${icon('heart')}</button>
      <span class="card-play" aria-hidden="true">${icon('play', 'ic-fill')}</span>
    </div>
    <div class="game-card-body">
      <h2>${game.title}</h2>
      <p>${game.description}</p>
      <div class="game-card-meta">
        <span></span>
        <button class="card-lb-btn" type="button" aria-label="查看 ${game.title} 排行榜">${icon('trophy')}排行</button>
      </div>
    </div>
  `;

  const cover = card.querySelector('.game-thumb-svg');
  if (cover) newCovers.push(cover);

  const favBtn = card.querySelector('.card-fav-btn');
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sound.playClick();
    storage.toggleFavorite(game.id);
    renderLobby();
  });

  const lbBtn = card.querySelector('.card-lb-btn');
  if (game.externalUrl) {
    lbBtn.innerHTML = `${icon('cloud')}獨立雲端`;
    lbBtn.setAttribute('aria-label', `開啟 ${game.title}（獨立雲端存檔）`);
    lbBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      storage.recordPlay(game.id);
      window.location.href = game.externalUrl;
    });
  } else {
    lbBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      lbModal.open(game.id);
    });
  }

  // 預先載入：滑鼠移入或手指按下時就開始下載遊戲模組
  if (!game.externalUrl) {
    const prefetch = () => loadGameFactory(game).catch(() => {});
    card.addEventListener('pointerenter', prefetch, { once: true });
    card.addEventListener('pointerdown', prefetch, { once: true });
    card.addEventListener('focus', prefetch, { once: true });
  }

  card.addEventListener('click', () => openGame(game));

  card.addEventListener('keydown', (e) => {
    if (e.target !== card) return; // 卡片內的收藏、排行按鈕自行處理
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openGame(game);
    }
  });

  return { card, favBtn, metaLabel: card.querySelector('.game-card-meta > span') };
}

categoryFilter.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-tab');
  if (!btn) return;
  sound.playClick();
  activeCategory = btn.dataset.category || 'all';
  categoryFilter.querySelectorAll('.filter-tab').forEach((el) => {
    const active = el === btn;
    el.classList.toggle('active', active);
    el.setAttribute('aria-pressed', String(active));
  });
  renderLobby();
});

viewTabs?.addEventListener('click', (e) => {
  const btn = e.target.closest('.view-tab');
  if (!btn) return;
  sound.playClick();
  activeView = btn.dataset.view || 'all';
  viewTabs.querySelectorAll('.view-tab').forEach((el) => {
    const active = el === btn;
    el.classList.toggle('active', active);
    el.setAttribute('aria-selected', String(active));
  });
  renderLobby();
});

searchInput?.addEventListener('input', () => {
  searchQuery = searchInput.value;
  btnSearchClear?.classList.toggle('hidden', !searchQuery);
  renderLobby();
});

btnSearchClear?.addEventListener('click', () => {
  searchQuery = '';
  if (searchInput) searchInput.value = '';
  btnSearchClear.classList.add('hidden');
  renderLobby();
});

btnHeroPlay.addEventListener('click', () => openGame(getFeaturedGame()));
heroArt.addEventListener('click', () => openGame(getFeaturedGame()));

btnRandomGame?.addEventListener('click', () => {
  const pool = getFilteredGames();
  const list = pool.length > 0 ? pool : GAMES;
  const pick = list[Math.floor(Math.random() * list.length)];
  if (pick) openGame(pick);
});

// ==================== Mobile Controls Layout ====================
function configureMobileControls(controlType) {
  ctrlDpad.classList.add('hidden');
  ctrlDpadAction.classList.add('hidden');
  ctrlPlatformer.classList.add('hidden');
  ctrlTetris.classList.add('hidden');
  ctrlLr.classList.add('hidden');
  mobileControls.classList.remove('pad-user-hidden');

  if (controlType === 'dpad') {
    mobileControls.classList.remove('hidden');
    ctrlDpad.classList.remove('hidden');
  } else if (controlType === 'dpad-action') {
    mobileControls.classList.remove('hidden');
    ctrlDpadAction.classList.remove('hidden');
  } else if (controlType === 'platformer') {
    mobileControls.classList.remove('hidden');
    ctrlPlatformer.classList.remove('hidden');
  } else if (controlType === 'tetris') {
    mobileControls.classList.remove('hidden');
    ctrlTetris.classList.remove('hidden');
  } else if (controlType === 'lr') {
    mobileControls.classList.remove('hidden');
    ctrlLr.classList.remove('hidden');
  } else {
    mobileControls.classList.add('hidden');
  }

  btnTogglePad.classList.toggle('hidden', !controlType || controlType === 'none');
}

// ==================== Game Lifecycle ====================
let launchSeq = 0;
const gameFactoryCache = new Map();

function loadGameFactory(gameMeta) {
  let pending = gameFactoryCache.get(gameMeta.id);
  if (!pending) {
    pending = gameMeta.load().catch((err) => {
      gameFactoryCache.delete(gameMeta.id); // 失敗時允許重試
      throw err;
    });
    gameFactoryCache.set(gameMeta.id, pending);
  }
  return pending;
}

async function launchGame(gameMeta) {
  teardownActiveGame();

  activeGameMeta = gameMeta;
  isPaused = false;
  isGameOver = false;

  lobbyView.classList.remove('view-active');
  lobbyView.setAttribute('aria-hidden', 'true');
  gameView.classList.add('view-active');
  gameView.setAttribute('aria-hidden', 'false');
  document.body.classList.add('in-game');
  gameView.style.setProperty('--game-theme', gameMeta.theme || 'none');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0e1422');

  const stats = storage.recordPlay(gameMeta.id);
  hudGameTitle.textContent = gameMeta.title;
  hudScore.textContent = '0';
  hudBest.textContent = String(stats.highScore);
  // 觸控裝置優先顯示 touchHint（選用），其餘沿用 hint
  const touch = window.matchMedia?.('(pointer: coarse)')?.matches;
  const hint = (touch && gameMeta.touchHint) || gameMeta.hint || '';
  pauseGameHint.textContent = hint;
  gameHintBar.textContent = hint;
  gameHintBar.classList.toggle('hidden', !hint);

  pauseOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');

  configureMobileControls(gameMeta.controls || 'none');
  const turned = orientationManager.lock(gameMeta.orientation || 'any');

  markInGame();

  gameContainer.innerHTML = '';

  const handleGameOver = async (finalScore, metaText = '', opts = {}) => {
    if (isGameOver) return;
    isGameOver = true;
    isPaused = false;

    const safeScore = Math.max(0, Math.floor(Number(finalScore) || 0));
    const skipLb = Boolean(opts && opts.skipLeaderboard);
    const { highScore, isNewRecord } = skipLb
      ? { highScore: storage.getGameStats(gameMeta.id).highScore, isNewRecord: false }
      : storage.recordScore(gameMeta.id, safeScore);

    hudScore.textContent = String(safeScore);
    hudBest.textContent = String(highScore);

    finalScoreEl.textContent = safeScore.toLocaleString();
    finalBestEl.textContent = highScore.toLocaleString();
    gameoverMetaEl.textContent = metaText;
    gameoverBadge.classList.toggle('hidden', !isNewRecord);

    sound.playGameOver();
    showHomeButton(btnHomeGameover);
    gameoverOverlay.classList.remove('hidden');
    startOverGuard();
    const overToken = ++overSeq;

    // 提交分數至雲端/本機獨立排行榜並刷新 Top 10
    const user = authService.getCurrentUser();
    gameoverLbList.innerHTML = '<li class="lb-empty">更新排行榜中...</li>';
    if (!skipLb) {
      await leaderboard.submitScore(gameMeta.id, user, safeScore, metaText);
    }
    const topRows = await leaderboard.getTop(gameMeta.id, 10);
    if (overToken !== overSeq) return; // 已經是下一局或別款遊戲的結束畫面
    renderLeaderboardRows(gameoverLbList, topRows, user?.nickname || '');
  };

  const context = {
    container: gameContainer,
    userNickname: authService.getCurrentUser()?.nickname || '玩家',
    sound,
    sfx,
    getHighScore: () => storage.getGameStats(gameMeta.id).highScore,
    onScore: (score) => {
      const safe = Math.max(0, Math.floor(Number(score) || 0));
      hudScore.textContent = String(safe);
      const best = storage.getGameStats(gameMeta.id).highScore;
      if (safe > best) {
        hudBest.textContent = String(safe);
      }
    },
    onGameOver: handleGameOver,
    onScoreSubmit: handleGameOver
  };

  // 延遲載入：點進遊戲時才下載該遊戲的模組
  const launchToken = ++launchSeq;
  gameContainer.innerHTML = '<div class="game-loading">載入中...</div>';

  let createGame;
  try {
    createGame = await loadGameFactory(gameMeta);
  } catch (err) {
    console.error(`Failed to load game "${gameMeta.id}":`, err);
    if (launchToken !== launchSeq) return;
    gameContainer.innerHTML = '<div class="game-loading">載入失敗，請檢查網路後重試。</div>';
    return;
  }
  // 載入期間玩家已離開或切換到其他遊戲
  if (launchToken !== launchSeq || activeGameMeta !== gameMeta) return;
  gameContainer.innerHTML = '';

  const instance = validateGameInstance(createGame(context), gameMeta.id);
  activeGameInstance = instance;
  activeGameInstance.start();

  // 方向鎖定有結果後再檢查一次：太早檢查時遊戲還沒建立，旋轉提示不會出現
  turned.then(() => setTimeout(() => {
    if (activeGameInstance === instance) orientationManager.check();
  }, 300));

  // RWD: 確保所有遊戲（含既有未用 createRetroCanvas 的遊戲）皆能等比例撐滿舞台
  const mountedCanvas = gameContainer.querySelector('canvas');
  if (mountedCanvas) {
    const syncCanvas = () => fitCanvasToContainer(mountedCanvas, gameContainer);
    requestAnimationFrame(syncCanvas);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncCanvas);
      ro.observe(gameContainer);
      const origDestroy = activeGameInstance.destroy.bind(activeGameInstance);
      activeGameInstance.destroy = () => {
        ro.disconnect();
        origDestroy();
      };
    }
  }
}

function pauseGame() {
  if (!activeGameInstance || isPaused || isGameOver) return;
  isPaused = true;
  deliveredKeys.clear(); // 繼續遊戲時仍按住的按鍵可重新生效
  activeGameInstance.pause();
  showHomeButton(btnHomePause);
  pauseOverlay.classList.remove('hidden');
  focusButton(btnResume);
}

function resumeGame() {
  if (!activeGameInstance || !isPaused || isGameOver) return;
  isPaused = false;
  pauseOverlay.classList.add('hidden');
  activeGameInstance.resume();
}

function restartGame() {
  deliveredKeys.clear();
  if (!activeGameMeta || !activeGameInstance) return;
  isPaused = false;
  isGameOver = false;
  endOverGuard();
  pauseOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');

  const stats = storage.recordPlay(activeGameMeta.id);
  hudScore.textContent = '0';
  hudBest.textContent = String(stats.highScore);
  activeGameInstance.start();
}

/** 有自己主頁的遊戲（選用的 home()）才顯示「回遊戲主頁」 */
function showHomeButton(btn) {
  btn?.classList.toggle('hidden', typeof activeGameInstance?.home !== 'function');
}

/** 回到遊戲自己的主頁，不離開遊戲 */
function goGameHome() {
  sound.playClick();
  deliveredKeys.clear();
  if (typeof activeGameInstance?.home !== 'function') return;
  isPaused = false;
  isGameOver = false;
  endOverGuard();
  pauseOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  hudScore.textContent = '0';
  activeGameInstance.home();
}

function teardownActiveGame() {
  deliveredKeys.clear();
  isPaused = false;
  isGameOver = false;
  endOverGuard();
  launchSeq++; // 讓尚在載入中的遊戲作廢
  if (activeGameInstance) {
    try {
      activeGameInstance.destroy();
    } catch (err) {
      console.error('Error destroying game:', err);
    }
    activeGameInstance = null;
  }
  activeGameMeta = null;
  gameContainer.innerHTML = '';
}

function returnToLobby() {
  sound.playClick();
  teardownActiveGame();
  orientationManager.unlock();

  pauseOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  orientationOverlay.classList.add('hidden');

  gameView.classList.remove('view-active');
  gameView.setAttribute('aria-hidden', 'true');
  lobbyView.classList.add('view-active');
  lobbyView.setAttribute('aria-hidden', 'false');
  document.body.classList.remove('in-game');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#141b2d');

  // 用畫面上的按鈕離開時，把進遊戲那一筆瀏覽紀錄也退掉
  if (history.state?.inGame) {
    ownBack = true;
    setTimeout(() => { ownBack = false; }, 800);
    history.back();
  }

  renderLobby();
}

// 手機的返回鍵先回大廳，不要直接離開網站：進遊戲時多留一筆瀏覽紀錄
let ownBack = false;

function markInGame() {
  if (!history.state?.inGame) history.pushState({ inGame: true }, '');
}

window.addEventListener('popstate', () => {
  if (ownBack) {
    ownBack = false;
    if (activeGameMeta) markInGame(); // 退回完成前又開了別款遊戲
  } else if (activeGameMeta) {
    returnToLobby();
  }
});

// ==================== 暫停／結束畫面 ====================
// 結束畫面剛跳出來時，手指可能還在連點：停手一下按鈕才生效，避免誤按把成績關掉
const OVER_GUARD_MIN = 700;
const OVER_GUARD_QUIET = 450;
const OVER_GUARD_MAX = 3000;
let overGuard = null; // { opened, timer }

function startOverGuard() {
  endOverGuard();
  overGuard = { opened: performance.now(), timer: 0 };
  gameoverOverlay.classList.add('just-opened');
  extendOverGuard();
}

function extendOverGuard() {
  if (!overGuard) return;
  clearTimeout(overGuard.timer);
  const now = performance.now();
  const { opened } = overGuard;
  const ready = Math.min(opened + OVER_GUARD_MAX, Math.max(opened + OVER_GUARD_MIN, now + OVER_GUARD_QUIET));
  overGuard.timer = setTimeout(endOverGuard, Math.max(0, ready - now));
}

function endOverGuard() {
  if (!overGuard) return;
  clearTimeout(overGuard.timer);
  overGuard = null;
  gameoverOverlay.classList.remove('just-opened');
  if (isGameOver) focusButton(btnPlayAgain);
}

gameoverOverlay.addEventListener('pointerdown', extendOverGuard);

function focusButton(btn) {
  btn.focus({ preventScroll: true });
}

/** 目前蓋在遊戲上的畫面，沒有就是 null */
function openPanel() {
  if (!orientationOverlay.classList.contains('hidden')) return orientationOverlay;
  if (isPaused) return pauseOverlay;
  return isGameOver ? gameoverOverlay : null;
}

/** Tab 只在這個畫面的按鈕之間移動，不會跑到後面 */
function moveFocusInside(panel, back) {
  const buttons = [...panel.querySelectorAll('button')].filter((b) => b.offsetWidth > 0);
  if (!buttons.length) return;
  const at = buttons.indexOf(document.activeElement);
  buttons[at < 0 ? 0 : (at + (back ? buttons.length - 1 : 1)) % buttons.length].focus();
}

// ==================== Unified Input Bridge ====================
function dispatchGameInput(action, pressed) {
  if (!activeGameInstance || isPaused || isGameOver) return;
  if (typeof activeGameInstance.handleInput === 'function') {
    activeGameInstance.handleInput(action, pressed);
  }
}

const KEY_TO_ACTION = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'action',
  Enter: 'action'
};

// 已送進遊戲的按鍵；長按產生的重複事件不再送出，避免連續硬降、連續放料等誤觸
const deliveredKeys = new Set();
// 在暫停／結束畫面按下、還沒放開的鍵：回到遊戲後先忽略，避免按 Enter 繼續時順便觸發動作
const panelKeys = new Set();

window.addEventListener('keydown', (e) => {
  if (!activeGameInstance) return;

  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault();
    if (e.repeat) return; // 按住不放時不要一直切換
    if (isPaused) resumeGame();
    else pauseGame();
    return;
  }

  const action = KEY_TO_ACTION[e.code];
  const panel = openPanel();
  if (panel) {
    // 暫停或結束畫面開著：鍵盤交給畫面上的按鈕
    if (e.code === 'Tab') {
      e.preventDefault();
      moveFocusInside(panel, e.shiftKey);
    } else if (action === 'action') {
      if (e.repeat || overGuard) {
        e.preventDefault();
        extendOverGuard();
      } else {
        panelKeys.add(e.code);
      }
    }
    return;
  }

  if (action) {
    e.preventDefault();
    if (panelKeys.has(e.code)) return;
    if (e.repeat && deliveredKeys.has(e.code)) return;
    deliveredKeys.add(e.code);
    dispatchGameInput(action, true);
  }
});

window.addEventListener('keyup', (e) => {
  deliveredKeys.delete(e.code);
  panelKeys.delete(e.code);
  if (!activeGameInstance || openPanel()) return; // 按鈕要收得到空白鍵放開
  const action = KEY_TO_ACTION[e.code];
  if (action) {
    e.preventDefault();
    dispatchGameInput(action, false);
  }
});

// 切到別的視窗後收不到放開按鍵的通知，先全部放開，避免角色自己一直走
window.addEventListener('blur', () => {
  const held = [...deliveredKeys];
  deliveredKeys.clear();
  panelKeys.clear();
  for (const code of held) dispatchGameInput(KEY_TO_ACTION[code], false);
});

// 虛擬按鍵（支援多指同時按住不脫手 + 十字鍵拇指滑動切換方向）
document.querySelectorAll('.dpad').forEach((dpad) => {
  let dpadPointerId = null;
  let currentBtn = null;

  const setActiveBtn = (btn) => {
    if (btn === currentBtn) return;
    if (currentBtn) {
      currentBtn.classList.remove('active');
      dispatchGameInput(currentBtn.dataset.action, false);
    }
    currentBtn = btn;
    if (currentBtn) {
      currentBtn.classList.add('active');
      dispatchGameInput(currentBtn.dataset.action, true);
    }
  };

  const hitDpadBtn = (clientX, clientY) => {
    const el = document.elementFromPoint(clientX, clientY);
    const btn = el?.closest?.('.pad-btn[data-action]');
    return btn && dpad.contains(btn) ? btn : null;
  };

  dpad.addEventListener('pointerdown', (e) => {
    const btn = hitDpadBtn(e.clientX, e.clientY);
    if (!btn) return;
    e.preventDefault();
    dpadPointerId = e.pointerId;
    try { dpad.setPointerCapture(e.pointerId); } catch {}
    setActiveBtn(btn);
  });

  dpad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dpadPointerId) return;
    e.preventDefault();
    const btn = hitDpadBtn(e.clientX, e.clientY);
    if (btn) setActiveBtn(btn);
  });

  const endDpad = (e) => {
    if (e.pointerId !== dpadPointerId) return;
    e.preventDefault();
    dpadPointerId = null;
    setActiveBtn(null);
  };

  dpad.addEventListener('pointerup', endDpad);
  dpad.addEventListener('pointercancel', endDpad);
});

document.querySelectorAll('.pad-btn[data-action]').forEach((btn) => {
  if (btn.closest('.dpad')) return; // 十字鍵已由上方滑動控制器統一處理
  const action = btn.dataset.action;
  const activePointers = new Set();

  const press = (e) => {
    e.preventDefault();
    if (activePointers.has(e.pointerId)) return;
    activePointers.add(e.pointerId);
    try { btn.setPointerCapture(e.pointerId); } catch {}
    if (activePointers.size === 1) {
      btn.classList.add('active');
      dispatchGameInput(action, true);
    }
  };

  const release = (e) => {
    if (!activePointers.has(e.pointerId)) return;
    e.preventDefault();
    activePointers.delete(e.pointerId);
    if (activePointers.size === 0) {
      btn.classList.remove('active');
      dispatchGameInput(action, false);
    }
  };

  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
});

// 滑動轉方向鍵：只給有十字鍵的遊戲使用。左右鍵類遊戲自己處理拖曳，
// 若再轉成方向鍵會在放手後持續移動。
const SWIPE_CONTROLS = new Set(['dpad', 'dpad-action', 'platformer']);
const SWIPE_THRESHOLD = 24;
const SWIPE_HOLD_MS = 160;
let swipeStart = null;
let swipeRelease = null;

function endSwipePress() {
  if (!swipeRelease) return;
  clearTimeout(swipeRelease.timer);
  const { action, game } = swipeRelease;
  swipeRelease = null;
  if (game === activeGameInstance) dispatchGameInput(action, false);
}

function pressFromSwipe(action) {
  endSwipePress();
  dispatchGameInput(action, true);
  swipeRelease = { action, game: activeGameInstance, timer: setTimeout(endSwipePress, SWIPE_HOLD_MS) };
}

gameContainer.addEventListener(
  'touchstart',
  (e) => {
    swipeStart = null;
    if (e.touches.length !== 1 || !activeGameMeta) return;
    if (activeGameMeta.nativeGestures || !SWIPE_CONTROLS.has(activeGameMeta.controls)) return;
    swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  },
  { passive: true }
);

// 滑動途中就轉向，不必等手指離開；之後以目前位置為新起點，可一筆連續轉彎
gameContainer.addEventListener(
  'touchmove',
  (e) => {
    if (!swipeStart || e.touches.length !== 1) return;
    const { clientX, clientY } = e.touches[0];
    const dx = clientX - swipeStart.x;
    const dy = clientY - swipeStart.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return;
    swipeStart = { x: clientX, y: clientY };
    if (Math.abs(dx) > Math.abs(dy)) pressFromSwipe(dx > 0 ? 'right' : 'left');
    else pressFromSwipe(dy > 0 ? 'down' : 'up');
  },
  { passive: true }
);

for (const type of ['touchend', 'touchcancel']) {
  gameContainer.addEventListener(type, () => { swipeStart = null; }, { passive: true });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && activeGameInstance && !isPaused && !isGameOver) {
    pauseGame();
  }
});

// ==================== Orientation Overlay ====================
orientationManager.init((mismatch, required) => {
  if (!activeGameInstance || !mismatch) {
    orientationOverlay.classList.add('hidden');
    if (isPaused && pauseOverlay.classList.contains('hidden')) {
      pauseOverlay.classList.remove('hidden'); // 轉回來後由玩家自己按「繼續遊戲」
      focusButton(btnResume);
    }
    return;
  }
  orientationTitle.textContent = required === 'landscape' ? '請將手機轉為橫向' : '請將手機轉為直向';
  orientationDesc.textContent =
    required === 'landscape'
      ? '這款遊戲針對橫向螢幕設計，旋轉後體驗更佳。'
      : '這款遊戲針對直向螢幕設計，旋轉後體驗更佳。';
  orientationOverlay.classList.remove('hidden');
  pauseGame(); // 提示擋住畫面時，遊戲時間不能繼續走
  pauseOverlay.classList.add('hidden');
});

btnDismissOrientation.addEventListener('click', () => {
  orientationManager.dismissOverlay();
  resumeGame();
});

// ==================== HUD & Overlay Events ====================
btnSoundToggle.addEventListener('click', toggleSound);
btnGameSound.addEventListener('click', toggleSound);
btnToggleHint.addEventListener('click', () => {
  sound.playClick();
  gameHintBar.classList.toggle('hidden');
  const cv = gameContainer.querySelector('canvas');
  if (cv) requestAnimationFrame(() => fitCanvasToContainer(cv, gameContainer));
});
btnTogglePad.addEventListener('click', () => {
  sound.playClick();
  mobileControls.classList.toggle('pad-user-hidden');
  const cv = gameContainer.querySelector('canvas');
  if (cv) requestAnimationFrame(() => fitCanvasToContainer(cv, gameContainer));
});
btnBackLobby.addEventListener('click', returnToLobby);
btnRestartHud.addEventListener('click', () => {
  sound.playClick();
  restartGame();
});
btnPause.addEventListener('click', () => {
  sound.playClick();
  if (isPaused) resumeGame();
  else pauseGame();
});
btnResume.addEventListener('click', () => {
  sound.playClick();
  resumeGame();
});
btnRestartPause.addEventListener('click', () => {
  sound.playClick();
  restartGame();
});
btnExitPause.addEventListener('click', returnToLobby);
btnHomePause?.addEventListener('click', goGameHome);
btnHomeGameover?.addEventListener('click', goGameHome);
btnPlayAgain.addEventListener('click', () => {
  sound.playClick();
  restartGame();
});
btnExitGameover.addEventListener('click', returnToLobby);

// ==================== PWA Install Prompt & Service Worker ====================
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  btnInstallPwa.classList.remove('hidden');
});

btnInstallPwa.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  btnInstallPwa.classList.add('hidden');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    let refreshing = false;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const applyUpdate = () => {
      // 正在玩遊戲或輸入文字時先不重新整理，等回到大廳再更新
      if (refreshing || document.body.classList.contains('in-game') || document.activeElement?.matches('input, textarea')) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return;
      applyUpdate();
      if (!refreshing) setInterval(applyUpdate, 3000);
    });

    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch((err) => {
        console.warn('Service Worker registration failed:', err);
      });
  });
}

// ==================== Bootstrap ====================
syncSoundButtons();
renderLobby();
authService.init().then((user) => {
  if (user) {
    leaderboard.flushPending(user);
  }
  renderLobby();
});
