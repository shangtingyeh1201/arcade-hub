import { LANE_W, SHOULDER_W, ROAD_CLASS } from '../config.js';
import { toXY } from './projection.js';
import { clamp, cumulative, along, nearestOn, Grid, bounds, convexHull, wrap } from './geom.js';

/**
 * GeoJSON 快照 → 路由圖。
 * 頂點是共用 OSM 節點的路口，路段 (seg) 是兩個頂點之間的道路，
 * 每個路段依單行規定拆成一或兩條有向邊 (edge)，邊上的 s 是里程、lat 是右側為正的橫向位置。
 */

/** 機車不能走的道路。OSM 常漏標高架與匝道，因此另外用路名判斷，並保留機慢車專用道 */
export function isBanned(p) {
  const name = p.name || '';
  if (/機慢車|機車/.test(name)) return false;
  if (/高架|匝道|快速道路|快速公路|大客車專用道|公車專用道|公車道/.test(name)) return true;
  if (/^motorway/.test(p.highway)) return true;
  const mc = p.motorcycle || '';
  if (/^(yes|designated|permissive)$/.test(mc)) return false;
  if (/^(no|private)$|^>/.test(mc)) return true;
  return /^(no|private)$/.test(p.motor_vehicle || p.access || '');
}

const int = (v) => {
  const n = parseInt(v, 10);
  return n > 0 && n < 12 ? n : 0;
};

function laneCounts(p, oneway) {
  const cls = p.highway.replace('_link', '');
  const base = /_link$/.test(p.highway) ? 1 : ROAD_CLASS[cls].lanes;
  const total = int(p.lanes);
  if (oneway) return [total || base, 0];
  const f = int(p['lanes:forward']);
  const b = int(p['lanes:backward']);
  const each = Math.max(1, f && b ? Math.round((f + b) / 2) : total ? Math.round(total / 2) : Math.min(base, 2));
  return [each, each];
}

export function buildGraph(snap) {
  const pos = new Map();
  const uses = new Map();
  const signalIds = new Set(snap.signals.map((s) => s[0]));
  const ways = [];

  for (const f of snap.features) {
    const p = f.properties;
    const cls = p.highway.replace('_link', '');
    if (!ROAD_CLASS[cls]) continue;
    const way = { id: f.id, p, cls, n: p.n, pts: f.geometry.coordinates.map((c) => toXY(c[0], c[1])), banned: isBanned(p) };
    const o = p['oneway:motorcycle'] ?? p.oneway ?? (/roundabout|circular/.test(p.junction || '') ? 'yes' : 'no');
    way.oneway = o === 'yes' || o === '1' || o === 'true' || o === '-1';
    if (o === '-1') {
      way.pts.reverse();
      way.n = [...way.n].reverse();
    }
    way.layer = parseInt(p.layer, 10) || (p.bridge && p.bridge !== 'no' ? 1 : 0);
    way.tunnel = Boolean(p.tunnel && p.tunnel !== 'no');
    ways.push(way);
    if (way.banned) continue;
    way.n.forEach((id, i) => {
      pos.set(id, way.pts[i]);
      const end = i === 0 || i === way.n.length - 1 || signalIds.has(id);
      uses.set(id, (uses.get(id) || 0) + (end ? 2 : 1));
    });
  }

  const verts = new Map();
  const segs = [];
  const edges = [];
  const deco = [];
  const vert = (id) => {
    let v = verts.get(id);
    if (!v) {
      const [x, y] = pos.get(id);
      v = { id, x, y, out: [], in: [], segs: [], cluster: null };
      verts.set(id, v);
    }
    return v;
  };

  for (const way of ways) {
    const [lf, lb] = laneCounts(way.p, way.oneway);
    // 巷弄實際上很窄，不加路肩
    const alley = !way.oneway && ROAD_CLASS[way.cls].rank <= 1;
    const width = alley ? 7 : (lf + lb) * LANE_W + (way.oneway ? SHOULDER_W + 0.3 : SHOULDER_W * 2);
    const common = {
      way: way.id, name: way.p.name || '', cls: way.cls, rank: ROAD_CLASS[way.cls].rank,
      link: /_link$/.test(way.p.highway), oneway: way.oneway, layer: way.layer, tunnel: way.tunnel, width, hw: width / 2
    };
    if (way.banned) {
      deco.push({ ...common, pts: way.pts, cum: cumulative(way.pts), banned: true });
      continue;
    }
    let start = 0;
    for (let i = 1; i < way.n.length; i++) {
      if (i < way.n.length - 1 && uses.get(way.n[i]) < 2) continue;
      const pts = way.pts.slice(start, i + 1);
      const a = vert(way.n[start]);
      const b = vert(way.n[i]);
      start = i;
      const cum = cumulative(pts);
      const len = cum[cum.length - 1];
      if (len < 0.2) continue;
      const seg = { ...common, id: segs.length, pts, cum, len, a, b, edges: [] };
      segs.push(seg);
      a.segs.push(seg);
      b.segs.push(seg);
      const speed = ROAD_CLASS[way.cls].speed * (common.link ? 0.7 : 1);
      const mk = (from, to, epts, lanes) => {
        const e = {
          id: edges.length, seg, from, to, pts: epts, cum: epts === pts ? cum : cumulative(epts), len, lanes,
          name: seg.name, speed, stop: null, hw: seg.hw,
          lane0: way.oneway ? -seg.hw + 0.3 : 0
        };
        edges.push(e);
        seg.edges.push(e);
        from.out.push(e);
        to.in.push(e);
        return e;
      };
      const fwd = mk(a, b, pts, lf);
      if (!way.oneway) {
        const rev = mk(b, a, [...pts].reverse(), lb);
        fwd.rev = rev;
        rev.rev = fwd;
      }
    }
  }

  widenInner(segs);
  markMainComponent(verts);
  const grid = new Grid(80);
  for (const s of segs) grid.insert(s, ...bounds(s.pts, s.hw));

  const restrict = new Map();
  for (const [kind, from, via, to] of snap.restrictions || []) {
    const k = `${from}|${via}`;
    if (!restrict.has(k)) restrict.set(k, []);
    restrict.get(k).push([kind.startsWith('only'), to]);
  }

  const g = { verts, segs, edges, deco, grid, restrict, meta: snap.meta || {} };
  g.clusters = buildClusters(g, snap.signals);
  buildCrosswalks(g, snap.crossings || []);
  buildBusStops(g, snap.busStops || []);
  return g;
}

