import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { WORLD, FONT, createScene, createBallSprites, drawLed } from './scene.js';

/**
 * 夜市投籃機 (Arcade Hoops — 立體機台版)
 * 真實三維投球物理：四顆球輪流投、撞框撞板、沿球道滾回；達成目標分數可加時。
 */
export function createArcadeHoopsGame(context) {
  const { container, onScore, onGameOver } = context;

  // 高度固定、寬度隨畫面調整：手機只看到機台，電腦會露出兩側電玩間
  const HEIGHT = 600;
  const aspect = (container.clientWidth || 0) / (container.clientHeight || 1) || 0;
  const WIDTH = Math.round(Math.max(350, Math.min(1000, HEIGHT * aspect)));

  const DURATION = 45;
  const TARGETS = [200, 500, 900]; // 每達成一個目標加時
  const BONUS_TIME = 8;
  const BALLS = 4;
  const G = 9;
  const APEX = 2.42; // 標準投球的最高點
  const STEP = 1 / 240;
  const REST_Z = 0.2;
  const { halfW, wallZ, rimY, rimZ, rimR, ballR } = WORLD;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const { project, unprojectX, drawStatic, drawBulbs, roundRect } = createScene(WIDTH, HEIGHT);
  const sprites = createBallSprites();
  const backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  {
    const g = backdrop.getContext('2d');
    const k = canvas.width / WIDTH;
    g.setTransform(k, 0, 0, k, 0, 0);
    drawStatic(g);
  }
  const calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  let timeLeft = DURATION;
  let elapsed = 0;
  let clock = 0;
  let score = 0;
  let stage = 0;
  let streak = 0;
  let madeShots = 0;
  let swishCount = 0;
  let hoopX = 0;
  let hoopDir = 1;
  let netKick = 0;
  let netVel = 0;
  let rimFlash = 0;
  let shake = 0;
  let lastBeep = 6;
  let balls = [];
  let particles = [];
  let floats = [];
  let drag = null;

  function resetGame() {
    timeLeft = DURATION;
    elapsed = 0;
    score = 0;
    stage = 0;
    streak = 0;
    madeShots = 0;
    swishCount = 0;
    hoopX = 0;
    hoopDir = 1;
    netKick = 0;
    netVel = 0;
    rimFlash = 0;
    shake = 0;
    lastBeep = 6;
    particles = [];
    floats = [];
    drag = null;
    balls = Array.from({ length: BALLS }, (_, i) => ({
      x: (i - (BALLS - 1) / 2) * 0.42,
      y: ballR,
      z: REST_Z,
      vx: 0,
      vy: 0,
      vz: 0,
      angle: i * 1.3,
      spin: 0,
      thrown: false, // 已投出、尚未判定進或不進
      scored: false,
      hitRim: false,
      trail: []
    }));
    onScore(0);
  }

  const isReady = (b) => !b.thrown && b.y < ballR + 0.03 && b.z < 0.62 && Math.abs(b.vz) < 1.3 && Math.abs(b.vy) < 0.5;

  function pickBall(sx = WIDTH / 2, sy = HEIGHT) {
    let best = null;
    let bestD = Infinity;
    for (const b of balls) {
      if (!isReady(b)) continue;
      const p = project(b.x, b.y, b.z);
      const d = Math.hypot(p.x - sx, (p.y - sy) * 0.5);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  // ==================== 投球 ====================
  /** 讓球落在籃框中心 (tx, rimY, rimZ) 的初速；power 為力道偏差（0 = 剛好） */
  function velocityTo(b, tx, power = 0) {
    const vy = Math.sqrt(2 * G * (APEX - b.y));
    const t = vy / G + Math.sqrt((2 * (APEX - rimY)) / G);
    const k = 1 + power;
    return { vx: (tx - b.x) / t, vy: vy * (1 + power * 0.5), vz: ((rimZ - b.z) / t) * k };
  }

  function launch(b, v) {
    Object.assign(b, v, { thrown: true, scored: false, hitRim: false, trail: [] });
    b.spin = v.vx >= 0 ? 7 : -7;
    sfx.jump();
  }

  /** 滑動手勢 → 初速：方向決定落點，長度決定力道（中間一大段都算剛好） */
  function swipeVelocity(b, dx, dy) {
    const from = project(b.x, b.y, b.z);
    const rim = project(hoopX, rimY, rimZ);
    const aimed = unprojectX(from.x + (dx / -dy) * (from.y - rim.y));
    const limited = Math.max(-1.1, Math.min(1.1, aimed));
    const tx = hoopX + (limited - hoopX) * 0.6; // 瞄準輔助，手指角度稍偏也能進
    const len = Math.hypot(dx, dy);
    const power = len < 55 ? ((len - 55) / 55) * 0.3 : len > 380 ? Math.min(0.2, ((len - 380) / 150) * 0.2) : 0;
    return velocityTo(b, tx, power);
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    drag = { id: e.pointerId, start: p, curr: p, ball: pickBall(p.x, p.y) };
  };

  const onPointerMove = (e) => {
    if (drag && e.pointerId === drag.id) drag.curr = toLocalCoords(e.clientX, e.clientY);
  };

  const onPointerUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { start, ball: held } = drag;
    drag = null;
    if (!loop.isRunning() || loop.isPaused()) return;
    const end = toLocalCoords(e.clientX, e.clientY);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const b = held && isReady(held) ? held : pickBall(start.x, start.y);
    if (!b) return;
    if (dy < -20) {
      launch(b, swipeVelocity(b, dx, dy));
    } else if (Math.hypot(dx, dy) < 16) {
      // 點擊：點上半部朝該位置投；點球則直接朝籃框投
      const tx = end.y < 320 ? hoopX + (unprojectX(end.x) - hoopX) * 0.8 : hoopX;
      launch(b, velocityTo(b, tx + (Math.random() - 0.5) * 0.36));
    }
  };

  const onPointerCancel = (e) => {
    if (!e || (drag && e.pointerId === drag.id)) drag = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);

  // ==================== 特效 ====================
  /** 得分字放在球網下方，避免擋住倒數；連續進球時只留最新一則 */
  function addFloat(text, color, size) {
    const p = project(hoopX, rimY - 0.82, rimZ);
    floats = floats.filter((f) => !f.points);
    floats.push({ text, x: p.x, y: p.y, color, size, life: 1, points: true });
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 170;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, size: 2 + Math.random() * 3, color, life: 0.35 + Math.random() * 0.35 });
    }
  }

  // ==================== 物理 ====================
  function onScored(b) {
    b.scored = true;
    b.thrown = false;
    madeShots++;
    streak++;
    const swish = !b.hitRim;
    if (swish) swishCount++;
    const fire = streak >= 3;
    let pts = timeLeft <= 10 ? 20 : 10;
    if (swish) pts *= 1.5;
    if (fire) pts *= 2;
    score += pts;
    onScore(score);

    netVel = 9;
    rimFlash = 1;
    if (!calm) shake = fire ? 4 : 2;
    const color = fire ? '#ffab2e' : swish ? '#5cf2a6' : '#ffe14d';
    const p = project(hoopX, rimY - 0.1, rimZ);
    burst(p.x, p.y, color, fire ? 20 : 12);
    addFloat(`${fire ? `連進 ${streak} 球 ` : swish ? '空心 ' : ''}+${pts}`, color, fire ? 20 : 17);

    if (stage < TARGETS.length && score >= TARGETS[stage]) {
      stage++;
      timeLeft += BONUS_TIME;
      lastBeep = 6;
      floats.push({ text: `達標！加時 ${BONUS_TIME} 秒`, x: WIDTH / 2, y: 330, color: '#ffffff', size: 24, life: 1.5 });
      sfx.win();
    } else if (fire || swish) sfx.powerup();
    else sfx.coin();
  }

  function stepBall(b, dt) {
    const prevY = b.y;
    const grounded = b.y <= ballR + 0.002 && Math.abs(b.vy) < 0.35;
    if (grounded) {
      b.y = ballR;
      b.vy = 0;
      if (b.z > REST_Z) b.vz -= 2.6 * dt; // 球道微傾，球會滾回前緣
      b.vx *= 1 - 1.1 * dt;
    } else {
      b.vy -= G * dt;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    if (b.y < ballR) {
      b.y = ballR;
      if (b.vy < -0.6) sfxSoft();
      b.vy = b.vy < -0.6 ? -b.vy * 0.5 : 0;
      if (b.thrown) {
        b.thrown = false;
        streak = 0;
      }
      b.scored = false;
    }
    if (Math.abs(b.x) > halfW - ballR) {
      b.x = Math.sign(b.x) * (halfW - ballR);
      b.vx *= -0.55;
    }
    if (b.z > wallZ - ballR) {
      b.z = wallZ - ballR;
      if (b.vz > 0.8) {
        b.hitRim = true;
        sfx.blip();
      }
      b.vz = -Math.abs(b.vz) * 0.5;
    }
    if (b.z < REST_Z && b.vz <= 0) {
      b.z = REST_Z;
      b.vz = b.vz < -0.5 ? -b.vz * 0.28 : 0;
    }

    if (b.scored) {
      // 穿過球網：被網子減速並帶回中央
      if (b.y > rimY - 0.5) {
        b.x += (hoopX - b.x) * 7 * dt;
        b.z += (rimZ - b.z) * 7 * dt;
        b.vx *= 1 - 9 * dt;
        b.vz *= 1 - 9 * dt;
        b.vy = Math.max(b.vy, -2.6);
      }
      return;
    }

    // 籃框（水平圓環）碰撞
    const dx = b.x - hoopX;
    const dz = b.z - rimZ;
    const flat = Math.hypot(dx, dz) || 0.001;
    const nx = dx - (dx / flat) * rimR;
    const nz = dz - (dz / flat) * rimR;
    const ny = b.y - rimY;
    const dist = Math.hypot(nx, ny, nz);
    const reach = ballR + 0.015;
    if (dist < reach && dist > 0.0001) {
      const ux = nx / dist;
      const uy = ny / dist;
      const uz = nz / dist;
      b.x += ux * (reach - dist);
      b.y += uy * (reach - dist);
      b.z += uz * (reach - dist);
      const into = b.vx * ux + b.vy * uy + b.vz * uz;
      if (into < 0) {
        b.vx -= 1.5 * into * ux;
        b.vy -= 1.5 * into * uy;
        b.vz -= 1.5 * into * uz;
        b.spin *= -0.8;
        if (into < -0.8) {
          b.hitRim = true;
          rimFlash = Math.max(rimFlash, 0.4);
          sfx.hit();
        }
      }
    }

    if (b.thrown && b.vy < 0 && prevY >= rimY && b.y < rimY && flat < rimR - 0.04) onScored(b);
  }

  let lastThud = 0;
  function sfxSoft() {
    if (clock - lastThud < 0.12) return;
    lastThud = clock;
    sfx.tick?.();
  }

  function separateBalls() {
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        const dx = b.x - a.x || 0.001;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dy, dz);
        const min = ballR * 2;
        if (d >= min) continue;
        // 只有地面上的球互推；飛行中的球不會被剛投出的球干擾
        if (a.y > 0.5 || b.y > 0.5 || a.thrown || b.thrown) continue;
        const push = (min - d) / 2;
        const ux = dx / d;
        const uz = dz / d;
        a.x -= ux * push;
        b.x += ux * push;
        a.z = Math.max(REST_Z, a.z - uz * push);
        b.z = Math.max(REST_Z, b.z + uz * push);
        const rel = (b.vx - a.vx) * ux + (b.vz - a.vz) * uz;
        if (rel < 0) {
          a.vx += rel * ux * 0.7;
          a.vz += rel * uz * 0.7;
          b.vx -= rel * ux * 0.7;
          b.vz -= rel * uz * 0.7;
        }
      }
    }
  }

  let remainder = 0;
  function update(dt) {
    clock += dt;
    elapsed += dt;
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `共投進 ${madeShots} 球 · 空心 ${swishCount} 球`);
      return;
    }
    const sec = Math.ceil(timeLeft);
    if (sec <= 5 && sec < lastBeep) {
      lastBeep = sec;
      sfx.blip();
    }

    // 15 秒後籃框開始移動，30 秒後加快
    if (elapsed > 15) {
      hoopX += hoopDir * (elapsed > 30 ? 0.62 : 0.36) * dt;
      if (Math.abs(hoopX) > 0.42) {
        hoopX = Math.sign(hoopX) * 0.42;
        hoopDir = -Math.sign(hoopX);
      }
    }

    remainder += dt;
    while (remainder >= STEP) {
      remainder -= STEP;
      for (const b of balls) stepBall(b, STEP);
      separateBalls();
    }
    for (const b of balls) {
      const p = project(b.x, b.y, b.z);
      b.angle += (b.thrown ? b.spin : b.vx * 5 + b.vz * 2) * dt;
      if (b.thrown) b.trail.push({ x: p.x, y: p.y, r: ballR * p.s });
      else b.trail.shift();
      if (b.trail.length > 9) b.trail.shift();
      if (b.thrown && streak >= 3 && Math.random() < 0.7) {
        particles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 50, vy: -50, size: 4, color: Math.random() < 0.5 ? '#ff7a1a' : '#ffd23f', life: 0.3 });
      }
    }

    netVel += (-netKick * 130 - netVel * 8) * dt;
    netKick += netVel * dt;
    rimFlash = Math.max(0, rimFlash - dt * 3);
    shake = Math.max(0, shake - dt * 22);
    for (const p of particles) {
      p.vy += 300 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const f of floats) {
      f.y -= 30 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
  }

  // ==================== 繪製 ====================
  function drawBall(b) {
    const p = project(b.x, b.y, b.z);
    const r = ballR * p.s;
    const held = drag?.ball === b && isReady(b);
    const fire = b.thrown && streak >= 3;
    b.trail.forEach((t, i) => {
      ctx.fillStyle = fire ? `rgba(255,140,30,${i * 0.045})` : `rgba(255,190,120,${i * 0.022})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * (0.4 + i * 0.06), 0, Math.PI * 2);
      ctx.fill();
    });
    const y = held ? p.y - 8 : p.y;
    ctx.save();
    ctx.translate(p.x, y);
    ctx.rotate(b.angle);
    ctx.drawImage(fire ? sprites.fire : sprites.normal, -r, -r, r * 2, r * 2);
    ctx.restore();
    ctx.drawImage(sprites.shade, p.x - r, y - r, r * 2, r * 2);
    if (held) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, y, r + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawShadow(b) {
    const p = project(b.x, 0, b.z);
    const fade = Math.max(0.08, 0.42 - b.y * 0.16);
    ctx.fillStyle = `rgba(30,5,40,${fade})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, ballR * p.s * 0.95, ballR * p.s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBoard() {
    const tl = project(hoopX - 0.4, 2.44, wallZ);
    const br = project(hoopX + 0.4, 1.63, wallZ);
    const w = br.x - tl.x;
    const h = br.y - tl.y;
    ctx.fillStyle = 'rgba(10,5,50,0.45)';
    roundRect(ctx, tl.x + 5, tl.y + 6, w, h, 6);
    ctx.fill();
    ctx.fillStyle = streak >= 3 ? '#ff8a1a' : '#3a3560';
    roundRect(ctx, tl.x - 2, tl.y - 2, w + 4, h + 4, 7);
    ctx.fill();
    ctx.fillStyle = '#0b0912';
    roundRect(ctx, tl.x + 1, tl.y + 1, w - 2, h - 2, 5);
    ctx.fill();
    const urgent = timeLeft <= 10;
    const led = urgent && Math.sin(clock * 12) > 0.3 ? '#ffd23f' : '#ff2b2b';
    drawLed(ctx, Math.ceil(timeLeft), tl.x + w / 2, tl.y + h * 0.46, h * 0.56, led);
    if (urgent) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = `bold 9px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('得分兩倍', tl.x + w / 2, tl.y + h - 5);
    }
    // 籃框支架
    const a = project(hoopX, rimY, wallZ);
    const c = project(hoopX, rimY, rimZ + rimR);
    ctx.fillStyle = '#ff9a6a';
    ctx.fillRect(a.x - 8, Math.min(a.y, c.y) - 6, 16, Math.abs(c.y - a.y) + 9);

    for (const [value, x] of [[TARGETS[stage] ?? TARGETS[TARGETS.length - 1], -0.62], [score, 0.62]]) {
      const p = project(x, 2.83, 2.1);
      drawLed(ctx, value, p.x, p.y + 21, 12, '#ff3a3a', 4);
    }
  }

  const rimPoint = (a, r, y) => project(hoopX + Math.cos(a) * r, y, rimZ + Math.sin(a) * r);

  /** back=true 畫遠側半圈，否則畫近側；球會夾在兩者中間 */
  function drawHoop(back) {
    const from = back ? 0 : Math.PI;
    const sag = netKick * 0.5;
    const rows = [[1, 0], [0.84, 0.13], [0.7, 0.26], [0.6, 0.38 + sag * 0.2], [0.58, 0.5 + sag * 0.3]];
    const N = 8;
    ctx.strokeStyle = back ? 'rgba(200,205,240,0.55)' : 'rgba(255,255,255,0.95)';
    ctx.lineWidth = back ? 1 : 1.5;
    ctx.beginPath();
    for (let r = 0; r < rows.length - 1; r++) {
      const [r0, y0] = rows[r];
      const [r1, y1] = rows[r + 1];
      for (let i = 0; i < N; i++) {
        const a0 = from + (Math.PI * (i + (r % 2) * 0.5)) / N;
        for (const d of [-0.5, 0.5]) {
          const a1 = a0 + (Math.PI * d) / N;
          const p = rimPoint(a0, rimR * r0, rimY - y0);
          const q = rimPoint(a1, rimR * r1, rimY - y1);
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
        }
      }
    }
    ctx.stroke();
    const arc = (dy) => {
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const p = rimPoint(from + (Math.PI * i) / 20, rimR, rimY);
        if (i) ctx.lineTo(p.x, p.y + dy);
        else ctx.moveTo(p.x, p.y + dy);
      }
      ctx.stroke();
    };
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = rimFlash > 0.5 ? '#fff0a0' : streak >= 3 ? '#ffab2e' : back ? '#c9461c' : '#ff6a2b';
    arc(0);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,225,190,0.8)';
    arc(-1.4);
    ctx.lineCap = 'butt';
  }

  function drawAim() {
    if (!drag) return;
    const dx = drag.curr.x - drag.start.x;
    const dy = drag.curr.y - drag.start.y;
    const b = drag.ball && isReady(drag.ball) ? drag.ball : pickBall(drag.start.x, drag.start.y);
    if (!b || dy > -20) return;
    const v = swipeVelocity(b, dx, dy);
    for (let i = 1; i <= 14; i++) {
      const t = i * 0.062;
      const p = project(b.x + v.vx * t, b.y + v.vy * t - 0.5 * G * t * t, b.z + v.vz * t);
      ctx.fillStyle = `rgba(255,240,130,${0.95 - i * 0.045})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s * 0.024, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    ctx.drawImage(backdrop, 0, 0, WIDTH, HEIGHT);
    drawBulbs(ctx, calm ? 0 : clock, streak >= 3);
    drawBoard();

    for (const b of balls) drawShadow(b);
    const sorted = [...balls].sort((a, b) => b.z - a.z || a.y - b.y);
    // 籃框高度以下且在框後方或網中的球，要畫在近側球網之後
    const inside = (b) => b.y < rimY && b.y > rimY - 0.62 && b.z > rimZ - rimR;
    const behind = (b) => b.y <= rimY - 0.62 && b.z > rimZ - rimR;
    sorted.filter(behind).forEach(drawBall);
    drawHoop(true);
    sorted.filter(inside).forEach(drawBall);
    drawHoop(false);
    sorted.filter((b) => !inside(b) && !behind(b)).forEach(drawBall);
    drawAim();

    for (const p of particles) {
      ctx.globalAlpha = Math.min(1, p.life * 3);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = `900 ${f.size}px ${FONT}`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#1a0f3d';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    if (elapsed < 5 && madeShots === 0) {
      ctx.fillStyle = 'rgba(20,10,50,0.8)';
      roundRect(ctx, WIDTH / 2 - 112, 430, 224, 34, 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillText('按住球，往籃框方向滑出去', WIDTH / 2, 452);
    }
    ctx.restore();
  }

  const loop = createGameLoop({ update, render });
  let lastKeyShot = -1;

  return {
    start() {
      resetGame();
      lastKeyShot = -1;
      loop.start();
    },
    pause() {
      onPointerCancel();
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
      window.removeEventListener('pointercancel', onPointerCancel);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!pressed || !loop.isRunning() || loop.isPaused()) return;
      if (action !== 'action' && action !== 'up') return;
      if (clock - lastKeyShot < 0.25) return;
      const b = pickBall();
      if (!b) return;
      lastKeyShot = clock;
      // 對準籃框目前的位置並帶誤差；籃框移動時要自己抓提前量
      launch(b, velocityTo(b, hoopX + (Math.random() - 0.5) * 0.5));
    }
  };
}
