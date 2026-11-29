import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { CANDY_LEVELS } from './levels.js';

/**
 * 糖果消消樂 (Candy Crush Saga 關卡制三消)
 * - 10 個遞增難度關卡（目標分數／清除單雙層果凍／收集指定糖果／特色缺角棋盤）
 * - 支援滑動交換與點擊交換、4 連條紋糖、L/T 炸彈糖、5 連彩球與特殊糖果組合技
 * - 連鎖掉落 Combo、無步數自動洗牌、剩餘步數加分
 */
export function createCandyCrushGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 480;
  const ROWS = 8;
  const COLS = 8;
  const CELL = 42;
  const BOARD_X = (WIDTH - COLS * CELL) / 2; // 12
  const BOARD_Y = 92;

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

  let levelIdx = 0;
  let totalScore = 0;
  let levelScore = 0;
  let movesLeft = 18;
  let collectedCount = 0;
  let grid = []; // null | { color: 0..5, special: null|'h'|'v'|'bomb'|'rainbow', yOffset: number }
  let mask = []; // '#' | '.'
  let jelly = []; // 0 | 1 | 2
  let selected = null; // { r, c }
  let dragStart = null;
  let busyTimer = 0;
  let pendingResolve = false;
  let stageClearTimer = 0;
  let combo = 0;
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

  function isGoalMet() {
    const g = currentLvl().goal;
    if (g.type === 'score') return levelScore >= g.target;
    if (g.type === 'jelly') return countJelly() === 0;
    if (g.type === 'collect') return collectedCount >= g.target;
    return false;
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
    busyTimer = 0;
    pendingResolve = false;
    stageClearTimer = 0;
    combo = 0;
    particles = [];
    floatTexts = [];

    mask = Array.from({ length: ROWS }, (_, r) => lvl.mask[r].split(''));
    jelly = Array.from({ length: ROWS }, (_, r) =>
      lvl.mask[r].split('').map((ch) => (ch === '2' ? 2 : ch === '1' ? 1 : 0))
    );
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

    // Fill board avoiding immediate 3-in-a-row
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
        grid[r][c] = { color: col, special: null, yOffset: -CELL * (2 + Math.random() * 2) };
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
    floatTexts.push({ text, x, y, color, size, life: 0.9 });
  }

  function spawnPopParticles(r, c, colorHex) {
    const cx = BOARD_X + c * CELL + CELL / 2;
    const cy = BOARD_Y + r * CELL + CELL / 2;
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 120;
      particles.push({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color: colorHex, life: 0.4 });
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

  function hasValidMove() {
    const dirs = [[0, 1], [1, 0]];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const a = grid[r][c];
        if (!a) continue;
        if (a.special === 'rainbow') return true;
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= ROWS || nc >= COLS || !grid[nr][nc]) continue;
          if (grid[nr][nc].special === 'rainbow') return true;
          const tmp = grid[r][c];
          grid[r][c] = grid[nr][nc];
          grid[nr][nc] = tmp;
          const ok = findMatchGroups().length > 0;
          grid[nr][nc] = grid[r][c];
          grid[r][c] = tmp;
          if (ok) return true;
        }
      }
    }
    return false;
  }

  function ensurePlayableBoard() {
    if (hasValidMove()) return;
    const lvl = currentLvl();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] && !grid[r][c].special) {
          grid[r][c].color = randomColor(lvl.colors);
        }
      }
    }
    addFloat('自動洗牌!', WIDTH / 2, BOARD_Y + 140, '#38bdf8', 16);
  }

  function clearCellWithEffects(r, c, toClearSet) {
    const key = `${r},${c}`;
    if (toClearSet.has(key) || !grid[r]?.[c]) return;
    toClearSet.add(key);

    const cell = grid[r][c];
    if (cell.special === 'h') {
      for (let cc = 0; cc < COLS; cc++) clearCellWithEffects(r, cc, toClearSet);
    } else if (cell.special === 'v') {
      for (let rr = 0; rr < ROWS; rr++) clearCellWithEffects(rr, c, toClearSet);
    } else if (cell.special === 'bomb') {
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
      // Spawn new candies on top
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
        addFloat(`過關! +${moveBonus}`, WIDTH / 2, BOARD_Y + 150, '#4ade80', 18);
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

    // Detect L/T intersections for Bomb candy, 5-in-a-row for Rainbow, 4-in-a-row for Striped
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
      const key = `${anchor.r},${anchor.c}`;

      let isIntersection = false;
      for (const pt of g.cells) {
        if ((cellCounts.get(`${pt.r},${pt.c}`) || 0) >= 2) {
          anchor = pt;
          isIntersection = true;
          break;
        }
      }

      if (!handled.has(`${anchor.r},${anchor.c}`)) {
        if (g.cells.length >= 5) {
          spawns.push({ r: anchor.r, c: anchor.c, color: g.color, special: 'rainbow' });
          handled.add(`${anchor.r},${anchor.c}`);
        } else if (isIntersection) {
          spawns.push({ r: anchor.r, c: anchor.c, color: g.color, special: 'bomb' });
          handled.add(`${anchor.r},${anchor.c}`);
        } else if (g.cells.length === 4) {
          spawns.push({ r: anchor.r, c: anchor.c, color: g.color, special: g.dir === 'h' ? 'v' : 'h' });
          handled.add(key);
        }
      }

      for (const pt of g.cells) {
        clearCellWithEffects(pt.r, pt.c, toClear);
      }
    }

    const goal = currentLvl().goal;
    let clearedCount = 0;
    for (const k of toClear) {
      const [r, c] = k.split(',').map(Number);
      const cell = grid[r][c];
      if (!cell) continue;
      clearedCount++;
      if (goal.type === 'collect' && cell.color === goal.color) {
        collectedCount++;
      }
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

  function trySwap(r1, c1, r2, c2) {
    if (busyTimer > 0 || stageClearTimer > 0 || movesLeft <= 0) return;
    if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
    const a = grid[r1]?.[c1];
    const b = grid[r2]?.[c2];
    if (!a || !b) return;

    selected = null;

    // Special Combo: Rainbow + any candy
    if (a.special === 'rainbow' || b.special === 'rainbow') {
      movesLeft--;
      const targetColor = a.special === 'rainbow' ? b.color : a.color;
      const toClear = new Set([`${r1},${c1}`, `${r2},${c2}`]);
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
      addFloat(`SUPER COMBO! +${pts}`, WIDTH / 2, BOARD_Y + 130, '#38bdf8', 16);
      sfx.explode();
      applyGravityAndRefill();
      busyTimer = 0.26;
      pendingResolve = true;
      return;
    }

    // Normal swap
    grid[r1][c1] = b;
    grid[r2][c2] = a;

    if (findMatchGroups().length > 0) {
      movesLeft--;
      combo = 0;
      resolveMatches({ r: r2, c: c2 });
    } else {
      // Invalid swap -> revert
      grid[r1][c1] = a;
      grid[r2][c2] = b;
      sfx.hit();
    }
  }

  function cellFromCoords(x, y) {
    const c = Math.floor((x - BOARD_X) / CELL);
    const r = Math.floor((y - BOARD_Y) / CELL);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS || !grid[r]?.[c]) return null;
    return { r, c };
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused() || busyTimer > 0 || stageClearTimer > 0) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    const hit = cellFromCoords(x, y);
    if (!hit) {
      selected = null;
      return;
    }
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
    if (!dragStart || busyTimer > 0 || stageClearTimer > 0) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    const dx = x - dragStart.x;
    const dy = y - dragStart.y;
    if (Math.hypot(dx, dy) < 16) return;

    const { r, c } = dragStart;
    dragStart = null;
    if (Math.abs(dx) > Math.abs(dy)) {
      trySwap(r, c, r, c + (dx > 0 ? 1 : -1));
    } else {
      trySwap(r, c, r + (dy > 0 ? 1 : -1), c);
    }
  };

  const onPointerUp = () => {
    dragStart = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  function update(dt) {
    time += dt;

    // Smooth fall interpolation
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (cell && cell.yOffset < 0) {
          cell.yOffset = Math.min(0, cell.yOffset + 420 * dt);
        }
      }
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

    if (stageClearTimer > 0) {
      stageClearTimer -= dt;
      if (stageClearTimer <= 0) {
        initLevel(levelIdx + 1);
      }
      return;
    }

    if (busyTimer > 0) {
      busyTimer -= dt;
      if (busyTimer <= 0 && pendingResolve) {
        resolveMatches();
      }
    }
  }

  function drawCandy(cx, cy, cell) {
    ctx.save();
    const r = CELL * 0.37;

    if (cell.special === 'rainbow') {
      const grad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, `hsl(${(time * 180) % 360}, 95%, 60%)`);
      grad.addColorStop(1, '#312e81');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🌈', cx, cy + 1);
      ctx.restore();
      return;
    }

    const def = CANDIES[cell.color % CANDIES.length];
    const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, 2, cx, cy, r);
    grad.addColorStop(0, def.light);
    grad.addColorStop(0.55, def.fill);
    grad.addColorStop(1, def.dark);
    ctx.fillStyle = grad;

    ctx.beginPath();
    if (def.shape === 'diamond') {
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
    } else if (def.shape === 'square') {
      ctx.roundRect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7, 6);
    } else {
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
    ctx.fill();

    // Gloss highlight
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.28, cy - r * 0.34, r * 0.3, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Special overlays
    if (cell.special === 'h') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - r + 2, cy - 3, (r - 2) * 2, 2);
      ctx.fillRect(cx - r + 2, cy + 2, (r - 2) * 2, 2);
    } else if (cell.special === 'v') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 3, cy - r + 2, 2, (r - 2) * 2);
      ctx.fillRect(cx + 2, cy - r + 2, 2, (r - 2) * 2);
    } else if (cell.special === 'bomb') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - r + 1, cy - r + 1, (r - 1) * 2, (r - 1) * 2);
    }

    ctx.restore();
  }

  function render() {
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const lvl = currentLvl();

    // Top level & goal HUD card
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(12, 10, WIDTH - 24, 72, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(lvl.name, 22, 32);

    ctx.fillStyle = movesLeft <= 5 ? '#f43f5e' : '#38bdf8';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`剩餘 ${movesLeft} 步`, WIDTH - 22, 32);

    // Goal description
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
    ctx.fillText(goalText, 22, 58);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('4連條紋 · 5連彩球', WIDTH - 22, 58);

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

    // Candies
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (!cell) continue;
        const cx = BOARD_X + c * CELL + CELL / 2;
        const cy = BOARD_Y + r * CELL + CELL / 2 + cell.yOffset;
        drawCandy(cx, cy, cell);
      }
    }

    // Particles & floating texts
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

    // Bottom mini guide
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('直接滑動或點擊相鄰糖果交換，達成關卡目標晉級！', WIDTH / 2, HEIGHT - 16);
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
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
      canvas.remove();
    },
    handleInput() {}
  };
}