/** 只讓起終點與車流落在能互相抵達的主要連通區 */
function markMainComponent(verts) {
  const reach = (start, dir) => {
    const seen = new Set([start]);
    const stack = [start];
    while (stack.length) {
      const v = stack.pop();
      for (const e of v[dir]) {
        const w = dir === 'out' ? e.to : e.from;
        if (!seen.has(w)) {
          seen.add(w);
          stack.push(w);
        }
      }
    }
    return seen;
  };
  let best = new Set();
  const tried = new Set();
  for (const v of verts.values()) {
    if (tried.has(v) || !v.out.length || !v.in.length) continue;
    const f = reach(v, 'out');
    const b = reach(v, 'in');
    const both = new Set();
    for (const w of f) if (b.has(w)) both.add(w);
    for (const w of both) tried.add(w);
    tried.add(v);
    if (both.size > best.size) best = both;
    if (best.size > verts.size / 2) break;
  }
  for (const v of best) v.main = true;
}

// ==================== 號誌路口群 ====================
export const headingOf = (p) => Math.atan2(p.hy, p.hx);

function buildClusters(g, signals) {
  // 同一個大路口在 OSM 會有多個號誌點，先依距離合併
  const groups = [];
  for (const s of signals) {
    const [x, y] = toXY(s[1], s[2]);
    let hit = null;
    for (const c of groups) if (Math.hypot(c.x - x, c.y - y) < 32) { hit = c; break; }
    if (hit) {
      hit.pts.push([x, y]);
      hit.ids.push(s[0]);
      hit.x = hit.pts.reduce((a, p) => a + p[0], 0) / hit.pts.length;
      hit.y = hit.pts.reduce((a, p) => a + p[1], 0) / hit.pts.length;
    } else groups.push({ x, y, pts: [[x, y]], ids: [s[0]] });
  }
  const near = new Grid(60);
  groups.forEach((c) => near.insert(c, c.x, c.y, c.x, c.y));
  const sigOwner = new Map();
  for (const c of groups) for (const id of c.ids) sigOwner.set(id, c);

  for (const v of g.verts.values()) {
    const own = sigOwner.get(v.id);
    if (own) {
      v.cluster = own;
      continue;
    }
    if (v.segs.length < 3) continue;
    let bd = 26;
    for (const c of near.query(v.x, v.y, 60)) {
      for (const p of c.pts) {
        const d = Math.hypot(p[0] - v.x, p[1] - v.y);
        if (d < bd) {
          bd = d;
          v.cluster = c;
        }
      }
    }
  }
  for (const v of g.verts.values()) if (v.cluster) (v.cluster.verts ||= new Set()).add(v);

  const clusters = [];
  for (const c of groups) {
    if (!c.verts) continue;
    // 太短的進場邊併入路口，停止線才不會落在橫向車道上
    for (let pass = 0; pass < 3; pass++) {
      for (const v of [...c.verts]) {
        for (const s of v.segs) {
          const o = s.a === v ? s.b : s.a;
          if (!o.cluster && s.len < 14) {
            o.cluster = c;
            c.verts.add(o);
          }
        }
      }
    }
    finishCluster(c, clusters.length);
    if (c.approaches.length) clusters.push(c);
    else for (const v of c.verts) v.cluster = null;
  }
  return clusters;
}

