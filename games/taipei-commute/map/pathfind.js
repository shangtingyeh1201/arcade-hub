import { toXY } from './projection.js';
import { cumulative, along, wrap, hash } from './geom.js';
import { matchEdge } from './graph.js';

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(k, v) {
    const a = this.a;
    let i = a.push([k, v]) - 1;
    while (i) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        let m = i;
        const l = 2 * i + 1;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (l + 1 < a.length && a[l + 1][0] < a[m][0]) m = l + 1;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top[1];
  }
}

/** 從邊 e 接到邊 f 是否合法（禁轉、迴轉） */
export function canTurn(g, e, f) {
  if (f === e.rev) return e.to.out.length === 1;
  const rules = g.restrict.get(`${e.seg.way}|${e.to.id}`);
  if (!rules) return true;
  const only = rules.filter((r) => r[0]);
  if (only.length && !only.some((r) => r[1] === f.seg.way)) return false;
  return !rules.some((r) => !r[0] && r[1] === f.seg.way && f.seg.way !== e.seg.way);
}

const endHead = (e) => { const p = along(e.pts, e.cum, Math.max(0, e.len - 2)); return Math.atan2(p.hy, p.hx); };
const startHead = (e) => { const p = along(e.pts, e.cum, Math.min(e.len, 2)); return Math.atan2(p.hy, p.hx); };
const VMAX = 22;

/** A*：狀態是有向邊，才能處理禁轉。回傳含首尾的邊序列 */
export function findPath(g, from, to) {
  if (from === to) return [from];
  const cost = new Map([[from, 0]]);
  const prev = new Map();
  const done = new Set();
  const heap = new Heap();
  const h = (e) => Math.hypot(e.to.x - to.from.x, e.to.y - to.from.y) / VMAX;
  heap.push(h(from), from);
  while (heap.size) {
    const e = heap.pop();
    if (done.has(e)) continue;
    done.add(e);
    if (e === to) {
      const path = [e];
      while (prev.has(path[0])) path.unshift(prev.get(path[0]));
      return path;
    }
    for (const f of e.to.out) {
      if (done.has(f) || !canTurn(g, e, f)) continue;
      const turn = Math.abs(wrap(startHead(f) - endHead(e)));
      const c = cost.get(e) + f.len / f.speed + (turn > 0.7 ? 5 : 0) + (turn > 2.3 ? 60 : 0) + (f.stop ? 5 : 0);
      if (c < (cost.get(f) ?? Infinity)) {
        cost.set(f, c);
        prev.set(f, e);
        heap.push(c + h(f), f);
      }
    }
  }
  return null;
}

/** 把邊序列組成一條帶里程的路線 */
export function makeRoute(path, startS = 0, endS = null) {
  const pts = [];
  const spans = [];
  let d = 0;
  path.forEach((e, i) => {
    const a = i === 0 ? startS : 0;
    const b = i === path.length - 1 && endS != null ? endS : e.len;
    const first = along(e.pts, e.cum, a);
    const seg = [[first.x, first.y]];
    for (let k = 0; k < e.pts.length; k++) if (e.cum[k] > a + 0.01 && e.cum[k] < b - 0.01) seg.push(e.pts[k]);
    const last = along(e.pts, e.cum, b);
    seg.push([last.x, last.y]);
    spans.push({ e, d0: d, d1: d + Math.max(0, b - a), s0: a });
    d += Math.max(0, b - a);
    for (const p of seg) {
      const q = pts[pts.length - 1];
      if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.02) pts.push(p);
    }
  });
  const cum = cumulative(pts);
  const route = { path, spans, pts, cum, len: cum[cum.length - 1], edgeSet: new Set(path) };
  route.turns = findTurns(route);
  route.jams = makeJams(route);
  return route;
}

export function routeVia(g, via) {
  const marks = via.map((v) => {
    const [x, y] = toXY(v.lon, v.lat);
    return matchEdge(g, x, y, v);
  });
  if (marks.some((m) => !m)) return null;
  let path = [marks[0].edge];
  for (let i = 1; i < marks.length; i++) {
    const part = findPath(g, path[path.length - 1], marks[i].edge);
    if (!part) return null;
    path = path.concat(part.slice(1));
  }
  return makeRoute(path, marks[0].s, marks[marks.length - 1].s);
}

