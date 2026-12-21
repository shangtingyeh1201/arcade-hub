import { clamp } from '../../taipei-commute/map/geom.js';

/** 車身損傷。純邏輯：凹痕以車身座標記錄，畫面端再依此變形車身。最多記三處，太近的會合併加深 */
export const DENTS = 3;

/** 撞擊點 (x, y) 與往車內推的方向 (nx, ny)，都是世界座標 */
export function wound(v, x, y, nx, ny, force) {
  const depth = clamp((force - 1.2) * 0.034, 0.03, 0.42);
  const dx = x - v.x;
  const dy = y - v.y;
  const f = clamp(dx * v.hx + dy * v.hy, -v.len / 2, v.len / 2);
  const l = clamp(dx * v.hy - dy * v.hx, -v.wid / 2, v.wid / 2);
  const a = Math.atan2(nx * v.hy - ny * v.hx, nx * v.hx + ny * v.hy);
  const list = (v.dents ||= []);
  const old = list.find((d) => Math.hypot(d.f - f, d.l - l) < 0.75);
  if (old) old.d = Math.min(0.5, old.d + depth * 0.6);
  else if (list.length < DENTS) list.push({ f, l, d: depth, a });
  else {
    const least = list.reduce((m, d) => (d.d < m.d ? d : m));
    if (depth > least.d) Object.assign(least, { f, l, d: depth, a });
  }
  v.wear = list.reduce((s, d) => s + d.d, 0);
}

const corners = (o) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => [
  o.x + (o.hx * o.len * i) / 2 - (o.hy * o.wid * j) / 2,
  o.y + (o.hy * o.len * i) / 2 + (o.hx * o.wid * j) / 2
]);
const inside = (o, [x, y]) => Math.abs((x - o.x) * o.hx + (y - o.y) * o.hy) < o.len / 2 + 0.06 && Math.abs((x - o.x) * o.hy - (y - o.y) * o.hx) < o.wid / 2 + 0.06;

/** 兩台車的接觸點：落在對方車身內的角的平均 */
export function touchPoint(a, b) {
  const hit = [...corners(a).filter((p) => inside(b, p)), ...corners(b).filter((p) => inside(a, p))];
  if (!hit.length) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return { x: hit.reduce((s, p) => s + p[0], 0) / hit.length, y: hit.reduce((s, p) => s + p[1], 0) / hit.length };
}
