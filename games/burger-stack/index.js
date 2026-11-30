import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 疊疊漢堡塔 (Burger Stack — 靈感來自 9453 漢堡塔 / 拉麵塔)
 * 點擊或按空白鍵放下擺盪中的漢堡食材！完美對齊觸發 PERFECT 連擊加分，歪掉會削邊變窄！
 */
export function createBurgerStackGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const LAYER_H = 24;

  const LAYERS = [
    { name: '牛肉排', fill: '#7c2d12', hi: '#b45309' },
    { name: '起司片', fill: '#facc15', hi: '#fef08a' },
    { name: '生菜', fill: '#22c55e', hi: '#86efac' },
    { name: '番茄', fill: '#ef4444', hi: '#fca5a5' },
    { name: '培根', fill: '#be123c', hi: '#fda4af' },
    { name: '洋蔥圈', fill: '#e2e8f0', hi: '#ffffff' }
  ];

  const { canvas, ctx } = createRetroCanvas(container, WIDTH, HEIGHT);

  let stack = [];
  let moving = null;
  let camY = 0;
  let score = 0;
  let perfectStreak = 0;
  let fallingPieces = [];
  let floatTexts = [];

  function spawnNextLayer() {
    const top = stack[stack.length - 1];
    const kind = LAYERS[(stack.length - 1) % LAYERS.length];
    const dir = stack.length % 2 === 0 ? 1 : -1;
    const spd = Math.min(340, 140 + stack.length * 9);
    moving = {
      x: dir > 0 ? 16 : WIDTH - top.w - 16,
      y: top.y - LAYER_H,
      w: top.w,
      dir,
      speed: spd,
      fill: kind.fill,
      hi: kind.hi,
      name: kind.name
    };
  }

  function resetGame() {
    score = 0;
    perfectStreak = 0;
    camY = 0;
    fallingPieces = [];
    floatTexts = [];
    // Bottom bun
    stack = [
      { x: WIDTH / 2 - 80, y: HEIGHT - 54, w: 160, fill: '#d97706', hi: '#fbbf24', name: '底層麵包' }
    ];
    spawnNextLayer();
    onScore(0);
  }

  function addFloat(text, x, y, color = '#facc15') {
    floatTexts.push({ text, x, y, color, life: 0.9 });
  }

  function dropLayer() {
    if (!moving || !loop.isRunning() || loop.isPaused()) return;
    const top = stack[stack.length - 1];
    const left = Math.max(moving.x, top.x);
    const right = Math.min(moving.x + moving.w, top.x + top.w);
    const overlap = right - left;

    if (overlap <= 4) {
      // Missed completely!
      fallingPieces.push({ x: moving.x, y: moving.y, w: moving.w, vy: 80, fill: moving.fill });
      moving = null;
      sfx.hurt();
      loop.stop();
      render();
      onGameOver(score, `共疊出 ${stack.length - 1} 層巨無霸漢堡`);
      return;
    }

    const diff = Math.abs(moving.x - top.x);
    if (diff <= 6) {
      // PERFECT alignment! Snap & keep full width
      perfectStreak++;
      const pts = 100 + perfectStreak * 30;
      score += pts;
      onScore(score);
      stack.push({
        x: top.x,
        y: moving.y,
        w: top.w,
        fill: moving.fill,
        hi: moving.hi,
        name: moving.name
      });
      addFloat(`✨ PERFECT x${perfectStreak}! +${pts}`, top.x + top.w / 2, moving.y - 10, '#4ade80');
      sfx.powerup();
    } else {
      // Trim overhang
      perfectStreak = 0;
      const cutW = moving.w - overlap;
      const cutX = moving.x < top.x ? moving.x : right;
      fallingPieces.push({ x: cutX, y: moving.y, w: cutW, vy: 40, fill: moving.fill });
      stack.push({
        x: left,
        y: moving.y,
        w: overlap,
        fill: moving.fill,
        hi: moving.hi,
        name: moving.name
      });
      score += 50;
      onScore(score);
      addFloat('+50', left + overlap / 2, moving.y - 8, '#facc15');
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
    if (moving) {
      moving.x += moving.dir * moving.speed * dt;
      if (moving.x <= 8) { moving.x = 8; moving.dir = 1; }
      if (moving.x + moving.w >= WIDTH - 8) { moving.x = WIDTH - 8 - moving.w; moving.dir = -1; }
    }

    // Smooth camera rise
    const topY = stack[stack.length - 1].y;
    const targetCam = Math.max(0, 260 - topY);
    camY += (targetCam - camY) * Math.min(1, dt * 6);

    for (let i = fallingPieces.length - 1; i >= 0; i--) {
      fallingPieces[i].vy += 520 * dt;
      fallingPieces[i].y += fallingPieces[i].vy * dt;
      if (fallingPieces[i].y - camY > HEIGHT + 60) fallingPieces.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 28 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }
  }

  function drawLayerBlock(b) {
    ctx.fillStyle = b.fill;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, LAYER_H - 2, 6);
    ctx.fill();
    ctx.fillStyle = b.hi || 'rgba(255,255,255,0.35)';
    ctx.fillRect(b.x + 5, b.y + 3, Math.max(2, b.w - 10), 4);
  }

  function render() {
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#1e293b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.save();
    ctx.translate(0, Math.round(camY));

    // Plate at bottom
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(46, HEIGHT - 30, WIDTH - 92, 10);

    for (const b of stack) drawLayerBlock(b);
    if (moving) drawLayerBlock(moving);
    for (const fp of fallingPieces) {
      ctx.fillStyle = fp.fill;
      ctx.fillRect(fp.x, fp.y, fp.w, LAYER_H - 2);
    }

    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    for (const ft of floatTexts) {
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();

    // HUD
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fillRect(0, 0, WIDTH, 34);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`🍔 第 ${stack.length - 1} 層`, 12, 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(moving ? `下一個：${moving.name}` : '', WIDTH - 12, 22);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('點擊畫面或按空白鍵精準疊上漢堡！', WIDTH / 2, HEIGHT - 10);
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
