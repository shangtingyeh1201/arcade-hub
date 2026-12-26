import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 麻將合合樂 (Mahjong Merge)
 * - 滑動整盤麻將，兩張一樣的牌碰在一起就升一級：一萬 → … → 九萬 → 東南西北 → 中發白
 * - 牌越大分數越高；有 3 次悔棋
 * - 整盤塞滿、沒有牌能合就結束，不限時間
 */
export function createMahjongMergeGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const TOP = 42;
  const N = 4;
  const SIZE = 74;
  const GAP = 8;
  const BX = 12;
  const BY = 82;
  const BOARD = N * SIZE + (N + 1) * GAP;
  const SLIDE = 0.1;
  const NAMES = ['一萬', '二萬', '三萬', '四萬', '五萬', '六萬', '七萬', '八萬', '九萬', '東風', '南風', '西風', '北風', '紅中', '發財', '白板'];
  const TINT = ['#fffdf3', '#fff6d8', '#ffecb8', '#ffdfa0', '#ffd0a0', '#ffc0a8', '#ffb3b8', '#f9b4d8', '#e6bcf5', '#cfc8ff', '#bcd8ff', '#b4ecf5', '#b9f3d8', '#ffd0cc', '#d2f5b8', '#ffffff'];
  const KAI = '"DFKai-SB", "BiauKai", "Kaiti TC", "Noto Serif TC", serif';
  const UNDO = { x: 214, y: 436, w: 134, h: 50 };

  const { canvas, ctx: screen, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  let ctx = screen;
  canvas.style.touchAction = 'none';

  let score = 0;
  let merges = 0;
  let undos = 3;
  let tiles = [];
  let history = [];
  let anim = 1;
  let stuck = 0; // 沒得走時的倒數
  let floats = [];
  let swipe = null;
  let time = 0;

  const cell = (i) => GAP + i * (SIZE + GAP);
  const at = (r, c) => tiles.find((t) => !t.dead && t.r === r && t.c === c);

  function add(r, c, lv) {
    tiles.push({ r, c, fr: r, fc: c, lv, show: lv, born: 0, pop: 0, dead: false });
  }

  function spawn() {
    const free = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!at(r, c)) free.push([r, c]);
    if (!free.length) return;
    const [r, c] = free[Math.floor(Math.random() * free.length)];
    add(r, c, Math.random() < 0.9 ? 1 : 2);
  }

  const best = () => tiles.reduce((m, t) => Math.max(m, t.dead ? 0 : t.lv), 1);

  function canMove() {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const t = at(r, c);
        if (!t) return true;
        if (t.lv >= NAMES.length) continue;
        if (at(r, c + 1)?.lv === t.lv || at(r + 1, c)?.lv === t.lv) return true;
      }
    }
    return false;
  }

  function resetGame() {
    score = 0;
    merges = 0;
    undos = 3;
    tiles = [];
    history = [];
    anim = 1;
    stuck = 0;
    floats = [];
    swipe = null;
    spawn();
    spawn();
    onScore(0);
  }

  /** 滑動動畫結束：合併的牌換成新牌面 */
  function settle() {
    anim = 1;
    tiles = tiles.filter((t) => !t.dead);
    for (const t of tiles) {
      t.fr = t.r;
      t.fc = t.c;
      if (t.show !== t.lv) {
        t.show = t.lv;
        t.pop = 1;
      }
    }
  }

  function move(dx, dy) {
    if (!loop.isRunning() || loop.isPaused() || stuck) return;
    settle();
    for (const t of tiles) t.born = 1; // 滑很快時，剛出現的牌也要看得到
    const before = { tiles: tiles.map(({ r, c, lv }) => ({ r, c, lv })), score, merges };
    let moved = false;
    let gained = 0;
    let top = 0;
    for (let i = 0; i < N; i++) {
      const line = tiles.filter((t) => (dx ? t.r : t.c) === i).sort((a, b) => (dx ? (a.c - b.c) * -dx : (a.r - b.r) * -dy));
      let slot = 0;
      let prev = null;
      for (const t of line) {
        if (prev && prev.lv === t.lv && t.lv < NAMES.length) {
          t.dead = true;
          t.r = prev.r;
          t.c = prev.c;
          prev.lv++;
          gained += 2 ** prev.lv;
          top = Math.max(top, prev.lv);
          merges++;
          moved = true;
          prev = null;
          continue;
        }
        const p = dx > 0 || dy > 0 ? N - 1 - slot : slot;
        slot++;
        if (dx && t.c !== p) {
          t.c = p;
          moved = true;
        } else if (dy && t.r !== p) {
          t.r = p;
          moved = true;
        }
        prev = t;
      }
    }
    if (!moved) return;
    history.push(before);
    if (history.length > 5) history.shift();
    anim = 0;
    spawn();
    if (gained) {
      const oldBest = before.tiles.reduce((m, t) => Math.max(m, t.lv), 0);
      score += gained;
      onScore(score);
      if (top > oldBest && top >= 5) {
        floats = [];
        floats.push({ str: `${NAMES[top - 1]}！`, life: 1.1 });
        sfx.powerup();
      } else sfx.coin();
    } else sfx.tick();
    if (!canMove()) {
      stuck = undos > 0 ? 6 : 1.4;
      sfx.hurt();
    }
  }

  function undo() {
    if (!loop.isRunning() || loop.isPaused() || undos < 1 || !history.length) return;
    const h = history.pop();
    undos--;
    stuck = 0;
    tiles = [];
    h.tiles.forEach((t) => add(t.r, t.c, t.lv));
    tiles.forEach((t) => (t.born = 1));
    anim = 1;
    score = h.score;
    merges = h.merges;
    onScore(score);
    sfx.blip();
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    if (anim < 1) {
      anim = Math.min(1, anim + dt / SLIDE);
      if (anim >= 1) settle();
    } else {
      for (const t of tiles) {
        t.born = Math.min(1, t.born + dt / 0.13);
        t.pop = Math.max(0, t.pop - dt / 0.16);
      }
    }
    for (const f of floats) f.life -= dt;
    floats = floats.filter((f) => f.life > 0);
    if (stuck > 0) {
      stuck -= dt;
      if (stuck <= 0) {
        stuck = 0;
        loop.stop();
        render();
        sfx.explode();
        onGameOver(score, `最大牌 ${NAMES[best() - 1]} · 合併 ${merges} 次`);
      }
    }
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold', family = 'sans-serif') {
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function box(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  // 每種牌面只畫一次，之後直接貼圖，手機才會順
  const faces = [];
  function drawTile(lv, x, y, s = 1) {
    const pad = 4;
    const full = SIZE + pad * 2;
    if (!faces[lv]) {
      const face = document.createElement('canvas');
      face.width = face.height = Math.ceil((full * canvas.width) / WIDTH);
      const main = ctx;
      ctx = face.getContext('2d');
      ctx.setTransform(face.width / full, 0, 0, face.width / full, 0, 0);
      ctx.translate(full / 2, full / 2);
      paintTile(lv);
      ctx = main;
      faces[lv] = face;
    }
    const w = full * s;
    ctx.drawImage(faces[lv], x + SIZE / 2 - w / 2, y + SIZE / 2 - w / 2, w, w);
  }

  function paintTile(lv) {
    const h = SIZE / 2;
    box(-h, -h + 5, SIZE, SIZE - 1, 11, '#1d7a53');
    box(-h, -h + 1, SIZE, SIZE - 4, 11, '#d9cba4');
    box(-h, -h, SIZE, SIZE - 7, 11, TINT[lv - 1]);
    const name = NAMES[lv - 1];
    if (lv <= 9) {
      text(name[0], 0, -4, 30, '#1c2b4a', 'center', '900', KAI);
      text('萬', 0, 25, 28, '#c9252d', 'center', '900', KAI);
    } else if (lv <= 13) text(name[0], 0, 15, 50, '#1c2b6a', 'center', '900', KAI);
    else if (lv === 14) text('中', 0, 15, 50, '#d3202a', 'center', '900', KAI);
    else if (lv === 15) text('發', 0, 15, 48, '#12803f', 'center', '900', KAI);
    else {
      ctx.strokeStyle = '#2456b8';
      ctx.lineWidth = 4;
      ctx.strokeRect(-20, -27, 40, 47);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-14, -21, 28, 35);
    }
  }

  // 桌面與格子不會變，只畫一次
  const table = document.createElement('canvas');
  table.width = canvas.width;
  table.height = canvas.height;
  {
    const g = table.getContext('2d');
    g.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    g.fillStyle = '#12523c';
    g.fillRect(0, 0, WIDTH, HEIGHT);
    g.fillStyle = '#165d45';
    for (let i = 0; i < 9; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) g.fillRect(i * 42, j * 42, 42, 42);
    g.fillStyle = '#6b3a1c';
    g.beginPath();
    g.roundRect(BX - 6, BY - 6, BOARD + 12, BOARD + 12, 18);
    g.fill();
    g.fillStyle = '#0d3f2e';
    g.beginPath();
    g.roundRect(BX, BY, BOARD, BOARD, 14);
    g.fill();
    g.fillStyle = '#15503b';
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        g.beginPath();
        g.roundRect(BX + cell(c), BY + cell(r), SIZE, SIZE, 11);
        g.fill();
      }
    }
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.drawImage(table, 0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#0a2f22';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`最大 ${NAMES[best() - 1]}`, 14, 28, 17, '#ffe9a8');
    text(`合併 ${merges} 次`, 346, 28, 16, '#d5f2e4', 'right');
    const lv = best();
    if (!floats.length) text(lv < NAMES.length ? `目標：合出 ${NAMES[lv]}` : '全部合完，太強了！', 180, 65, 15, '#d5f2e4', 'center');

    const k = anim * (2 - anim);
    const sorted = [...tiles].sort((a, b) => a.dead - b.dead || a.show - b.show);
    for (const t of sorted) {
      if (t.born === 0 && anim < 1) continue;
      const x = BX + cell(t.fc) + (cell(t.c) - cell(t.fc)) * k;
      const y = BY + cell(t.fr) + (cell(t.r) - cell(t.fr)) * k;
      const s = t.born < 1 ? 0.3 + 0.7 * t.born : 1 + Math.sin(t.pop * Math.PI) * 0.13;
      drawTile(t.show, x, y, s);
    }

    // 下方：說明與悔棋
    text('滑動合併', 20, 458, 17, '#ffffff');
    text('一樣的牌會升一級', 20, 480, 14, '#a9d8c4');
    const usable = undos > 0 && history.length > 0;
    box(UNDO.x, UNDO.y + 4, UNDO.w, UNDO.h, 14, '#08261b');
    box(UNDO.x, UNDO.y, UNDO.w, UNDO.h, 14, usable ? (stuck && Math.sin(time * 9) > 0 ? '#ffe066' : '#f2b33d') : '#4d6b5e');
    text(`悔棋 ×${undos}`, UNDO.x + UNDO.w / 2, UNDO.y + 32, 19, usable ? '#3b2100' : '#9db5aa', 'center', '900');

    ctx.lineJoin = 'round';
    if (stuck) {
      ctx.fillStyle = 'rgba(5,28,20,0.72)';
      ctx.beginPath();
      ctx.roundRect(BX, BY, BOARD, BOARD, 14);
      ctx.fill();
      outlined('沒有牌可以合了', 180, 236, 30, '#ffffff');
      if (undos > 0) outlined(`按「悔棋」還能救，剩 ${Math.ceil(stuck)} 秒`, 180, 272, 18, '#ffe066');
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      outlined(`合出${f.str}`, 180, 69, 25, '#ffe066');
    }
    ctx.globalAlpha = 1;
  }

  function outlined(str, x, y, size, color) {
    ctx.font = `900 ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0a2f22';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const loop = createGameLoop({ update, render });
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    if (p.x >= UNDO.x && p.x <= UNDO.x + UNDO.w && p.y >= UNDO.y - 4 && p.y <= UNDO.y + UNDO.h + 8) {
      undo();
      return;
    }
    swipe = { id: e.pointerId, x: p.x, y: p.y };
  };
  const onPointerMove = (e) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const p = toLocalCoords(e.clientX, e.clientY);
    const dx = p.x - swipe.x;
    const dy = p.y - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    swipe = null; // 一次滑動只走一步
    if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx), 0);
    else move(0, Math.sign(dy));
  };
  const onPointerUp = () => {
    swipe = null;
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      swipe = null;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.remove();
    },
    handleInput(action, isDown) {
      if (!isDown) return;
      if (action === 'left') move(-1, 0);
      else if (action === 'right') move(1, 0);
      else if (action === 'up') move(0, -1);
      else if (action === 'down') move(0, 1);
      else if (action === 'action') undo();
    }
  };
}
