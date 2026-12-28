/**
 * 共用 requestAnimationFrame 遊戲迴圈管理
 */
export function createGameLoop({ update, render, maxDt = 0.033 }) {
  let running = false;
  let paused = false;
  let started = false;
  let rafId = null;
  let lastTime = 0;

  function tick(ts) {
    if (!running || paused) return;
    if (!lastTime) lastTime = ts;
    const dt = Math.min(maxDt, (ts - lastTime) / 1000);
    lastTime = ts;

    update(dt);
    if (!running) return;
    render();
    rafId = requestAnimationFrame(tick);
  }

  // 顯示卡重新啟動會把畫面清空；暫停或結束時沒有在更新，要補畫最後的樣子（由 canvas.js 呼叫）
  const stage = globalThis.stageCanvas;
  if (stage && !stage.redrawStill) {
    stage.redrawStill = () => {
      if (started && (!running || paused)) render();
    };
  }

  return {
    start() {
      this.stop();
      started = true;
      running = true;
      paused = false;
      lastTime = 0;
      render();
      rafId = requestAnimationFrame(tick);
    },
    pause() {
      paused = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    resume() {
      if (!running || !paused) return;
      paused = false;
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      paused = false;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    isRunning: () => running,
    isPaused: () => paused
  };
}
