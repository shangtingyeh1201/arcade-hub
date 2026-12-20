import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { CANDY_LEVELS } from './levels.js';

/**
 * 糖果消消樂 (Candy Crush Saga 關卡制三消 — 精緻優化版)
 * - 6 種高辨識度立體糖果造型（愛心、圓糖、五角星、方糖、鑽石、紫膠囊）
 * - 流暢交換滑動與無效交換彈回動畫、4.5 秒無操作自動閃爍提示
 * - 4 連條紋糖（附整列／整欄光束特效）、L/T 炸彈糖（衝擊波＋震動）、5 連萬用彩球
 * - 頂部進度條、連鎖 Combo 評價與 10 個遞增難度關卡
 */
export function createCandyCrushGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 486;
  const ROWS = 8;
  const COLS = 8;
  const CELL = 42;
  const BOARD_X = (WIDTH - COLS * CELL) / 2; // 12
  const BOARD_Y = 98;

  const CANDIES = [
    { name: '草莓', fill: '#f43f5e', light: '#fda4af', dark: '#9f1239', shape: 'heart' },
    { name: '橘子', fill: '#f97316', light: '#fed7aa', dark: '#9a3412', shape: 'circle' },
    { name: '檸檬', fill: '#facc15', light: '#fef08a', dark: '#a16207', shape: 'star' },
    { name: '青蘋', fill: '#22c55e', light: '#bbf7d0', dark: '#166534', shape: 'square' },
    { name: '藍莓', fill: '#38bdf8', light: '#bae6fd', dark: '#0369a1', shape: 'diamond' },
    { name: '葡萄', fill: '#a855f7', light: '#e9d5ff', dark: '#6b21a8', shape: 'pill' }
  ];

  const PRAISE = ['', '', 'SWEET!', 'TASTY!', 'DELICIOUS!', 'DIVINE!'];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', '糖果消消樂 8x8 遊戲棋盤，可滑動或點擊相鄰糖果交換');

  let levelIdx = 0;
  let totalScore = 0;
  let levelScore = 0;
  let movesLeft = 18;
  let collectedCount = 0;
  let initialJellyCount = 0;
  let grid = [];
  let mask = [];
  let jelly = [];
  let selected = null;
  let dragStart = null;
  let swapAnim = null; // { r1, c1, r2, c2, t, dur, revert }
  let busyTimer = 0;
  let pendingResolve = false;
  let stageClearTimer = 0;
  let combo = 0;
  let idleTimer = 0;
  let hintPair = null;
  let shakeTime = 0;
  let beams = []; // { type: 'h'|'v'|'ring', x, y, life }
  let particles = [];
  let floatTexts = [];
  let time = 0;

  function currentLvl() {
    return CANDY_LEVELS[levelIdx % CANDY_LEVELS.length];
  }

  function countJelly() {
    let n = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (jelly[r][c] > 0) n++;
      }
    }
    return n;
  }

  function goalProgress() {
    const g = currentLvl().goal;
    if (g.type === 'score') return Math.min(1, levelScore / Math.max(1, g.target));
    if (g.type === 'jelly') {
      const rem = countJelly();
      return initialJellyCount > 0 ? Math.min(1, (initialJellyCount - rem) / initialJellyCount) : 1;
    }
    if (g.type === 'collect') return Math.min(1, collectedCount / Math.max(1, g.target));
    return 0;
  }

  function isGoalMet() {
    return goalProgress() >= 1;
  }

  function randomColor(numColors) {
    return Math.floor(Math.random() * numColors);
  }

  function initLevel(idx) {
    levelIdx = idx;
    const lvl = currentLvl();
    movesLeft = lvl.moves;
    levelScore = 0;
    collectedCount = 0;
    selected = null;
    dragStart = null;
    swapAnim = null;
    busyTimer = 0;
    pendingResolve = false;
    stageClearTimer = 0;
    combo = 0;
    idleTimer = 0;
    hintPair = null;
    shakeTime = 0;
    beams = [];
    particles = [];
    floatTexts = [];

    mask = Array.from({ length: ROWS }, (_, r) => lvl.mask[r].split(''));
    jelly = Array.from({ length: ROWS }, (_, r) =>
      lvl.mask[r].split('').map((ch) => (ch === '2' ? 2 : ch === '1' ? 1 : 0))
    );
    initialJellyCount = countJelly();
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (mask[r][c] === '#') continue;
        let col;
        let tries = 0;
        do {
          col = randomColor(lvl.colors);
          tries++;
        } while (
          tries < 15 &&
          ((c >= 2 && grid[r][c - 1]?.color === col && grid[r][c - 2]?.color === col) ||
            (r >= 2 && grid[r - 1][c]?.color === col && grid[r - 2][c]?.color === col))
        );
        grid[r][c] = { color: col, special: null, yOffset: -CELL * (1.8 + Math.random() * 1.5) };
      }
    }
    ensurePlayableBoard();
  }

  function resetGame() {
    totalScore = 0;
    onScore(0);
    initLevel(0);
  }

  function addFloat(text, x, y, color = '#facc15', size = 14) {
    const offsetY = (floatTexts.length % 3) * -22;
    floatTexts.push({ text, x, y: y + offsetY, color, size, life: 0.9 });
  }

  function spawnPopParticles(r, c, colorHex) {
    const cx = BOARD_X + c * CELL + CELL / 2;
    const cy = BOARD_Y + r * CELL + CELL / 2;
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 130;
      particles.push({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color: colorHex, life: 0.42 });
    }
  }

  function findMatchGroups() {
    const horiz = [];
    const vert = [];

    for (let r = 0; r < ROWS; r++) {
      let c = 0;
      while (c < COLS) {
        const cell = grid[r][c];
        if (!cell || cell.special === 'rainbow') { c++; continue; }
        let end = c + 1;
        while (end < COLS && grid[r][end] && grid[r][end].special !== 'rainbow' && grid[r][end].color === cell.color) {
          end++;
        }
        if (end - c >= 3) {
          const cells = [];
          for (let k = c; k < end; k++) cells.push({ r, c: k });
          horiz.push({ color: cell.color, cells, dir: 'h' });
        }
        c = end;
      }
    }

    for (let c = 0; c < COLS; c++) {
      let r = 0;
      while (r < ROWS) {
        const cell = grid[r][c];
        if (!cell || cell.special === 'rainbow') { r++; continue; }
        let end = r + 1;
        while (end < ROWS && grid[end][c] && grid[end][c].special !== 'rainbow' && grid[end][c].color === cell.color) {
          end++;
        }
        if (end - r >= 3) {
          const cells = [];
          for (let k = r; k < end; k++) cells.push({ r: k, c });
          vert.push({ color: cell.color, cells, dir: 'v' });
        }
        r = end;
      }
    }

    return [...horiz, ...vert];
  }

  function findAnyValidMove() {
    const dirs = [[0, 1], [1, 0]];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const a = grid[r][c];
        if (!a) continue;
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= ROWS || nc >= COLS || !grid[nr][nc]) continue;
          if (a.special === 'rainbow' || grid[nr][nc].special === 'rainbow') {
            return [{ r, c }, { r: nr, c: nc }];
          }
          const tmp = grid[r][c];
          grid[r][c] = grid[nr][nc];
          grid[nr][nc] = tmp;
          const ok = findMatchGroups().length > 0;
          grid[nr][nc] = grid[r][c];
          grid[r][c] = tmp;
          if (ok) return [{ r, c }, { r: nr, c: nc }];
        }
      }
    }
    return null;
  }

  function ensurePlayableBoard() {
    if (findAnyValidMove()) return;
    const lvl = currentLvl();
    // 洗到「沒有現成配對，且至少有一步可走」為止
    for (let tries = 0; tries < 80; tries++) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          if (!cell || cell.special) continue;
          const same = (r1, c1, r2, c2) =>
            grid[r1]?.[c1] && grid[r2]?.[c2] && grid[r1][c1].color === grid[r2][c2].color ? grid[r1][c1].color : -1;
          const left = same(r, c - 1, r, c - 2);
          const up = same(r - 1, c, r - 2, c);
          do cell.color = randomColor(lvl.colors);
          while (cell.color === left || cell.color === up);
        }
      }
      if (findMatchGroups().length === 0 && findAnyValidMove()) break;
    }
    addFloat('自動洗牌!', WIDTH / 2, BOARD_Y + 140, '#38bdf8', 16);
  }

  function clearCellWithEffects(r, c, toClearSet) {
    const key = `${r},${c}`;
    if (toClearSet.has(key) || !grid[r]?.[c]) return;
    toClearSet.add(key);

    const cell = grid[r][c];
    const cx = BOARD_X + c * CELL + CELL / 2;
    const cy = BOARD_Y + r * CELL + CELL / 2;
    if (cell.special === 'h') {
      beams.push({ type: 'h', x: BOARD_X, y: cy, life: 0.24 });
      shakeTime = 0.14;
      for (let cc = 0; cc < COLS; cc++) clearCellWithEffects(r, cc, toClearSet);
    } else if (cell.special === 'v') {
      beams.push({ type: 'v', x: cx, y: BOARD_Y, life: 0.24 });
      shakeTime = 0.14;
      for (let rr = 0; rr < ROWS; rr++) clearCellWithEffects(rr, c, toClearSet);
    } else if (cell.special === 'bomb') {
      beams.push({ type: 'ring', x: cx, y: cy, life: 0.28 });
      shakeTime = 0.2;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (r + dr >= 0 && r + dr < ROWS && c + dc >= 0 && c + dc < COLS) {
            clearCellWithEffects(r + dr, c + dc, toClearSet);
          }
        }
      }
    }
  }

  function applyGravityAndRefill() {
    const lvl = currentLvl();
    for (let c = 0; c < COLS; c++) {
      let writeR = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (mask[r][c] === '#') {
          writeR = r - 1;
          continue;
        }
        while (writeR >= 0 && mask[writeR][c] === '#') writeR--;
        if (grid[r][c]) {
          if (writeR !== r) {
            const dist = (writeR - r) * CELL;
            grid[writeR][c] = grid[r][c];
            grid[writeR][c].yOffset = -dist;
            grid[r][c] = null;
          }
          writeR--;
        }
      }
      let dropStack = 1;
      for (let r = writeR; r >= 0; r--) {
        if (mask[r][c] === '#') continue;
        grid[r][c] = {
          color: randomColor(lvl.colors),
          special: null,
          yOffset: -CELL * (dropStack + 1)
        };
        dropStack++;
      }
    }
  }

  function resolveMatches(swapAnchor = null) {
    const groups = findMatchGroups();
    if (groups.length === 0) {
      pendingResolve = false;
      combo = 0;
      if (isGoalMet()) {
        const moveBonus = movesLeft * 150;
        totalScore += moveBonus;
        levelScore += moveBonus;
        onScore(totalScore);
        stageClearTimer = 1.8;
        addFloat(`過關! 步數獎勵 +${moveBonus}`, WIDTH / 2, BOARD_Y + 150, '#4ade80', 17);
        sfx.win();
      } else if (movesLeft <= 0) {
        loop.stop();
        render();
        sfx.hurt();
        onGameOver(totalScore, `闖關至第 ${levelIdx + 1} 關`);
      } else {
        ensurePlayableBoard();
      }
      return;
    }

    combo++;
    const toClear = new Set();
    const spawns = [];

    const cellCounts = new Map();
    for (const g of groups) {
      for (const pt of g.cells) {
        const k = `${pt.r},${pt.c}`;
        cellCounts.set(k, (cellCounts.get(k) || 0) + 1);
      }
    }

    const handled = new Set();
    for (const g of groups) {
      let anchor = g.cells[Math.floor(g.cells.length / 2)];
      if (swapAnchor && g.cells.some((p) => p.r === swapAnchor.r && p.c === swapAnchor.c)) {
        anchor = swapAnchor;
      }

      let isIntersection = false;
      for (const pt of g.cells) {
        if ((cellCounts.get(`${pt.r},${pt.c}`) || 0) >= 2) {
          anchor = pt;
          isIntersection = true;
          break;
        }
      }

      const ak = `${anchor.r},${anchor.c}`;
      if (!handled.has(ak)) {
        if (g.cells.length >= 5) {
          spawns.push({ r: anchor.r, c: anchor.c, color: g.color, special: 'rainbow' });
          handled.add(ak);
        } else if (isIntersection) {
          spawns.push({ r: anchor.r, c: anchor.c, color: g.color, special: 'bomb' });
          handled.add(ak);
        } else if (g.cells.length === 4) {
          spawns.push({ r: anchor.r, c: anchor.c, color: g.color, special: g.dir === 'h' ? 'v' : 'h' });
          handled.add(ak);
        }
      }

      for (const pt of g.cells) clearCellWithEffects(pt.r, pt.c, toClear);
    }

    const goal = currentLvl().goal;
    let clearedCount = 0;
    for (const k of toClear) {
      const [r, c] = k.split(',').map(Number);
      const cell = grid[r][c];
      if (!cell) continue;
      clearedCount++;
      if (goal.type === 'collect' && cell.color === goal.color) collectedCount++;
      if (jelly[r][c] > 0) jelly[r][c]--;
      spawnPopParticles(r, c, CANDIES[cell.color]?.fill || '#ffffff');
      grid[r][c] = null;
    }

    for (const sp of spawns) {
      grid[sp.r][sp.c] = { color: sp.color, special: sp.special, yOffset: 0 };
    }

    const pts = Math.round(clearedCount * 30 * (1 + (combo - 1) * 0.4));
    totalScore += pts;
    levelScore += pts;
    onScore(totalScore);

    const praise = PRAISE[Math.min(PRAISE.length - 1, combo)];
    addFloat(praise ? `${praise} +${pts}` : `+${pts}`, WIDTH / 2, BOARD_Y + 110, combo >= 3 ? '#f43f5e' : '#facc15', combo >= 3 ? 17 : 14);
    if (spawns.length > 0 || combo >= 3) sfx.powerup();
    else sfx.coin();

    applyGravityAndRefill();
    busyTimer = 0.24;
    pendingResolve = true;
  }

  function finishSwap(r1, c1, r2, c2) {
    const a = grid[r1][c1];
    const b = grid[r2][c2];
    if (!a || !b) return;

    // Special Combo: Rainbow + any candy
    if (a.special === 'rainbow' || b.special === 'rainbow') {
      movesLeft--;
      const targetColor = a.special === 'rainbow' ? b.color : a.color;
      // 只預先標記彩球；與條紋／炸彈糖交換時，對方的特效也要觸發
      const toClear = new Set();
      if (a.special === 'rainbow') toClear.add(`${r1},${c1}`);
      if (b.special === 'rainbow') toClear.add(`${r2},${c2}`);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (grid[r][c] && (grid[r][c].color === targetColor || (a.special === 'rainbow' && b.special === 'rainbow'))) {
            clearCellWithEffects(r, c, toClear);
          }
        }
      }
      const goal = currentLvl().goal;
      let n = 0;
      for (const k of toClear) {
        const [rr, cc] = k.split(',').map(Number);
        const cell = grid[rr][cc];
        if (!cell) continue;
        n++;
        if (goal.type === 'collect' && cell.color === goal.color) collectedCount++;
        if (jelly[rr][cc] > 0) jelly[rr][cc]--;
        spawnPopParticles(rr, cc, CANDIES[cell.color]?.fill || '#ffffff');
        grid[rr][cc] = null;
      }
      const pts = n * 60;
      totalScore += pts;
      levelScore += pts;
      onScore(totalScore);
      shakeTime = 0.22;
      addFloat(`COLOR BOMB! +${pts}`, WIDTH / 2, BOARD_Y + 130, '#f43f5e', 16);
      sfx.powerup();
      applyGravityAndRefill();
      busyTimer = 0.26;
      pendingResolve = true;
      return;
    }

    // Special Combo: Striped / Bomb + Striped / Bomb
    if (a.special && b.special) {
      movesLeft--;
      const toClear = new Set();
      beams.push({ type: 'h', x: BOARD_X, y: BOARD_Y + r2 * CELL + CELL / 2, life: 0.28 });
      beams.push({ type: 'v', x: BOARD_X + c2 * CELL + CELL / 2, y: BOARD_Y, life: 0.28 });
      for (let cc = 0; cc < COLS; cc++) clearCellWithEffects(r2, cc, toClear);
      for (let rr = 0; rr < ROWS; rr++) clearCellWithEffects(rr, c2, toClear);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (r2 + dr >= 0 && r2 + dr < ROWS && c2 + dc >= 0 && c2 + dc < COLS) {
            clearCellWithEffects(r2 + dr, c2 + dc, toClear);
          }
        }
      }
      const goal = currentLvl().goal;
      let n = 0;
      for (const k of toClear) {
        const [rr, cc] = k.split(',').map(Number);
        const cell = grid[rr][cc];
        if (!cell) continue;
        n++;
        if (goal.type === 'collect' && cell.color === goal.color) collectedCount++;
        if (jelly[rr][cc] > 0) jelly[rr][cc]--;
        spawnPopParticles(rr, cc, CANDIES[cell.color]?.fill || '#facc15');
        grid[rr][cc] = null;
      }
      const pts = n * 55;
      totalScore += pts;
      levelScore += pts;
      onScore(totalScore);
      shakeTime = 0.22;
      addFloat(`SUPER COMBO! +${pts}`, WIDTH / 2, BOARD_Y + 130, '#38bdf8', 16);
      sfx.explode();
      applyGravityAndRefill();
      busyTimer = 0.26;
      pendingResolve = true;
      return;
    }

    grid[r1][c1] = b;
    grid[r2][c2] = a;
    movesLeft--;
    combo = 0;
    resolveMatches({ r: r2, c: c2 });
  }

  function trySwap(r1, c1, r2, c2) {
    if (swapAnim || busyTimer > 0 || stageClearTimer > 0 || movesLeft <= 0) return;
    if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
    const a = grid[r1]?.[c1];
    const b = grid[r2]?.[c2];
    if (!a || !b) return;

    selected = null;
    idleTimer = 0;
    hintPair = null;

    // Check if swap is valid
    let valid = Boolean(a.special === 'rainbow' || b.special === 'rainbow' || (a.special && b.special));
    if (!valid) {
      grid[r1][c1] = b;
      grid[r2][c2] = a;
      valid = findMatchGroups().length > 0;
      grid[r1][c1] = a;
      grid[r2][c2] = b;
    }

    swapAnim = { r1, c1, r2, c2, t: 0, dur: valid ? 0.13 : 0.22, revert: !valid };
    if (!valid) sfx.hit();
    else sfx.blip();
  }

  function cellFromCoords(x, y) {
    const c = Math.floor((x - BOARD_X) / CELL);
    const r = Math.floor((y - BOARD_Y) / CELL);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS || !grid[r]?.[c]) return null;
    return { r, c };
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused() || swapAnim || busyTimer > 0 || stageClearTimer > 0) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    const hit = cellFromCoords(x, y);
    if (!hit) {
      selected = null;
      return;
    }
    idleTimer = 0;
    hintPair = null;
    dragStart = { ...hit, x, y };
    if (selected && Math.abs(selected.r - hit.r) + Math.abs(selected.c - hit.c) === 1) {
      trySwap(selected.r, selected.c, hit.r, hit.c);
      dragStart = null;
    } else {
      selected = hit;
      sfx.tick();
    }
  };

  const onPointerMove = (e) => {
    if (!dragStart || swapAnim || busyTimer > 0 || stageClearTimer > 0) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    const dx = x - dragStart.x;
    const dy = y - dragStart.y;
    if (Math.hypot(dx, dy) < 15) return;

    const { r, c } = dragStart;
    dragStart = null;
    if (Math.abs(dx) > Math.abs(dy)) trySwap(r, c, r, c + (dx > 0 ? 1 : -1));
    else trySwap(r, c, r + (dy > 0 ? 1 : -1), c);
  };

  const onPointerUp = () => {
    dragStart = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function update(dt) {
    time += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (cell && cell.yOffset < 0) {
          cell.fall = (cell.fall || 120) + 2300 * dt; // 重力加速落下
          cell.yOffset = Math.min(0, cell.yOffset + cell.fall * dt);
          if (cell.yOffset === 0) cell.fall = 0;
        }
      }
    }

    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= dt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 26 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    if (swapAnim) {
      swapAnim.t += dt;
      if (swapAnim.t >= swapAnim.dur) {
        const sa = swapAnim;
        swapAnim = null;
        if (!sa.revert) {
          finishSwap(sa.r1, sa.c1, sa.r2, sa.c2);
        }
      }
      return;
    }

    if (stageClearTimer > 0) {
      stageClearTimer -= dt;
      if (stageClearTimer <= 0) initLevel(levelIdx + 1);
      return;
    }

    if (busyTimer > 0) {
      busyTimer -= dt;
      if (busyTimer <= 0 && pendingResolve) {
        // 等糖果全部落定才判定下一輪連鎖
        if (grid.some((row) => row.some((cell) => cell && cell.yOffset < 0))) busyTimer = 0.001;
        else resolveMatches();
      }
      return;
    }

    // Idle hint after 4.5s
    idleTimer += dt;
    if (idleTimer >= 4.5 && !hintPair) {
      hintPair = findAnyValidMove();
    }
  }

  function drawStar(cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.48;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawHeart(cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.85);
    ctx.bezierCurveTo(cx - r * 1.25, cy + r * 0.1, cx - r * 1.1, cy - r * 0.95, cx, cy - r * 0.3);
    ctx.bezierCurveTo(cx + r * 1.1, cy - r * 0.95, cx + r * 1.25, cy + r * 0.1, cx, cy + r * 0.85);
    ctx.closePath();
  }

  function drawCandy(cx, cy, cell, scale = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    const r = CELL * 0.38;

    if (cell.special === 'rainbow') {
      const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, r + 1);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, `hsl(${(time * 180) % 360}, 95%, 60%)`);
      grad.addColorStop(1, '#312e81');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🌈', 0, 1);
      ctx.restore();
      return;
    }

    const def = CANDIES[cell.color % CANDIES.length];
    const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, 1.5, 0, 0, r * 1.1);
    grad.addColorStop(0, def.light);
    grad.addColorStop(0.55, def.fill);
    grad.addColorStop(1, def.dark);
    ctx.fillStyle = grad;

    if (def.shape === 'heart') {
      drawHeart(0, 0, r * 0.96);
    } else if (def.shape === 'star') {
      drawStar(0, 0, r * 1.04);
    } else if (def.shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.92, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.92, 0);
      ctx.closePath();
    } else if (def.shape === 'square') {
      ctx.beginPath();
      ctx.roundRect(-r * 0.84, -r * 0.84, r * 1.68, r * 1.68, 6);
    } else if (def.shape === 'pill') {
      ctx.beginPath();
      ctx.roundRect(-r * 0.65, -r * 0.95, r * 1.3, r * 1.9, r * 0.65);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Gloss highlight
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * 0.34, r * 0.26, r * 0.13, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Special overlays
    if (cell.special === 'h') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-r + 3, -3.5, (r - 3) * 2, 2.2);
      ctx.fillRect(-r + 3, 1.8, (r - 3) * 2, 2.2);
    } else if (cell.special === 'v') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.5, -r + 3, 2.2, (r - 3) * 2);
      ctx.fillRect(1.8, -r + 3, 2.2, (r - 3) * 2);
    } else if (cell.special === 'bomb') {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-r + 1, -r + 1, (r - 1) * 2, (r - 1) * 2);
    }

    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
    }

    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#17153b');
    bg.addColorStop(1, '#090d16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const lvl = currentLvl();

    // Top level & goal HUD card with progress bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(12, 10, WIDTH - 24, 78, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(lvl.name, 22, 30);

    ctx.fillStyle = movesLeft <= 5 ? '#f43f5e' : '#38bdf8';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`剩餘 ${movesLeft} 步`, WIDTH - 22, 30);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    let goalText = '';
    if (lvl.goal.type === 'score') {
      goalText = `🎯 目標分數：${levelScore} / ${lvl.goal.target}`;
    } else if (lvl.goal.type === 'jelly') {
      goalText = `🧊 剩餘冰塊果凍：${countJelly()} 格`;
    } else if (lvl.goal.type === 'collect') {
      goalText = `🍬 收集${CANDIES[lvl.goal.color].name}糖：${Math.min(collectedCount, lvl.goal.target)} / ${lvl.goal.target}`;
    }
    ctx.fillText(goalText, 22, 54);

    // Goal progress bar
    const barX = 22;
    const barY = 66;
    const barW = WIDTH - 44;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 8, 4);
    ctx.fill();
    const prog = goalProgress();
    if (prog > 0) {
      const pGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      pGrad.addColorStop(0, '#ec4899');
      pGrad.addColorStop(1, '#facc15');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(8, barW * prog), 8, 4);
      ctx.fill();
    }

    // Board cells & jelly
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (mask[r][c] === '#') continue;
        const x = BOARD_X + c * CELL;
        const y = BOARD_Y + r * CELL;

        ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(30, 41, 59, 0.85)' : 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);

        if (jelly[r][c] === 2) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.48)';
          ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
        } else if (jelly[r][c] === 1) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
          ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
        }

        if (selected && selected.r === r && selected.c === c) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
        }
      }
    }

    // Candies (clipped strictly inside 8x8 board so falling candies never overlap goal card!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(BOARD_X, BOARD_Y, COLS * CELL, ROWS * CELL);
    ctx.clip();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (!cell) continue;
        let cx = BOARD_X + c * CELL + CELL / 2;
        let cy = BOARD_Y + r * CELL + CELL / 2 + cell.yOffset;

        if (swapAnim) {
          const p = Math.min(1, swapAnim.t / swapAnim.dur);
          const frac = swapAnim.revert ? Math.sin(p * Math.PI) * 0.55 : p;
          if (r === swapAnim.r1 && c === swapAnim.c1) {
            cx += (swapAnim.c2 - swapAnim.c1) * CELL * frac;
            cy += (swapAnim.r2 - swapAnim.r1) * CELL * frac;
          } else if (r === swapAnim.r2 && c === swapAnim.c2) {
            cx += (swapAnim.c1 - swapAnim.c2) * CELL * frac;
            cy += (swapAnim.r1 - swapAnim.r2) * CELL * frac;
          }
        }

        const isHinted = hintPair && hintPair.some((h) => h.r === r && h.c === c);
        const scale = isHinted ? 1 + Math.sin(time * 8) * 0.1 : 1;
        drawCandy(cx, cy, cell, scale);
      }
    }
    ctx.restore();

    // Special beams & explosion rings
    for (const bm of beams) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, bm.life * 3.5);
      if (bm.type === 'h') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(BOARD_X, bm.y - 6, COLS * CELL, 12);
      } else if (bm.type === 'v') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bm.x - 6, BOARD_Y, 12, ROWS * CELL);
      } else if (bm.type === 'ring') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(bm.x, bm.y, (0.3 - bm.life) * 240, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    for (const ft of floatTexts) {
      ctx.fillStyle = '#090d16';
      ctx.font = `bold ${ft.size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('滑動或點擊相鄰糖果交換 · 4連條紋 · L/T炸彈 · 5連彩球', WIDTH / 2, HEIGHT - 16);

    ctx.restore();
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      dragStart = null;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.remove();
    },
    handleInput() {}
  };
}
