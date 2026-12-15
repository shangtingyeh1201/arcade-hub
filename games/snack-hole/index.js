import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 吞噬黑洞 (Snack Hole — 爽快升級版)
 * 限時 60 秒！拖曳或用方向鍵操控黑洞吸入點心與建築，連吞加倍、撿磁力旋風瘋狂吸星！
 */
export function createSnackHoleGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 480;
  const DURATION = 60;

  const TIERS = [
    { minR: 12, r: 8, pts: 15, emoji: '🍬', grow: 0.72, color: '#f472b6' },
    { minR: 16, r: 11, pts: 30, emoji: '🍩', grow: 1.0, color: '#fb923c' },
    { minR: 22, r: 15, pts: 60, emoji: '🧋', grow: 1.4, color: '#facc15' },
    { minR: 30, r: 19, pts: 120, emoji: '🍔', grow: 1.8, color: '#4ade80' },
    { minR: 39, r: 24, pts: 240, emoji: '🚗', grow: 2.2, color: '#38bdf8' },
    { minR: 50, r: 30, pts: 450, emoji: '🏠', grow: 2.5, color: '#c084fc' },
    { minR: 62, r: 36, pts: 800, emoji: '🏢', grow: 2.0, color: '#f43f5e' }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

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
        emoji: '⚡',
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
    let x = 26 + Math.random() * (WIDTH - 52);
    let y = 54 + Math.random() * (HEIGHT - 82);
    // Avoid spawning directly inside the hole
    if (Math.hypot(x - hole.x, y - hole.y) < hole.r + 28) {
      x = hole.x > WIDTH / 2 ? 40 + Math.random() * 80 : WIDTH - 120 + Math.random() * 80;
    }
    items.push({
      kind: 'snack',
      x,
      y,
      ...t,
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

  const onPointerUp = () => {
    targetPos = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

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
      const dx = hole.x - it.x;
      const dy = hole.y - it.y;
      const dist = Math.hypot(dx, dy);
      const edible = it.kind === 'magnet' || hole.r >= it.minR;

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
          emoji: it.emoji,
          rot: 0,
          scale: 1,
          life: 0.22,
          maxLife: 0.22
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
          addFloat('⚡ 磁力旋風!', hole.x, hole.y - hole.r - 12, '#38bdf8', 1.15);
          sfx.powerup();
        } else {
          spawnBurst(it.x, it.y, it.color || '#a855f7', it.r >= 24 ? 14 : 7);
          if (it.r >= 24) triggerShake(it.r >= 30 ? 6 : 3.5, 0.14);
          addFloat(
            mult > 1 ? `+${gained} (${mult}X)` : `+${gained}`,
            it.x,
            it.y - 6,
            mult >= 3 ? '#fb923c' : mult === 2 ? '#38bdf8' : '#facc15',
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
          addFloat(`⬆ 進化! 可吞 ${TIERS[nextTier].emoji}`, hole.x, hole.y - hole.r - 16, '#c084fc', 1.18);
          sfx.powerup();
        }

        items.splice(i, 1);
      }
    }

    // Update spiral-swallow animations
    for (let i = swallowing.length - 1; i >= 0; i--) {
      const s = swallowing[i];
      s.life -= dt;
      const ratio = Math.max(0, s.life / s.maxLife);
      s.x += (hole.x - s.x) * Math.min(1, dt * 16);
      s.y += (hole.y - s.y) * Math.min(1, dt * 16);
      s.rot += dt * 18;
      s.scale = ratio;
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

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * shakeAmp * 2, (Math.random() - 0.5) * shakeAmp * 2);
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle map grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 30; x < WIDTH; x += 30) {
      ctx.beginPath(); ctx.moveTo(x, 36); ctx.lineTo(x, HEIGHT); ctx.stroke();
    }
    for (let y = 66; y < HEIGHT; y += 30) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WIDTH, y); ctx.stroke();
    }

    // Magnet field aura
    if (magnetTimer > 0) {
      const magR = hole.r + 96;
      const magGrad = ctx.createRadialGradient(hole.x, hole.y, hole.r, hole.x, hole.y, magR);
      magGrad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
      magGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = magGrad;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, magR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shockwaves
    for (const sw of shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Black hole with swirling accretion disk
    const renderR = hole.r * hole.pop;
    const grad = ctx.createRadialGradient(hole.x, hole.y, renderR * 0.52, hole.x, hole.y, renderR + 6);
    grad.addColorStop(0, '#000000');
    grad.addColorStop(0.78, '#090d16');
    grad.addColorStop(0.94, magnetTimer > 0 ? '#38bdf8' : '#a855f7');
    grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, renderR + 6, 0, Math.PI * 2);
    ctx.fill();

    // Rotating vortex arcs
    ctx.save();
    ctx.translate(hole.x, hole.y);
    ctx.rotate(spinAngle);
    ctx.strokeStyle = magnetTimer > 0 ? 'rgba(56, 189, 248, 0.85)' : 'rgba(192, 132, 252, 0.78)';
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 3; k++) {
      const start = (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, renderR + 1, start, start + 1.05);
      ctx.stroke();
    }
    ctx.restore();

    // Swallowing spiral items
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const s of swallowing) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.scale(s.scale, s.scale);
      ctx.globalAlpha = s.scale;
      ctx.font = `${Math.round(s.r * 1.9)}px sans-serif`;
      ctx.fillText(s.emoji, 0, 0);
      ctx.restore();
    }

    // Board items
    for (const it of items) {
      const edible = it.kind === 'magnet' || hole.r >= it.minR;
      ctx.save();
      if (it.kind === 'magnet') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.arc(it.x, it.y, 18 + Math.sin(it.pulse) * 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (edible) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.r + 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = edible ? 1 : 0.36;
      ctx.font = `${Math.round(it.r * 1.9)}px sans-serif`;
      ctx.fillText(it.emoji, it.x, it.y);
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score popups
    for (const ft of floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `bold ${Math.round(13 * ft.scale)}px sans-serif`;
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Top HUD
    ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
    ctx.fillRect(0, 0, WIDTH, 36);
    ctx.fillStyle = timeLeft <= 10 ? '#f43f5e' : '#facc15';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`⏱ ${Math.ceil(timeLeft)}s`, 12, 11);

    if (combo >= 4) {
      ctx.textAlign = 'center';
      ctx.fillStyle = combo >= 8 ? '#fb923c' : '#38bdf8';
      ctx.fillText(`🔥 連吞 x${combo}`, WIDTH / 2, 11);
    }

    ctx.fillStyle = magnetTimer > 0 ? '#38bdf8' : '#c084fc';
    ctx.textAlign = 'right';
    ctx.fillText(
      magnetTimer > 0 ? `⚡ 磁力 ${magnetTimer.toFixed(1)}s` : `黑洞 ${Math.round(hole.r)} · ${TIERS[unlockedTier].emoji}`,
      WIDTH - 12,
      11
    );

    if (magnetTimer > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(0, 36, WIDTH, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, 36, WIDTH * (magnetTimer / 4.5), 4);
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
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (action in input) input[action] = pressed;
    }
  };
}
