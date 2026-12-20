import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { CANDY_LEVELS } from './levels.js';
import { CATS, CELL, createArt, createLayout, drawBeam, drawClear, drawHud, drawPaw, drawSelect, puffy } from './art.js';

/**
 * 貓咪消消樂（關卡制三消）
 * - 6 種造型貓咪（草莓、橘貓、檸檬摺耳、薄荷、藍莓、葡萄），眨眼、選取時會笑
 * - 流暢交換滑動與無效交換彈回動畫、4.5 秒無操作自動閃爍提示
 * - 4 連直線貓（整列／整欄光束）、L/T 炸彈貓（爆風＋震動）、5 連彩虹貓
 * - 森林木牌介面：直式畫面在上方、寬畫面在左側並附分數溫度計（素材見 art.js）
 */
export function createCandyCrushGame(context) {
  const { container, onScore, onGameOver } = context;

  const ROWS = 8;
  const COLS = 8;
  const L = createLayout((container.clientWidth || 0) > (container.clientHeight || 1) * 1.1);
  const BOARD_X = L.bx;
  const BOARD_Y = L.by;
  const BOARD_CX = BOARD_X + (COLS * CELL) / 2;

  const PRAISE = ['', '', 'Good!', 'Great!', 'Amazing!', 'Purrfect!'];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, L.W, L.H);
  const art = createArt(L, canvas.width / L.W);
  const calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', '貓咪消消樂 8x8 遊戲棋盤，可滑動或點擊相鄰貓咪交換');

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
  let pops = []; // 消除瞬間的笑臉貓（僅畫面）
  let clearBonus = 0;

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
    pops = [];

    mask = Array.from({ length: ROWS }, (_, r) => lvl.mask[r].split(''));
    jelly = Array.from({ length: ROWS }, (_, r) =>
      lvl.mask[r].split('').map((ch) => (ch === '2' ? 2 : ch === '1' ? 1 : 0))
    );
    art.setBoard(mask);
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

  function addFloat(text, x, y, size = 18, tone = 'gold') {
    const offsetY = (floatTexts.length % 3) * -26;
    floatTexts.push({ text, x, y: y + offsetY, size, tone, life: 0.9 });
  }

  function spawnPopParticles(r, c, colorHex) {
    const cx = BOARD_X + c * CELL + CELL / 2;
    const cy = BOARD_Y + r * CELL + CELL / 2;
    if (grid[r][c]) pops.push({ x: cx, y: cy, cell: { ...grid[r][c] }, t: 0 });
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
    addFloat('重新洗牌！', BOARD_CX, BOARD_Y + 140, 24, 'blue');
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
      // 貓咪會穿過缺口往下掉，缺口下方的格子也要補滿
      let writeR = ROWS - 1;
      const skipHoles = () => {
        while (writeR >= 0 && mask[writeR][c] === '#') writeR--;
      };
      skipHoles();
      for (let r = writeR; r >= 0; r--) {
        const cell = grid[r][c];
        if (!cell) continue;
        if (writeR !== r) {
          cell.yOffset = -(writeR - r) * CELL;
          grid[writeR][c] = cell;
          grid[r][c] = null;
        }
        writeR--;
        skipHoles();
      }
      for (let dropStack = 1; writeR >= 0; dropStack++) {
        grid[writeR][c] = { color: randomColor(lvl.colors), special: null, yOffset: -CELL * (dropStack + 1) };
        writeR--;
        skipHoles();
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
        clearBonus = moveBonus;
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
      spawnPopParticles(r, c, CATS[cell.color]?.fill || '#ffffff');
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
    if (praise) {
      floatTexts = floatTexts.filter((ft) => !ft.praise);
      floatTexts.push({ text: praise, sub: `+${pts}`, praise: true, x: BOARD_CX, y: BOARD_Y + 150, size: Math.min(46, 34 + combo * 3), tone: combo >= 4 ? 'pink' : 'gold', life: 0.9 });
    } else addFloat(`+${pts}`, BOARD_CX, BOARD_Y + 110);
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

    // Special Combo: Rainbow + any cat
    if (a.special === 'rainbow' || b.special === 'rainbow') {
      movesLeft--;
      const targetColor = a.special === 'rainbow' ? b.color : a.color;
      // 只預先標記彩虹貓；與直線／炸彈貓交換時，對方的特效也要觸發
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
        spawnPopParticles(rr, cc, CATS[cell.color]?.fill || '#ffffff');
        grid[rr][cc] = null;
      }
      const pts = n * 60;
      totalScore += pts;
      levelScore += pts;
      onScore(totalScore);
      shakeTime = 0.22;
      addFloat(`彩虹大爆發 +${pts}`, BOARD_CX, BOARD_Y + 130, 27, 'pink');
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
        spawnPopParticles(rr, cc, CATS[cell.color]?.fill || '#facc15');
        grid[rr][cc] = null;
      }
      const pts = n * 55;
      totalScore += pts;
      levelScore += pts;
      onScore(totalScore);
      shakeTime = 0.22;
      addFloat(`超級連擊 +${pts}`, BOARD_CX, BOARD_Y + 130, 27, 'blue');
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
          if (cell.yOffset === 0) {
            cell.fall = 0;
            cell.landed = time; // 落地時壓扁一下
          }
        }
      }
    }

    for (const p of pops) p.t += dt / 0.22;
    pops = pops.filter((p) => p.t < 1);
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= dt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.vy += 300 * dt;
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
        // 等貓咪全部落定才判定下一輪連鎖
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

  const TONES = {
    gold: ['#fff6b0', '#ffa51f', '#8a3d06'],
    blue: ['#e6fbff', '#38b6ff', '#0d4a8a'],
    pink: ['#fff0f6', '#ff5c9a', '#8a1248']
  };

  function hudInfo() {
    const lvl = currentLvl();
    const { goal } = lvl;
    const value = goal.type === 'score' ? levelScore : goal.type === 'jelly' ? countJelly() : collectedCount;
    return { name: lvl.name, goal, value, target: goal.target || 0, progress: goalProgress(), moves: movesLeft, score: totalScore };
  }

  function drawPiece(r, c) {
    const cell = grid[r][c];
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
    const t = calm ? 0 : time;
    const isSelected = selected && selected.r === r && selected.c === c;
    const isHinted = hintPair && hintPair.some((h) => h.r === r && h.c === c);
    let sx = 1;
    let sy = 1;
    const since = time - (cell.landed ?? -1);
    if (isHinted || isSelected) {
      sx = sy = 1 + Math.sin(time * 8) * (isHinted ? 0.1 : 0.05);
    } else if (!calm && since < 0.2) {
      const k = Math.sin((since / 0.2) * Math.PI) * 0.13;
      sx = 1 + k;
      sy = 1 - k;
      cy += k * 14;
    }
    // 每隻貓在不同時間眨眼
    const blink = !calm && (time + r * 1.37 + c * 2.11) % 5.3 < 0.13;
    art.cat(ctx, cell, cx, cy, { mood: isSelected || isHinted ? 'happy' : blink ? 'blink' : 'idle', sx, sy, t });
  }

  function render() {
    ctx.save();
    art.scene(ctx);
    if (shakeTime > 0 && !calm) ctx.translate(Math.sin(time * 95) * 2.5, Math.cos(time * 83) * 2.5);
    drawHud(ctx, L, art, hudInfo(), calm ? 0 : time);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (mask[r][c] !== '#' && jelly[r][c] > 0) art.ice(ctx, jelly[r][c], BOARD_X + c * CELL, BOARD_Y + r * CELL);
      }
    }

    // 掉落中的貓咪只在棋盤格內顯示，不會蓋到木牌，也不會浮在缺口上
    ctx.save();
    ctx.beginPath();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (mask[r][c] !== '#') ctx.rect(BOARD_X + c * CELL, BOARD_Y + r * CELL, CELL, CELL);
      }
    }
    ctx.clip();
    if (selected && grid[selected.r]?.[selected.c]) drawSelect(ctx, BOARD_X + selected.c * CELL, BOARD_Y + selected.r * CELL, calm ? 0 : time);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c]) drawPiece(r, c);
      }
    }
    for (const p of pops) {
      ctx.globalAlpha = 1 - p.t;
      const k = 1 + p.t * 0.45;
      art.cat(ctx, p.cell, p.x, p.y, { mood: 'happy', sx: k, sy: k, t: time });
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    for (const bm of beams) drawBeam(ctx, L, bm, 0.28);

    particles.forEach((p, i) => {
      ctx.globalAlpha = Math.min(1, p.life * 4);
      if (i % 3 === 0) drawPaw(ctx, p.x, p.y, 4.5, p.color);
      else {
        ctx.fillStyle = i % 3 === 1 ? p.color : '#fff7c2';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    for (const ft of floatTexts) {
      const age = 0.9 - ft.life;
      const pop = calm ? 1 : age < 0.14 ? 0.5 + (age / 0.14) * 0.65 : Math.max(1, 1.15 - (age - 0.14) * 1.6);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 4));
      ctx.translate(ft.x, ft.y);
      ctx.scale(pop, pop);
      if (ft.praise) ctx.rotate(-0.06);
      puffy(ctx, ft.text, 0, 0, ft.size, ...TONES[ft.tone]);
      if (ft.sub) puffy(ctx, ft.sub, 0, ft.size * 0.82, 19, ...TONES.gold);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    if (stageClearTimer > 0) drawClear(ctx, L, art, clearBonus, 1.8 - stageClearTimer);

    if (!L.wide) {
      ctx.font = '800 12px "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(20, 70, 20, .7)';
      const tip = '4 連：直線貓　L／T：炸彈貓　5 連：彩虹貓';
      ctx.strokeText(tip, L.W / 2, L.H - 16);
      ctx.fillStyle = '#fff';
      ctx.fillText(tip, L.W / 2, L.H - 16);
    }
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
