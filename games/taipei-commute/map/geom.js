/** 平面幾何工具，單位一律是公尺 */
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => {
  a = (a + Math.PI) % (Math.PI * 2);
  return (a < 0 ? a + Math.PI * 2 : a) - Math.PI;
};

/** 可重現的亂數，讓同一條路每次長得一樣 */
export const hash = (n) => {
  let h = Math.imul((n ^ 0x9e3779b9) | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 累積長度 */
export function cumulative(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return cum;
}

/** 折線上距起點 s 公尺處的位置與單位方向 */
export function along(pts, cum, s) {
  let lo = 0;
  let hi = cum.length - 2;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (cum[m] <= s) lo = m;
    else hi = m - 1;
  }
  while (lo < cum.length - 2 && cum[lo + 1] - cum[lo] < 1e-6) lo++;
  const a = pts[lo];
  const b = pts[lo + 1];
  const L = cum[lo + 1] - cum[lo] || 1;
  const t = clamp((s - cum[lo]) / L, 0, 1);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, hx: (b[0] - a[0]) / L, hy: (b[1] - a[1]) / L };
}

/** 點到折線最近處：距離 d、里程 s、最近點與切線；lat 右側為正 */
export function nearestOn(pts, cum, x, y) {
  let best = null;
  let bd = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0];
    const ay = pts[i - 1][1];
    const dx = pts[i][0] - ax;
    const dy = pts[i][1] - ay;
    const L2 = dx * dx + dy * dy;
    if (L2 < 1e-9) continue;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1);
    const px = ax + dx * t;
    const py = ay + dy * t;
    const d2 = (x - px) ** 2 + (y - py) ** 2;
    if (d2 < bd) {
      bd = d2;
      const L = Math.sqrt(L2);
      best = { x: px, y: py, hx: dx / L, hy: dy / L, s: cum[i - 1] + L * t };
    }
  }
  if (!best) return { x: pts[0][0], y: pts[0][1], hx: 1, hy: 0, s: 0, d: Math.hypot(x - pts[0][0], y - pts[0][1]), lat: 0 };
  best.d = Math.sqrt(bd);
  best.lat = (x - best.x) * best.hy - (y - best.y) * best.hx;
  return best;
}

/** 折線平移，off 右側為正；轉角用有限長度的斜接 */
export function offsetLine(pts, off) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[i];
    const c = pts[Math.min(pts.length - 1, i + 1)];
    let ux = b[0] - a[0];
    let uy = b[1] - a[1];
    let vx = c[0] - b[0];
    let vy = c[1] - b[1];
    const lu = Math.hypot(ux, uy);
    const lv = Math.hypot(vx, vy);
    if (lu < 1e-6) { ux = vx / (lv || 1); uy = vy / (lv || 1); } else { ux /= lu; uy /= lu; }
    if (lv < 1e-6) { vx = ux; vy = uy; } else { vx /= lv; vy /= lv; }
    let nx = uy + vy;
    let ny = -(ux + vx);
    const ln = Math.hypot(nx, ny) || 1;
    nx /= ln;
    ny /= ln;
    const k = off / Math.max(0.5, nx * uy - ny * ux);
    out.push([b[0] + nx * k, b[1] + ny * k]);
  }
  return out;
}

/** 擷取折線 [s0, s1] 這一段 */
export function slice(pts, cum, s0, s1) {
  const a = along(pts, cum, s0);
  const b = along(pts, cum, s1);
  const out = [[a.x, a.y]];
  for (let i = 0; i < pts.length; i++) if (cum[i] > s0 + 0.05 && cum[i] < s1 - 0.05) out.push(pts[i]);
  out.push([b.x, b.y]);
  return out;
}

export function convexHull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const h = [];
    for (const q of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return [...half(p), ...half(p.reverse())];
}

/** 逆時針凸多邊形內側距離（內部為正） */
export function insideConvex(hull, x, y) {
  let m = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const d = (dx * (y - a[1]) - dy * (x - a[0])) / (Math.hypot(dx, dy) || 1);
    if (d < m) m = d;
  }
  return m;
}

/** 線段 p→q 是否穿過 a→b */
export function segCross(p, q, a, b) {
  const d = (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0]);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / d;
  const u = ((a[0] - p[0]) * (q[1] - p[1]) - (a[1] - p[1]) * (q[0] - p[0])) / d;
  return t >= 0 && t < 1 && u >= 0 && u <= 1;
}

/** 方格空間索引 */
export class Grid {
  constructor(size) {
    this.size = size;
    this.cells = new Map();
  }
  key(cx, cy) {
    return (cx + 5000) * 10000 + (cy + 5000);
  }
  insert(item, x0, y0, x1, y1) {
    const s = this.size;
    for (let cx = Math.floor(x0 / s); cx <= Math.floor(x1 / s); cx++) {
      for (let cy = Math.floor(y0 / s); cy <= Math.floor(y1 / s); cy++) {
        const k = this.key(cx, cy);
        const c = this.cells.get(k);
        if (c) c.push(item);
        else this.cells.set(k, [item]);
      }
    }
  }
  query(x, y, r) {
    const s = this.size;
    const out = new Set();
    for (let cx = Math.floor((x - r) / s); cx <= Math.floor((x + r) / s); cx++) {
      for (let cy = Math.floor((y - r) / s); cy <= Math.floor((y + r) / s); cy++) {
        const c = this.cells.get(this.key(cx, cy));
        if (c) for (const i of c) out.add(i);
      }
    }
    return out;
  }
}

export const bounds = (pts, pad = 0) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of pts) {
    if (x < a) a = x;
    if (y < b) b = y;
    if (x > c) c = x;
    if (y > d) d = y;
  }
  return [a - pad, b - pad, c + pad, d + pad];
};

/** Douglas–Peucker 簡化 */
export function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  let k = 0;
  let m = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const q = pts[i];
    const d = L > 1e-9 ? Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / L : Math.hypot(q[0] - a[0], q[1] - a[1]);
    if (d > m) { m = d; k = i; }
  }
  if (m <= eps) return [a, b];
  return [...simplify(pts.slice(0, k + 1), eps).slice(0, -1), ...simplify(pts.slice(k), eps)];
}
