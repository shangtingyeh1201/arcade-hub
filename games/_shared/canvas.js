/**
 * 共用 Canvas 建立與指標座標轉換工具
 */
export function createRetroCanvas(container, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.style.imageRendering = 'pixelated';
  const ctx = canvas.getContext('2d');
  container.appendChild(canvas);

  function toLocalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * width,
      y: ((clientY - rect.top) / rect.height) * height
    };
  }

  return { canvas, ctx, toLocalCoords };
}
