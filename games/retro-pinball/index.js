import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import {
  createLayout, drawAlien, drawBall, drawBumper, drawFlipper, drawFloat, drawLabel, drawLight, drawPanel,
  drawPlunger, drawReactor, drawRescue, drawShield, drawTarget, drawWall, drawWormhole, paintStatic
} from './art.js';

/**
 * 2. 彈珠檯（星際航線立體版）
 * - 斜視 3D 檯面一次看完上下兩層；寬螢幕右側、直式畫面上方有點陣計分板
 * - 上層雙擋板＋3 彈力柱＋ORBIT 五燈＋3 外星人；下層雙擋板＋反應爐轉輪＋能量護盾＋3 立靶＋蟲洞獎勵關
 * - 物理在 360×780 的平面世界計算，繪圖才投影成立體（見 art.js）
 */
export function createRetroPinballGame(context) {
  const { container, onScore, onGameOver } = context;

  // 獎勵關仍使用 360×520 的平面座標
  const VIEW_W = 360;
  const VIEW_H = 520;
  const WORLD_H = 780;
  const BALL_R = 7.5;
  const GRAVITY = 520;

  // ===== 難度參數（調整這裡即可改變整體難度）=====
  const TUNING = {
    slotJackpotBoost: 0.2, // 拉霸額外保底三連線機率（原 0.35，越高越簡單）
    stopperSlot: 13, // 拉霸三連線護柱秒數（原 18）
    stopperCards: 16, // 撲克牌全亮護柱秒數（原 20，護柱越久越簡單）
    stopperDrops: 13, // 下層三靶全倒護柱秒數（原 18）
    flipperRate: 26, // 擋板轉動速度
    speedCap: 920 // 檯面球速上限
  };

  // 容器夠寬就用「檯面＋右側計分板」，否則用直式
  const L = createLayout((container.clientWidth || 0) > (container.clientHeight || 1) * 1.02);
  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, L.W, L.H);

  // Upper & Lower static wall segments
  const WALLS = [
    // Outer frame & top arch
    { x1: 12, y1: 92, x2: 68, y2: 26 },
    { x1: 68, y1: 26, x2: 274, y2: 26 },
    { x1: 274, y1: 26, x2: 348, y2: 92 },
    { x1: 348, y1: 92, x2: 348, y2: 760 },
    { x1: 12, y1: 92, x2: 12, y2: 740 },
    // Plunger lane divider (runs all the way from upper arch to bottom)
    { x1: 318, y1: 128, x2: 318, y2: 760 },
    // Upper funnels to upper flippers
    { x1: 12, y1: 278, x2: 88, y2: 332 },
    { x1: 318, y1: 278, x2: 242, y2: 332 },
    // Lower funnels to lower flippers
    { x1: 12, y1: 646, x2: 92, y2: 704 },
    { x1: 318, y1: 646, x2: 238, y2: 704 },
    // Lower slingshots (high bounce!)
    { x1: 44, y1: 565, x2: 84, y2: 635, sling: true },
    { x1: 286, y1: 565, x2: 246, y2: 635, sling: true }
  ];

  const backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  {
    const k = canvas.width / L.W;
    const g = backdrop.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    paintStatic(g, L, k, WALLS);
  }

  // 計分板另存一張圖，每秒只重畫約 12 次，減輕手機負擔
  const PANEL_PAD = 10;
  const panelBox = { x: L.panel.x - PANEL_PAD, y: L.panel.y - PANEL_PAD, w: L.panel.w + PANEL_PAD * 2, h: L.panel.h + PANEL_PAD * 2 };
  const panelCanvas = document.createElement('canvas');
  const panelScale = canvas.width / L.W;
  panelCanvas.width = Math.ceil(panelBox.w * panelScale);
  panelCanvas.height = Math.ceil(panelBox.h * panelScale);
  const panelCtx = panelCanvas.getContext('2d');
  panelCtx.setTransform(panelScale, 0, 0, panelScale, -panelBox.x * panelScale, -panelBox.y * panelScale);
  let panelTick = -1;

  // 獎勵關畫面在檯面區置中的位置
  const bonusView = (() => {
    const w = L.wide ? L.panel.x - 12 : L.W;
    const top = L.wide ? 0 : L.panel.y + L.panel.h + 6;
    const k = Math.min(w / VIEW_W, (L.H - top) / VIEW_H);
    return { k, x: (w - VIEW_W * k) / 2, y: top + (L.H - top - VIEW_H * k) / 2 };
  })();
  const calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  // Upper 3 classic FC bumpers
  const bumpers = [
    { x: 125, y: 158, r: 20, flash: 0, state: 0 },
    { x: 205, y: 158, r: 20, flash: 0, state: 0 },
    { x: 165, y: 218, r: 19, flash: 0, state: 0 }
  ];

  // Top 3 multiplier lanes
  const topLanes = [
    { x: 108, y: 66, lit: false, label: 'A' },
    { x: 165, y: 66, lit: false, label: 'B' },
    { x: 222, y: 66, lit: false, label: 'C' }
  ];

  // Upper-left 5 ORBIT lights
  const cards = ['O', 'R', 'B', 'I', 'T'].map((label, i) => ({
    x: 34,
    y: 128 + i * 28,
    label,
    lit: false
  }));

  // Upper-right 3 egg/chick targets
  const chicks = [0, 1, 2].map((i) => ({
    x: 294,
    y: 148 + i * 36,
    hatched: false
  }));

  // Lower-right 3 drop targets
  const dropTargets = [0, 1, 2].map((i) => ({
    x: 296,
    y: 455 + i * 32,
    down: false
  }));

  const SLOT_SYMS = ['rocket', 'planet', 'star', 'moon'];
  let slotReels = [0, 1, 2];
  let slotSpinTimer = 0;

  let mode = 'table'; // 'table' | 'bonus'
  let ball = null;
  let ballsLeft = 3;
  let score = 0;
  let multiplier = 1;
  let stopperTimer = 0; // Center post protection!
  let plungerCharge = 0;
  let charging = false;
  let leftPressed = false;
  let rightPressed = false;
  const held = { left: false, right: false }; // 鍵盤／虛擬按鍵
  const touches = new Map(); // pointerId -> 'left' | 'right' | 'plunger'
  let saveTimer = 0; // 發球後的救球時間
  let saveUsed = false;
  let leftAngle = 0.42;
  let rightAngle = Math.PI - 0.42;
  let floatTexts = [];
  let bonusCooldown = 0;
  let time = 0;
  let trail = [];
  let message = { text: '', life: 0 }; // 計分板上的即時訊息

  // ===== Classic NES Bonus Stage (太空救援：彈球打磚、接住太空人) =====
  let bonus = null;

  function startBonusStage() {
    mode = 'bonus';
    sfx.powerup();
    const bBricks = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 6; c++) {
        bBricks.push({ x: 36 + c * 48, y: 120 + r * 22, w: 42, h: 16, alive: true, color: r === 0 ? '#f43f5e' : r === 1 ? '#facc15' : '#38bdf8' });
      }
    }
    bonus = {
      px: VIEW_W / 2 - 28,
      pw: 56,
      py: VIEW_H - 54,
      bx: VIEW_W / 2,
      by: VIEW_H - 90,
      vx: 150,
      vy: -240,
      bricks: bBricks,
      princessY: 72,
      princessFalling: false,
      rescued: false,
      timer: 18
    };
  }

  function exitBonusStage(msg = '') {
    mode = 'table';
    bonus = null;
    bonusCooldown = 4;
    if (msg) addFloat(msg, 165, 450, '#facc15');
    // Eject ball from bonus hole back into lower table
    ball.x = 76;
    ball.y = 485;
    ball.vx = 180;
    ball.vy = -120;
  }

  function addFloat(text, x, y, color = '#facc15') {
    if (text[0] !== '+') message = { text, life: 2.4 };
    floatTexts.push({ text, x, y, color, life: 0.95 });
  }

  function addPoints(pts, x = null, y = null) {
    const gained = pts * multiplier;
    score += gained;
    onScore(score);
    if (x !== null && y !== null) addFloat(`+${gained}`, x, y);
  }

  function spawnBall() {
    ball = { x: 333, y: 722, vx: 0, vy: 0, inLane: true };
    plungerCharge = 0;
    charging = false;
    trail = [];
  }

  function resetGame() {
    mode = 'table';
    bonus = null;
    score = 0;
    ballsLeft = 3;
    saveTimer = 0;
    saveUsed = false;
    multiplier = 1;
    stopperTimer = 0;
    bonusCooldown = 0;
    floatTexts = [];
    message = { text: '', life: 0 };
    topLanes.forEach((l) => (l.lit = false));
    cards.forEach((c) => (c.lit = false));
    chicks.forEach((c) => (c.hatched = false));
    dropTargets.forEach((d) => (d.down = false));
    bumpers.forEach((b) => { b.flash = 0; b.state = 0; });
    releaseAll();
    spawnBall();
    onScore(0);
  }

  function syncFlippers() {
    const sides = [...touches.values()];
    leftPressed = held.left || sides.includes('left');
    rightPressed = held.right || sides.includes('right');
  }

  function releaseAll() {
    held.left = false;
    held.right = false;
    touches.clear();
    syncFlippers();
  }

  function launchPlunger() {
    if (!ball || !ball.inLane) return;
    // 最低力道保證輕點也能把球送出發射道；滿蓄力約 1100
    const power = 840 + plungerCharge * 260;
    ball.vy = -power;
    ball.vx = -12;
    if (!saveUsed) saveTimer = 8;
    plungerCharge = 0;
    charging = false;
    sfx.jump();
  }

  function spinSlots() {
    if (slotSpinTimer > 0) return;
    slotSpinTimer = 0.7;
    sfx.blip();
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    const { x } = toLocalCoords(e.clientX, e.clientY);
    if (mode === 'bonus') {
      const bx = (x - bonusView.x) / bonusView.k;
      if (bonus) bonus.px = Math.max(12, Math.min(VIEW_W - 12 - bonus.pw, bx - bonus.pw / 2));
      return;
    }
    if (ball?.inLane) {
      charging = true;
      touches.set(e.pointerId, 'plunger');
      return;
    }
    touches.set(e.pointerId, x < L.tableCx ? 'left' : 'right');
    syncFlippers();
  };

  const onPointerMove = (e) => {
    if (mode === 'bonus' && bonus && (e.buttons > 0 || e.pointerType === 'touch')) {
      const bx = (toLocalCoords(e.clientX, e.clientY).x - bonusView.x) / bonusView.k;
      bonus.px = Math.max(12, Math.min(VIEW_W - 12 - bonus.pw, bx - bonus.pw / 2));
    }
  };

  // 逐指處理：放開一根手指不會連帶放下另一側擋板或虛擬按鍵
  const onPointerUp = (e) => {
    const side = touches.get(e.pointerId);
    if (!side) return;
    touches.delete(e.pointerId);
    if (side === 'plunger' && charging && ball?.inLane) launchPlunger();
    syncFlippers();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function collideSegment(x1, y1, x2, y2, restitution = 0.72, extraKick = 0) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return false;
    const t = Math.max(0, Math.min(1, ((ball.x - x1) * dx + (ball.y - y1) * dy) / lenSq));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    const distX = ball.x - cx;
    const distY = ball.y - cy;
    const dist = Math.hypot(distX, distY);
    if (dist < BALL_R && dist > 0.0001) {
      const nx = distX / dist;
      const ny = distY / dist;
      ball.x = cx + nx * (BALL_R + 0.5);
      ball.y = cy + ny * (BALL_R + 0.5);
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= (1 + restitution) * vn * nx;
        ball.vy -= (1 + restitution) * vn * ny;
        if (extraKick > 0) {
          ball.vx += nx * extraKick;
          ball.vy += ny * extraKick;
        }
        return true;
      }
    }
    return false;
  }

  /**
   * 擋板碰撞：以擋板接觸點的表面速度（角速度 × 力臂）計算相對速度後反彈，
   * 擋板揮動時才會把能量傳給球；靜止時就是一般的低彈性牆面。
   */
  function collideFlipper(px, py, ang, len, omega, restitution = 0.55) {
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    const t = Math.max(0, Math.min(1, ((ball.x - px) * dx + (ball.y - py) * dy) / (len * len)));
    const cx = px + t * dx;
    const cy = py + t * dy;
    const distX = ball.x - cx;
    const distY = ball.y - cy;
    const dist = Math.hypot(distX, distY);
    if (dist >= BALL_R || dist <= 0.0001) return false;

    const nx = distX / dist;
    const ny = distY / dist;
    ball.x = cx + nx * (BALL_R + 0.5);
    ball.y = cy + ny * (BALL_R + 0.5);

    // 接觸點表面速度 = ω × r
    const svx = -omega * (cy - py);
    const svy = omega * (cx - px);
    const rvx = ball.vx - svx;
    const rvy = ball.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      ball.vx -= (1 + restitution) * vn * nx;
      ball.vy -= (1 + restitution) * vn * ny;
    }
    return true;
  }

  function updateBonus(dt) {
    bonus.timer -= dt;
    if (leftPressed) bonus.px -= 260 * dt;
    if (rightPressed) bonus.px += 260 * dt;
    bonus.px = Math.max(12, Math.min(VIEW_W - 12 - bonus.pw, bonus.px));

    bonus.bx += bonus.vx * dt;
    bonus.by += bonus.vy * dt;

    if (bonus.bx < 18) { bonus.bx = 18; bonus.vx = Math.abs(bonus.vx); sfx.hit(); }
    if (bonus.bx > VIEW_W - 18) { bonus.bx = VIEW_W - 18; bonus.vx = -Math.abs(bonus.vx); sfx.hit(); }
    if (bonus.by < 44) { bonus.by = 44; bonus.vy = Math.abs(bonus.vy); sfx.hit(); }

    // Paddle bounce
    if (
      bonus.vy > 0 &&
      bonus.by + 7 >= bonus.py &&
      bonus.by - 7 <= bonus.py + 14 &&
      bonus.bx >= bonus.px - 6 &&
      bonus.bx <= bonus.px + bonus.pw + 6
    ) {
      const ratio = (bonus.bx - (bonus.px + bonus.pw / 2)) / (bonus.pw / 2);
      bonus.vx = ratio * 230;
      bonus.vy = -270;
      sfx.blip();
    }

    // Bricks
    for (const br of bonus.bricks) {
      if (!br.alive) continue;
      if (bonus.bx + 7 > br.x && bonus.bx - 7 < br.x + br.w && bonus.by + 7 > br.y && bonus.by - 7 < br.y + br.h) {
        br.alive = false;
        bonus.vy = -bonus.vy;
        addPoints(200);
        sfx.coin();
        break;
      }
    }

    // 磚塊迴圈打中就 break，因此剩餘數量要另外完整計算
    const aliveCount = bonus.bricks.reduce((n, br) => n + (br.alive ? 1 : 0), 0);
    // 18 塊中打掉 4 塊（剩 ≤14）太空人就開始飄落
    if (aliveCount <= bonus.bricks.length - 4 && !bonus.princessFalling) {
      bonus.princessFalling = true;
      sfx.powerup();
    }
    if (bonus.princessFalling) {
      bonus.princessY += 95 * dt;
      if (
        bonus.princessY >= bonus.py - 12 &&
        Math.abs(VIEW_W / 2 - (bonus.px + bonus.pw / 2)) < 42
      ) {
        addPoints(3000);
        sfx.win();
        exitBonusStage('救出太空人 +3000!');
        return;
      }
      if (bonus.princessY > VIEW_H) {
        exitBonusStage('BONUS 結束');
        return;
      }
    }

    if (bonus.by > VIEW_H + 16 || bonus.timer <= 0) {
      exitBonusStage('回到主檯');
    }
  }

  function update(dt) {
    time += dt;
    if (message.life > 0) message.life -= dt;
    if (mode === 'bonus') {
      updateBonus(dt);
      return;
    }

    if (stopperTimer > 0) stopperTimer = Math.max(0, stopperTimer - dt);
    if (saveTimer > 0 && !ball?.inLane) saveTimer = Math.max(0, saveTimer - dt);
    if (bonusCooldown > 0) bonusCooldown = Math.max(0, bonusCooldown - dt);

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 28 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    if (slotSpinTimer > 0) {
      slotSpinTimer -= dt;
      slotReels = [
        Math.floor(Math.random() * SLOT_SYMS.length),
        Math.floor(Math.random() * SLOT_SYMS.length),
        Math.floor(Math.random() * SLOT_SYMS.length)
      ];
      if (slotSpinTimer <= 0) {
        // 額外保底三連線機率見 TUNING.slotJackpotBoost
        if (Math.random() < TUNING.slotJackpotBoost) {
          const sym = Math.floor(Math.random() * SLOT_SYMS.length);
          slotReels = [sym, sym, sym];
        }
        if (slotReels[0] === slotReels[1] && slotReels[1] === slotReels[2]) {
          addPoints(2000, 165, 510);
          stopperTimer = TUNING.stopperSlot;
          sfx.win();
          addFloat('三連線！護盾啟動', 165, 535, '#22c55e');
        }
      }
    }

    if (charging && ball?.inLane) {
      plungerCharge = Math.min(1, plungerCharge + dt * 1.35);
    }

    const targetL = leftPressed ? -0.52 : 0.42;
    const targetR = rightPressed ? Math.PI + 0.52 : Math.PI - 0.42;

    bumpers.forEach((b) => { if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 4); });

    if (!ball) {
      leftAngle += (targetL - leftAngle) * Math.min(1, dt * TUNING.flipperRate);
      rightAngle += (targetR - rightAngle) * Math.min(1, dt * TUNING.flipperRate);
      return;
    }

    // 子步夠細，讓擋板每步最多轉約 0.05 rad（尖端位移 < 球半徑），避免擋板瞬間掃過球造成穿透
    const steps = Math.max(8, Math.ceil(dt * 480));
    const subDt = dt / steps;
    let flipSoundPlayed = false;
    for (let s = 0; s < steps; s++) {
      // 擋板與球一起逐步轉動，並記錄角速度供碰撞時傳遞給球
      const prevL = leftAngle;
      const prevR = rightAngle;
      leftAngle += (targetL - leftAngle) * Math.min(1, subDt * TUNING.flipperRate);
      rightAngle += (targetR - rightAngle) * Math.min(1, subDt * TUNING.flipperRate);
      const omegaL = (leftAngle - prevL) / subDt;
      const omegaR = (rightAngle - prevR) / subDt;

      if (ball.inLane && ball.y >= 722 && ball.vy >= 0) {
        ball.y = 722;
        ball.vy = 0;
        ball.vx = 0;
      } else {
        ball.vy += GRAVITY * subDt;
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;
      }

      if (ball.inLane && ball.x < 312 && ball.y < 130) {
        ball.inLane = false;
      } else if (!ball.inLane && ball.x > 318 && ball.y >= 130) {
        // 球從頂端開口掉回發射道：讓它落回彈簧上重新發射，而不是從底部漏掉
        ball.inLane = true;
        addFloat('回到發射道', 260, 700, '#38bdf8');
      }

      // Walls
      for (let i = 0; i < WALLS.length; i++) {
        const w = WALLS[i];
        if (i === 5 && ball.y < 130) continue; // One-way gate at top of plunger lane
        if (collideSegment(w.x1, w.y1, w.x2, w.y2, w.sling ? 1.15 : 0.68, w.sling ? 170 : 0)) {
          if (w.sling) {
            addPoints(50, ball.x, ball.y);
            spinSlots();
            sfx.hit();
          }
        }
      }

      // Upper 3 Bumpers
      for (const b of bumpers) {
        const dx = ball.x - b.x;
        const dy = ball.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < BALL_R + b.r && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x = b.x + nx * (BALL_R + b.r + 1);
          ball.y = b.y + ny * (BALL_R + b.r + 1);
          const spd = Math.max(360, Math.hypot(ball.vx, ball.vy));
          ball.vx = nx * spd;
          ball.vy = ny * spd;
          b.flash = 1;
          b.state = (b.state + 1) % 3;
          addPoints(100 + b.state * 50, b.x, b.y - 18);
          sfx.coin();
        }
      }

      // Top 3 lanes -> multiplier
      for (const l of topLanes) {
        if (!l.lit && Math.hypot(ball.x - l.x, ball.y - l.y) < 16) {
          l.lit = true;
          addPoints(100, l.x, l.y);
          sfx.blip();
          if (topLanes.every((x) => x.lit)) {
            multiplier = Math.min(5, multiplier + 1);
            addPoints(500, 165, 86);
            addFloat(`倍率 ×${multiplier}！`, 165, 108, '#38bdf8');
            sfx.powerup();
            topLanes.forEach((x) => (x.lit = false));
          }
        }
      }

      // Upper-left 5 ORBIT lights
      for (const c of cards) {
        if (!c.lit && Math.hypot(ball.x - c.x, ball.y - c.y) < 14) {
          c.lit = true;
          addPoints(150, c.x + 18, c.y);
          sfx.blip();
          if (cards.every((x) => x.lit)) {
            addPoints(1500, 165, 180);
            stopperTimer = TUNING.stopperCards;
            addFloat('ORBIT 全亮！護盾啟動', 165, 200, '#22c55e');
            sfx.win();
            cards.forEach((x) => (x.lit = false));
          }
        }
      }

      // Upper-right 3 aliens
      for (const ch of chicks) {
        if (!ch.hatched && Math.hypot(ball.x - ch.x, ball.y - ch.y) < 15) {
          ch.hatched = true;
          addPoints(200, ch.x - 16, ch.y);
          sfx.coin();
          if (chicks.every((x) => x.hatched)) {
            addPoints(1000, 260, 180);
            addFloat('外星人全員獲救！', 190, 205, '#8dffb0');
            sfx.powerup();
            chicks.forEach((x) => (x.hatched = false));
          }
        }
      }

      // Lower-right 3 drop targets
      for (const dtg of dropTargets) {
        if (!dtg.down && Math.hypot(ball.x - dtg.x, ball.y - dtg.y) < 15) {
          dtg.down = true;
          ball.vx = -Math.abs(ball.vx) - 80;
          addPoints(250, dtg.x - 20, dtg.y);
          spinSlots();
          sfx.coin();
          if (dropTargets.every((x) => x.down)) {
            addPoints(1000, 240, 480);
            stopperTimer = TUNING.stopperDrops;
            addFloat('全倒！護盾啟動', 220, 500, '#22c55e');
            sfx.powerup();
            dropTargets.forEach((x) => (x.down = false));
          }
        }
      }

      // Lower-left BONUS HOLE -> 太空救援獎勵關
      if (bonusCooldown <= 0 && !ball.inLane && Math.hypot(ball.x - 46, ball.y - 470) < 16) {
        startBonusStage();
        return;
      }

      // Center Stopper Post (when active!)
      if (stopperTimer > 0) {
        const dx = ball.x - 165;
        const dy = ball.y - 728;
        const dist = Math.hypot(dx, dy);
        if (dist < BALL_R + 14 && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x = 165 + nx * (BALL_R + 15);
          ball.y = 728 + ny * (BALL_R + 15);
          ball.vx = nx * 280;
          ball.vy = -340;
          sfx.blip();
        }
      }

      // Both Upper Flippers (y=332) AND Lower Flippers (y=704)
      const flipperPairs = [
        { lx: 88, rx: 242, y: 332, len: 50 },
        { lx: 92, rx: 238, y: 704, len: 54 }
      ];
      for (const fp of flipperPairs) {
        if (collideFlipper(fp.lx, fp.y, leftAngle, fp.len, omegaL) && omegaL < -1 && !flipSoundPlayed) {
          sfx.hit();
          flipSoundPlayed = true;
        }
        if (collideFlipper(fp.rx, fp.y, rightAngle, fp.len, omegaR) && omegaR > 1 && !flipSoundPlayed) {
          sfx.hit();
          flipSoundPlayed = true;
        }
      }

      // Speed cap（發射道內不限速，否則蓄力超過一半就沒有差別）
      const spd = Math.hypot(ball.vx, ball.vy);
      if (!ball.inLane && spd > TUNING.speedCap) {
        ball.vx = (ball.vx / spd) * TUNING.speedCap;
        ball.vy = (ball.vy / spd) * TUNING.speedCap;
      }

      // Drain
      if (ball.y > WORLD_H + 18) {
        if (saveTimer > 0) {
          saveTimer = 0;
          saveUsed = true;
          sfx.powerup();
          spawnBall();
          addFloat('救球成功！再發一次', 165, 600, '#22c55e');
          return;
        }
        ballsLeft--;
        saveUsed = false;
        multiplier = 1;
        sfx.hurt();
        if (ballsLeft <= 0) {
          loop.stop();
          render();
          onGameOver(score, '3 顆彈珠已用盡');
          return;
        }
        spawnBall();
        return;
      }
    }

    if (!calm && !ball.inLane) {
      trail.push([ball.x, ball.y]);
      if (trail.length > 8) trail.shift();
    } else trail = [];
  }

  function boardInfo() {
    const lit = (list, key) => list.filter((o) => o[key]).length;
    let text = '瞄準蟲洞進入獎勵關';
    if (message.life > 0) text = message.text;
    else if (mode === 'bonus') text = '打掉能量磚，接住太空人！';
    else if (ball?.inLane) text = charging ? '蓄力中，放開發射！' : '按住蓄力，放開發射';
    else if (Math.floor(time / 4) % 2) text = `點亮 ORBIT　${lit(cards, 'lit')}/5`;
    return {
      score,
      ball: Math.min(3, 4 - ballsLeft),
      balls: ballsLeft,
      mult: multiplier,
      message: text,
      progress: [
        `ORBIT 燈　${lit(cards, 'lit')}/5`,
        `外星人　　${lit(chicks, 'hatched')}/3`,
        `立靶　　　${lit(dropTargets, 'down')}/3`
      ],
      shield: stopperTimer,
      save: ball?.inLane ? 0 : saveTimer
    };
  }

  function render() {
    ctx.drawImage(backdrop, 0, 0, L.W, L.H);
    const tick = Math.floor(time * 12);
    if (tick !== panelTick || !loop.isRunning()) {
      panelTick = tick;
      panelCtx.clearRect(panelBox.x, panelBox.y, panelBox.w, panelBox.h);
      drawPanel(panelCtx, L, boardInfo(), calm ? 0 : time);
    }
    ctx.drawImage(panelCanvas, panelBox.x, panelBox.y, panelCanvas.width / panelScale, panelCanvas.height / panelScale);
    const t = calm ? 0 : time;

    if (mode === 'bonus' && bonus) {
      ctx.save();
      ctx.translate(bonusView.x, bonusView.y);
      ctx.scale(bonusView.k, bonusView.k);
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, VIEW_H);
      ctx.clip();
      drawRescue(ctx, VIEW_W, VIEW_H, bonus, t);
      ctx.restore();
      return;
    }

    // 貼在檯面上的燈與機關
    for (const l of topLanes) {
      drawLight(ctx, L, l.x, l.y, 10, '#ffd23a', l.lit);
      drawLabel(ctx, L, l.label, l.x, l.y, 12, l.lit ? '#3a2400' : '#ffe9a8');
    }
    for (const c of cards) {
      drawTarget(ctx, L, c.x, c.y, 10, 10, 5, c.lit, ['#ffe14a', '#2b3272', '#a86a10', '#141a44']);
      drawLabel(ctx, L, c.label, c.x, c.y, 13, c.lit ? '#5a2a00' : '#aebcff', 5);
    }
    for (const ch of chicks) drawAlien(ctx, L, ch.x, ch.y, ch.hatched, t);
    drawReactor(ctx, L, slotReels, slotSpinTimer > 0, stopperTimer > 0, t);
    drawWormhole(ctx, L, 46, 470, t, bonusCooldown <= 0);
    for (const d of dropTargets) {
      drawTarget(ctx, L, d.x, d.y, 5, 11, d.down ? 1 : 14, !d.down, ['#ffe14a', '#3a3f66', '#b0780e', '#20244a']);
    }
    drawPlunger(ctx, L, ball?.inLane ? plungerCharge : 0);

    // 依前後順序繪製，球才會被前方的機關遮住
    const ballY = ball ? ball.y : 0;
    const back = bumpers.filter((b) => b.y <= ballY);
    const front = bumpers.filter((b) => b.y > ballY);
    back.forEach((b) => drawBumper(ctx, L, b));
    drawFlipper(ctx, L, 88, 332, leftAngle, 50);
    drawFlipper(ctx, L, 242, 332, rightAngle, 50);
    drawFlipper(ctx, L, 92, 704, leftAngle, 54);
    drawFlipper(ctx, L, 238, 704, rightAngle, 54);
    if (stopperTimer > 0) drawShield(ctx, L, 165, 728, t, stopperTimer);
    if (ball && ball.y < 779) {
      const pull = ball.inLane && ball.y >= 721 ? plungerCharge * 16 : 0;
      drawBall(ctx, L, ball.x, ball.y + pull, BALL_R, trail);
      for (const w of WALLS) {
        // 球貼在護欄後方時，補畫護欄蓋住球的下緣
        if (w.x1 === w.x2 || w.y1 < 200) continue;
        const k = (ball.x - w.x1) / (w.x2 - w.x1);
        if (k < -0.1 || k > 1.1) continue;
        const gap = w.y1 + (w.y2 - w.y1) * k - ball.y;
        if (gap > 0 && gap < 34) drawWall(ctx, L, w);
      }
    }
    front.forEach((b) => drawBumper(ctx, L, b));

    for (const ft of floatTexts) drawFloat(ctx, L, ft);
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      releaseAll();
      charging = false;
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
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action === 'left' || action === 'right') {
        held[action] = pressed;
        syncFlippers();
      } else if (action === 'action' || action === 'up' || action === 'down') {
        if (mode === 'table' && ball?.inLane) {
          if (pressed) charging = true;
          else if (charging) launchPlunger();
        }
      }
    }
  };
}
