/**
 * 共用 Canvas 建立、RWD 等比例自適應縮放與指標座標轉換工具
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

export function createRetroCanvas(container, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.style.imageRendering = 'pixelated';
  const ctx = canvas.getContext('2d');
  container.appendChild(canvas);

  const resize = () => fitCanvasToContainer(canvas, container);
  resize();

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(resize);
    ro.observe(container);
  }
  window.addEventListener('resize', resize);

  // Clean up observer when canvas is removed
  const origRemove = canvas.remove.bind(canvas);
  canvas.remove = () => {
    if (ro) ro.disconnect();
    window.removeEventListener('resize', resize);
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
