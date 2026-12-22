import { nearestOn } from '../../taipei-commute/map/geom.js';

/** 高架橋墩選位，道路與捷運共用。p 是 { x, y, hx, hy }，hw 是橋面半寬 */
const beside = (p, f, l) => ({ x: p.x + p.hx * f + p.hy * l, y: p.y + p.hy * f - p.hx * l, hx: p.hx, hy: p.hy });

/**
 * 這裡能不能立半徑 r 的柱子：不可壓到車道與其他高架。
 * 雙向道路的中央（分向線上、離路口夠遠）可以，就像復興南北路的捷運橋墩。
 */
function clear(roads, q, r, self, blocked) {
  for (const s of roads.grid.query(q.x, q.y, r + 1)) {
    if (s === self) continue;
    const n = nearestOn(s.pts, s.cum, q.x, q.y);
    if (n.d >= s.hw + r) continue;
    if (s.elev) {
      if (roads.height(s, n.s) > 0.5) return false;
      continue;
    }
    if (s.edges?.length !== 2 || s.hw < 5 || n.d > 0.3 || n.s < 13 || n.s > s.length - 13) return false;
  }
  return !blocked?.(q.x, q.y, r);
}

/**
 * 橋墩：能立在橋下就用單柱 { x, y }，否則在馬路兩側立柱、上方架橫樑 { a, b }。
 * 都不行時沿橋前後挪一點再試，找不到回傳 null。
 */
export function support(roads, at, s, hw, { r = 0.6, self = null, blocked = null, step = 0.6 } = {}) {
  for (const d of [0, 4, -4, 8, -8]) {
    const p = at(s + d);
    if (!p) continue;
    for (let l = 0; l <= hw * 0.45; l += step) {
      for (const k of l ? [l, -l] : [0]) {
        const q = beside(p, 0, k);
        if (clear(roads, q, r, self, blocked)) return { ...p, ...q, l: k };
      }
    }
  }
  for (const d of [0, 5, -5, 10, -10]) {
    const p = at(s + d);
    if (!p) continue;
    const foot = (side) => {
      for (let l = hw * 0.5; l < 19; l += 0.6) if (clear(roads, beside(p, 0, side * l), r, self, blocked)) return side * l;
      return null;
    };
    const a = foot(-1);
    const b = a == null ? null : foot(1);
    if (b != null) return { ...p, a, b };
  }
  return null;
}

/** 橋墩的柱腳位置 */
export const feet = (q) => (q.a == null ? [q] : [beside(q, 0, q.a), beside(q, 0, q.b)]);