function finishCluster(c, id) {
  const vs = [...c.verts];
  c.id = id;
  c.x = vs.reduce((a, v) => a + v.x, 0) / vs.length;
  c.y = vs.reduce((a, v) => a + v.y, 0) / vs.length;
  c.layer = Math.max(...vs.flatMap((v) => v.segs.map((s) => s.layer)));
  const segs = new Set(vs.flatMap((v) => v.segs));

  /** 從路口往外退，直到離開所有橫向道路 */
  const setback = (e, atEnd) => {
    const p0 = along(e.pts, e.cum, atEnd ? e.len : 0);
    const h = headingOf(p0);
    const cross = [];
    for (const s of segs) {
      if (s === e.seg) continue;
      const mid = along(s.pts, s.cum, s.len / 2);
      const d = Math.abs(wrap(headingOf(mid) - h));
      if (Math.min(d, Math.PI - d) > 0.6) cross.push(s);
    }
    const max = Math.min(e.len * 0.6, 34);
    let t = 0;
    for (; t < max; t++) {
      const p = along(e.pts, e.cum, atEnd ? e.len - t : t);
      if (cross.every((s) => nearestOn(s.pts, s.cum, p.x, p.y).d > s.hw + 4.5)) break;
    }
    return Math.min(t, max);
  };

  c.approaches = [];
  c.exits = [];
  const corners = vs.map((v) => [v.x, v.y]);
  const mouth = (e, s) => {
    const p = along(e.pts, e.cum, s);
    corners.push([p.x + p.hy * e.hw, p.y - p.hx * e.hw], [p.x - p.hy * e.hw, p.y + p.hx * e.hw]);
  };
  for (const v of vs) {
    for (const e of v.in) {
      if (c.verts.has(e.from)) continue;
      const s = e.len - setback(e, true);
      const p = along(e.pts, e.cum, s);
      e.stop = { s, x: p.x, y: p.y, hx: p.hx, hy: p.hy, heading: headingOf(p), cluster: c, edge: e, phase: 0 };
      c.approaches.push(e.stop);
      mouth(e, s);
    }
    for (const e of v.out) {
      if (c.verts.has(e.to)) continue;
      const s = setback(e, false);
      const p = along(e.pts, e.cum, s);
      c.exits.push({ edge: e, s, heading: headingOf(p), x: p.x, y: p.y });
      mouth(e, s);
    }
  }
  c.hull = convexHull(corners);
  c.r = Math.max(8, ...corners.map((p) => Math.hypot(p[0] - c.x, p[1] - c.y)));

  // 相位：等級最高的進場方向為主幹道，與它夾角大的歸為支道
  const main = [...c.approaches].sort((a, b) => b.edge.seg.rank - a.edge.seg.rank || b.edge.lanes - a.edge.lanes)[0];
  if (!main) return;
  c.axis = main.heading;
  for (const a of c.approaches) {
    const d = Math.abs(wrap(a.heading - c.axis));
    a.phase = Math.min(d, Math.PI - d) > Math.PI / 4 ? 1 : 0;
  }
  c.two = c.approaches.some((a) => a.phase === 1);

  // 待轉區：畫在「由右側來、往左側去」的那個進場口前方
  for (const a of c.approaches) {
    a.hook = null;
    if (a.edge.lanes < 3) continue;
    const want = a.heading + Math.PI / 2;
    const z = c.approaches
      .filter((b) => b.phase !== a.phase && Math.abs(wrap(b.heading - want)) < 0.8)
      .sort((p, q) => Math.abs(wrap(p.heading - want)) - Math.abs(wrap(q.heading - want)) || q.edge.lanes - p.edge.lanes)[0];
    if (!z) continue;
    const lat = clamp(z.edge.hw - 3.4, 0, 20);
    a.hook = { x: z.x + z.hx * 7 + z.hy * lat, y: z.y + z.hy * 7 - z.hx * lat, hx: z.hx, hy: z.hy, w: 4.4, l: 4, gate: z };
  }
}

