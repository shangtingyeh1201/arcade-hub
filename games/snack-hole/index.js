import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 吞噬黑洞 (Snack Hole — 靈感來自 9453 熱門 Snack Hole)
 * 限時 60 秒！拖曳或用方向鍵操控黑洞吞噬點心與物件，體積越變越大連高樓都能整棟吞！
 */
export function createSnackHoleGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 480;
  const DURATION = 60;

  const TIERS = [
    { minR: 12, r: 8, pts: 15, emoji: '🍬', grow: 0.7 },
    { minR: 15, r: 11, pts: 30, emoji: '🍩', grow: 1.0 },
    { minR: 22, r: 15, pts: 60, emoji: '🧋', grow: 1.4 },
    { minR: 30, r: 20, pts: 120, emoji: '🍔', grow: 1.8 },
    { minR: 40, r: 26, pts: 250, emoji: '🚗', grow: 2.2 },
    { minR: 54, r: 34, pts: 500, emoji: '🏠', grow: 2.5 }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let hole = null;
  let targetPos = null;
  let items = [];
  let floatTexts = [];
  let timeLeft = DURATION;
  let score = 0;
  let eatenCount = 0;
  const input = { up: false, down: false, left: false, right: false };

  function spawnItem() {
    const maxTier = Math.min(TIERS.length - 1, Math.floor((hole.r - 12) / 9) + 1);
    const tierIdx = Math.floor(Math.random() * (maxTier + 1));
    const t = TIERS[tierIdx];
    items.push({
      x: 24 + Math.random() * (WIDTH - 48),
      y: 52 + Math.random() * (HEIGHT - 78),
      ...t
    });
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    eatenCount = 0;
    hole = { x: WIDTH / 2, y: HEIGHT / 2, r: 18 };
    targetPos = null;
    items = [];
    floatTexts = [];
    Object.keys(input).forEach((k) => (input[k] = false));
    for (let i = 0; i < 24; i++) spawnItem();
    onScore(0);
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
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

    const spd = 175;
    if (input.left) { hole.x -= spd * dt; targetPos = null; }
    if (input.right) { hole.x += spd * dt; targetPos = null; }
    if (input.up) { hole.y -= spd * dt; targetPos = null; }
    if (input.down) { hole.y += spd * dt; targetPos = null; }

    if (targetPos) {
      const dx = targetPos.x - hole.x;
      const dy = targetPos.y - hole.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const step = Math.min(dist, spd * dt);
        hole.x += (dx / dist) * step;
        hole.y += (dy / dist) * step;
      }
    }

    hole.x = Math.max(hole.r, Math.min(WIDTH - hole.r, hole.x));
    hole.y = Math.max(36 + hole.r, Math.min(HEIGHT - hole.r, hole.y));

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (hole.r >= it.minR && Math.hypot(hole.x - it.x, hole.y - it.y) < hole.r + it.r * 0.25) {
        score += it.pts;
        eatenCount++;
        hole.r = Math.min(72, hole.r + it.grow);
        onScore(score);
        floatTexts.push({ text: `+${it.pts}`, x: it.x, y: it.y, life: 0.7 });
        sfx.coin();
        items.splice(i, 1);
      }
    }

    while (items.length < 22) spawnItem();

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 26 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }
  }

  function render() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle map grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    for (let x = 30; x < WIDTH; x += 30) {
      ctx.beginPath(); ctx.moveTo(x, 34); ctx.lineTo(x, HEIGHT); ctx.stroke();
    }
    for (let y = 64; y < HEIGHT; y += 30) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WIDTH, y); ctx.stroke();
    }

    // Black hole with neon purple rim
    const grad = ctx.createRadialGradient(hole.x, hole.y, hole.r * 0.55, hole.x, hole.y, hole.r + 4);
    grad.addColorStop(0, '#000000');
    grad.addColorStop(0.85, '#090d16');
    grad.addColorStop(1, '#a855f7');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, hole.r + 3, 0, Math.PI * 2);
    ctx.fill();

    // Items
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const it of items) {
      const edible = hole.r >= it.minR;
      ctx.save();
      ctx.globalAlpha = edible ? 1 : 0.45;
      ctx.font = `${Math.round(it.r * 1.9)}px sans-serif`;
      ctx.fillText(it.emoji, it.x, it.y);
      ctx.restore();
    }

    // Floating score popups
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 12px monospace';
    for (const ft of floatTexts) ctx.fillText(ft.text, ft.x, ft.y);

    // Top HUD
    ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
    ctx.fillRect(0, 0, WIDTH, 34);
    ctx.fillStyle = timeLeft <= 10 ? '#f43f5e' : '#facc15';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`⏱ ${Math.ceil(timeLeft)}s`, 12, 10);
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'right';
    ctx.fillText(`黑洞大小 ${Math.round(hole.r)}`, WIDTH - 12, 10);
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
