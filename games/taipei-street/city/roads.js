import { Grid, bounds, along, nearestOn, cumulative, slice } from '../../taipei-commute/map/geom.js';
import { nearestSeg } from '../../taipei-commute/map/graph.js';
import { DECK, GRADE, walkW } from '../config.js';

/**
 * 把平面路網補上高度。OSM 沒有標高，高架與橋樑以「距離平面道路多遠」推算坡道：
 * 從與平面道路共用的節點開始爬升，最高到 DECK。
 */
const key = (p) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
const FLAT = 6; // 坡道起點先留一小段平路

export class Roads {
  constructor(graph) {
    this.graph = graph;
    this.all = [...graph.segs, ...graph.deco.filter((d) => !d.tunnel)];
    this.grid = new Grid(40);
    for (const s of this.all) {
      s.elev = s.layer > 0 && !s.tunnel;
      s.walk = s.elev || s.banned || s.link ? 0 : walkW(s.rank);
      s.length = s.cum[s.cum.length - 1];
      this.grid.insert(s, ...bounds(s.pts, s.hw + 8));
    }
    this.rise();
  }

  rise() {
    const near = new Map();
    const ground = new Set();
    for (const s of this.all) if (!s.elev) for (const p of s.pts) ground.add(key(p));
    const up = this.all.filter((s) => s.elev);
    for (const s of up) {
      s.pts.forEach((p, i) => {
        const k = key(p);
        if (!near.has(k)) near.set(k, { d: ground.has(k) ? 0 : Infinity, to: [] });
        if (i) {
          const a = near.get(key(s.pts[i - 1]));
          const b = near.get(k);
          const w = s.cum[i] - s.cum[i - 1];
          a.to.push([b, w]);
          b.to.push([a, w]);
        }
      });
    }
    let front = [...near.values()].filter((n) => n.d === 0);
    while (front.length) {
      const next = new Set();
      for (const n of front) {
        for (const [m, w] of n.to) {
          if (n.d + w < m.d - 1e-6 && n.d < 400) {
            m.d = n.d + w;
            next.add(m);
          }
        }
      }
      front = [...next];
    }
    for (const s of up) s.away = s.pts.map((p) => Math.min(400, near.get(key(p)).d));
  }

  /** 路段里程 s 處的路面高度 */
  height(seg, s) {
    if (!seg.elev) return 0;
    const { cum, away } = seg;
    let i = 0;
    while (i < cum.length - 2 && cum[i + 1] < s) i++;
    const d = Math.min(away[i] + Math.max(0, s - cum[i]), away[i + 1] + Math.max(0, cum[i + 1] - s));
    return Math.min(DECK, Math.max(0, d - FLAT) * GRADE);
  }

  /**
   * 高架兩側的護欄。side 為 1 是右側、-1 是左側；回傳護欄離路中心的距離，沒有護欄時回傳 Infinity。
   * 對向橋面緊貼時，護欄設在兩者中間；同向車道或匝道相接處沒有護欄。畫面與碰撞共用同一份資料。
   */
  fence(seg, s, side) {
    const { n, lim, open } = this.fences(seg);
    const k = side > 0 ? 1 : 0;
    const u = Math.max(0, Math.min(n - 1e-6, (s / seg.length) * n));
    const i = Math.floor(u);
    return open[k][i] ? Infinity : lim[k][i] + (lim[k][i + 1] - lim[k][i]) * (u - i);
  }

  /** 每 6 公尺一格：lim 是各節點的護欄位置，open 是該格是否相通 */
  fences(seg) {
    if (seg.fence) return seg.fence;
    const n = Math.max(1, Math.ceil(seg.length / 6));
    const lim = [[], []];
    const open = [[], []];
    for (let i = 0; i <= n * 2; i++) {
      const s = (i / n / 2) * seg.length;
      const near = this.probe(seg, s);
      for (const k of [0, 1]) {
        const v = near(k ? 1 : -1);
        if (i % 2) open[k].push(v === Infinity);
        else lim[k].push(v === Infinity ? seg.hw : v);
      }
    }
    return (seg.fence = { n, lim, open });
  }

  /** 查看里程 s 處兩側：傳回函式，給定側邊後回報護欄位置 */
  probe(seg, s) {
    const z = this.height(seg, s);
    const c = along(seg.pts, seg.cum, s);
    const decks = [...this.grid.query(c.x, c.y, seg.hw + 1)].filter((q) => q !== seg && q.elev);
    return (side) => {
      const x = c.x + c.hy * side * (seg.hw + 1);
      const y = c.y - c.hx * side * (seg.hw + 1);
      let wall = seg.hw;
      for (const q of decks) {
        const p = nearestOn(q.pts, q.cum, x, y);
        if (p.s < 0.5 || p.s > q.length - 0.5 || Math.abs(this.height(q, p.s) - z) > 1) continue;
        const across = ((p.x - c.x) * c.hy - (p.y - c.y) * c.hx) * side; // 對方路中心在這一側多遠
        if (seg.oneway && q.oneway && p.hx * c.hx + p.hy * c.hy < -0.5) {
          if (across <= 0 || across > seg.hw + q.hw) continue;
          const mid = Math.min(seg.hw, Math.max(across / 2, across - q.hw)) - 0.15;
          if (mid < seg.hw * 0.6) return Infinity; // 兩向即將合併
          wall = Math.min(wall, mid);
        } else if (p.d < q.hw + 0.3) return Infinity;
      }
      return wall;
    };
  }