// ==================== 斑馬線與站牌 ====================
function buildCrosswalks(g, crossings) {
  const list = [];
  const grid = new Grid(60);
  const add = (cw) => {
    cw.id = list.length;
    list.push(cw);
    grid.insert(cw, cw.x, cw.y, cw.x, cw.y);
  };
  for (const c of g.clusters) {
    for (const a of c.approaches) {
      add({ x: a.x + a.hx * 2.6, y: a.y + a.hy * 2.6, hx: a.hx, hy: a.hy, hw: a.edge.hw, seg: a.edge.seg, approach: a });
    }
  }
  for (const [, lon, lat] of crossings) {
    const [x, y] = toXY(lon, lat);
    if ([...grid.query(x, y, 25)].some((c) => Math.hypot(c.x - x, c.y - y) < 22)) continue;
    const m = nearestSeg(g, x, y, 3);
    if (!m || m.seg.len < 24 || m.p.s < 8 || m.p.s > m.seg.len - 8) continue;
    if (g.clusters.some((c) => Math.abs(c.x - x) < 60 && Math.hypot(c.x - x, c.y - y) < c.r + 14)) continue;
    add({ x: m.p.x, y: m.p.y, hx: m.p.hx, hy: m.p.hy, hw: m.seg.hw, seg: m.seg, approach: null });
  }
  g.crosswalks = list;
  g.crosswalkGrid = grid;
}

function buildBusStops(g, stops) {
  g.busStops = [];
  for (const [, lon, lat, name] of stops) {
    const [x, y] = toXY(lon, lat);
    let best = null;
    let bd = 30;
    for (const seg of g.grid.query(x, y, 30)) {
      if (seg.rank < 2 || seg.link) continue;
      for (const e of seg.edges) {
        const p = nearestOn(e.pts, e.cum, x, y);
        // 站牌在行進方向右側
        const cost = p.d + (p.lat < 0 ? 12 : 0);
        if (cost < bd && p.s > 12 && p.s < (e.stop ? e.stop.s - 14 : e.len - 6)) {
          bd = cost;
          best = { e, s: p.s };
        }
      }
    }
    if (!best) continue;
    const list = (best.e.busStops ||= []);
    if (list.some((b) => Math.abs(b.s - best.s) < 25)) continue;
    const b = { s: best.s, name, edge: best.e };
    list.push(b);
    g.busStops.push(b);
  }
}

// ==================== 查詢 ====================
export function nearestSeg(g, x, y, r) {
  let best = null;
  for (const seg of g.grid.query(x, y, r)) {
    const p = nearestOn(seg.pts, seg.cum, x, y);
    if (p.d <= r && (!best || p.d < best.p.d)) best = { seg, p };
  }
  return best;
}

/** 依座標、路名、方位角（度，北 0 東 90）找最合適的有向邊 */
export function matchEdge(g, x, y, { name, head } = {}, r = 160) {
  const want = head == null ? null : ((90 - head) * Math.PI) / 180;
  let best = null;
  let bc = Infinity;
  for (const seg of g.grid.query(x, y, r)) {
    for (const e of seg.edges) {
      if (!e.from.main || !e.to.main) continue;
      const p = nearestOn(e.pts, e.cum, x, y);
      let cost = p.d;
      if (name && e.name !== name) cost += 400;
      if (want != null) {
        const d = Math.abs(wrap(Math.atan2(p.hy, p.hx) - want));
        if (d > 1) cost += 300;
        cost += d * 10;
      }
      if (cost < bc) {
        bc = cost;
        best = { edge: e, s: p.s, d: p.d };
      }
    }
  }
  return best;
}

/** 車道中心的橫向位置（右側為正），lane 0 是最內側 */
export const laneLat = (e, lane) => Math.min(e.lane0 + (lane + 0.5) * LANE_W, e.hw - 1.7);

/**
 * OSM 常把路口內的短路段標成較少車道，路面會突然縮窄。
 * 同名且直行相接的短路段沿用前後較寬的路面。
 */
function widenInner(segs) {
  const dir = (s, v) => { // 由 v 往路段內的方向
    const p = s.a === v ? s.pts : [...s.pts].reverse();
    const L = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) || 1;
    return [(p[1][0] - p[0][0]) / L, (p[1][1] - p[0][1]) / L];
  };
  for (let pass = 0; pass < 4; pass++) {
    for (const s of segs) {
      if (s.len > 45 || s.rank < 2 || s.link || !s.name) continue;
      let hw = s.hw;
      for (const v of [s.a, s.b]) {
        const d = dir(s, v);
        for (const o of v.segs) {
          if (o === s || o.name !== s.name || o.oneway !== s.oneway || o.layer !== s.layer) continue;
          const q = dir(o, v);
          if (d[0] * q[0] + d[1] * q[1] < -0.85) hw = Math.max(hw, Math.min(o.hw, s.len > 25 ? o.hw - 1.6 : o.hw));
        }
      }
      if (hw <= s.hw + 0.1) continue;
      s.hw = hw;
      s.width = hw * 2;
      for (const e of s.edges) {
        e.hw = hw;
        if (s.oneway) e.lane0 = -hw + 0.3;
        e.lanes = Math.max(e.lanes, Math.floor((hw - e.lane0 - SHOULDER_W) / LANE_W + 0.01));
      }
    }
  }
}
