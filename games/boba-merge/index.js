import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 珍奶合成杯 (Boba Merge Cup)
 * - 把配料丟進杯子，兩個相同的碰在一起會合成更大的配料
 * - 完成客人點單可加分，並獲得一次「搖一搖」重新攪動杯子
 * - 配料堆過杯口虛線太久就結束
 */
export function createBobaMergeGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 540;
  const DROP_Y = 84;
  const LINE_Y = 132;
  const CUP = { top: 112, bottom: 496, topL: 28, topR: 332, botL: 50, botR: 310 };
  const SHAKE_BTN = { x: 262, y: 8, w: 90, h: 38 };

  const GRAVITY = 1500;
  const SUBSTEPS = 4;
  const ITERATIONS = 4;
  const MAX_SPEED = 900;
  const DROP_COOLDOWN = 0.45;
  const OVERFLOW_LIMIT = 2;
  const MAX_SHAKES = 3;
  const DROP_WEIGHTS = [0.36, 0.3, 0.22, 0.12];

  const TIERS = [
    { name: '珍珠', r: 14, color: '#3b1d0f', shade: '#1c0d06' },
    { name: '紅豆', r: 20, color: '#b4233a', shade: '#7f1028' },
    { name: '芋圓', r: 26, color: '#a78bda', shade: '#7c5cbf' },
    { name: '地瓜圓', r: 33, color: '#fb9b3c', shade: '#d97316' },
    { name: '抹茶凍', r: 41, color: '#7fb850', shade: '#4d7c2a' },
    { name: '布丁', r: 50, color: '#fcd34d', shade: '#e0a51f' },
    { name: '草莓球', r: 60, color: '#fb7185', shade: '#e11d48' },
    { name: '芒果冰', r: 71, color: '#fbbf24', shade: '#f08a0c' },
    { name: '珍奶王', r: 83, color: '#d9a77a', shade: '#a8703f' }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let balls = [];
  let particles = [];
  let floats = [];
  let aimX = WIDTH / 2;
  let current = 0;
  let next = 0;
  let cooldown = 0;
  let score = 0;
  let best = 0;
  let shakes = 1;
  let orders = 0;
  let order = null;
  let overflow = 0;
  let chain = 0;
  let chainTimer = 0;
  let shakeFx = 0;
  let time = 0;
  let pointerId = null;
  const keys = { left: false, right: false };

  function pickDrop() {
    let r = Math.random();
    for (let i = 0; i < DROP_WEIGHTS.length; i++) {
      r -= DROP_WEIGHTS[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  function newOrder() {
    const hardest = Math.min(6, 3 + Math.floor(orders / 3));
    const tier = 2 + Math.floor(Math.random() * (hardest - 1));
    const need = tier <= 2 ? 3 : tier === 3 ? 2 : 1;
    order = { tier, need, done: 0 };
  }

  function resetGame() {
    balls = [];
    particles = [];
    floats = [];
    aimX = WIDTH / 2;
    current = pickDrop();
    next = pickDrop();
    cooldown = 0;
    score = 0;
    best = 0;
    shakes = 1;
    orders = 0;
    overflow = 0;
    chain = 0;
    chainTimer = 0;
    shakeFx = 0;
    pointerId = null;
    keys.left = false;
    keys.right = false;
    newOrder();
    onScore(0);
  }

  function clampAim(x) {
    const r = TIERS[current].r;
    return Math.max(CUP.topL + r + 3, Math.min(CUP.topR - r - 3, x));
  }

  function addScore(points) {
    score += points;
    onScore(score);
  }

  function addFloat(text, x, y, color) {
    floats.push({ text, color, life: 1, x: Math.max(70, Math.min(WIDTH - 70, x)), y });
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 120;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, life: 0.5 });
    }
  }

  function makeBall(tier, x, y, r = TIERS[tier].r) {
    return { tier, x, y, px: x, py: y, vx: 0, vy: 0, r, ang: 0, age: 0, dead: false };
  }

  function drop() {
    if (cooldown > 0) return;
    aimX = clampAim(aimX);
    // 極小的隨機偏移，避免完全垂直疊成一直線
    balls.push(makeBall(current, aimX + (Math.random() - 0.5) * 0.6, DROP_Y));
    current = next;
    next = pickDrop();
    aimX = clampAim(aimX);
    cooldown = DROP_COOLDOWN;
    sfx.blip();
  }

  function shake() {
    if (shakes <= 0 || !balls.length) return;
    shakes--;
    shakeFx = 0.5;
    overflow = 0;
    for (const b of balls) {
      b.vx += (Math.random() - 0.5) * 760;
      b.vy -= 180 + Math.random() * 260;
    }
    sfx.explode();
  }

  function merge(a, b) {
    a.dead = true;
    b.dead = true;
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    chain = chainTimer > 0 ? chain + 1 : 1;
    chainTimer = 0.4; // 短於投放間隔，只有連環合成才算連鎖
    const bonus = 1 + Math.min(6, chain - 1) * 0.25;

    if (a.tier === TIERS.length - 1) {
      const pts = Math.round(600 * bonus);
      addScore(pts);
      addFloat(`珍奶王合體 +${pts}`, x, y, '#fde047');
      burst(x, y, '#fde047', 40);
      sfx.win();
      return null;
    }

    const tier = a.tier + 1;
    const pts = Math.round((((tier + 1) * (tier + 2)) / 2) * 3 * bonus);
    addScore(pts);
    addFloat(chain > 1 ? `+${pts} 連鎖x${chain}` : `+${pts}`, x, y - 6, '#ffffff');
    burst(x, y, TIERS[tier].color, 8 + tier * 2);
    if (tier > best) best = tier;
    if (tier >= 5) sfx.powerup();
    else sfx.coin();

    if (order && order.tier === tier) {
      order.done++;
      if (order.done >= order.need) {
        const reward = 40 * (order.tier + 1);
        orders++;
        addScore(reward);
        if (shakes < MAX_SHAKES) shakes++;
        addFloat(`完成點單 +${reward}`, WIDTH / 2, LINE_Y + 34, '#86efac');
        sfx.win();
        newOrder();
      }
    }

    // 從較小半徑長大，避免瞬間把周圍配料彈開
    const nb = makeBall(tier, x, y, Math.max(a.r, b.r));
    nb.vx = (a.vx + b.vx) / 2;
    nb.vy = (a.vy + b.vy) / 2;
    nb.age = 0.4;
    return nb;
  }

  const wallLen = Math.hypot(CUP.botL - CUP.topL, CUP.bottom - CUP.top);
  const wallNx = (CUP.bottom - CUP.top) / wallLen;
  const wallNy = -(CUP.botL - CUP.topL) / wallLen;

  function collideCup(b) {
    if (b.y + b.r > CUP.bottom) b.y = CUP.bottom - b.r;
    if (b.y < CUP.top) {
      b.x = Math.max(CUP.topL + b.r, Math.min(CUP.topR - b.r, b.x));
      return;
    }
    // 左右杯壁是微斜的平面，法線朝杯內
    const dl = (b.x - CUP.topL) * wallNx + (b.y - CUP.top) * wallNy;
    if (dl < b.r) {
      b.x += wallNx * (b.r - dl);
      b.y += wallNy * (b.r - dl);
    }
    const dr = (CUP.topR - b.x) * wallNx + (b.y - CUP.top) * wallNy;
    if (dr < b.r) {
      b.x -= wallNx * (b.r - dr);
      b.y += wallNy * (b.r - dr);
    }
  }

  /** 以位置修正求解的圓形物理：每個子步先預測位置，再反覆推開重疊，最後由位移推回速度 */
  function physicsStep(h) {
    for (const b of balls) {
      b.vy += GRAVITY * h;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > MAX_SPEED) {
        b.vx *= MAX_SPEED / sp;
        b.vy *= MAX_SPEED / sp;
      }
      b.px = b.x;
      b.py = b.y;
      b.x += b.vx * h;
      b.y += b.vy * h;
    }

    const born = [];
    for (let it = 0; it < ITERATIONS; it++) {
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (a.dead) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (b.dead) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          if (a.tier === b.tier) {
            const nb = merge(a, b);
            if (nb) born.push(nb);
            break;
          }
          const d = Math.sqrt(d2) || 0.001;
          const nx = d2 ? dx / d : 1;
          const ny = d2 ? dy / d : 0;
          const ma = a.r * a.r;
          const mb = b.r * b.r;
          const push = (min - d) / (ma + mb);
          a.x -= nx * push * mb;
          a.y -= ny * push * mb;
          b.x += nx * push * ma;
          b.y += ny * push * ma;
        }
      }
      for (const b of balls) if (!b.dead) collideCup(b);
    }

    for (const b of balls) {
      b.vx = ((b.x - b.px) / h) * 0.995;
      b.vy = (b.y - b.py) / h;
      b.ang += ((b.x - b.px) / b.r) * 0.8;
    }
    if (born.length || balls.some((b) => b.dead)) balls = balls.filter((b) => !b.dead).concat(born);
  }

  function update(dt) {
    time += dt;
    cooldown = Math.max(0, cooldown - dt);
    chainTimer = Math.max(0, chainTimer - dt);
    shakeFx = Math.max(0, shakeFx - dt);

    const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (move) aimX = clampAim(aimX + move * 240 * dt);

    for (const b of balls) {
      b.age += dt;
      b.r = Math.min(TIERS[b.tier].r, b.r + 70 * dt);
    }
    if (dt > 0) for (let i = 0; i < SUBSTEPS; i++) physicsStep(dt / SUBSTEPS);

    for (const p of particles) {
      p.vy += 300 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const f of floats) {
      f.y -= 28 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    // 剛落下的配料不計；堆在線上持續一段時間才算滿杯
    const over = balls.some((b) => b.age > 1 && b.y - b.r < LINE_Y);
    overflow = over ? overflow + dt : Math.max(0, overflow - dt * 2);
    if (overflow >= OVERFLOW_LIMIT) {
      loop.stop();
      render();
      sfx.hurt();
      onGameOver(score, `最大做到${TIERS[best].name} · 完成 ${orders} 單`);
    }
  }

  function drawTopping(tier, x, y, r, ang = 0) {
    const t = TIERS[tier];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    ctx.fillStyle = t.shade;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fill();

    if (tier === 5) {
      // 布丁焦糖
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, Math.PI * 1.15, Math.PI * 1.85);
      ctx.fill();
    } else if (tier === 6) {
      ctx.fillStyle = '#fef3c7';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, r * 0.05, r * 0.08, a, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (tier === 8) {
      ctx.fillStyle = '#3b1d0f';
      for (let i = 0; i < 7; i++) {
        const a = 0.35 + (i / 6) * (Math.PI - 0.7);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.38, -r * 0.48, r * 0.24, r * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fill();

    const face = tier === 0 ? '#fde7d3' : '#2b1408';
    ctx.fillStyle = face;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * r * 0.3, r * 0.02, Math.max(1.3, r * 0.085), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = face;
    ctx.lineWidth = Math.max(1.1, r * 0.05);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, r * 0.12, r * 0.15, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function panel(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 11);
    ctx.fill();
  }

  function cupPath() {
    ctx.beginPath();
    ctx.moveTo(CUP.topL, CUP.top);
    ctx.lineTo(CUP.botL, CUP.bottom);
    ctx.lineTo(CUP.botR, CUP.bottom);
    ctx.lineTo(CUP.topR, CUP.top);
  }

  function drawHud() {
    ctx.textBaseline = 'middle';
    panel(8, 8, 150, 38, '#fffaf0');
    drawTopping(order.tier, 30, 27, 13);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7c2d12';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${TIERS[order.tier].name} ${order.done}/${order.need}`, 50, 27);

    panel(166, 8, 88, 38, '#fffaf0');
    ctx.fillStyle = '#7c2d12';
    ctx.fillText('下一個', 174, 27);
    drawTopping(next, 235, 27, Math.min(14, TIERS[next].r));

    panel(SHAKE_BTN.x, SHAKE_BTN.y, SHAKE_BTN.w, SHAKE_BTN.h, shakes > 0 ? '#c2410c' : '#b8a79a');
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(`搖一搖 x${shakes}`, SHAKE_BTN.x + SHAKE_BTN.w / 2, SHAKE_BTN.y + SHAKE_BTN.h / 2 + 1);

    // 合成順序
    TIERS.forEach((t, i) => {
      const x = 30 + i * 37.5;
      ctx.globalAlpha = i <= Math.max(best, 3) ? 1 : 0.35;
      drawTopping(i, x, 519, 9 + i * 0.6);
      if (i < TIERS.length - 1) {
        ctx.fillStyle = '#9a6b4a';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('›', x + 19, 519);
      }
    });
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'alphabetic';
  }

  function render() {
    ctx.fillStyle = '#fbe3c8';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#f6d3ad';
    for (let x = 0; x < WIDTH; x += 40) ctx.fillRect(x, 0, 20, HEIGHT);

    ctx.save();
    if (shakeFx > 0) ctx.translate(Math.sin(time * 70) * 7 * shakeFx, 0);

    cupPath();
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.fill();

    // 瞄準線與待投放配料
    if (loop.isRunning()) {
      ctx.strokeStyle = 'rgba(124,45,18,0.3)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(aimX, DROP_Y);
      ctx.lineTo(aimX, CUP.bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = cooldown > 0 ? 0.45 : 1;
      drawTopping(current, aimX, DROP_Y, TIERS[current].r);
      ctx.globalAlpha = 1;
    }

    const danger = overflow > 0;
    ctx.strokeStyle = danger && Math.floor(time * 8) % 2 === 0 ? '#dc2626' : 'rgba(220,38,38,0.4)';
    ctx.lineWidth = danger ? 3 : 2;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(CUP.topL + 4, LINE_Y);
    ctx.lineTo(CUP.topR - 4, LINE_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const b of balls) drawTopping(b.tier, b.x, b.y, b.r, b.ang);

    cupPath();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.5);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    drawHud();

    ctx.textAlign = 'center';
    ctx.font = 'bold 16px sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.strokeStyle = '#431407';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });
  const active = () => loop.isRunning() && !loop.isPaused();

  const onPointerDown = (e) => {
    if (!active() || pointerId !== null) return;
    e.preventDefault();
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    const b = SHAKE_BTN;
    if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= 0 && y <= b.y + b.h + 6) {
      shake();
      return;
    }
    if (y < 50) return; // 點到點單或預覽面板不投放
    pointerId = e.pointerId;
    aimX = clampAim(x);
  };
  const onPointerMove = (e) => {
    if (!active()) return;
    if (pointerId === null ? e.pointerType === 'mouse' : e.pointerId === pointerId) {
      aimX = clampAim(toLocalCoords(e.clientX, e.clientY).x);
    }
  };
  const onPointerUp = (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (active()) drop();
  };
  const onPointerCancel = (e) => {
    if (e.pointerId === pointerId) pointerId = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      pointerId = null;
      keys.left = false;
      keys.right = false;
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
      window.removeEventListener('pointercancel', onPointerCancel);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!active()) return;
      if (action === 'left' || action === 'right') keys[action] = pressed;
      else if (action === 'action' && pressed) drop();
      else if (action === 'up' && pressed && shakeFx <= 0) shake();
    }
  };
}
