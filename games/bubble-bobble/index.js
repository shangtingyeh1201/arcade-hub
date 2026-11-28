import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 1. 泡泡龍 (Puzzle Bobble 復刻版)
 * 六角網格、牆壁反射虛線瞄準、同色三消、懸空整批掉落加分、天花板下降機制
 */
export function createBubbleBobbleGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const COLS = 9;
  const ROWS = 13;
  const R = 18;
  const DIAM = R * 2;
  const ROW_H = Math.sqrt(3) * R;
  const LEFT_PAD = (WIDTH - COLS * DIAM) / 2 + R;
  const LAUNCHER_X = WIDTH / 2;
  const LAUNCHER_Y = HEIGHT - 42;
  const DANGER_Y = LAUNCHER_Y - 34;

  const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7', '#fb923c'];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let grid = [];
  let ceilingOffset = 0;
  let shotsSinceDrop = 0;
  let aimAngle = -Math.PI / 2;
  let currentColor = 0;
  let nextColor = 1;
  let projectile = null;
  let fallingBubbles = [];
  let score = 0;
  let level = 1;
  const input = { left: false, right: false };

  function isOddRow(r) {
    return r % 2 === 1;
  }

  function cellPos(r, c) {
    const offset = isOddRow(r) ? R : 0;
    return {
      x: LEFT_PAD + c * DIAM + offset,
      y: 26 + ceilingOffset + r * ROW_H
    };
  }

  function maxColsForRow(r) {
    return isOddRow(r) ? COLS - 1 : COLS;
  }

  function availableColors() {
    const set = new Set();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxColsForRow(r); c++) {
        if (grid[r]?.[c] !== null && grid[r]?.[c] !== undefined) {
          set.add(grid[r][c]);
        }
      }
    }
    return set.size > 0 ? Array.from(set) : [0, 1, 2];
  }

  function pickColor() {
    const avail = availableColors();
    return avail[Math.floor(Math.random() * avail.length)];
  }

  function initLevel() {
    grid = Array.from({ length: ROWS }, (_, r) =>
      Array(maxColsForRow(r)).fill(null)
    );
    const numColors = Math.min(COLORS.length, 4 + Math.floor((level - 1) / 2));
    const fillRows = Math.min(6, 4 + Math.floor(level / 2));
    for (let r = 0; r < fillRows; r++) {
      for (let c = 0; c < maxColsForRow(r); c++) {
        grid[r][c] = Math.floor(Math.random() * numColors);
      }
    }
    ceilingOffset = 0;
    shotsSinceDrop = 0;
    projectile = null;
    fallingBubbles = [];
    currentColor = pickColor();
    nextColor = pickColor();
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

  function neighbors(r, c) {
    const odd = isOddRow(r);
    const dirs = odd
      ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
      : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
    const res = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < maxColsForRow(nr)) {
        res.push([nr, nc]);
      }
    }
    return res;
  }

  function snapToGrid(x, y) {
    let best = { r: 0, c: 0, dist: Infinity };
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxColsForRow(r); c++) {
        if (grid[r][c] !== null) continue;
        const p = cellPos(r, c);
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < best.dist) {
          best = { r, c, dist: d };
        }
      }
    }
    return best;
  }

  function findConnectedSameColor(startR, startC, color) {
    const visited = new Set([`${startR},${startC}`]);
    const queue = [[startR, startC]];
    const matched = [];
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      matched.push([r, c]);
      for (const [nr, nc] of neighbors(r, c)) {
        const key = `${nr},${nc}`;
        if (!visited.has(key) && grid[nr][nc] === color) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
    return matched;
  }

  function dropFloatingBubbles() {
    const anchored = new Set();
    const queue = [];
    for (let c = 0; c < maxColsForRow(0); c++) {
      if (grid[0][c] !== null) {
        anchored.add(`0,${c}`);
        queue.push([0, c]);
      }
    }
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      for (const [nr, nc] of neighbors(r, c)) {
        const key = `${nr},${nc}`;
        if (!anchored.has(key) && grid[nr][nc] !== null) {
          anchored.add(key);
          queue.push([nr, nc]);
        }
      }
    }

    let dropped = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxColsForRow(r); c++) {
        if (grid[r][c] !== null && !anchored.has(`${r},${c}`)) {
          const p = cellPos(r, c);
          fallingBubbles.push({
            x: p.x,
            y: p.y,
            vy: 60 + Math.random() * 60,
            color: grid[r][c]
          });
          grid[r][c] = null;
          dropped++;
        }
      }
    }
    return dropped;
  }

  function checkDangerOrClear() {
    let count = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxColsForRow(r); c++) {
        if (grid[r][c] !== null) {
          count++;
          const p = cellPos(r, c);
          if (p.y + R >= DANGER_Y) {
            loop.stop();
            render();
            sfx.hurt();
            onGameOver(score, `泡泡觸及警戒線（第 ${level} 關）`);
            return true;
          }
        }
      }
    }
    if (count === 0) {
      level++;
      score += 1000;
      onScore(score);
      sfx.win();
      initLevel();
      return true;
    }
    return false;
  }

  function settleProjectile() {
    const { r, c } = snapToGrid(projectile.x, projectile.y);
    grid[r][c] = projectile.color;
    projectile = null;

    const matched = findConnectedSameColor(r, c, grid[r][c]);
    if (matched.length >= 3) {
      for (const [mr, mc] of matched) {
        const p = cellPos(mr, mc);
        fallingBubbles.push({ x: p.x, y: p.y, vy: -40, color: grid[mr][mc], pop: true });
        grid[mr][mc] = null;
      }
      const dropped = dropFloatingBubbles();
      const popPts = matched.length * 10;
      const dropPts = dropped > 0 ? dropped * 20 * Math.min(8, Math.pow(2, Math.min(3, dropped - 1))) : 0;
      score += popPts + dropPts;
      onScore(score);
      sfx.coin();
    } else {
      sfx.blip();
    }

    shotsSinceDrop++;
    if (shotsSinceDrop >= 6) {
      shotsSinceDrop = 0;
      ceilingOffset += ROW_H * 0.65;
      sfx.hit();
    }

    if (!checkDangerOrClear()) {
      currentColor = nextColor;
      const avail = availableColors();
      if (!avail.includes(currentColor)) currentColor = pickColor();
      nextColor = pickColor();
    }
  }

  function shoot() {
    if (projectile || !loop.isRunning() || loop.isPaused()) return;
    const speed = 520;
    projectile = {
      x: LAUNCHER_X,
      y: LAUNCHER_Y,
      vx: Math.cos(aimAngle) * speed,
      vy: Math.sin(aimAngle) * speed,
      color: currentColor
    };
    sfx.laser();
  }

  function updateAimFromPoint(px, py) {
    const dx = px - LAUNCHER_X;
    const dy = py - LAUNCHER_Y;
    if (dy > -18) return;
    const angle = Math.atan2(dy, dx);
    aimAngle = Math.max(-Math.PI + 0.18, Math.min(-0.18, angle));
  }

  const onPointerMove = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    updateAimFromPoint(x, y);
  };

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    updateAimFromPoint(x, y);
    shoot();
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    if (input.left) aimAngle = Math.max(-Math.PI + 0.18, aimAngle - 1.9 * dt);
    if (input.right) aimAngle = Math.min(-0.18, aimAngle + 1.9 * dt);

    for (let i = fallingBubbles.length - 1; i >= 0; i--) {
      const fb = fallingBubbles[i];
      fb.vy += 420 * dt;
      fb.y += fb.vy * dt;
      if (fb.y > HEIGHT + 30) fallingBubbles.splice(i, 1);
    }

    if (!projectile) return;

    const steps = 4;
    const subDt = dt / steps;
    for (let s = 0; s < steps; s++) {
      projectile.x += projectile.vx * subDt;
      projectile.y += projectile.vy * subDt;

      if (projectile.x - R <= 8) {
        projectile.x = 8 + R;
        projectile.vx = Math.abs(projectile.vx);
        sfx.hit();
      } else if (projectile.x + R >= WIDTH - 8) {
        projectile.x = WIDTH - 8 - R;
        projectile.vx = -Math.abs(projectile.vx);
        sfx.hit();
      }

      if (projectile.y - R <= 26 + ceilingOffset) {
        settleProjectile();
        return;
      }

      let hit = false;
      for (let r = 0; r < ROWS && !hit; r++) {
        for (let c = 0; c < maxColsForRow(r); c++) {
          if (grid[r][c] === null) continue;
          const p = cellPos(r, c);
          if (Math.hypot(projectile.x - p.x, projectile.y - p.y) <= DIAM - 3) {
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        settleProjectile();
        return;
      }
    }
  }

  function drawBubble(x, y, colorIdx, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const col = COLORS[colorIdx % COLORS.length];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, R - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Pixel highlight
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(x - 7, y - 8, 5, 5);
    ctx.restore();
  }

  function drawAimLine() {
    if (projectile) return;
    let x = LAUNCHER_X;
    let y = LAUNCHER_Y;
    let vx = Math.cos(aimAngle);
    let vy = Math.sin(aimAngle);
    ctx.save();
    ctx.fillStyle = 'rgba(248, 250, 252, 0.7)';
    for (let i = 0; i < 28; i++) {
      x += vx * 14;
      y += vy * 14;
      if (x - R <= 8) {
        x = 8 + R;
        vx = Math.abs(vx);
      } else if (x + R >= WIDTH - 8) {
        x = WIDTH - 8 - R;
        vx = -Math.abs(vx);
      }
      if (y < 26 + ceilingOffset) break;
      if (i % 2 === 0) {
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }
    ctx.restore();
  }

  function render() {
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Side rails & ceiling
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 8, HEIGHT);
    ctx.fillRect(WIDTH - 8, 0, 8, HEIGHT);
    ctx.fillRect(0, 0, WIDTH, Math.max(8, 26 + ceilingOffset - R));

    // Danger line
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.6)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(8, DANGER_Y);
    ctx.lineTo(WIDTH - 8, DANGER_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Grid bubbles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxColsForRow(r); c++) {
        if (grid[r][c] !== null) {
          const p = cellPos(r, c);
          drawBubble(p.x, p.y, grid[r][c]);
        }
      }
    }

    // Falling bubbles
    for (const fb of fallingBubbles) {
      drawBubble(fb.x, fb.y, fb.color, 0.75);
    }

    drawAimLine();

    // Launcher cannon
    ctx.save();
    ctx.translate(LAUNCHER_X, LAUNCHER_Y);
    ctx.rotate(aimAngle + Math.PI / 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-6, -28, 12, 24);
    ctx.restore();

    drawBubble(LAUNCHER_X, LAUNCHER_Y, currentColor);
    if (projectile) drawBubble(projectile.x, projectile.y, projectile.color);

    // Next bubble & level HUD
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`LV.${level}`, 16, HEIGHT - 14);
    ctx.fillText('NEXT', WIDTH - 94, HEIGHT - 14);
    drawBubble(WIDTH - 36, HEIGHT - 22, nextColor, 0.9);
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
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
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