export function spanAt(route, d) {
  let lo = 0;
  let hi = route.spans.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (route.spans[m].d0 <= d) lo = m;
    else hi = m - 1;
  }
  return route.spans[lo];
}

/** 轉彎節點：比較路口前後的方向，同一路口只留一個 */
function findTurns(route) {
  const { pts, cum, len, spans } = route;
  const dir = (a, b) => {
    const p = along(pts, cum, Math.max(0, a));
    const q = along(pts, cum, Math.min(len, b));
    return Math.atan2(q.y - p.y, q.x - p.x);
  };
  const raw = [];
  for (let i = 1; i < spans.length; i++) {
    const d = spans[i].d0;
    const v = spans[i].e.from;
    if (v.segs.length < 3 && !v.cluster) continue;
    const reach = v.cluster ? Math.min(30, v.cluster.r + 4) : 12;
    const ang = wrap(dir(d + reach, d + reach + 12) - dir(d - reach - 12, d - reach));
    if (Math.abs(ang) > 0.65) raw.push({ d, ang, cluster: v.cluster });
  }
  const out = [];
  for (const t of raw) {
    const last = out[out.length - 1];
    if (last && (t.d - last.end < 32 || (t.cluster && t.cluster === last.cluster))) {
      last.end = t.d;
      if (Math.abs(t.ang) > Math.abs(last.ang)) last.ang = t.ang;
    } else out.push({ ...t, end: t.d });
  }
  return out.map((t) => {
    let name = '';
    for (const s of spans) if (s.d0 >= t.end - 1 && s.d1 - s.d0 > 12 && s.e.name) { name = s.e.name; break; }
    // 進場口：決定要不要兩段式左轉
    let gate = null;
    const came = dir(t.d - 45, t.d - 20);
    for (const s of spans) {
      if (s.d0 > t.end) break;
      // 大路口內部可能還有號誌，只認與進場方向一致的那一個
      if (s.e.stop && s.d1 > t.d - 60 && Math.abs(wrap(s.e.stop.heading - came)) < 0.8) gate = s.e.stop;
    }
    const kind = Math.abs(t.ang) > 2.4 ? 'uturn' : t.ang > 0 ? 'left' : 'right';
    return { d: (t.d + t.end) / 2, kind, name, hook: kind === 'left' && gate?.hook ? gate.hook : null, gate };
  });
}

/** 壅塞路段：0 順暢、1 車多、2 壅塞。大路口前較容易塞 */
function makeJams(route) {
  const STEP = 180;
  const out = [];
  for (let d = 0, i = 0; d < route.len; d += STEP, i++) {
    const e = spanAt(route, d).e;
    const r = hash(e.seg.way * 7 + i);
    const busy = e.seg.rank >= 3 ? 0.12 : -0.15;
    out.push(r + busy > 0.82 ? 2 : r + busy > 0.5 ? 1 : 0);
  }
  return { step: STEP, levels: out };
}
export const jamAt = (route, d) => route.jams.levels[Math.max(0, Math.min(route.jams.levels.length - 1, Math.floor(d / route.jams.step)))] || 0;

/** 從路線終點往回截取 meters 公尺，起點避開路口 */
export function tailRoute(route, meters) {
  if (route.len <= meters + 150) return route;
  let d = route.len - meters;
  for (let k = 0; k < 400; k += 5) {
    const s = spanAt(route, d - k);
    if (s.d1 - s.d0 > 45 && s.e.seg.rank >= 2 && d - k - s.d0 > 8 && s.d1 - (d - k) > 34) {
      d -= k;
      break;
    }
  }
  const i = route.spans.indexOf(spanAt(route, d));
  const sp = route.spans[i];
  const last = route.spans[route.spans.length - 1];
  return makeRoute(route.path.slice(i), sp.s0 + d - sp.d0, last.s0 + last.d1 - last.d0);
}
