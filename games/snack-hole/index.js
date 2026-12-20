import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { FONT, rr, createSprites, drawSprite, drawTown, variantCount } from './art.js';

const TAU = Math.PI * 2;

/**
 * 吞噬黑洞 (Snack Hole — 迷你小鎮版)
 * 限時 60 秒！拖曳或用方向鍵操控黑洞吸入點心與建築，連吞加倍、撿磁力旋風瘋狂吸星！
 */
export function createSnackHoleGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 480;
  const DURATION = 60;

  const TIERS = [
    { minR: 12, r: 8, pts: 15, art: 'candy', name: '糖果', grow: 0.72, color: '#f472b6' },
    { minR: 16, r: 11, pts: 30, art: 'donut', name: '甜甜圈', grow: 1.0, color: '#fb923c' },
    { minR: 22, r: 15, pts: 60, art: 'boba', name: '珍奶', grow: 1.4, color: '#facc15' },
    { minR: 30, r: 19, pts: 120, art: 'burger', name: '漢堡', grow: 1.8, color: '#4ade80' },
    { minR: 39, r: 24, pts: 240, art: 'car', name: '汽車', grow: 2.2, color: '#38bdf8' },
    { minR: 50, r: 30, pts: 450, art: 'house', name: '房子', grow: 2.5, color: '#c084fc' },
    { minR: 62, r: 36, pts: 800, art: 'tower', name: '大樓', grow: 2.0, color: '#f43f5e' }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const sprites = createSprites({ ...Object.fromEntries(TIERS.map((t) => [t.art, t.r])), magnet: 14 });
  const backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  {
    const g = backdrop.getContext('2d');
    const k = canvas.width / WIDTH;
    g.setTransform(k, 0, 0, k, 0, 0);
    drawTown(g, WIDTH, HEIGHT);
  }
  const calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  let hole = null;
  let targetPos = null;
  let items = [];
  let swallowing = [];
  let floatTexts = [];
  let particles = [];
  let shockwaves = [];
  let timeLeft = DURATION;
  let score = 0;
  let eatenCount = 0;
  let combo = 0;
  let comboTimer = 0;
  let magnetTimer = 0;
  let unlockedTier = 1;
  let spinAngle = 0;
  let shakeTimer = 0;
  let shakeAmp = 0;
  let lastCountdownSec = 10;
  const input = { up: false, down: false, left: false, right: false };

  function triggerShake(amp = 5, dur = 0.16) {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeTimer = Math.max(shakeTimer, dur);
  }

  function addFloat(text, x, y, color = '#facc15', scale = 1) {
    if (floatTexts.length > 5) floatTexts.shift();
    floatTexts.push({ text, x, y, color, life: 0.85, maxLife: 0.85, scale });
  }

  function spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2 + Math.random() * 2.8,
        color,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55
      });
    }
  }

  function getUnlockedTier(radius) {
    let idx = 0;
    for (let i = 0; i < TIERS.length; i++) {
      if (radius >= TIERS[i].minR) idx = i;
    }
    return idx;
  }

  function spawnItem() {
    // 5% chance to spawn a rare magnet cyclone if none on board
    const hasMagnet = items.some((it) => it.kind === 'magnet');
    if (!hasMagnet && magnetTimer <= 0 && Math.random() < 0.055) {
      items.push({
        kind: 'magnet',
        x: 34 + Math.random() * (WIDTH - 68),
        y: 62 + Math.random() * (HEIGHT - 96),
        minR: 0,
        r: 14,
        pts: 100,
        art: 'magnet',
        variant: 0,
        flip: 1,
        age: 0,
        wobble: 0,
        grow: 0.6,
        color: '#38bdf8',
        pulse: 0
      });
      return;
    }

    const curMax = getUnlockedTier(hole.r);
    const maxTier = Math.min(TIERS.length - 1, curMax + 1);
    // Weight slightly toward edible bigger items so progression feels brisk
    let tierIdx;
    if (Math.random() < 0.55 && curMax > 0) {
      tierIdx = Math.max(0, curMax - (Math.random() < 0.5 ? 0 : 1));
    } else {
      tierIdx = Math.floor(Math.random() * (maxTier + 1));
    }
    const t = TIERS[tierIdx];
    // 沿用原本的隨機範圍；只在與其他物件嚴重重疊時重抽，避免改變得分節奏
    let x = 0;
    let y = 0;
    for (let n = 0; n < 3; n++) {
      x = 26 + Math.random() * (WIDTH - 52);
      y = 54 + Math.random() * (HEIGHT - 82);
      // Avoid spawning directly inside the hole
      if (Math.hypot(x - hole.x, y - hole.y) < hole.r + 28) {
        x = hole.x > WIDTH / 2 ? 40 + Math.random() * 80 : WIDTH - 120 + Math.random() * 80;
      }
      if (!items.some((o) => Math.hypot(x - o.x, y - o.y) < (o.r + t.r) * 0.6)) break;
    }
    items.push({
      kind: 'snack',
      x,
      y,
      ...t,
      variant: Math.floor(Math.random() * variantCount(t.art)),
      flip: t.art === 'car' && Math.random() < 0.5 ? -1 : 1,
      age: 0,
      wobble: 0,
      pulse: Math.random() * Math.PI * 2
    });
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    eatenCount = 0;
    combo = 0;
    comboTimer = 0;
    magnetTimer = 0;
    hole = { x: WIDTH / 2, y: HEIGHT / 2, r: 18, pop: 1 };
    unlockedTier = getUnlockedTier(hole.r);
    targetPos = null;
    items = [];
    swallowing = [];
    floatTexts = [];
    particles = [];
    shockwaves = [];
    spinAngle = 0;
    shakeTimer = 0;
    shakeAmp = 0;
    lastCountdownSec = 10;
    Object.keys(input).forEach((k) => (input[k] = false));
    for (let i = 0; i < 24; i++) spawnItem();
    onScore(0);
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    targetPos = toLocalCoords(e.clientX, e.clientY);
  };

  const onPointerMove = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    if (e.buttons > 0 || e.pointerType === 'touch') {
      targetPos = toLocalCoords(e.clientX, e.clientY);
    }
  };

  // 放開或手勢被系統中斷時停止移動
  const onPointerUp = () => {
    targetPos = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function update(dt) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `吞噬 ${eatenCount} 個目標 · 最終半徑 ${Math.round(hole.r)}`);
      return;
    }

    const secCeil = Math.ceil(timeLeft);
    if (secCeil <= 5 && secCeil < lastCountdownSec) {
      lastCountdownSec = secCeil;
      sfx.blip();
    }

    spinAngle += dt * (magnetTimer > 0 ? 5.5 : 2.6);
    if (hole.pop > 1) hole.pop = Math.max(1, hole.pop - dt * 2.8);
    if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      if (shakeTimer <= 0) shakeAmp = 0;
    }

    const spd = magnetTimer > 0 ? 220 : 192;
    if (input.left) { hole.x -= spd * dt; targetPos = null; }
    if (input.right) { hole.x += spd * dt; targetPos = null; }
    if (input.up) { hole.y -= spd * dt; targetPos = null; }
    if (input.down) { hole.y += spd * dt; targetPos = null; }

    if (targetPos) {
      const dx = targetPos.x - hole.x;
      const dy = targetPos.y - hole.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        const step = Math.min(dist, spd * 1.15 * dt);
        hole.x += (dx / dist) * step;
        hole.y += (dy / dist) * step;
      }
    }

    hole.x = Math.max(hole.r, Math.min(WIDTH - hole.r, hole.x));
    hole.y = Math.max(38 + hole.r, Math.min(HEIGHT - hole.r, hole.y));

    const pullRange = hole.r + (magnetTimer > 0 ? 96 : 26);

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.pulse += dt * 5;
      it.age += dt;
      it.wobble = Math.max(0, it.wobble - dt);
      const dx = hole.x - it.x;
      const dy = hole.y - it.y;
      const dist = Math.hypot(dx, dy);
      const edible = it.kind === 'magnet' || hole.r >= it.minR;

      // 還吞不下的東西被洞碰到時會搖晃
      if (!edible && it.wobble <= 0 && dist < hole.r + it.r * 0.5) it.wobble = 0.45;

      // Gravitational pull for nearby edible items
      if (edible && dist < pullRange && dist > 1) {
        const pullSpd = magnetTimer > 0 ? 230 : 115;
        const factor = 1 - dist / pullRange;
        it.x += (dx / dist) * pullSpd * (0.4 + factor) * dt;
        it.y += (dy / dist) * pullSpd * (0.4 + factor) * dt;
      }

      if (edible && dist < hole.r + it.r * 0.22) {
        // Move into spiral-swallow animation
        swallowing.push({
          x: it.x,
          y: it.y,
          r: it.r,
          art: it.art,
          variant: it.variant,
          flip: it.flip,
          rot: 0,
          spin: (dx >= 0 ? 1 : -1) * (2 + Math.random() * 2.5),
          life: 0.4,
          maxLife: 0.4
        });

        combo++;
        comboTimer = 1.3;
        const mult = combo >= 8 ? 3 : combo >= 4 ? 2 : 1;
        const gained = it.pts * mult;
        score += gained;
        eatenCount++;
        hole.r = Math.min(76, hole.r + it.grow);
        hole.pop = 1.14;
        onScore(score);

        if (it.kind === 'magnet') {
          magnetTimer = 4.5;
          shockwaves.push({ x: hole.x, y: hole.y, r: hole.r, color: '#38bdf8', life: 0.4, maxLife: 0.4 });
          spawnBurst(it.x, it.y, '#38bdf8', 16);
          addFloat('磁力旋風！', hole.x, hole.y - hole.r - 12, '#7fdcff', 1.15);
          sfx.powerup();
        } else {
          spawnBurst(it.x, it.y, it.color || '#a855f7', it.r >= 24 ? 14 : 7);
          if (it.r >= 24) triggerShake(it.r >= 30 ? 6 : 3.5, 0.14);
          addFloat(
            `+${gained}`,
            it.x,
            it.y - 6,
            mult >= 3 ? '#ff9d4d' : mult === 2 ? '#7fdcff' : '#ffe14d',
            mult > 1 ? 1.1 : 1
          );
          if (it.r >= 24) sfx.powerup();
          else sfx.coin();
        }

        // Check tier evolution
        const nextTier = getUnlockedTier(hole.r);
        if (nextTier > unlockedTier) {
          unlockedTier = nextTier;
          shockwaves.push({ x: hole.x, y: hole.y, r: hole.r, color: '#c084fc', life: 0.45, maxLife: 0.45 });
          triggerShake(5, 0.18);
          addFloat(`進化！可以吞${TIERS[nextTier].name}了`, hole.x, hole.y - hole.r - 16, '#ffffff', 1.18);
          sfx.powerup();
        }

        items.splice(i, 1);
      }
    }

    // Update spiral-swallow animations
    for (let i = swallowing.length - 1; i >= 0; i--) {
      const s = swallowing[i];
      s.life -= dt;
      s.x += (hole.x - s.x) * Math.min(1, dt * 11);
      s.y += (hole.y - s.y) * Math.min(1, dt * 11);
      s.rot += dt * s.spin;
      if (s.life <= 0) swallowing.splice(i, 1);
    }

    while (items.length < 23) spawnItem();

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += 170 * dt;
      sw.life -= dt;
      if (sw.life <= 0) shockwaves.splice(i, 1);
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 30 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }
  }

  function drawItem(it) {
    const edible = it.kind === 'magnet' || hole.r >= it.minR;
    const sprite = sprites[it.art][it.variant];
    const grow = Math.min(1, it.age / 0.28);
    const scale = grow < 1 ? 1 - (1 - grow) ** 2 * Math.cos(grow * 5) : 1;
    ctx.save();
    ctx.translate(it.x, it.y);
    if (it.kind === 'magnet') {
      ctx.strokeStyle = 'rgba(20,130,240,0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 2, it.r + 6 + Math.sin(it.pulse) * 3, 0, TAU);
      ctx.stroke();
      if (!calm) ctx.translate(0, Math.sin(it.pulse * 0.7) * 2);
    } else if (edible) {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, it.r * 0.62, it.r * 1.12, it.r * 0.5, 0, 0, TAU);
      ctx.fill();
    }
    if (it.wobble > 0) ctx.rotate(Math.sin(it.wobble * 40) * 0.09 * Math.min(1, it.wobble * 4));
    ctx.scale(scale * it.flip, scale);
    drawSprite(ctx, edible ? sprite.normal : sprite.muted, it.r * 1.08);
    ctx.restore();
  }

  /** 地上的洞：看得到遠側洞壁，深處有旋轉星雲 */
  function drawHole() {
    const { x, y } = hole;
    const r = hole.r * hole.pop;
    const magnet = magnetTimer > 0;

    // 洞口外圍的引力光暈
    const reach = r + (magnet ? 96 : 14);
    const aura = ctx.createRadialGradient(x, y, r * 0.9, x, y, reach);
    aura.addColorStop(0, magnet ? 'rgba(40,150,255,0.6)' : 'rgba(120,50,230,0.55)');
    aura.addColorStop(1, magnet ? 'rgba(40,150,255,0)' : 'rgba(120,50,230,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, reach, 0, TAU);
    ctx.fill();
    if (magnet) {
      ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const u = 1 - ((spinAngle * 0.22 + k / 3) % 1);
        ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(x, y, r + u * 90, spinAngle + k * 2, spinAngle + k * 2 + 4.4);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    const wall = ctx.createLinearGradient(0, y - r, 0, y + r * 0.3);
    wall.addColorStop(0, magnet ? '#55b8ff' : '#a56bff');
    wall.addColorStop(0.4, magnet ? '#1c5fc4' : '#5a2bb5');
    wall.addColorStop(1, '#150a35');
    ctx.fillStyle = wall;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    // 洞壁的層次
    ctx.lineWidth = Math.max(1, r * 0.035);
    for (let k = 1; k < 4; k++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.26 - k * 0.06})`;
      ctx.beginPath();
      ctx.arc(x, y + r * 0.075 * k, r * (1 - k * 0.015), Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
    const deep = ctx.createRadialGradient(x, y + r * 0.3, 0, x, y + r * 0.3, r * 0.98);
    deep.addColorStop(0, '#000000');
    deep.addColorStop(0.72, '#0b0420');
    deep.addColorStop(1, 'rgba(20,8,52,0)');
    ctx.fillStyle = deep;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    // 星雲旋臂與星點
    ctx.translate(x, y + r * 0.22);
    ctx.scale(1, 0.8);
    ctx.rotate(spinAngle);
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = magnet ? 'rgba(110,210,255,0.5)' : ['rgba(190,120,255,0.5)', 'rgba(255,110,200,0.4)', 'rgba(110,150,255,0.42)'][k];
      ctx.lineWidth = r * 0.085;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = (k * TAU) / 3 + i * 0.17;
        const d = r * (0.74 - i * 0.045);
        if (i) ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        else ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const d = r * (0.16 + ((i * 37) % 60) / 100);
      ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, r * 0.032 + 0.5, r * 0.032 + 0.5);
    }
    ctx.restore();
  }

  /** 正在掉落的物件：洞口前緣會遮住它，看起來是真的掉進去 */
  function drawFalling() {
    if (!swallowing.length) return;
    const r = hole.r * hole.pop;
    ctx.save();
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, r, 0, Math.PI);
    ctx.lineTo(hole.x - r, -50);
    ctx.lineTo(hole.x + r, -50);
    ctx.closePath();
    ctx.clip();
    for (const s of swallowing) {
      const u = 1 - s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y + u * u * (r * 0.75 + s.r));
      ctx.rotate(s.rot);
      const k = 1 - u * 0.45;
      ctx.scale(k * s.flip, k);
      ctx.globalAlpha = Math.min(1, (1 - u) * 2.5);
      drawSprite(ctx, sprites[s.art][s.variant].normal, s.r * 1.08);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawRim() {
    const r = hole.r * hole.pop;
    const magnet = magnetTimer > 0;
    ctx.lineCap = 'round';
    ctx.strokeStyle = magnet ? '#c9efff' : '#e3ccff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.4;
    for (let k = 0; k < 3; k++) {
      const a = spinAngle * 0.8 + (k * TAU) / 3;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, r, a, a + 0.6);
      ctx.stroke();
    }
    if (magnet) {
      // 磁力剩餘時間
      ctx.strokeStyle = '#ffe94d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, r + 7, -Math.PI / 2, -Math.PI / 2 + TAU * (magnetTimer / 4.5));
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  function drawPill(x, y, w, h) {
    ctx.fillStyle = 'rgba(38,24,82,0.88)';
    rr(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function drawHud() {
    ctx.textBaseline = 'middle';
    const urgent = timeLeft <= 10;
    drawPill(8, 7, 74, 27);
    ctx.strokeStyle = urgent ? '#ff6b81' : '#ffe14d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(23, 20.5, 6.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.001, timeLeft / DURATION));
    ctx.stroke();
    ctx.fillStyle = urgent ? '#ff9aaa' : '#ffffff';
    ctx.font = `900 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.ceil(timeLeft)} 秒`, 35, 21.5);

    // 下一個可以吞的東西與成長進度
    const next = TIERS[unlockedTier + 1];
    drawPill(WIDTH - 136, 7, 128, 27);
    ctx.save();
    ctx.translate(WIDTH - 120, 22);
    drawSprite(ctx, sprites[(next || TIERS[unlockedTier]).art][0].normal, 8);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 10px ${FONT}`;
    ctx.fillText(next ? `下一級：${next.name}` : '全部都能吞', WIDTH - 104, 15.5);
    const from = TIERS[unlockedTier].minR;
    const ratio = next ? Math.max(0, Math.min(1, (hole.r - from) / (next.minR - from))) : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    rr(ctx, WIDTH - 104, 23, 84, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = next ? '#c58bff' : '#ffe14d';
    rr(ctx, WIDTH - 104, 23, Math.max(5, 84 * ratio), 5, 2.5);
    ctx.fill();

    if (combo >= 4) {
      const hot = combo >= 8;
      ctx.fillStyle = hot ? '#ff6a2b' : '#1f8fff';
      rr(ctx, 88, 7, 130, 27, 13.5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = `900 13px ${FONT}`;
      ctx.fillText(`連吞 ${combo} · 得分 ${hot ? 3 : 2} 倍`, 153, 21);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(102, 30, 102 * Math.max(0, comboTimer / 1.3), 2);
    }

    if (urgent) {
      const pulse = calm ? 0.35 : 0.3 + Math.sin(timeLeft * 8) * 0.14;
      ctx.strokeStyle = `rgba(255,50,90,${pulse})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, WIDTH, HEIGHT);
    }
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0 && !calm) {
      ctx.translate((Math.random() - 0.5) * shakeAmp * 2, (Math.random() - 0.5) * shakeAmp * 2);
    }
    ctx.drawImage(backdrop, 0, 0, WIDTH, HEIGHT);

    for (const sw of shockwaves) {
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    drawHole();
    drawRim();
    drawFalling();
    for (const it of [...items].sort((a, b) => a.y - b.y)) drawItem(it);

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const ft of floatTexts) {
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
      ctx.font = `900 ${Math.round(14 * ft.scale)}px ${FONT}`;
      // 貼近邊緣時往內移，避免文字被切掉
      const half = ctx.measureText?.(ft.text)?.width / 2 + 4 || 30;
      const x = Math.max(half, Math.min(WIDTH - half, ft.x));
      const y = Math.max(46, ft.y);
      ctx.strokeStyle = '#2a1857';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, x, y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, x, y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    drawHud();
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      Object.keys(input).forEach((k) => (input[k] = false));
      targetPos = null;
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
      if (action in input) input[action] = pressed;
    }
  };
}
