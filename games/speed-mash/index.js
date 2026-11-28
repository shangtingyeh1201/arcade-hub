import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 8. 手速極限衝刺賽 (Speed Mash Sprint)
 * 限時 20 秒極限連打／左右交替衝刺，與電腦對手同場競速並計算 CPS
 */
export function createSpeedMashGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 420;
  const DURATION = 20;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let timeLeft = DURATION;
  let taps = 0;
  let playerDist = 0;
  let cpuDist = 0;
  let expectedSide = 'left'; // alternating bonus or free mash
  let peakCps = 0;
  let recentTapTimes = [];
  let stumbleTimer = 0;
  let strideFrame = 0;

  function resetGame() {
    timeLeft = DURATION;
    taps = 0;
    playerDist = 0;
    cpuDist = 0;
    expectedSide = 'left';
    peakCps = 0;
    recentTapTimes = [];
    stumbleTimer = 0;
    onScore(0);
  }

  function registerStep(side = 'any') {
    if (!loop.isRunning() || loop.isPaused() || stumbleTimer > 0) return;

    let gain = 1.0;
    if (side === 'left' || side === 'right') {
      if (side === expectedSide) {
        gain = 1.35; // alternating stride bonus!
        expectedSide = side === 'left' ? 'right' : 'left';
      } else {
        gain = 0.65;
      }
    }

    taps++;
    playerDist += gain * 3.2;
    strideFrame++;
    const now = performance.now();
    recentTapTimes.push(now);
    recentTapTimes = recentTapTimes.filter((t) => now - t <= 1000);
    peakCps = Math.max(peakCps, recentTapTimes.length);

    const liveScore = Math.round(playerDist * 10);
    onScore(liveScore);
    sfx.blip();
  }

  const onPointerDown = (e) => {
    const { x } = toLocalCoords(e.clientX, e.clientY);
    registerStep(x < WIDTH / 2 ? 'left' : 'right');
  };

  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    timeLeft -= dt;
    if (stumbleTimer > 0) stumbleTimer -= dt;

    // CPU runner ~7.5 CPS with slight wave
    const cpuSpeed = (7.4 + Math.sin((DURATION - timeLeft) * 1.5) * 0.9) * 3.2;
    cpuDist += cpuSpeed * dt;

    const now = performance.now();
    recentTapTimes = recentTapTimes.filter((t) => now - t <= 1000);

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
    ctx.fillStyle = timeLeft < 5 ? '#f43f5e' : '#facc15';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${timeLeft.toFixed(1)}s`, WIDTH / 2, 42);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`即時 ${recentTapTimes.length} CPS  |  峰值 ${peakCps} CPS`, WIDTH / 2, 68);

    // Track lanes
    const maxTrack = Math.max(550, playerDist + 40, cpuDist + 40);
    const trackX = 28;
    const trackW = WIDTH - 56;

    // CPU Lane
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(trackX, 110, trackW, 56);
    const cpuPx = trackX + Math.min(trackW - 24, (cpuDist / maxTrack) * (trackW - 24));
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(cpuPx, 122, 22, 30);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`CPU (${Math.round(cpuDist)}m)`, trackX + 8, 124);

    // Player Lane
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(trackX, 184, trackW, 56);
    const pPx = trackX + Math.min(trackW - 24, (playerDist / maxTrack) * (trackW - 24));
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(pPx, 196, 22, 30);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`YOU (${Math.round(playerDist)}m)`, trackX + 8, 198);

    // Big tap pads at bottom
    const padY = 275;
    const padH = 110;
    ctx.fillStyle = expectedSide === 'left' ? '#0284c7' : '#1e293b';
    ctx.fillRect(20, padY, 150, padH);
    ctx.fillStyle = expectedSide === 'right' ? '#0284c7' : '#1e293b';
    ctx.fillRect(190, padY, 150, padH);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◀ 左腳', 95, padY + 62);
    ctx.fillText('右腳 ▶', 265, padY + 62);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';
    ctx.fillText('左右交替點擊或連按空白鍵加速衝刺！', WIDTH / 2, HEIGHT - 12);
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
      if (!pressed) return;
      if (action === 'left') registerStep('left');
      else if (action === 'right') registerStep('right');
      else if (action === 'action' || action === 'up') registerStep('any');
    }
  };
}
