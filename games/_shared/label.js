/**
 * 描邊大字：同一句只描一次，之後直接貼圖。
 * 手機每一格都重新描中文字的邊會卡，放大縮小時更明顯。
 */
// 有些瀏覽器不會通知圖被清掉了：那就在切回來時全部重描
let round = 0;
if (typeof HTMLElement !== 'undefined' && !('oncontextrestored' in HTMLElement.prototype)) {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) round++;
  });
}

export function createLabels(ctx, scale, edge = '#121a3a') {
  const cache = new Map();
  let seen = round;
  return function label(str, x, y, size, color, zoom = 1) {
    if (seen !== round) {
      seen = round;
      cache.clear();
    }
    const key = `${size}|${color}|${str}`;
    let s = cache.get(key);
    if (!s) {
      const font = `900 ${size}px sans-serif`;
      ctx.font = font;
      const w = (ctx.measureText(str)?.width || size * str.length) + size * 0.4 + 10;
      const h = size * 1.7 + 6;
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * scale);
      c.height = Math.ceil(h * scale);
      const g = c.getContext('2d');
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.font = font;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.lineJoin = 'round';
      g.lineWidth = Math.max(4.8, size * 0.19);
      g.strokeStyle = edge;
      const base = size * 1.18 + 3;
      g.strokeText(str, w / 2, base);
      g.fillStyle = color;
      g.fillText(str, w / 2, base);
      s = { c, w, h, base };
      // 瀏覽器把圖清掉的話，下次用到再重描一次
      c.addEventListener?.('contextlost', () => cache.delete(key));
      if (cache.size >= 48) cache.delete(cache.keys().next().value);
      cache.set(key, s);
    }
    ctx.drawImage(s.c, x - (s.w / 2) * zoom, y - s.base * zoom, s.w * zoom, s.h * zoom);
  };
}
