import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { getSpecialStageForLevel } from './stages.js';
import {
  FONT, PALETTE, createBubbleSprites, disc, drawBackdrop, drawBeam, drawBlast, drawCanopy,
  drawCrab, drawLauncher, drawPot, drawTurtle, rr
} from './art.js';

/**
 * 泡泡龍 (海島版)
 * - 海島沙灘場景、藤蔓木柱與亮面圖案泡泡（可切換「海島 / 復古」風格）
 * - 發射台交換泡泡（C 鍵或點陶罐裡的泡泡）
 * - 特殊泡泡（彩虹萬用、炸彈、橫排光束）與木箱障礙 'X'
 * - 反彈瞄準線與落點提示、逐顆爆破、光束與爆風特效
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

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const SCALE = canvas.width / WIDTH;
  const drawBubble = createBubbleSprites(R, SCALE);
  const backdrops = {};
  const calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  let theme = 'island'; // 'island' | 'retro'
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
  let popping = []; // 等待逐顆爆破的泡泡（僅畫面）
  let effects = []; // 光束、爆風、爆破光圈
  let loadAnim = 1; // 陶罐 → 發射台的裝填動畫
  let swapAnim = false;
  let recoil = 0;
  let cheer = 0;
  let introAnim = 1;
  let banner = null;
  let boardVersion = 0;
  let guide = { key: '', dots: [], land: null };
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
    boardVersion++;
    introAnim = 0;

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
    falling = [];
    particles = [];
    popping = [];
    effects = [];
    floatTexts = [];
    banner = null;
    shakeTime = 0;
    cheer = 0;
    recoil = 0;
    loadAnim = 1;
    swapAnim = false;
    initLevel();
    onScore(0);
  }

  function swapBubbles() {
    if (projectile || !loop.isRunning() || loop.isPaused()) return;
    const tmp = currentBubble;
    currentBubble = nextBubble;
    nextBubble = tmp;
    loadAnim = 0;
    swapAnim = true;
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

  function addFloatText(text, x, y, color = '#fff27a', size = 17) {
    floatTexts.push({ text, x: Math.max(48, Math.min(WIDTH - 48, x)), y, color, size, life: 0.9 });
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
          falling.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 60, cell: grid[r][c] });
          grid[r][c] = null;
          dropped++;
        }
      }
    }
    return dropped;
  }

  function popCells(coords, x, y) {
    // 由命中點向外逐顆爆破；盤面立即清空，只有畫面延後
    const order = coords
      .filter(([r, c]) => grid[r][c])
      .map(([r, c]) => {
        const p = cellPos(r, c);
        return { ...p, cell: grid[r][c], r, c, d: Math.hypot(p.x - x, p.y - y) };
      })
      .sort((a, b) => a.d - b.d);
    order.forEach((o, i) => {
      popping.push({ x: o.x, y: o.y, cell: o.cell, delay: calm ? 0 : Math.min(0.32, i * 0.035) });
      grid[o.r][o.c] = null;
    });
    const dropped = dropFloating();
    const matchPts = coords.length * 10 + Math.max(0, coords.length - 3) * 5;
    const dropPts = dropped * 25;
    const total = matchPts + dropPts;
    score += total;
    onScore(score);
    addFloatText(`+${total}`, x, y - 6);
    if (dropped > 0) addFloatText(`掉落 ×${dropped}`, x, y + 16, '#a5f3fc', 13);
    cheer = 0.9;
    if (dropped > 0 || coords.length >= 5) shakeTime = 0.2;
    sfx.coin();
  }

  function settleProjectile() {
    const { r, c } = snapToGrid(projectile.x, projectile.y);
    const kind = projectile.bubble;
    const p = cellPos(r, c);
    grid[r][c] = { ...kind };
    projectile = null;
    boardVersion++;

    if (kind.type === 'bomb') {
      const blast = [[r, c], ...neighbors(r, c).filter(([nr, nc]) => grid[nr][nc])];
      effects.push({ kind: 'blast', x: p.x, y: p.y, t: 0, dur: 0.6 });
      popCells(blast, p.x, p.y);
      sfx.explode();
    } else if (kind.type === 'lightning') {
      const rowCells = [];
      for (let cc = 0; cc < maxCols(r); cc++) {
        if (grid[r][cc]) rowCells.push([r, cc]);
      }
      effects.push({ kind: 'beam', x: p.x, y: p.y, t: 0, dur: 0.65 });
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
        falling.push({ x: cp.x, y: cp.y, vx: (Math.random() - 0.5) * 70, vy: -60, cell });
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
      banner = { title: '過關！', sub: stageLabel, t: 0 };
      cheer = 1.8;
      loadAnim = 0;
      swapAnim = false;
      return;
    }

    currentBubble = nextBubble;
    const avail = availableColors();
    if (currentBubble.type === 'color' && !avail.includes(currentBubble.color)) {
      currentBubble.color = avail[0];
    }
    nextBubble = rollNextBubble();
    loadAnim = 0;
    swapAnim = false;
  }

  function shoot() {
    if (projectile || !loop.isRunning() || loop.isPaused()) return;
    const speed = 640;
    projectile = {
      x: SHOOTER_X,
      y: SHOOTER_Y,
      vx: Math.cos(aimAngle) * speed,
      vy: Math.sin(aimAngle) * speed,
      bubble: currentBubble,
      trail: []
    };
    recoil = 1;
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
      theme = theme === 'island' ? 'retro' : 'island';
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
      theme = theme === 'island' ? 'retro' : 'island';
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
      const fb = falling[i];
      fb.vy += 760 * dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      if (fb.x < PLAY_LEFT + R || fb.x > PLAY_RIGHT - R) {
        fb.x = Math.max(PLAY_LEFT + R, Math.min(PLAY_RIGHT - R, fb.x));
        fb.vx *= -0.7;
      }
      // 落到海面就濺起水花
      if (fb.y > DANGER_Y + 14) {
        spawnParticles(fb.x, fb.y, '#d6fbff', 5);
        effects.push({ kind: 'ring', x: fb.x, y: fb.y, t: 0, dur: 0.35, color: '#e8ffff', flat: true });
        falling.splice(i, 1);
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.vy += 260 * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 28 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    for (let i = popping.length - 1; i >= 0; i--) {
      const pp = popping[i];
      pp.delay -= dt;
      if (pp.delay > 0) continue;
      const col = pp.cell.type === 'color' ? PALETTE[pp.cell.color].fill : pp.cell.type === 'crate' ? '#d08a3c' : '#fff27a';
      spawnParticles(pp.x, pp.y, col, 6);
      effects.push({ kind: 'ring', x: pp.x, y: pp.y, t: 0, dur: 0.28, color: col });
      popping.splice(i, 1);
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      effects[i].t += dt / effects[i].dur;
      if (effects[i].t >= 1) effects.splice(i, 1);
    }
    if (banner && (banner.t += dt) > 1.5) banner = null;
    loadAnim = Math.min(1, loadAnim + dt / 0.16);
    introAnim = Math.min(1, introAnim + dt / 0.45);
    recoil = Math.max(0, recoil - dt * 6);
    cheer = Math.max(0, cheer - dt);

    if (!projectile) return;
    projectile.trail.push([projectile.x, projectile.y]);
    if (projectile.trail.length > 7) projectile.trail.shift();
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

  /** 沿路徑模擬到第一次碰撞，供瞄準線與落點提示使用 */
  function aimGuide() {
    const key = `${aimAngle.toFixed(4)}|${boardVersion}|${ceilingOffset}`;
    if (guide.key === key) return guide;
    const STEP = 3;
    const MAX_LEN = 480;
    const solid = [];
    grid.forEach((row, r) => row.forEach((cell, c) => cell && solid.push(cellPos(r, c))));
    let x = SHOOTER_X;
    let y = SHOOTER_Y;
    let vx = Math.cos(aimAngle) * STEP;
    const vy = Math.sin(aimAngle) * STEP;
    const dots = [];
    let land = null;
    for (let len = 0; len < MAX_LEN && !land; len += STEP) {
      x += vx;
      y += vy;
      if (x - R <= PLAY_LEFT) {
        x = PLAY_LEFT + R;
        vx = Math.abs(vx);
      } else if (x + R >= PLAY_RIGHT) {
        x = PLAY_RIGHT - R;
        vx = -Math.abs(vx);
      }
      if (len > 42) dots.push([x, y]);
      if (y - R <= TOP_BAR + ceilingOffset || solid.some((p) => Math.hypot(x - p.x, y - p.y) <= DIAM * 0.88)) {
        const cell = snapToGrid(x, y);
        land = cellPos(cell.r, cell.c);
      }
    }
    guide = { key, dots, land };
    return guide;
  }

  function getBackdrop() {
    if (!backdrops[theme]) {
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      const g = c.getContext('2d');
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      drawBackdrop(g, theme, WIDTH, HEIGHT, WALL_W, TOP_BAR, DANGER_Y + 6);
      backdrops[theme] = c;
    }
    return backdrops[theme];
  }

  function outlined(text, x, y, size, fill, stroke = '#3b1d5e') {
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.28;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  function pill(x, y, w, h, stroke) {
    ctx.fillStyle = theme === 'retro' ? '#0f172a' : 'rgba(38, 24, 74, .86)';
    rr(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawHud() {
    const accent = theme === 'retro' ? '#38bdf8' : '#ff5fb4';
    ctx.textBaseline = 'middle';
    pill(18, 5, 132, 23, accent);
    ctx.fillStyle = '#fff';
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(stageLabel, 84, 17.5);

    // 天花板下降倒數：剩幾發就亮幾顆
    const warn = shotsLeft <= 2;
    pill(156, 5, 138, 23, warn ? '#ff7a59' : accent);
    ctx.fillStyle = warn ? '#ffd0bd' : '#e6dcff';
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('下降', 168, 17.5);
    for (let i = 0; i < shotsPerDrop; i++) {
      ctx.fillStyle = i < shotsLeft ? (warn ? '#ff7a59' : '#ffe24a') : 'rgba(255,255,255,.2)';
      disc(ctx, 206 + i * 12.5, 16.5, 4.3);
    }

    pill(300, 5, 62, 23, accent);
    ctx.fillStyle = '#fff';
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(theme === 'island' ? '復古風' : '海島風', 331, 17.5);
  }

  function render() {
    ctx.save();
    ctx.drawImage(getBackdrop(), 0, 0, WIDTH, HEIGHT);
    if (shakeTime > 0 && !calm) ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);

    let lowest = 0;
    grid.forEach((row, r) => {
      if (row.some(Boolean)) lowest = Math.max(lowest, cellPos(r, 0).y + R);
    });
    const danger = lowest > DANGER_Y - ROW_H * 2;
    const mood = cheer > 0 ? 'cheer' : danger ? 'worry' : 'idle';

    // 警戒線
    const blink = danger ? 0.65 + Math.sin(time * 8) * 0.35 : 0.85;
    ctx.fillStyle = danger ? `rgba(255, 72, 88, ${blink})` : `rgba(255, 248, 214, ${blink})`;
    for (let x = PLAY_LEFT + 6; x < PLAY_RIGHT; x += 7) disc(ctx, x, DANGER_Y, danger ? 2.2 : 1.6);

    drawLauncher(ctx, SHOOTER_X, SHOOTER_Y, aimAngle, recoil);

    // 瞄準線與落點
    if (!projectile && currentBubble) {
      const { dots, land } = aimGuide();
      const color = currentBubble.type === 'color' ? PALETTE[currentBubble.color] : { fill: '#fff27a', light: '#ffffff' };
      const shift = calm ? 0 : Math.floor(time * 12) % 5;
      for (let i = shift; i < dots.length; i += 5) {
        ctx.fillStyle = 'rgba(10, 30, 70, .35)';
        disc(ctx, dots[i][0], dots[i][1] + 0.8, 3.7);
        ctx.fillStyle = color.fill;
        disc(ctx, dots[i][0], dots[i][1], 3.1);
        ctx.fillStyle = color.light;
        disc(ctx, dots[i][0] - 0.8, dots[i][1] - 0.9, 1.2);
      }
      if (land) {
        ctx.globalAlpha = 0.32;
        drawBubble(ctx, theme, currentBubble, land.x, land.y);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(land.x, land.y, R - 1, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    const slide = calm ? 0 : -((1 - introAnim) ** 3) * 260;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxCols(r); c++) {
        if (!grid[r][c]) continue;
        const p = cellPos(r, c);
        drawBubble(ctx, theme, grid[r][c], p.x, p.y + slide);
      }
    }
    for (const pp of popping) drawBubble(ctx, theme, pp.cell, pp.x, pp.y, R * 1.06);
    drawCanopy(ctx, theme, WIDTH, WALL_W, TOP_BAR, ceilingOffset);
    for (const fb of falling) drawBubble(ctx, theme, fb.cell, fb.x, fb.y);

    for (const e of effects) {
      if (e.kind === 'beam') drawBeam(ctx, PLAY_LEFT, PLAY_RIGHT, e.x, e.y, e.t);
      else if (e.kind === 'blast') {
        drawBlast(ctx, e.x, e.y, e.t);
      } else {
        ctx.globalAlpha = 1 - e.t;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 3 * (1 - e.t) + 0.5;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y, R * (0.7 + e.t * 0.8), R * (0.7 + e.t * 0.8) * (e.flat ? 0.35 : 1), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // 沙灘夥伴、陶罐與待發泡泡
    if (theme === 'island') {
      drawCrab(ctx, NEXT_X - 53, NEXT_Y + 12, time, mood);
      drawTurtle(ctx, SHOOTER_X + 92, NEXT_Y + 4, time, mood);
      drawPot(ctx, NEXT_X, NEXT_Y + 8);
    }
    const k = 1 - (1 - loadAnim) ** 2;
    const lerp = (a, b) => a + (b - a) * k;
    if (nextBubble) {
      if (swapAnim) drawBubble(ctx, theme, nextBubble, lerp(SHOOTER_X, NEXT_X), lerp(SHOOTER_Y, NEXT_Y) + Math.sin(k * Math.PI) * 14, lerp(R, 14));
      else drawBubble(ctx, theme, nextBubble, NEXT_X, NEXT_Y, 14 * k);
    }
    if (currentBubble && !projectile) {
      drawBubble(ctx, theme, currentBubble, lerp(NEXT_X, SHOOTER_X), lerp(NEXT_Y, SHOOTER_Y) - Math.sin(k * Math.PI) * 18, lerp(14, R));
    }
    outlined('交換 C', NEXT_X, NEXT_Y + 33, 11, '#fff', '#6b3a14');

    if (projectile) {
      projectile.trail.forEach(([x, y], i) => {
        ctx.globalAlpha = (i + 1) * 0.045;
        drawBubble(ctx, theme, projectile.bubble, x, y, R * (0.5 + i * 0.06));
      });
      ctx.globalAlpha = 1;
      drawBubble(ctx, theme, projectile.bubble, projectile.x, projectile.y);
    }

    for (const pt of particles) {
      ctx.globalAlpha = Math.min(1, pt.life * 4);
      ctx.fillStyle = pt.color;
      disc(ctx, pt.x, pt.y, 1.2 + pt.life * 5);
    }
    for (const ft of floatTexts) {
      ctx.globalAlpha = Math.min(1, ft.life * 3);
      outlined(ft.text, ft.x, ft.y, ft.size, ft.color);
    }
    ctx.globalAlpha = 1;

    drawHud();

    if (banner) {
      const a = Math.min(1, banner.t * 6, (1.5 - banner.t) * 4);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = 'rgba(38, 24, 74, .72)';
      ctx.fillRect(PLAY_LEFT, 318, PLAY_RIGHT - PLAY_LEFT, 78);
      outlined(banner.title, WIDTH / 2, 345, 30, '#ffe24a', '#b0356f');
      outlined(`下一關 ${banner.sub}`, WIDTH / 2, 377, 14, '#fff');
      ctx.globalAlpha = 1;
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
