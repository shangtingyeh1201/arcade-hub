import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createPlanter, findHint, MINE, neighbours, OPEN, UNKNOWN } from './logic.js';
import { createView } from './view.js';

/**
 * 踩地雷 高級版 (Minesweeper)
 * - 初級 9×9、中級 16×16、高級 30×16（99 顆雷），上次玩的難度會記住
 * - 第一下一定安全，而且每一盤都推得出來，不用猜（佈雷和推理在 logic.js）
 * - 3 顆心：踩到雷扣一顆，扣完就結束；安全的格子全部翻開就過關
 * - 分數 = 翻開的格子 + 過關獎勵（速度、剩下的心、沒用的提示），難度越高越多
 */
const LEVELS = [
  { id: 'easy', name: '初級', w: 9, h: 9, mines: 10, cell: 5, clear: 500, par: 120, rate: 3, life: 100, spare: 20 },
  { id: 'mid', name: '中級', w: 16, h: 16, mines: 40, cell: 8, clear: 2000, par: 360, rate: 6, life: 300, spare: 60 },
  { id: 'pro', name: '高級', w: 30, h: 16, mines: 99, cell: 10, clear: 5000, par: 900, rate: 10, life: 1000, spare: 200 }
];
const PREFS = 'arcade_hub_minesweeper_v1';
const HEARTS = 3;
const HINTS = 3;
const HOLD = 0.32; // 長按幾秒算插旗
const WAVE = 0.018; // 翻開一大片時，每往外一圈晚一點點

function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS)) || {};
    return { level: LEVELS[saved.level] ? saved.level : 2, best: { ...saved.best } };
  } catch {
    return { level: 2, best: {} };
  }
}

