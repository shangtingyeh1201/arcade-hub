import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 8. 手速極限衝刺賽 (Speed Mash Sprint)
 * - 修正鍵盤長按自動連發漏洞（必須真正放開再按才計次）
 * - 第一下點擊／按鍵才正式開始 20 秒倒數，不浪費開局秒數
 * - 支援手機雙拇指高速交替點擊大踏板（防雙擊縮放）與左右鍵交替加成
 */
export function createSpeedMashGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 440;
  const DURATION = 20;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let started = false;
  let timeLeft = DURATION;
  let taps = 0;
  let playerDist = 0;
  let cpuDist = 0;
  let expectedSide = 'left';
  let peakCps = 0;
  let recentTapTimes = [];
  let leftFlash = 0;
  let rightFlash = 0;
  const keyHeld = { left: false, right: false, action: false, up: false };

  function resetGame() {
    started = false;
    timeLeft = DURATION;
    taps = 0;
    playerDist = 0;
    cpuDist = 0;
    expectedSide = 'left';
    peakCps = 0;
    recentTapTimes = [];
    leftFlash = 0;
    rightFlash = 0;
    Object.keys(keyHeld).forEach((k) => (keyHeld[k] = false));
    onScore(0);
  }

  function registerStep(side = 'any') {
    if (!loop.isRunning() || loop.isPaused() || timeLeft <= 0) return;
    if (!started) started = true;

    let gain = 1.0;
    if (side === 'left' || side === 'right') {
      if (side === 'left') leftFlash = 0.12;
      else rightFlash = 0.12;

      if (side === expectedSide) {
        gain = 1.35; // 左右交替加速加成
        expectedSide = side === 'left' ? 'right' : 'left';
      } else {
        gain = 0.65;
      }
    } else {
      leftFlash = 0.08;
      rightFlash = 0.08;
    }

    taps++;
    playerDist += gain * 3.2;
    const now = performance.now();
    recentTapTimes.push(now);
    recentTapTimes = recentTapTimes.filter((t) => now - t <= 1000);
    peakCps = Math.max(peakCps, recentTapTimes.length);

    onScore(Math.round(playerDist * 10));
    sfx.blip();
  }

  const onPointerDown = (e) => {
    e.preventDefault();
    const { x } = toLocalCoords(e.clientX, e.clientY);
    registerStep(x < WIDTH / 2 ? 'left' : 'right');
  };

  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    if (leftFlash > 0) leftFlash = Math.max(0, leftFlash - dt);
    if (rightFlash > 0) rightFlash = Math.max(0, rightFlash - dt);

    const now = performance.now();
    recentTapTimes = recentTapTimes.filter((t) => now - t <= 1000);

    if (!started) return;

    timeLeft -= dt;

    // CPU runner ~7.5 CPS with slight wave
    const cpuSpeed = (7.4 + Math.sin((DURATION - timeLeft) * 1.5) * 0.9) * 3.2;
    cpuDist += cpuSpeed * dt;

    if (timeLeft <= 0) {
      timeLeft = 0;
      const avgCps = (taps / DURATION).toFixed(1);
      const won = playerDist >= cpuDist;
      const finalScore = Math.round(playerDist * 10) + (won ? 500 : 0) + peakCps * 25;
      onScore(finalScore);
      loop.stop();
      render();
      if (won) sfx.win();
      else sfx.hit();
      onGameOver(
        finalScore,
        `${won ? '🏆 擊敗電腦！' : '惜敗電腦'} · 平均 ${avgCps} CPS / 峰值 ${peakCps} CPS`
      );
    }
  }

  function render() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Timer & CPS
    ctx.fillStyle = !started ? '#38bdf8' : timeLeft < 5 ? '#f43f5e' : '#facc15';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(started ? `${timeLeft.toFixed(1)}s` : 'READY!', WIDTH / 2, 42);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`即時 ${recentTapTimes.length} CPS  |  峰值 ${peakCps} CPS  |  總點擊 ${taps}`, WIDTH / 2, 68);

    // Track lanes
    const maxTrack = Math.max(520, playerDist + 40, cpuDist + 40);
    const trackX = 24;
    const trackW = WIDTH - 48;

    // CPU Lane
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(trackX, 98, trackW, 56, 10);
    ctx.fill();
    const cpuPx = trackX + Math.min(trackW - 28, (cpuDist / maxTrack) * (trackW - 28));
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(cpuPx + 4, 112, 22, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`🤖 CPU (${Math.round(cpuDist)}m)`, trackX + 10, 114);

    // Player Lane
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(trackX, 168, trackW, 56, 10);
    ctx.fill();
    const pPx = trackX + Math.min(trackW - 28, (playerDist / maxTrack) * (trackW - 28));
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.roundRect(pPx + 4, 182, 22, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`🏃 YOU (${Math.round(playerDist)}m)`, trackX + 10, 184);

    // Big ergonomic dual tap pads at bottom
    const padY = 250;
    const padH = 148;

    ctx.fillStyle = leftFlash > 0 ? '#38bdf8' : expectedSide === 'left' ? '#0284c7' : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(18, padY, 154, padH, 16);
    ctx.fill();

    ctx.fillStyle = rightFlash > 0 ? '#38bdf8' : expectedSide === 'right' ? '#0284c7' : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(188, padY, 154, padH, 16);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◀ 左腳', 95, padY + 80);
    ctx.fillText('右腳 ▶', 265, padY + 80);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';
    ctx.fillText(
      started ? '雙指交替點擊左右大踏板（或 ← / → 鍵）加速！' : '點擊任一踏板或按鍵立即開始 20 秒衝刺！',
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
      Object.keys(keyHeld).forEach((k) => (keyHeld[k] = false));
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
      if (!loop.isRunning() || loop.isPaused()) return;
      if (!(action in keyHeld)) return;
      if (!pressed) {
        keyHeld[action] = false;
        return;
      }
      // 阻擋鍵盤長按自動連發（必須放開再按）
      if (keyHeld[action]) return;
      keyHeld[action] = true;

      if (action === 'left') registerStep('left');
      else if (action === 'right') registerStep('right');
      else if (action === 'action' || action === 'up') registerStep('any');
    }
  };
}
