import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 疊疊漢堡塔 (Burger Stack — 爽快升級版)
 * 點擊或按空白鍵精準放下漢堡食材！完美對齊觸發 PERFECT 連擊光波，連 5 次自動加寬！
 */
export function createBurgerStackGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const LAYER_H = 24;
  const MAX_WIDTH = 160;

  const LAYERS = [
    { name: '牛肉排', type: 'patty', fill: '#7c2d12', hi: '#b45309' },
    { name: '起司片', type: 'cheese', fill: '#facc15', hi: '#fef08a' },
    { name: '生菜', type: 'lettuce', fill: '#22c55e', hi: '#86efac' },
    { name: '番茄', type: 'tomato', fill: '#ef4444', hi: '#fca5a5' },
    { name: '培根', type: 'bacon', fill: '#be123c', hi: '#fda4af' },
    { name: '洋蔥圈', type: 'onion', fill: '#e2e8f0', hi: '#ffffff' }
  ];

  const STARS = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 53 + 17) % WIDTH,
    y: (i * 97 + 40) % 420,
    r: (i % 3 === 0 ? 1.8 : 1.1),
    phase: i * 0.7
  }));

  const { canvas, ctx } = createRetroCanvas(container, WIDTH, HEIGHT);

  let stack = [];
  let moving = null;
  let camY = 0;
  let score = 0;
  let perfectStreak = 0;
  let bestStreak = 0;
  let fallingPieces = [];
  let floatTexts = [];
  let particles = [];
  let shockwaves = [];
  let shakeTimer = 0;
  let shakeAmp = 0;
  let skyTime = 0;
  let dropGuard = 0; // 放料後的短暫間隔，避免手機誤觸雙擊直接失敗

  function triggerShake(amp = 4, dur = 0.14) {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeTimer = Math.max(shakeTimer, dur);
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        size: 2.2 + Math.random() * 3,
        color,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65
      });
    }
  }

  function spawnNextLayer() {
    const top = stack[stack.length - 1];
    const kind = LAYERS[(stack.length - 1) % LAYERS.length];
    const dir = stack.length % 2 === 0 ? 1 : -1;
    const spd = Math.min(350, 142 + stack.length * 8.5);
    moving = {
      x: dir > 0 ? 14 : WIDTH - top.w - 14,
      y: top.y - LAYER_H,
      w: top.w,
      dir,
      speed: spd,
      type: kind.type,
      fill: kind.fill,
      hi: kind.hi,
      name: kind.name,
      squash: 0
    };
  }

  function resetGame() {
    score = 0;
    perfectStreak = 0;
    bestStreak = 0;
    camY = 0;
    fallingPieces = [];
    floatTexts = [];
    particles = [];
    shockwaves = [];
    shakeTimer = 0;
    shakeAmp = 0;
    skyTime = 0;
    dropGuard = 0;
    stack = [
      {
        x: WIDTH / 2 - MAX_WIDTH / 2,
        y: HEIGHT - 54,
        w: MAX_WIDTH,
        type: 'bun',
        fill: '#d97706',
        hi: '#fbbf24',
        name: '底層麵包',
        squash: 0
      }
    ];
    spawnNextLayer();
    onScore(0);
  }

  function addFloat(text, x, y, color = '#facc15', scale = 1) {
    floatTexts.push({ text, x, y, color, life: 0.95, maxLife: 0.95, scale });
  }

  function dropLayer() {
    if (!moving || dropGuard > 0 || !loop.isRunning() || loop.isPaused()) return;
    dropGuard = 0.18;
    const top = stack[stack.length - 1];
    const left = Math.max(moving.x, top.x);
    const right = Math.min(moving.x + moving.w, top.x + top.w);
    const overlap = right - left;

    if (overlap <= 4) {
      fallingPieces.push({
        x: moving.x + moving.w / 2,
        y: moving.y + LAYER_H / 2,
        w: moving.w,
        vx: moving.dir * 55,
        vy: 60,
        rot: 0,
        vrot: moving.dir * 4.5,
        fill: moving.fill
      });
      moving = null;
      triggerShake(8, 0.25);
      sfx.hurt();
      loop.stop();
      render();
      onGameOver(score, `共疊出 ${stack.length - 1} 層 · 最高連擊 x${bestStreak}`);
      return;
    }

    const diff = Math.abs(moving.x - top.x);
    if (diff <= 7) {
      perfectStreak++;
      if (perfectStreak > bestStreak) bestStreak = perfectStreak;

      // Every 5 consecutive PERFECTs widens the burger back!
      let nextW = top.w;
      let nextX = top.x;
      let widened = false;
      if (perfectStreak % 5 === 0 && top.w < MAX_WIDTH) {
        const addW = Math.min(14, MAX_WIDTH - top.w);
        nextW = top.w + addW;
        nextX = Math.max(12, Math.min(WIDTH - 12 - nextW, top.x - addW / 2));
        widened = true;
      }

      const pts = 100 + perfectStreak * 30 + (widened ? 100 : 0);
      score += pts;
      onScore(score);

      stack.push({
        x: nextX,
        y: moving.y,
        w: nextW,
        type: moving.type,
        fill: moving.fill,
        hi: moving.hi,
        name: moving.name,
        squash: 0.32
      });

      shockwaves.push({
        x: nextX,
        y: moving.y,
        w: nextW,
        expand: 0,
        color: widened ? '#38bdf8' : '#4ade80',
        life: 0.36,
        maxLife: 0.36
      });
      spawnParticles(nextX + nextW / 2, moving.y + LAYER_H / 2, widened ? '#38bdf8' : '#facc15', widened ? 20 : 14);
      triggerShake(widened ? 5 : 3, 0.12);
      addFloat(
        widened ? `🌟 連擊加寬! +${pts}` : `✨ PERFECT x${perfectStreak}! +${pts}`,
        nextX + nextW / 2,
        moving.y - 12,
        widened ? '#38bdf8' : '#4ade80',
        widened ? 1.18 : 1.08
      );
      sfx.powerup();
    } else {
      perfectStreak = 0;
      const cutW = moving.w - overlap;
      const isLeftCut = moving.x < top.x;
      const cutX = isLeftCut ? moving.x : right;
      fallingPieces.push({
        x: cutX + cutW / 2,
        y: moving.y + LAYER_H / 2,
        w: cutW,
        vx: isLeftCut ? -48 : 48,
        vy: 30,
        rot: 0,
        vrot: isLeftCut ? -4.2 : 4.2,
        fill: moving.fill
      });
      stack.push({
        x: left,
        y: moving.y,
        w: overlap,
        type: moving.type,
        fill: moving.fill,
        hi: moving.hi,
        name: moving.name,
        squash: 0.22
      });
      score += 50;
      onScore(score);
      spawnParticles(left + overlap / 2, moving.y + LAYER_H / 2, moving.hi, 7);
      triggerShake(2, 0.08);
      addFloat('+50', left + overlap / 2, moving.y - 8, '#facc15', 1);
      sfx.coin();
    }

    spawnNextLayer();
  }

  const onPointerDown = (e) => {
    e.preventDefault();
    dropLayer();
  };

  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    skyTime += dt;
    dropGuard = Math.max(0, dropGuard - dt);
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      if (shakeTimer <= 0) shakeAmp = 0;
    }

    if (moving) {
      moving.x += moving.dir * moving.speed * dt;
      if (moving.x <= 8) { moving.x = 8; moving.dir = 1; }
      if (moving.x + moving.w >= WIDTH - 8) { moving.x = WIDTH - 8 - moving.w; moving.dir = -1; }
    }

    for (const b of stack) {
      if (b.squash > 0) b.squash = Math.max(0, b.squash - dt * 2.4);
    }

    // Smooth camera rise
    const topY = stack[stack.length - 1].y;
    const targetCam = Math.max(0, 260 - topY);
    camY += (targetCam - camY) * Math.min(1, dt * 6.5);

    for (let i = fallingPieces.length - 1; i >= 0; i--) {
      const fp = fallingPieces[i];
      fp.vy += 580 * dt;
      fp.x += fp.vx * dt;
      fp.y += fp.vy * dt;
      fp.rot += fp.vrot * dt;
      if (fp.y + camY > HEIGHT + 90) fallingPieces.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.expand += 68 * dt;
      sw.life -= dt;
      if (sw.life <= 0) shockwaves.splice(i, 1);
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 32 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }
  }

  function drawLayerBlock(b) {
    ctx.save();
    const cx = b.x + b.w / 2;
    const cy = b.y + LAYER_H;
    if (b.squash > 0) {
      const sx = 1 + b.squash * 0.22;
      const sy = 1 - b.squash * 0.32;
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.translate(-cx, -cy);
    }

    ctx.fillStyle = b.fill;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, LAYER_H - 2, 7);
    ctx.fill();

    // Top highlight
    ctx.fillStyle = b.hi || 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.roundRect(b.x + 5, b.y + 3, Math.max(2, b.w - 10), 4, 2);
    ctx.fill();

    // Ingredient-specific visual details
    if (b.type === 'bun' && b.w > 40) {
      ctx.fillStyle = '#fef3c7';
      for (let sx = b.x + 16; sx < b.x + b.w - 14; sx += 22) {
        ctx.beginPath();
        ctx.ellipse(sx, b.y + 13, 3.2, 1.8, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.type === 'patty' && b.w > 26) {
      ctx.strokeStyle = 'rgba(28, 12, 6, 0.45)';
      ctx.lineWidth = 2;
      for (let gx = b.x + 12; gx < b.x + b.w - 8; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, b.y + 7);
        ctx.lineTo(gx - 4, b.y + LAYER_H - 6);
        ctx.stroke();
      }
    } else if (b.type === 'cheese' && b.w > 28) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(b.x + b.w * 0.28, b.y + LAYER_H - 2);
      ctx.lineTo(b.x + b.w * 0.42, b.y + LAYER_H + 5);
      ctx.lineTo(b.x + b.w * 0.56, b.y + LAYER_H - 2);
      ctx.fill();
    } else if (b.type === 'lettuce' && b.w > 24) {
      ctx.fillStyle = '#4ade80';
      for (let lx = b.x + 7; lx < b.x + b.w - 6; lx += 12) {
        ctx.beginPath();
        ctx.arc(lx, b.y + LAYER_H - 4, 4.5, 0, Math.PI);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * shakeAmp * 2, (Math.random() - 0.5) * shakeAmp * 2);
    }

    // Dynamic altitude sky transition
    const layers = stack.length - 1;
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    if (layers < 10) {
      bg.addColorStop(0, '#1e293b');
      bg.addColorStop(1, '#312e81');
    } else if (layers < 22) {
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#4c1d95');
    } else {
      bg.addColorStop(0, '#090d16');
      bg.addColorStop(1, '#1e1b4b');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Parallax twinkling stars
    for (const s of STARS) {
      const sy = (s.y + camY * 0.25) % HEIGHT;
      const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(skyTime * 2.5 + s.phase));
      ctx.fillStyle = `rgba(248, 250, 252, ${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(0, Math.round(camY));

    // Plate at bottom
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(42, HEIGHT - 30, WIDTH - 84, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(68, HEIGHT - 20, WIDTH - 136, 4);

    // Shockwaves
    for (const sw of shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(sw.x - sw.expand, sw.y - sw.expand * 0.35, sw.w + sw.expand * 2, LAYER_H - 2 + sw.expand * 0.7, 10);
      ctx.stroke();
      ctx.restore();
    }

    for (const b of stack) drawLayerBlock(b);
    if (moving) {
      // Subtle vertical alignment shadow guide
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(moving.x, moving.y + LAYER_H - 2, moving.w, 6);
      drawLayerBlock(moving);
    }

    // Tumbling cut pieces
    for (const fp of fallingPieces) {
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.rot);
      ctx.fillStyle = fp.fill;
      ctx.beginPath();
      ctx.roundRect(-fp.w / 2, -(LAYER_H - 2) / 2, fp.w, LAYER_H - 2, 5);
      ctx.fill();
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

    // Floating texts
    ctx.textAlign = 'center';
    for (const ft of floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `bold ${Math.round(14 * ft.scale)}px sans-serif`;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
    ctx.restore();

    // HUD
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, 0, WIDTH, 36);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`🍔 第 ${layers} 層`, 12, 23);

    if (perfectStreak >= 2) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#4ade80';
      ctx.fillText(`✨ 完美 x${perfectStreak}`, WIDTH / 2, 23);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(moving ? `下一個：${moving.name}` : '', WIDTH - 12, 23);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('點擊畫面或按空白鍵精準疊上漢堡（連 5 次 PERFECT 自動加寬）', WIDTH / 2, HEIGHT - 10);
    ctx.restore();
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!pressed || !loop.isRunning() || loop.isPaused()) return;
      if (action === 'action' || action === 'down' || action === 'up') dropLayer();
    }
  };
}
