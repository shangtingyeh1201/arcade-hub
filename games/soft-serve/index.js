import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 擠冰淇淋大師 (Soft-Serve Ice Cream Swirl)
 * - 按住螢幕或空白鍵擠出霜淇淋，抓準客人要求的圈數（如 3.5 圈／5 圈）瞬間放開！
 * - 支援 4 種口味（香草、草莓、抹茶、巧克力）與雙色綜合，完美對齊觸發 PERFECT 連擊＋撒彩色糖針！
 * - 擠太少扣評價、擠太高會傾斜倒塌，限時 60 秒挑戰最高營業額！
 */
export function createSoftServeGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const CONE_TOP_Y = 352;
  const NOZZLE_Y = 128;

  const FLAVORS = [
    { name: '北海道鮮奶', c1: '#fef9c3', c2: '#fde68a', stroke: '#eab308' },
    { name: '草莓牛奶', c1: '#fbcfe8', c2: '#f472b6', stroke: '#db2777' },
    { name: '靜岡抹茶', c1: '#bbf7d0', c2: '#4ade80', stroke: '#15803d' },
    { name: '濃醇巧克力', c1: '#d6a27e', c2: '#7c2d12', stroke: '#451a03' },
    { name: '草莓香草綜合', c1: '#fbcfe8', c2: '#fef9c3', stroke: '#ec4899' }
  ];

  const { canvas, ctx } = createRetroCanvas(container, WIDTH, HEIGHT);

  let timeLeft = DURATION;
  let score = 0;
  let servedCount = 0;
  let combo = 0;
  let squeezing = false;
  let queued = false; // 結果顯示期間提早按住，下一支直接開始擠
  let swirl = 0; // 0..6.5 rings
  let targetRings = 3.5;
  let flavor = FLAVORS[0];
  let resultTimer = 0;
  let resultText = '';
  let resultColor = '#4ade80';
  let toppled = false;
  let wobble = 0;
  let sprinkles = [];
  let floatTexts = [];
  let time = 0;

  function nextOrder() {
    const ringChoices = [2.5, 3.0, 3.5, 4.0, 4.5, 5.0];
    targetRings = ringChoices[Math.floor(Math.random() * ringChoices.length)];
    flavor = FLAVORS[Math.floor(Math.random() * FLAVORS.length)];
    swirl = 0;
    squeezing = queued;
    queued = false;
    toppled = false;
    wobble = 0;
    sprinkles = [];
    resultTimer = 0;
    resultText = '';
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    servedCount = 0;
    combo = 0;
    queued = false;
    floatTexts = [];
    nextOrder();
    onScore(0);
  }

  function addFloat(text, x, y, color = '#facc15') {
    floatTexts.push({ text, x, y, color, life: 0.95 });
  }

  function spawnSprinkles() {
    const cols = ['#f43f5e', '#facc15', '#38bdf8', '#4ade80', '#a855f7'];
    sprinkles = Array.from({ length: 18 }, () => ({
      dx: (Math.random() - 0.5) * 64,
      dy: -Math.random() * Math.min(140, swirl * 28),
      color: cols[Math.floor(Math.random() * cols.length)],
      ang: Math.random() * Math.PI
    }));
  }

  function evaluateCone() {
    if (resultTimer > 0) return;
    squeezing = false;

    const diff = Math.abs(swirl - targetRings);
    if (swirl >= targetRings + 1.15) {
      toppled = true;
      combo = 0;
      resultText = '💥 擠太高倒掉了！';
      resultColor = '#f43f5e';
      resultTimer = 0.95;
      sfx.hurt();
    } else if (diff <= 0.22) {
      combo++;
      servedCount++;
      const pts = Math.round((200 + targetRings * 30) * (1 + Math.min(4, combo - 1) * 0.25));
      score += pts;
      onScore(score);
      spawnSprinkles();
      resultText = `✨ PERFECT! ${swirl.toFixed(1)} 圈 (+${pts})`;
      resultColor = '#4ade80';
      resultTimer = 0.85;
      addFloat(`COMBO x${combo}`, WIDTH / 2, 200, '#facc15');
      sfx.powerup();
    } else if (diff <= 0.55) {
      combo++;
      servedCount++;
      const pts = 120 + Math.round(targetRings * 20);
      score += pts;
      onScore(score);
      spawnSprinkles();
      resultText = `👍 GOOD! ${swirl.toFixed(1)} 圈 (+${pts})`;
      resultColor = '#38bdf8';
      resultTimer = 0.8;
      sfx.coin();
    } else {
      combo = 0;
      resultText = swirl < targetRings ? `😅 太少了 (${swirl.toFixed(1)} 圈)` : `😅 太多了 (${swirl.toFixed(1)} 圈)`;
      resultColor = '#fb923c';
      resultTimer = 0.85;
      sfx.hit();
    }
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    press();
  };

  function press() {
    if (resultTimer > 0) queued = true;
    else squeezing = true;
  }

  const onPointerUp = () => {
    queued = false;
    if (squeezing && resultTimer <= 0 && loop.isRunning() && !loop.isPaused()) {
      evaluateCone();
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function update(dt) {
    time += dt;
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `成功製作 ${servedCount} 支霜淇淋`);
      return;
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 26 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    if (resultTimer > 0) {
      resultTimer -= dt;
      if (toppled) wobble += dt * 4.5;
      if (resultTimer <= 0) nextOrder();
      return;
    }

    if (squeezing) {
      const rate = 2.0 + Math.min(1.1, servedCount * 0.08);
      swirl += rate * dt;
      if (Math.floor(swirl * 6) !== Math.floor((swirl - rate * dt) * 6)) {
        sfx.tick();
      }
      if (swirl >= targetRings + 1.15) {
        evaluateCone();
      }
    }
  }

  function render() {
    // Pastel dessert shop backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(0.55, '#312e81');
    bg.addColorStop(1, '#1e293b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top order card
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(14, 10, WIDTH - 28, 70, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = timeLeft <= 10 ? '#f43f5e' : '#facc15';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`⏱ ${Math.ceil(timeLeft)}s`, 26, 34);

    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`已出餐 ${servedCount} 支 · 連擊 x${combo}`, WIDTH - 26, 34);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🍦 客人點單：${flavor.name}  【目標 ${targetRings.toFixed(1)} 圈】`, WIDTH / 2, 64);

    // Chrome soft-serve machine nozzle
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(WIDTH / 2 - 46, 88, 92, 26);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2 - 18, 114);
    ctx.lineTo(WIDTH / 2 + 18, 114);
    ctx.lineTo(WIDTH / 2 + 10, NOZZLE_Y);
    ctx.lineTo(WIDTH / 2 - 10, NOZZLE_Y);
    ctx.closePath();
    ctx.fill();

    // Cream stream while squeezing
    if (squeezing) {
      ctx.fillStyle = flavor.c1;
      const topSwirlY = CONE_TOP_Y - swirl * 30;
      ctx.fillRect(WIDTH / 2 - 7, NOZZLE_Y, 14, Math.max(0, topSwirlY - NOZZLE_Y + 8));
    }

    // Target height dashed line
    const targetY = CONE_TOP_Y - targetRings * 30;
    ctx.strokeStyle = '#4ade80';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(58, targetY);
    ctx.lineTo(WIDTH - 58, targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`🎯 ${targetRings.toFixed(1)} 圈`, WIDTH - 18, targetY + 4);

    // Swirl ice cream coils
    ctx.save();
    if (toppled) {
      ctx.translate(WIDTH / 2, CONE_TOP_Y);
      ctx.rotate(Math.min(1.2, wobble));
      ctx.translate(-WIDTH / 2, -CONE_TOP_Y);
    }

    const totalLayers = Math.floor(swirl * 4);
    for (let i = 0; i < totalLayers; i++) {
      const progress = i / Math.max(1, targetRings * 4.5);
      const y = CONE_TOP_Y - i * 7.5;
      const w = Math.max(12, 46 - progress * 34);
      const sway = Math.sin(i * 0.9 + time * 4) * 3;
      const grad = ctx.createLinearGradient(WIDTH / 2 - w, y, WIDTH / 2 + w, y);
      grad.addColorStop(0, flavor.c1);
      grad.addColorStop(0.5, i % 2 === 0 ? flavor.c1 : flavor.c2);
      grad.addColorStop(1, flavor.c2);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(WIDTH / 2 + sway, y, w, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = flavor.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Sprinkles on success
    for (const sp of sprinkles) {
      ctx.fillStyle = sp.color;
      ctx.fillRect(WIDTH / 2 + sp.dx, CONE_TOP_Y + sp.dy, 5, 2.5);
    }
    ctx.restore();

    // Crisp waffle cone
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2 - 40, CONE_TOP_Y);
    ctx.lineTo(WIDTH / 2 + 40, CONE_TOP_Y);
    ctx.lineTo(WIDTH / 2, HEIGHT - 44);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Live ring counter on left
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`目前 ${swirl.toFixed(1)} 圈`, 18, CONE_TOP_Y - 12);

    // Feedback banner
    if (resultText) {
      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.beginPath();
      ctx.roundRect(40, 210, WIDTH - 80, 44, 12);
      ctx.fill();
      ctx.fillStyle = resultColor;
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(resultText, WIDTH / 2, 238);
    }

    for (const ft of floatTexts) {
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      squeezing ? '🍦 擠出中…對準綠色虛線立刻放開！' : '按住畫面或空白鍵擠出霜淇淋，放開即出餐！',
      WIDTH / 2,
      HEIGHT - 14
    );
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      squeezing = false;
      queued = false;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action === 'action' || action === 'down' || action === 'up') {
        if (pressed) press();
        else onPointerUp();
      }
    }
  };
}
