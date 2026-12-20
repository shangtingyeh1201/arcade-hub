/** 有向矩形碰撞 (SAT)。物件需有 x, y, hx, hy, len, wid */
export function overlap(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const reach = (a.len + b.len + a.wid + b.wid) / 2;
  if (dx * dx + dy * dy > reach * reach) return null;
  let min = Infinity;
  let nx = 0;
  let ny = 0;
  const axes = [[a.hx, a.hy], [-a.hy, a.hx], [b.hx, b.hy], [-b.hy, b.hx]];
  for (const [ax, ay] of axes) {
    const ra = (Math.abs(a.hx * ax + a.hy * ay) * a.len + Math.abs(-a.hy * ax + a.hx * ay) * a.wid) / 2;
    const rb = (Math.abs(b.hx * ax + b.hy * ay) * b.len + Math.abs(-b.hy * ax + b.hx * ay) * b.wid) / 2;
    const d = dx * ax + dy * ay;
    const pen = ra + rb - Math.abs(d);
    if (pen <= 0) return null;
    if (pen < min) {
      min = pen;
      const s = d > 0 ? -1 : 1;
      nx = ax * s;
      ny = ay * s;
    }
  }
  return { nx, ny, pen: min }; // 法向量由 b 指向 a
}