  /** 車身或人（半寬 r）是否碰到護欄：回傳推回路面的方向與距離 */
  rail(g, x, y, r) {
    if (!g.rail || g.p.d < 0.01) return null;
    const pen = g.p.d - (this.fence(g.seg, g.p.s, g.p.lat >= 0 ? 1 : -1) - r);
    return pen > 0 ? { nx: (g.p.x - x) / g.p.d, ny: (g.p.y - y) / g.p.d, pen } : null;
  }

  edgeHeight(e, s) {
    return e.seg.elev ? this.height(e.seg, e.pts === e.seg.pts ? s : e.len - s) : 0;
  }

  /**
   * 腳下的地面。z 是目前高度，只會踩到不高於 z + 1 的路面，因此橋上橋下互不影響。
   * 回傳 { z, road, seg, p, rail }，rail 表示人在有護欄的高架上
   */
  surface(x, y, z) {
    let deck = null;
    let flat = null;
    let walk = false;
    for (const seg of this.grid.query(x, y, 1)) {
      const p = nearestOn(seg.pts, seg.cum, x, y);
      if (seg.elev) {
        if (p.d > seg.hw + 0.6) continue;
        const h = this.height(seg, p.s);
        if (h <= z + 1 && (!deck || h > deck.z + 0.3 || (h > deck.z - 0.3 && p.d < deck.p.d))) deck = { z: h, road: true, seg, p, rail: h > 1 };
      } else if (p.d <= seg.hw) {
        if (!flat || seg.hw - p.d > flat.seg.hw - flat.p.d) flat = { z: 0, road: true, seg, p, rail: false };
      } else if (seg.walk > 1 && p.d < seg.hw + seg.walk + 3) walk = true;
    }
    if (deck && (deck.z > 0.25 || !flat)) return deck;
    return flat || { z: walk ? 0.13 : 0, road: false, seg: null, p: null, rail: false };
  }

  /** (x, y) 是否落在平面車道上；pad 是額外邊距 */
  onRoad(x, y, skip = null, pad = 0) {
    for (const seg of this.grid.query(x, y, 1)) {
      if (seg === skip || (seg.elev && pad <= 0)) continue;
      if (dist2(seg, x, y) < (seg.hw + pad) ** 2) return seg;
    }
    return null;
  }
}

/** 點到路段的距離平方；大量呼叫，因此不配置物件 */
export function dist2(seg, x, y) {
  const { pts } = seg;
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0];
    const ay = pts[i - 1][1];
    const dx = pts[i][0] - ax;
    const dy = pts[i][1] - ay;
    const L2 = dx * dx + dy * dy || 1;
    let t = ((x - ax) * dx + (y - ay) * dy) / L2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - ax - dx * t;
    const ey = y - ay - dy * t;
    const d = ex * ex + ey * ey;
    if (d < best) best = d;
  }
  return best;
}

/** 路段右側 lat 公尺處的點；side -1 是左側 */
export function beside(seg, s, lat) {
  const p = along(seg.pts, seg.cum, s);
  return { x: p.x + p.hy * lat, y: p.y - p.hx * lat, hx: p.hx, hy: p.hy };
}

/**
 * 不分單行道的最短路徑，給行人導航與執勤警車使用。
 * 回傳 { pts, cum, len }，找不到時回傳 null
 */
export function anyPath(graph, x0, y0, x1, y1) {
  const a = nearestSeg(graph, x0, y0, 120);
  const b = nearestSeg(graph, x1, y1, 120);
  if (!a || !b) return null;
  const done = (pts) => {
    const cum = cumulative(pts);
    return { pts, cum, len: cum[cum.length - 1] };
  };
  const part = (m, s) => (m.p.s <= s ? slice(m.seg.pts, m.seg.cum, m.p.s, s) : slice(m.seg.pts, m.seg.cum, s, m.p.s).reverse());
  if (a.seg === b.seg) return done(part(a, b.p.s));
  const cost = new Map([[a.seg.a, a.p.s], [a.seg.b, a.seg.len - a.p.s]]);
  const prev = new Map();
  const open = new Set(cost.keys());
  const shut = new Set();
  const goal = new Map([[b.seg.a, b.p.s], [b.seg.b, b.seg.len - b.p.s]]);
  const est = (v) => Math.hypot(v.x - x1, v.y - y1);
  let best = Infinity;
  let end = null;
  while (open.size && shut.size < 4000) {
    let v = null;
    let f = Infinity;
    for (const u of open) {
      const k = cost.get(u) + est(u);
      if (k < f) {
        f = k;
        v = u;
      }
    }
    if (f >= best) break;
    open.delete(v);
    shut.add(v);
    if (goal.has(v) && cost.get(v) + goal.get(v) < best) {
      best = cost.get(v) + goal.get(v);
      end = v;
    }
    for (const s of v.segs) {
      const u = s.a === v ? s.b : s.a;
      const c = cost.get(v) + s.len;
      if (shut.has(u) || c >= (cost.get(u) ?? Infinity)) continue;
      cost.set(u, c);
      prev.set(u, [v, s]);
      open.add(u);
    }
  }
  if (!end) return null;
  const chain = [];
  let v = end;
  while (prev.has(v)) {
    const [u, s] = prev.get(v);
    chain.unshift(s.b === v ? s.pts : [...s.pts].reverse());
    v = u;
  }
  const head = part(a, v === a.seg.a ? 0 : a.seg.len);
  const tail = part(b, end === b.seg.a ? 0 : b.seg.len).reverse();
  return done([head, ...chain, tail].flat().filter((q, i, l) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 0.02));
}
