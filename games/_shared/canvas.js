/**
 * 共用 Canvas 建立、HiDPI 超取樣高畫質渲染、RWD 等比例縮放與指標座標轉換工具
 */
export function fitCanvasToContainer(canvas, container) {
  if (!canvas || !container || !canvas.width || !canvas.height) return;
  const cw = container.clientWidth;
  const ch = container.clientHeight;
  if (cw <= 0 || ch <= 0) return;

  const aspect = canvas.width / canvas.height;
  let targetW = cw;
  let targetH = targetW / aspect;

  if (targetH > ch) {
    targetH = ch;
    targetW = targetH * aspect;
  }

  canvas.style.width = `${Math.floor(targetW)}px`;
  canvas.style.height = `${Math.floor(targetH)}px`;
}

export function createRetroCanvas(container, width, height, { pixelated = false } = {}) {
  const canvas = document.createElement('canvas');
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const viewH = typeof window !== 'undefined' ? window.innerHeight || height : height;
  const displayScale = Math.max(1, (viewH * 0.85) / height);
  // 2x~3x 高解析度超取樣，讓電腦大螢幕與高 DPI 螢幕的文字與圖形都銳利清晰
  const backingScale = Math.min(3, Math.max(2, Math.ceil(displayScale * dpr)));

  canvas.width = Math.round(width * backingScale);
  canvas.height = Math.round(height * backingScale);
  canvas.style.imageRendering = pixelated ? 'pixelated' : 'auto';

  const ctx = canvas.getContext('2d');
  ctx.setTransform(backingScale, 0, 0, backingScale, 0, 0);
  // 暫停或結束時畫面不會自己更新：圖清掉又重畫好之後，請遊戲迴圈補畫一次（redrawStill 由 loop.js 提供）
  let refreshTimer = 0;
  canvas.refreshSoon = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => canvas.isConnected && canvas.redrawStill?.(), 120);
  };
  globalThis.stageCanvas = canvas;
  // 顯示卡重新啟動後，畫布的縮放設定會被清掉，要再設一次
  const restore = () => {
    ctx.setTransform(backingScale, 0, 0, backingScale, 0, 0);
    canvas.refreshSoon();
  };
  canvas.addEventListener?.('contextrestored', restore);
  // 有些瀏覽器（例如 iPhone 的 Safari）可能不會通知：那就在切回來時做一次
  const silent = typeof HTMLElement !== 'undefined' && !('oncontextrestored' in HTMLElement.prototype);
  const onBack = () => document.hidden || restore();
  if (silent) document.addEventListener('visibilitychange', onBack);
  container.appendChild(canvas);

  const resize = () => fitCanvasToContainer(canvas, container);
  resize();

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(resize);
    ro.observe(container);
  }
  window.addEventListener('resize', resize);

  const origRemove = canvas.remove.bind(canvas);
  canvas.remove = () => {
    if (ro) ro.disconnect();
    window.removeEventListener('resize', resize);
    if (silent) document.removeEventListener('visibilitychange', onBack);
    origRemove();
  };

  function toLocalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * width,
      y: ((clientY - rect.top) / rect.height) * height
    };
  }

  return { canvas, ctx, toLocalCoords };
}
