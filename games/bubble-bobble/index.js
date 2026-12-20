import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { getSpecialStageForLevel } from './stages.js';

/**
 * 一般泡泡龍 (Puzzle Bobble 介面優化版 — 參考 D:\泡泡龍)
 * - 水晶透亮泡泡 + 內嵌符號（可切換「現代晶透 / 1986 復古 CRT」風格）
 * - 頂部進度條、左右藤蔓/磚牆邊框、發射台交換泡泡 (Swap / 右鍵或 C 鍵或點 NEXT 泡泡)
 * - 特殊泡泡（🌈 彩虹萬用、💣 炸彈、⚡ 橫排閃電）與木箱障礙 'X'
 * - 多段反彈虛線瞄準、粒子爆破、浮動得分文字與震動回饋
 */
export function createBubbleBobbleGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 380;
  const HEIGHT = 540;
  const WALL_W = 14;
  const PLAY_LEFT = WALL_W;
  const PLAY_RIGHT = WIDTH - WALL_W;
  const TOP_BAR = 38;
  const COLS = 10;
  const R = 17;
  const DIAM = R * 2;
  const ROW_H = Math.sqrt(3) * R;
  const LEFT_PAD = PLAY_LEFT + (PLAY_RIGHT - PLAY_LEFT - COLS * DIAM) / 2 + R;
  const SHOOTER_X = WIDTH / 2;
  const SHOOTER_Y = HEIGHT - 54;
  const NEXT_X = SHOOTER_X - 82;
  const NEXT_Y = HEIGHT - 42;
  const DANGER_Y = SHOOTER_Y - 46;
  const ROWS = 13;

  const PALETTE = [
    { fill: '#ff4ca3', light: '#ffc4e3', dark: '#b51763', symbol: '♥' },
    { fill: '#ffd21f', light: '#fff5a8', dark: '#c78500', symbol: '★' },
    { fill: '#2da6ff', light: '#bce5ff', dark: '#0b5cb5', symbol: '♦' },
    { fill: '#48d63a', light: '#c8ffba', dark: '#17821b', symbol: '♣' },
    { fill: '#b084ff', light: '#e5d6ff', dark: '#5f32b8', symbol: '✦' },
    { fill: '#ff7e2e', light: '#ffd3b0', dark: '#b54206', symbol: '☀' }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let theme = 'modern'; // 'modern' | 'retro'
  let grid = [];
  let ceilingOffset = 0;
  let shotsPerDrop = 6;
  let shotsLeft = 6;
  let aimAngle = -Math.PI / 2;
  let currentBubble = null;
  let nextBubble = null;
  let projectile = null;
  let falling = [];
  let particles = [];
  let floatTexts = [];
  let shakeTime = 0;
  let time = 0;
  let score = 0;
  let level = 1;
  let stageLabel = 'STAGE 1';
  const input = { left: false, right: false };

  const isOddRow = (r) => r % 2 === 1;
  const maxCols = (r) => (isOddRow(r) ? COLS - 1 : COLS);

  function cellPos(r, c) {
    return {
      x: LEFT_PAD + c * DIAM + (isOddRow(r) ? R : 0),
      y: TOP_BAR + R + 4 + ceilingOffset + r * ROW_H
    };
  }

  function availableColors() {
    const set = new Set();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxCols(r); c++) {
        const cell = grid[r]?.[c];
        if (cell && cell.type === 'color') set.add(cell.color);
      }
    }
    return set.size > 0 ? Array.from(set) : [0, 1, 2];
  }

  function rollNextBubble() {
    const roll = Math.random();
    if (roll < 0.07) return { type: 'bomb', color: -1 };
    if (roll < 0.13) return { type: 'rainbow', color: -1 };
    if (roll < 0.18) return { type: 'lightning', color: -1 };
    const avail = availableColors();
    return { type: 'color', color: avail[Math.floor(Math.random() * avail.length)] };
  }

  function initLevel() {
    grid = Array.from({ length: ROWS }, (_, r) => Array(maxCols(r)).fill(null));
    ceilingOffset = 0;
    projectile = null;
    falling = [];
    particles = [];
    floatTexts = [];

    const special = getSpecialStageForLevel(level);
    if (special) {
      stageLabel = `LV.${level} ${special.name}`;
      shotsPerDrop = special.shotsPerDrop;
      for (let r = 0; r < special.layout.length && r < ROWS; r++) {
        const rowStr = special.layout[r];
        for (let c = 0; c < rowStr.length && c < maxCols(r); c++) {
          const ch = rowStr[c];
          if (ch === 'X') grid[r][c] = { type: 'crate', color: -1 };
          else if (ch >= '0' && ch <= '5') grid[r][c] = { type: 'color', color: Number(ch) };
        }
      }
    } else {
      stageLabel = `STAGE ${level}`;
      shotsPerDrop = Math.max(4, 7 - Math.floor((level - 1) / 2));
      const numColors = Math.min(PALETTE.length, 4 + Math.floor((level - 1) / 2));
      const fillRows = Math.min(6, 4 + Math.floor(level / 2));
      for (let r = 0; r < fillRows; r++) {
        for (let c = 0; c < maxCols(r); c++) {
          grid[r][c] = { type: 'color', color: Math.floor(Math.random() * numColors) };
        }
      }
    }

    shotsLeft = shotsPerDrop;
    currentBubble = rollNextBubble();
    nextBubble = rollNextBubble();
  }

  function resetGame() {
    score = 0;
    level = 1;
    aimAngle = -Math.PI / 2;
    input.left = false;
    input.right = false;
    initLevel();
    onScore(0);
  }

  function swapBubbles() {
    if (projectile || !loop.isRunning() || loop.isPaused()) return;
    const tmp = currentBubble;
    currentBubble = nextBubble;
    nextBubble = tmp;
    sfx.blip();
  }

  function neighbors(r, c) {
    const dirs = isOddRow(r)
      ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
      : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
    const res = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < maxCols(nr)) res.push([nr, nc]);
    }
    return res;
  }

  function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 0.45 });
    }
  }

  function addFloatText(text, x, y, color = '#facc15') {
    floatTexts.push({ text, x, y, color, life: 0.9 });
  }

  function snapToGrid(x, y) {
    let best = { r: 0, c: 0, dist: Infinity };
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxCols(r); c++) {
        if (grid[r][c] !== null) continue;
        const p = cellPos(r, c);
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < best.dist) best = { r, c, dist: d };
      }
    }
    return best;
  }

  function findColorMatches(startR, startC, colorId) {
    const visited = new Set([`${startR},${startC}`]);
    const queue = [[startR, startC]];
    const matched = [];
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      matched.push([r, c]);
      for (const [nr, nc] of neighbors(r, c)) {
        const key = `${nr},${nc}`;
        const cell = grid[nr][nc];
        if (!visited.has(key) && cell && cell.type === 'color' && cell.color === colorId) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
    return matched;
  }

  function dropFloating() {
    const anchored = new Set();
    const queue = [];
    for (let c = 0; c < maxCols(0); c++) {
      if (grid[0][c]) {
        anchored.add(`0,${c}`);
        queue.push([0, c]);
      }
    }
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      for (const [nr, nc] of neighbors(r, c)) {
        const key = `${nr},${nc}`;
        if (!anchored.has(key) && grid[nr][nc]) {
          anchored.add(key);
          queue.push([nr, nc]);
        }
      }
    }

    let dropped = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxCols(r); c++) {
        if (grid[r][c] && !anchored.has(`${r},${c}`)) {
          const p = cellPos(r, c);
          falling.push({ x: p.x, y: p.y, vy: 50 + Math.random() * 60, cell: grid[r][c] });
          grid[r][c] = null;
          dropped++;
        }
      }
    }
    return dropped;
  }

  function popCells(coords, x, y) {
    for (const [r, c] of coords) {
      const cell = grid[r][c];
      if (!cell) continue;
      const p = cellPos(r, c);
      const col = cell.type === 'color' ? PALETTE[cell.color].fill : '#facc15';
      spawnParticles(p.x, p.y, col, 6);
      grid[r][c] = null;
    }
    const dropped = dropFloating();
    const matchPts = coords.length * 10 + Math.max(0, coords.length - 3) * 5;
    const dropPts = dropped * 25;
    const total = matchPts + dropPts;
    score += total;
    onScore(score);
    addFloatText(`+${total}`, x, y);
    if (dropped > 0 || coords.length >= 5) shakeTime = 0.2;
    sfx.coin();
  }

  function settleProjectile() {
    const { r, c } = snapToGrid(projectile.x, projectile.y);
    const kind = projectile.bubble;
    const p = cellPos(r, c);
    grid[r][c] = { ...kind };
    projectile = null;

    if (kind.type === 'bomb') {
      const blast = [[r, c], ...neighbors(r, c).filter(([nr, nc]) => grid[nr][nc])];
      popCells(blast, p.x, p.y);
      sfx.explode();
    } else if (kind.type === 'lightning') {
      const rowCells = [];
      for (let cc = 0; cc < maxCols(r); cc++) {
        if (grid[r][cc]) rowCells.push([r, cc]);
      }
      popCells(rowCells, p.x, p.y);
      sfx.powerup();
    } else if (kind.type === 'rainbow') {
      // Match all adjacent colors with largest group
      let bestGroup = [[r, c]];
      for (const [nr, nc] of neighbors(r, c)) {
        const nb = grid[nr][nc];
        if (nb && nb.type === 'color') {
          const grp = findColorMatches(nr, nc, nb.color);
          // 同一群可能從兩側相鄰，避免重複計分
          for (const [gr, gc] of grp.length >= 2 ? grp : []) {
            if (!bestGroup.some(([br, bc]) => br === gr && bc === gc)) bestGroup.push([gr, gc]);
          }
        }
      }
      if (bestGroup.length >= 3) {
        popCells(bestGroup, p.x, p.y);
      } else {
        const avail = availableColors();
        grid[r][c] = { type: 'color', color: avail[0] };
        sfx.blip();
      }
    } else {
      const matched = findColorMatches(r, c, kind.color);
      if (matched.length >= 3) popCells(matched, p.x, p.y);
      else sfx.blip();
    }

    shotsLeft--;
    if (shotsLeft <= 0) {
      shotsLeft = shotsPerDrop;
      ceilingOffset += ROW_H * 0.72;
      shakeTime = 0.14;
      sfx.hit();
    }

    // 只剩木箱時視為清關，讓木箱全部掉落（木箱本身無法消除）
    const onlyCrates = grid.every((row) => row.every((cell) => !cell || cell.type === 'crate'));
    if (onlyCrates) {
      grid.forEach((row, rr) => row.forEach((cell, cc) => {
        if (!cell) return;
        const cp = cellPos(rr, cc);
        spawnParticles(cp.x, cp.y, '#b45309', 6);
        score += 25;
        grid[rr][cc] = null;
      }));
    }

    // Check clear or danger
    let count = 0;
    for (let rr = 0; rr < ROWS; rr++) {
      for (let cc = 0; cc < maxCols(rr); cc++) {
        if (grid[rr][cc]) {
          count++;
          if (cellPos(rr, cc).y + R >= DANGER_Y) {
            loop.stop();
            render();
            sfx.hurt();
            onGameOver(score, `泡泡觸及警戒線（${stageLabel}）`);
            return;
          }
        }
      }
    }

    if (count === 0) {
      level++;
      score += 500;
      onScore(score);
      sfx.win();
      initLevel();
      return;
    }

    currentBubble = nextBubble;
    const avail = availableColors();
    if (currentBubble.type === 'color' && !avail.includes(currentBubble.color)) {
      currentBubble.color = avail[0];
    }
    nextBubble = rollNextBubble();
  }

  function shoot() {
    if (projectile || !loop.isRunning() || loop.isPaused()) return;
    const speed = 640;
    projectile = {
      x: SHOOTER_X,
      y: SHOOTER_Y,
      vx: Math.cos(aimAngle) * speed,
      vy: Math.sin(aimAngle) * speed,
      bubble: currentBubble
    };
    sfx.laser();
  }

  let aimTouch = null; // 觸控：按住瞄準、放開發射

  const onPointerMove = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    if (y < SHOOTER_Y - 14 && y > TOP_BAR) {
      aimAngle = Math.max(-Math.PI + 0.17, Math.min(-0.17, Math.atan2(y - SHOOTER_Y, x - SHOOTER_X)));
    }
  };

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    // Top-right theme switch pill
    if (x > WIDTH - 94 && y < TOP_BAR) {
      theme = theme === 'modern' ? 'retro' : 'modern';
      sfx.blip();
      return;
    }
    // Click NEXT bubble to swap
    if (Math.hypot(x - NEXT_X, y - NEXT_Y) < 34) {
      swapBubbles();
      return;
    }
    if (y < SHOOTER_Y - 14 && y > TOP_BAR) {
      aimAngle = Math.max(-Math.PI + 0.17, Math.min(-0.17, Math.atan2(y - SHOOTER_Y, x - SHOOTER_X)));
      if (e.pointerType === 'touch') aimTouch = e.pointerId;
      else shoot();
    }
  };

  const onPointerUp = (e) => {
    if (e.pointerId !== aimTouch) return;
    aimTouch = null;
    if (!loop.isRunning() || loop.isPaused()) return;
    const { y } = toLocalCoords(e.clientX, e.clientY);
    if (y < SHOOTER_Y - 14) shoot(); // 拖回發射台放開＝取消
  };

  const onPointerCancel = (e) => {
    if (e.pointerId === aimTouch) aimTouch = null;
  };

  const onKeyExtra = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    if (e.code === 'KeyC' || e.code === 'KeyX') {
      e.preventDefault();
      swapBubbles();
    } else if (e.code === 'KeyT') {
      theme = theme === 'modern' ? 'retro' : 'modern';
    }
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyExtra);

  function update(dt) {
    time += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (input.left) aimAngle = Math.max(-Math.PI + 0.17, aimAngle - 2.0 * dt);
    if (input.right) aimAngle = Math.min(-0.17, aimAngle + 2.0 * dt);

    for (let i = falling.length - 1; i >= 0; i--) {
      falling[i].vy += 480 * dt;
      falling[i].y += falling[i].vy * dt;
      if (falling[i].y > HEIGHT + 30) falling.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 28 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    if (!projectile) return;
    const steps = 4;
    const subDt = dt / steps;
    for (let s = 0; s < steps; s++) {
      projectile.x += projectile.vx * subDt;
      projectile.y += projectile.vy * subDt;

      if (projectile.x - R <= PLAY_LEFT) {
        projectile.x = PLAY_LEFT + R;
        projectile.vx = Math.abs(projectile.vx);
        sfx.hit();
      } else if (projectile.x + R >= PLAY_RIGHT) {
        projectile.x = PLAY_RIGHT - R;
        projectile.vx = -Math.abs(projectile.vx);
        sfx.hit();
      }
      if (projectile.y - R <= TOP_BAR + ceilingOffset) {
        settleProjectile();
        return;
      }
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < maxCols(r); c++) {
          if (!grid[r][c]) continue;
          const p = cellPos(r, c);
          if (Math.hypot(projectile.x - p.x, projectile.y - p.y) <= DIAM * 0.88) {
            settleProjectile();
            return;
          }
        }
      }
    }
  }

  function drawCrystalBubble(x, y, cell, radius = R - 1) {
    ctx.save();
    if (cell.type === 'crate') {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(x - radius + 2, y - radius + 2, (radius - 2) * 2, (radius - 2) * 2);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - radius + 3, y - radius + 3, (radius - 3) * 2, (radius - 3) * 2);
      ctx.beginPath();
      ctx.moveTo(x - radius + 5, y - radius + 5);
      ctx.lineTo(x + radius - 5, y + radius - 5);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (cell.type === 'bomb' || cell.type === 'lightning' || cell.type === 'rainbow') {
      const grad = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, radius);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(
        0.5,
        cell.type === 'bomb' ? '#ef4444' : cell.type === 'lightning' ? '#facc15' : `hsl(${(time * 160) % 360}, 90%, 60%)`
      );
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cell.type === 'bomb' ? '💣' : cell.type === 'lightning' ? '⚡' : '🌈', x, y + 1);
      ctx.restore();
      return;
    }

    const pal = PALETTE[cell.color % PALETTE.length];
    if (theme === 'retro') {
      ctx.fillStyle = pal.fill;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 6, y - 6, 4, 4);
    } else {
      const grad = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, 2, x, y, radius);
      grad.addColorStop(0, pal.light);
      grad.addColorStop(0.55, pal.fill);
      grad.addColorStop(1, pal.dark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pal.symbol, x, y + 1);
    }
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    }

    // Backdrop
    if (theme === 'retro') {
      ctx.fillStyle = '#050811';
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#1e293b');
      ctx.fillStyle = bg;
    }
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Side pillars
    ctx.fillStyle = theme === 'retro' ? '#334155' : '#14532d';
    ctx.fillRect(0, TOP_BAR, WALL_W, HEIGHT - TOP_BAR);
    ctx.fillRect(PLAY_RIGHT, TOP_BAR, WALL_W, HEIGHT - TOP_BAR);

    // Ceiling
    ctx.fillStyle = theme === 'retro' ? '#475569' : '#166534';
    ctx.fillRect(PLAY_LEFT, TOP_BAR, PLAY_RIGHT - PLAY_LEFT, Math.max(4, ceilingOffset + 4));

    // Danger line
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PLAY_LEFT, DANGER_Y);
    ctx.lineTo(PLAY_RIGHT, DANGER_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Grid bubbles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxCols(r); c++) {
        if (grid[r][c]) {
          const p = cellPos(r, c);
          drawCrystalBubble(p.x, p.y, grid[r][c]);
        }
      }
    }

    // Falling bubbles
    for (const fb of falling) drawCrystalBubble(fb.x, fb.y, fb.cell);

    // Multi-bounce aim guide
    if (!projectile) {
      let ax = SHOOTER_X;
      let ay = SHOOTER_Y;
      let avx = Math.cos(aimAngle);
      let avy = Math.sin(aimAngle);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
      for (let i = 0; i < 34; i++) {
        ax += avx * 13;
        ay += avy * 13;
        if (ax - R <= PLAY_LEFT) {
          ax = PLAY_LEFT + R;
          avx = Math.abs(avx);
        } else if (ax + R >= PLAY_RIGHT) {
          ax = PLAY_RIGHT - R;
          avx = -Math.abs(avx);
        }
        if (ay < TOP_BAR + ceilingOffset) break;
        if (i % 2 === 0) {
          ctx.beginPath();
          ctx.arc(ax, ay, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Boardwalk / shooter base
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(PLAY_LEFT, DANGER_Y + 6, PLAY_RIGHT - PLAY_LEFT, HEIGHT - DANGER_Y);

    // Cannon pointer
    ctx.save();
    ctx.translate(SHOOTER_X, SHOOTER_Y);
    ctx.rotate(aimAngle + Math.PI / 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-5, -34, 10, 26);
    ctx.restore();

    if (currentBubble) drawCrystalBubble(SHOOTER_X, SHOOTER_Y, currentBubble, R);
    if (projectile) drawCrystalBubble(projectile.x, projectile.y, projectile.bubble, R);

    // NEXT bubble & Swap badge
    if (nextBubble) drawCrystalBubble(NEXT_X, NEXT_Y, nextBubble, 13);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('點我交換 (C)', NEXT_X, NEXT_Y + 24);

    // Particles & floating texts
    for (const pt of particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    for (const ft of floatTexts) {
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    // Top HUD bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, WIDTH, TOP_BAR);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${stageLabel} · 降落倒數 ${shotsLeft}`, 12, 24);

    // Theme toggle pill
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(WIDTH - 92, 8, 82, 22);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.strokeRect(WIDTH - 92, 8, 82, 22);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(theme === 'modern' ? '✨ 晶透風' : '🕹️ 復古風', WIDTH - 51, 23);

    ctx.restore();
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      input.left = false;
      input.right = false;
      aimTouch = null;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyExtra);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action === 'left') input.left = pressed;
      else if (action === 'right') input.right = pressed;
      else if ((action === 'action' || action === 'up') && pressed) shoot();
    }
  };
}