export function createMinesweeperGame(context) {
  const { container, onScore, onGameOver } = context;
  const view = createView(container);
  const { canvas } = view;
  const prefs = loadPrefs();

  // 畫面需要的資料全部放在 st，由 view.js 照著畫
  const st = { levels: LEVELS, level: prefs.level, best: prefs.best, clock: 0, version: 0, hidden: false };
  let near = [];
  let planter = null;
  let score = 0;
  let mistakes = 0;
  let first = -1;
  let last = -1; // 最後碰的格子，提示從這附近找起
  let endAt = 0;
  let ended = false;
  let blasts = [];
  let popAt = 0;
  let busyUntil = 0;
  let hurtUntil = 0;
  let dirty = true;
  let lastNow = 0;
  let shownSecond = -1;
  let press = null;
  let held = null; // 按住方向鍵
  let pinch = null;
  let muted = false; // 雙指放開後，剩下的那根手指先不算
  const fingers = new Map();

  function savePrefs() {
    try {
      localStorage.setItem(PREFS, JSON.stringify({ level: st.level, best: st.best }));
    } catch {
      // 無痕模式存不了，不影響遊戲
    }
  }

  function buzz(ms) {
    try {
      navigator.vibrate?.(ms);
    } catch {
      // 不支援震動就算了
    }
  }

  function newGame() {
    const lv = LEVELS[st.level];
    const count = lv.w * lv.h;
    near = neighbours(lv.w, lv.h).near;
    Object.assign(st, {
      phase: 'ready', // ready 等第一下 → plant 佈雷 → play → win / lose
      w: lv.w,
      total: lv.mines,
      goal: count - lv.mines,
      known: new Uint8Array(count),
      num: new Int8Array(count),
      mine: new Uint8Array(count),
      flag: new Uint8Array(count),
      openAt: new Float32Array(count),
      flagAt: new Float32Array(count),
      boomAt: new Float32Array(count).fill(Infinity),
      opened: 0,
      marked: 0,
      hearts: HEARTS,
      hurtAt: -9,
      hints: HINTS,
      elapsed: 0,
      mode: 'dig',
      mood: 'smile',
      press: [],
      hover: -1,
      cursor: -1,
      locked: -1,
      lockedAt: 0,
      tip: null,
      card: null,
      hidden: false,
      version: st.version + 1,
      note: { text: '點任何一格開始', small: '第一下一定安全。每一盤都推得出來，不用猜！', at: 'middle', from: st.clock, until: Infinity }
    });
    planter = null;
    score = 0;
    mistakes = 0;
    first = last = -1;
    ended = false;
    blasts = [];
    busyUntil = hurtUntil = 0;
    shownSecond = -1;
    press = held = pinch = null;
    muted = false;
    fingers.clear();
    view.calm();
    view.setBoard(lv.w, lv.h);
    dirty = true;
    onScore(0);
  }

  const say = (text, at = 'bottom', time = 2.4, more = {}) => {
    st.note = { text, at, from: st.clock, until: st.clock + time, ...more };
  };

  function chooseLevel(k) {
    if (st.phase !== 'ready' || !LEVELS[k] || k === st.level) return;
    st.level = k;
    savePrefs();
    sfx.blip();
    newGame();
  }

  // ==================== 規則 ====================
  function plant(i) {
    const lv = LEVELS[st.level];
    planter = createPlanter(lv.w, lv.h, lv.mines, i);
    first = i;
    st.phase = 'plant';
    st.note = null;
    grow(12);
  }

  function grow(ms) {
    const board = planter.step(ms);
    if (!board) {
      if (!st.note && st.clock) st.note = { text: '佈雷中…', at: 'middle', from: st.clock + 0.15, until: Infinity };
      return;
    }
    planter = null;
    st.mine = board.mine;
    st.num = board.num;
    st.phase = 'play';
    st.note = null;
    dig([first]);
  }

  function changed() {
    st.version++;
    if (st.tip && ![...st.tip.safe].some((i) => st.known[i] === UNKNOWN) && !(st.tip.wrong >= 0 && st.flag[st.tip.wrong])) {
      st.tip = null;
      st.note = null;
    }
  }

  function dig(cells) {
    const hits = [];
    let ring = [];
    for (const i of cells) {
      if (st.known[i] !== UNKNOWN) continue;
      if (st.flag[i]) {
        st.locked = i;
        st.lockedAt = st.clock;
        busyUntil = Math.max(busyUntil, st.clock + 0.4);
        sfx.tick();
      } else (st.mine[i] ? hits : ring).push(i);
    }
    const at = ring[0];
    let fresh = 0;
    let depth = 0;
    while (ring.length) {
      const next = [];
      for (const i of ring) {
        if (st.known[i] !== UNKNOWN || st.flag[i]) continue;
        st.known[i] = OPEN;
        st.openAt[i] = st.clock + depth * WAVE;
        fresh++;
        if (!st.num[i]) for (const c of near[i]) if (st.known[c] === UNKNOWN) next.push(c);
      }
      ring = next;
      depth++;
    }
    if (fresh) {
      const gain = fresh * LEVELS[st.level].cell;
      st.opened += fresh;
      score += gain;
      onScore(score);
      busyUntil = Math.max(busyUntil, st.clock + depth * WAVE + 0.25);
      if (fresh >= 12) view.float(at, `+${gain}`, '#ffe27a');
      if (fresh >= 40) sfx.powerup();
      else if (fresh >= 10) sfx.coin();
      else if (!hits.length) sfx.note(430 + 45 * st.num[at], 0.07, 0.07);
    }
    if (hits.length) hurt(hits);
    if (fresh || hits.length) changed();
    if (st.phase === 'play' && st.opened === st.goal) win(at);
  }

  function hurt(hits) {
    for (const i of hits) {
      st.known[i] = MINE;
      st.boomAt[i] = st.clock;
      st.marked++;
      view.boom(i, 1);
    }
    st.hearts--; // 一次踩到兩顆也只扣一顆心
    mistakes++;
    st.hurtAt = st.clock;
    hurtUntil = st.clock + 1.3;
    busyUntil = Math.max(busyUntil, hurtUntil + 0.05);
    sfx.explode();
    buzz(120);
    if (st.hearts <= 0) lose(hits[0]);
    else say(`踩到地雷了！還有 ${st.hearts} 顆心`, view.spot(hits[0]).low ? 'top' : 'bottom', 2, { color: '#ff5563' });
  }

  function toggleFlag(i) {
    st.flag[i] ^= 1;
    st.marked += st.flag[i] ? 1 : -1;
    st.flagAt[i] = st.clock;
    busyUntil = Math.max(busyUntil, st.clock + 0.25);
    if (st.flag[i]) sfx.blip();
    else sfx.tick();
    changed();
  }

  /** 點翻開的數字：雷找齊了就翻開旁邊的，剩下的剛好都是雷就全部插旗 */
  function tapNumber(i) {
    if (!st.num[i]) return;
    const covered = near[i].filter((c) => st.known[c] === UNKNOWN && !st.flag[c]);
    const marked = near[i].filter((c) => st.known[c] === MINE || st.flag[c]).length;
    if (marked > st.num[i]) {
      say('這個數字旁邊的旗子太多，有一面插錯了', view.spot(i).low ? 'top' : 'bottom');
      sfx.tick();
    } else if (!covered.length) sfx.tick();
    else if (marked === st.num[i]) dig(covered);
    else if (marked + covered.length === st.num[i]) {
      for (const c of covered) {
        st.flag[c] = 1;
        st.flagAt[c] = st.clock;
        st.marked++;
      }
      busyUntil = Math.max(busyUntil, st.clock + 0.25);
      sfx.blip();
      changed();
    } else sfx.tick();
  }

  function act(i, how) {
    if (i < 0) return;
    last = i;
    dirty = true;
    if (st.phase === 'ready') plant(i);
    else if (st.phase !== 'play') return;
    else if (st.known[i] === OPEN) tapNumber(i);
    else if (st.known[i] === UNKNOWN) {
      if (how === 'flag') toggleFlag(i);
      else dig([i]);
    }
  }

  // 最近的那格安全格子，加上用來推理的數字和雷
  const tipCells = (tip) => (tip.wrong >= 0 ? [tip.wrong] : [tip.safe[0], ...tip.from, ...tip.mines]);

  function hint() {
    if (st.phase !== 'play') return;
    if (st.tip) {
      // 上一個提示還沒用掉，再帶玩家去看一次
      explain(st.tip);
      return;
    }
    if (st.hints < 1) {
      sfx.tick();
      say('提示用完了，慢慢推，一定推得出來');
      return;
    }
    const from = last < 0 ? first : last;
    const distance = (i) => Math.hypot((i % st.w) - (from % st.w), Math.floor(i / st.w) - Math.floor(from / st.w));
    const wrong = [];
    for (let i = 0; i < st.flag.length; i++) if (st.flag[i] && !st.mine[i]) wrong.push(i);
    const tip = { safe: [], mines: [], from: [], wrong: -1 };
    let text = '';
    let small = '';
    if (wrong.length) {
      tip.wrong = wrong.sort((a, b) => distance(a) - distance(b))[0];
      text = '這面旗子插錯了，這一格沒有地雷';
    } else {
      const lv = LEVELS[st.level];
      const found = findHint({ w: lv.w, h: lv.h, total: lv.mines, known: st.known, num: st.num, distance });
      if (found) {
        Object.assign(tip, { safe: found.safe, mines: found.mines, from: found.from });
        const [a, b] = found.from.map((i) => st.num[i]);
        if (found.how === 1) text = `金框的「${a}」已經找到 ${a} 顆雷，綠色的格子安全`;
        else if (found.how === 2) text = `金框的「${a}」和「${b}」比一比，綠色的格子不可能有雷`;
        else text = `${lv.mines} 顆雷都找到了，剩下的格子全部安全`;
        if (tip.mines.some((i) => !st.flag[i] && st.known[i] === UNKNOWN)) small = '紅框是推得出來的地雷，可以先插旗';
      } else {
        for (let i = 0; i < st.known.length; i++) if (st.known[i] === UNKNOWN && !st.mine[i]) tip.safe.push(i);
        tip.safe = tip.safe.sort((a, b) => distance(a) - distance(b)).slice(0, 1);
        text = '綠色的格子安全';
      }
    }
    st.hints--;
    st.tip = tip;
    tip.text = text;
    tip.small = small;
    explain(tip);
    sfx.powerup();
  }

  function explain(tip) {
    st.note = { text: tip.text, small: tip.small, from: st.clock, until: Infinity, color: '#2ff0a0' };
    view.frame(tipCells(tip), st.note);
    dirty = true;
  }

  // ==================== 結局 ====================
  const away = (a, b) => Math.hypot((a % st.w) - (b % st.w), Math.floor(a / st.w) - Math.floor(b / st.w));

  function lose(at) {
    st.phase = 'lose';
    st.tip = null;
    blasts = [];
    for (let i = 0; i < st.mine.length; i++) {
      if (!st.mine[i] || st.known[i] === MINE || st.flag[i]) continue;
      st.boomAt[i] = st.clock + 0.55 + Math.min(1.5, away(i, at) * 0.055);
      blasts.push(i);
    }
    blasts.sort((a, b) => st.boomAt[a] - st.boomAt[b]);
    const done = Math.floor((st.opened / st.goal) * 100);
    st.note = { text: `三顆心都用完了，翻開了 ${done}%`, at: view.spot(at).low ? 'top' : 'bottom', from: st.clock + 0.3, until: Infinity, color: '#ff5563' };
    endAt = st.clock + 0.55 + (blasts.length ? st.boomAt[blasts[blasts.length - 1]] - st.clock - 0.55 : 0) + 1.5;
    busyUntil = endAt + 1;
    hurtUntil = Infinity;
  }

  const clockText = (sec) => (sec >= 60 ? `${Math.floor(sec / 60)} 分 ${Math.floor(sec % 60)} 秒` : `${Math.floor(sec)} 秒`);

  function win(at) {
    const lv = LEVELS[st.level];
    st.phase = 'win';
    st.tip = null;
    st.note = null;
    for (let i = 0; i < st.mine.length; i++) {
      if (!st.mine[i] || st.flag[i] || st.known[i] === MINE) continue;
      st.flag[i] = 1;
      st.flagAt[i] = st.clock + 0.15 + away(i, at) * 0.025;
    }
    st.marked = st.total;
    const quick = Math.max(0, Math.round((lv.par - st.elapsed) * lv.rate));
    const rows = [
      [`翻開 ${st.goal} 格`, score],
      [`${lv.name}過關`, lv.clear],
      [`時間 ${clockText(st.elapsed)}`, quick],
      [`剩 ${st.hearts} 顆心`, st.hearts * lv.life],
      [`提示剩 ${st.hints} 次`, st.hints * lv.spare]
    ];
    const old = st.best[lv.id];
    const record = !old || st.elapsed < old;
    if (record) {
      st.best[lv.id] = Math.round(st.elapsed * 10) / 10;
      savePrefs();
    }
    st.card = { title: record && old ? '最快紀錄！' : '過關！', rows, from: st.clock + 1.15, beat: 0.4, shown: 0, lines: 0 };
    endAt = st.card.from + st.card.beat * (rows.length + 1) + 1.5;
    busyUntil = endAt + 1;
    view.confetti();
    sfx.win();
    buzz(60);
  }

  function tally() {
    const { card } = st;
    const lines = Math.min(card.rows.length, Math.floor((st.clock - card.from) / card.beat));
    while (card.lines < lines) {
      card.shown += card.rows[card.lines][1];
      card.lines++;
      score = card.shown;
      onScore(score);
      if (card.lines < card.rows.length) sfx.note(440 + card.lines * 110, 0.09, 0.09);
      else sfx.coin();
    }
  }

  function finish() {
    if (ended) return;
    ended = true;
    const lv = LEVELS[st.level];
    const slip = mistakes ? `踩雷 ${mistakes} 次` : '零失誤';
    if (st.phase === 'win') {
      st.card.from = -99;
      tally();
      score = st.card.shown;
    }
    loop.stop();
    view.calm();
    st.press = [];
    view.draw(st);
    onGameOver(score, st.phase === 'win' ? `${lv.name}過關 · ${clockText(st.elapsed)} · ${slip}` : `${lv.name} · 翻開 ${Math.floor((st.opened / st.goal) * 100)}%`);
  }

  // ==================== 每一格畫面 ====================
  function update(dt) {
    const now = performance.now();
    const real = Math.min(1, (now - lastNow) / 1000);
    lastNow = now;
    st.clock += dt;
    if (st.phase === 'plant') {
      dirty = true;
      grow(9);
    } else if (st.phase === 'play') {
      st.elapsed += real; // 計時用真正的時間，手機慢也不會佔便宜
      if (Math.floor(st.elapsed) !== shownSecond) {
        shownSecond = Math.floor(st.elapsed);
        dirty = true;
      }
    }

    if (press && press.touch && !press.moved && !press.used && press.cell >= 0 && now - press.at > HOLD * 1000) {
      press.used = true;
      st.press = [];
      if (st.phase === 'play' && st.known[press.cell] === UNKNOWN) {
        buzz(18);
        act(press.cell, st.mode === 'flag' ? 'dig' : 'flag');
      }
    }
    if (held) {
      held.t -= dt;
      if (held.t <= 0) {
        held.t = 0.075;
        moveCursor(held.dx, held.dy);
      }
    }

    let pops = 0;
    while (blasts.length && st.boomAt[blasts[0]] <= st.clock) {
      const i = blasts.shift();
      if (pops++ < 6) view.boom(i, 0.35);
      if (st.clock > popAt) {
        popAt = st.clock + 0.09;
        sfx.explode();
      }
    }
    if (st.phase === 'win') tally();
    if (st.note && st.clock > st.note.until) {
      st.note = null;
      dirty = true;
    }
    const mood = st.phase === 'win' ? 'cool' : st.clock < hurtUntil ? 'hurt' : st.press.length ? 'press' : 'smile';
    if (mood !== st.mood) {
      st.mood = mood;
      dirty = true;
    }
    const fading = st.note && st.clock < st.note.from + 0.25;
    if (view.tick(dt) || st.tip || fading || st.clock < busyUntil) dirty = true;
    if ((st.phase === 'win' || st.phase === 'lose') && st.clock >= endAt) finish();
  }

  function render() {
    if (!dirty) return; // 沒有東西在動就不重畫，手機比較省電
    dirty = false;
    view.draw(st);
  }

  const loop = createGameLoop({ update, render, maxDt: 0.1 });
  const live = () => loop.isRunning() && !loop.isPaused();

  // ==================== 操作 ====================
  function showPress() {
    st.press = [];
    dirty = true;
    if (!press || press.moved || press.used || press.cell < 0 || (st.phase !== 'play' && st.phase !== 'ready')) return;
    if (press.touch && view.isTiny()) return;
    const i = press.cell;
    if (st.known[i] === OPEN) st.press = near[i].filter((c) => st.known[c] === UNKNOWN && !st.flag[c]);
    else if (st.known[i] === UNKNOWN && !st.flag[i]) st.press = [i];
  }

  function useButton(name) {
    dirty = true;
    if (name.startsWith('level')) chooseLevel(Number(name[5]));
    else if (st.phase !== 'play') return;
    else if (name === 'mode') {
      st.mode = st.mode === 'dig' ? 'flag' : 'dig';
      sfx.blip();
    } else if (name === 'hint') hint();
    else if (name === 'map') {
      view.toggleMap();
      sfx.tick();
      if (view.touch && view.size() > 21) say('點一下要放大的地方');
    }
  }

  const onPointerDown = (e) => {
    if (!live() || e.button > 2) return;
    e.preventDefault();
    const p = view.toLocal(e);
    const isTouch = e.pointerType !== 'mouse';
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // 測試或舊瀏覽器沒有這個功能
    }
    view.halt();
    dirty = true;
    if (st.phase === 'win' || st.phase === 'lose') {
      // 結局動畫看一下子後可以點掉
      if (st.clock > (st.card ? st.card.from : endAt - 1.4)) finish();
      return;
    }
    fingers.set(e.pointerId, p);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      pinch = { gap: Math.hypot(a.x - b.x, a.y - b.y) || 1, size: view.size(), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      press = null;
      muted = true;
      view.pinch(true);
      showPress();
      return;
    }
    if (muted) return;
    st.cursor = -1;
    const name = view.buttonAt(p.x, p.y);
    if (name) {
      useButton(name);
      return;
    }
    if (st.phase === 'play' && view.onNote(p.x, p.y)) {
      st.note = null; // 對話框底下的格子看不到，先收起來，不要直接翻開
      return;
    }
    const cell = view.cellAt(p.x, p.y);
    if (e.button === 2) {
      if (cell >= 0 && st.phase === 'play' && st.known[cell] === UNKNOWN) act(cell, 'flag');
      else press = { id: e.pointerId, x: p.x, y: p.y, cell, at: performance.now(), mask: 2, trail: [] };
      return;
    }
    press = { id: e.pointerId, x: p.x, y: p.y, cell, at: performance.now(), touch: isTouch, mask: e.buttons || 1, trail: [] };
    showPress();
  };

  const onPointerMove = (e) => {
    if (!live()) return;
    const p = view.toLocal(e);
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p);
    if (pinch && fingers.size >= 2) {
      const [a, b] = [...fingers.values()];
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      view.pan(x - pinch.x, y - pinch.y);
      view.zoomAt(x, y, (pinch.size * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.gap);
      pinch.x = x;
      pinch.y = y;
      dirty = true;
      return;
    }
    if (!press || e.pointerId !== press.id) {
      if (e.pointerType !== 'mouse') return;
      const over = st.phase === 'play' || st.phase === 'ready' ? view.cellAt(p.x, p.y) : -1;
      const hover = over >= 0 && st.known[over] === UNKNOWN ? over : -1;
      if (over >= 0) last = st.phase === 'ready' ? last : over;
      if (hover !== st.hover) {
        st.hover = hover;
        dirty = true;
      }
      canvas.style.cursor = view.buttonAt(p.x, p.y) || over >= 0 ? 'pointer' : 'default';
      return;
    }
    press.mask |= e.buttons;
    if (!press.moved && Math.hypot(p.x - press.x, p.y - press.y) > (press.touch ? 9 : 6) && view.canPan()) {
      press.moved = true;
      press.px = p.x;
      press.py = p.y;
      showPress();
    }
    if (press.moved) {
      view.pan(p.x - press.px, p.y - press.py);
      press.px = p.x;
      press.py = p.y;
      press.trail.push([performance.now(), p.x, p.y]);
      if (press.trail.length > 6) press.trail.shift();
      dirty = true;
    } else if (!view.canPan()) {
      // 盤面放得下時，按著可以滑到旁邊那格再放開
      const cell = view.cellAt(p.x, p.y);
      if (cell !== press.cell) {
        press.cell = cell;
        press.at = performance.now();
        showPress();
      }
    }
  };

  const endPointer = (e, cancelled) => {
    fingers.delete(e.pointerId);
    if (pinch) {
      if (fingers.size < 2) {
        pinch = null;
        view.pinch(false);
        dirty = true;
      }
    }
    if (!fingers.size) muted = false;
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    press = null;
    showPress();
    if (!live() || cancelled) return;
    if (p.moved) {
      const [from] = p.trail;
      const to = p.trail[p.trail.length - 1];
      const span = from ? (to[0] - from[0]) / 1000 : 0;
      if (span > 0.01 && performance.now() - to[0] < 60) view.fling((to[1] - from[1]) / span, (to[2] - from[2]) / span);
      return;
    }
    if (p.used || p.cell < 0) return;
    if (p.touch && view.isTiny()) {
      view.zoomInto(p.x, p.y);
      st.note = st.phase === 'ready' ? st.note : null;
      return;
    }
    // 右鍵單獨按在數字上不做事；左右鍵一起按、或按中鍵，只對翻開的數字有用
    if (p.mask === 2 || (p.mask !== 1 && st.known[p.cell] !== OPEN)) return;
    act(p.cell, st.mode);
  };
  const onPointerUp = (e) => endPointer(e, false);
  const onPointerCancel = (e) => endPointer(e, true);
  const onPointerLeave = () => {
    if (st.hover < 0) return;
    st.hover = -1;
    dirty = true;
  };
  const onWheel = (e) => {
    e.preventDefault();
    if (!live()) return;
    const p = view.toLocal(e);
    view.zoomAt(p.x, p.y, view.size() * Math.exp(-clampWheel(e.deltaY) * 0.0016));
    view.pinch(false);
    dirty = true;
  };
  const clampWheel = (v) => Math.max(-160, Math.min(160, v));
  const onContextMenu = (e) => e.preventDefault();

  function moveCursor(dx, dy) {
    const { cols, rows } = view.grid();
    if (st.cursor < 0) st.cursor = last >= 0 ? last : view.index(Math.floor(cols / 2), Math.floor(rows / 2));
    else {
      const [c, r] = view.place(st.cursor);
      st.cursor = view.index((c + dx + cols) % cols, (r + dy + rows) % rows);
    }
    last = st.cursor;
    st.hover = -1;
    view.show(st.cursor);
    dirty = true;
  }

  // 大廳只轉送方向鍵和空白鍵，插旗和提示的按鍵自己接
  const onKeyDown = (e) => {
    if (!live() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const spot = st.cursor >= 0 ? st.cursor : last;
    if (e.code === 'KeyF') {
      if (st.phase === 'play' && spot >= 0 && st.known[spot] === UNKNOWN) act(spot, 'flag');
    } else if (e.code === 'KeyH') hint();
    else if (/^(Digit|Numpad)[123]$/.test(e.code)) chooseLevel(Number(e.code.slice(-1)) - 1);
    else return;
    dirty = true;
    e.preventDefault();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);

  const redraw = () => {
    dirty = true;
    if (!live() && st.known) render();
  };
  const onResize = () => {
    if (view.resize()) redraw();
  };
  view.whenWiped?.(redraw);
  let watcher = null;
  if (typeof ResizeObserver !== 'undefined') {
    watcher = new ResizeObserver(onResize);
    watcher.observe(container);
  }
  window.addEventListener('resize', onResize);

  return {
    start() {
      newGame();
      lastNow = performance.now();
      loop.start();
    },
    pause() {
      loop.pause();
      press = held = pinch = null;
      muted = false;
      fingers.clear();
      st.press = [];
      st.hidden = true; // 暫停時把盤面蓋起來，不能停下來慢慢看
      view.draw(st);
    },
    resume() {
      st.hidden = false;
      dirty = true;
      lastNow = performance.now();
      loop.resume();
    },
    destroy() {
      loop.stop();
      if (watcher) watcher.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      view.destroy();
    },
    handleInput(action, pressed) {
      const step = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[action];
      if (step) {
        if (!pressed) {
          if (held && held.dx === step[0] && held.dy === step[1]) held = null;
        } else if (live()) {
          held = { dx: step[0], dy: step[1], t: 0.3 };
          moveCursor(...step);
        }
      } else if (action === 'action' && pressed && live()) {
        if (st.phase === 'win' || st.phase === 'lose') return;
        if (st.cursor < 0 && last < 0) moveCursor(0, 0);
        else act(st.cursor >= 0 ? st.cursor : last, st.mode);
      }
    }
  };
}
