/**
 * 共用 requestAnimationFrame 遊戲迴圈管理
 */
export function createGameLoop({ update, render, maxDt = 0.033 }) {
  let running = false;
  let paused = false;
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

  return {
    start() {
      this.stop();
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
