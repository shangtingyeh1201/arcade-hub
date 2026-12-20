import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 2. 紅白機經典彈珠檯 (1984 FC / NES Pinball 重製版)
 * - 上下雙層連通舞台（平滑鏡頭跟隨）：上層雙擋板＋3 保險桿＋5 撲克牌＋3 孵化目標；
 *   下層雙擋板＋3 格拉霸機＋防漏中央護柱＋右側 3 靶＋左側 BONUS 獎勵關（頂球救公主！）
 * - 支援 3 顆生命球、蓄力彈簧發射、倍率系統與 8-bit 合成音效
 */
export function createRetroPinballGame(context) {
  const { container, onScore, onGameOver } = context;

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

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, VIEW_W, VIEW_H);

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

  // Upper-left 5 poker cards (10, J, Q, K, A)
  const cards = ['10', 'J', 'Q', 'K', 'A'].map((label, i) => ({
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

  const SLOT_SYMS = ['7', '🍒', '⭐', '🔔'];
  let slotReels = [0, 1, 2];
  let slotSpinTimer = 0;

  let mode = 'table'; // 'table' | 'bonus'
  let camY = 260;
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

  // ===== Classic NES Bonus Stage (Mario rescues Princess by bouncing ball!) =====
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
    camY = WORLD_H - VIEW_H;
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
      if (bonus) bonus.px = Math.max(12, Math.min(VIEW_W - 12 - bonus.pw, x - bonus.pw / 2));
      return;
    }
    if (ball?.inLane) {
      charging = true;
      touches.set(e.pointerId, 'plunger');
      return;
    }
    touches.set(e.pointerId, x < VIEW_W / 2 ? 'left' : 'right');
    syncFlippers();
  };

  const onPointerMove = (e) => {
    if (mode === 'bonus' && bonus && (e.buttons > 0 || e.pointerType === 'touch')) {
      const { x } = toLocalCoords(e.clientX, e.clientY);
      bonus.px = Math.max(12, Math.min(VIEW_W - 12 - bonus.pw, x - bonus.pw / 2));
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
    // 18 塊中打掉 4 塊（剩 ≤14）公主就開始掉落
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
        exitBonusStage('救出公主 +3000!');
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
          addFloat('護柱升起!', 165, 535, '#22c55e');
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
            addFloat(`${multiplier}X 倍率!`, 165, 108, '#38bdf8');
            sfx.powerup();
            topLanes.forEach((x) => (x.lit = false));
          }
        }
      }

      // Upper-left 5 poker cards
      for (const c of cards) {
        if (!c.lit && Math.hypot(ball.x - c.x, ball.y - c.y) < 14) {
          c.lit = true;
          addPoints(150, c.x + 18, c.y);
          sfx.blip();
          if (cards.every((x) => x.lit)) {
            addPoints(1500, 165, 180);
            stopperTimer = TUNING.stopperCards;
            addFloat('同花順! 護柱啟動', 165, 200, '#22c55e');
            sfx.win();
            cards.forEach((x) => (x.lit = false));
          }
        }
      }

      // Upper-right 3 chicks
      for (const ch of chicks) {
        if (!ch.hatched && Math.hypot(ball.x - ch.x, ball.y - ch.y) < 15) {
          ch.hatched = true;
          addPoints(200, ch.x - 16, ch.y);
          sfx.coin();
          if (chicks.every((x) => x.hatched)) {
            addPoints(1000, 260, 180);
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
            addFloat('全倒! 護柱啟動', 220, 500, '#22c55e');
            sfx.powerup();
            dropTargets.forEach((x) => (x.down = false));
          }
        }
      }

      // Lower-left BONUS HOLE -> Mario Bonus Stage!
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

    // Smooth camera follow between Upper (0) and Lower (260) screen
    const targetCam = Math.max(0, Math.min(WORLD_H - VIEW_H, ball.y - VIEW_H * 0.48));
    camY += (targetCam - camY) * Math.min(1, dt * 8);
  }

  function renderBonus() {
    ctx.fillStyle = '#000028';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`★ BONUS STAGE ★  ${Math.ceil(bonus.timer)}s`, VIEW_W / 2, 26);

    // Princess at top
    ctx.font = '24px sans-serif';
    ctx.fillText('👸', VIEW_W / 2, bonus.princessY);

    // Bricks
    for (const br of bonus.bricks) {
      if (!br.alive) continue;
      ctx.fillStyle = br.color;
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(br.x, br.y, br.w, br.h);
    }

    // Pixel rescuer platform (Mario tribute)
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bonus.px, bonus.py, bonus.pw, 14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bonus.px + 12, bonus.py + 5, bonus.pw - 24, 9);

    // Ball
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bonus.bx, bonus.by, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  function render() {
    if (mode === 'bonus' && bonus) {
      renderBonus();
      return;
    }

    ctx.fillStyle = '#070a1c';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    ctx.translate(0, -Math.round(camY));

    // Classic NES table zones background tint
    ctx.fillStyle = 'rgba(236, 72, 153, 0.05)';
    ctx.fillRect(14, 28, 302, 340);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
    ctx.fillRect(14, 370, 302, 380);

    // Top multiplier lanes
    for (const l of topLanes) {
      ctx.fillStyle = l.lit ? '#facc15' : 'rgba(148,163,184,0.22)';
      ctx.beginPath();
      ctx.arc(l.x, l.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = l.lit ? '#0f172a' : '#94a3b8';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(l.label, l.x, l.y + 4);
    }

    // Upper-left 5 Poker Cards
    for (const c of cards) {
      ctx.fillStyle = c.lit ? '#f8fafc' : '#1e293b';
      ctx.fillRect(c.x - 11, c.y - 10, 22, 20);
      ctx.strokeStyle = c.lit ? '#f43f5e' : '#475569';
      ctx.strokeRect(c.x - 11, c.y - 10, 22, 20);
      ctx.fillStyle = c.lit ? '#ef4444' : '#94a3b8';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(c.label, c.x, c.y + 4);
    }

    // Upper-right 3 Chicks
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    for (const ch of chicks) {
      ctx.fillText(ch.hatched ? '🐥' : '🥚', ch.x, ch.y + 5);
    }

    // Upper 3 Bumpers
    const bCols = ['#ec4899', '#facc15', '#38bdf8'];
    for (const b of bumpers) {
      ctx.fillStyle = b.flash > 0 ? '#ffffff' : bCols[b.state];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Lower 3-Reel Slot Machine
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(112, 466, 106, 38);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(112, 466, 106, 38);
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(SLOT_SYMS[slotReels[i]], 132 + i * 33, 492);
    }

    // Lower-left BONUS HOLE
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(46, 470, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('BONUS', 46, 473);

    // Lower-right 3 Drop Targets
    for (const dtg of dropTargets) {
      ctx.fillStyle = dtg.down ? '#334155' : '#22c55e';
      ctx.fillRect(dtg.x - 6, dtg.y - 10, 12, 20);
    }

    // Center Stopper Post
    if (stopperTimer > 0) {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(165, 728, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Walls
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const w of WALLS) {
      ctx.strokeStyle = w.sling ? '#f43f5e' : '#ec4899';
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
    }

    // Plunger Spring
    const springH = 34 - plungerCharge * 20;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(326, 756 - springH, 14, springH);

    // Both Upper & Lower Flippers
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 9;
    const drawFlipper = (x, y, ang, len) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    };
    drawFlipper(88, 332, leftAngle, 50);
    drawFlipper(242, 332, rightAngle, 50);
    drawFlipper(92, 704, leftAngle, 54);
    drawFlipper(238, 704, rightAngle, 54);

    // Ball
    if (ball) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ball.x - 3, ball.y - 3, 3, 3);
    }

    // Floating score texts
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    for (const ft of floatTexts) {
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.restore();

    // Fixed Top HUD Overlay
    ctx.fillStyle = 'rgba(7, 10, 28, 0.85)';
    ctx.fillRect(0, 0, VIEW_W, 24);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`倍率 ${multiplier}X${stopperTimer > 0 ? ` · 🛡️護柱 ${Math.ceil(stopperTimer)}s` : ''}${saveTimer > 0 && !ball?.inLane ? ` · 救球 ${Math.ceil(saveTimer)}s` : ''}`, 10, 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('⚪'.repeat(Math.max(0, ballsLeft)), VIEW_W - 10, 16);

    if (ball?.inLane) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('按住「⚡ 動作 / 空白鍵」蓄力發射上層！', VIEW_W / 2 - 14, VIEW_H - 18);
    }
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
