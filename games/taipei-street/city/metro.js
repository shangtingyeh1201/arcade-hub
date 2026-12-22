import { Grid, along, bounds, clamp, cumulative, lerp, nearestOn, slice } from '../../taipei-commute/map/geom.js';
import { overlap } from '../../taipei-commute/sim/collision.js';
import { support, feet } from './piers.js';
import { SITES } from './sites.js';

/**
 * 台北捷運：高架軌道、車站與出入口的位置與尺寸，畫面、碰撞與模擬共用同一份資料。
 * 車站用「沿軌道的里程 s、往右的距離 l」描述，月台會跟著軌道轉彎。
 */
export const RISE = 1.05; // 月台比軌面高
const DROP = 5.4; // 穿堂層比軌面低
const CURB = 0.13;
const PITCH = 1.9; // 樓梯水平長度與高度的比
const STAIR_W = 2.4;
export const HALL = 20; // 穿堂半長
const PIER_GAP = 28;
export const BOX = { len: 6.6, wid: 2.3, h: 2.9 }; // 地下站出入口
/** 真實出口的雨棚尺寸，從大到小試，放得下就用 */
const CANOPY = [[15, 5], [13, 4.4], [11, 3.6], [9, 3], [BOX.len, BOX.wid]];
/** 高架站月台長度，配合列車 */
const PLATFORM = { BR: 64, Y: 76, R: 146 };

const local = (p, f, l) => ({ x: p.x + p.hx * f + p.hy * l, y: p.y + p.hy * f - p.hx * l, hx: p.hx, hy: p.hy });
const rect = (p, len, wid, o = {}) => ({ x: p.x, y: p.y, hx: p.hx, hy: p.hy, len, wid, ...o });
const quad = (r) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([f, l]) => local(r, (f * r.len) / 2, (-l * r.wid) / 2)).map((q) => [q.x, q.y]);

export class Metro {
  constructor(data, roads, blocks) {
    this.roads = roads;
    this.keep = new Grid(30); // 不可蓋房子的範圍
    this.at = new Grid(60); // 高架站
    this.lines = data.lines;
    this.paths = data.paths || [];
    const color = Object.fromEntries(data.lines.map((l) => [l.id, l.color]));
    const name = Object.fromEntries(data.lines.map((l) => [l.id, l.name]));
    this.runs = [];
    for (const line of data.lines) {
      for (const raw of line.runs) {
        const pts = [];
        const z = [];
        const gap = [];
        for (let i = 0; i < raw.length; i += 4) {
          pts.push([raw[i], raw[i + 1]]);
          z.push(raw[i + 2]);
          gap.push(raw[i + 3]);
        }
        const cum = cumulative(pts);
        this.runs.push({ line, id: this.runs.length, pts, cum, z, gap, len: cum.at(-1), stops: [], piers: [] });
      }
    }
    this.stations = data.stations.map((s, id) => ({ ...s, id, title: `捷運${s.name}${s.name.endsWith('站') ? '' : '站'}`, lines: s.codes.map((c) => ({ code: c, id: c.replace(/\d+/, ''), color: color[c.replace(/\d+/, '')], name: name[c.replace(/\d+/, '')] })), gates: [], stairs: [], floors: [], ...SITES[s.name] }));
    for (const run of this.runs) {
      this.lower(run);
      this.lift(run);
      this.fence(run);
    }
    for (const st of this.stations) if (st.up) this.raise(st);
    this.demolish(blocks);
    for (const st of this.stations) if (st.exits) this.site(st, blocks);
    for (const st of this.stations) if (st.run) this.climb(st, blocks);
    for (const st of this.stations) if (!st.run && !st.exits) this.dig(st, blocks);
    for (const run of this.runs) {
      run.stops.sort((a, b) => a.s - b.s);
      this.stand(run, blocks);
    }
  }

  /** 軌道里程 s 處的位置、方向、軌面高度與兩軌間距 */
  point(run, s) {
    const p = along(run.pts, run.cum, clamp(s, 0, run.len));
    const { cum } = run;
    let i = Math.min(cum.length - 2, Math.max(0, Math.floor((s / run.len) * (cum.length - 1))));
    while (i > 0 && cum[i] > s) i--;
    while (i < cum.length - 2 && cum[i + 1] < s) i++;
    const t = clamp((s - cum[i]) / (cum[i + 1] - cum[i] || 1), 0, 1);
    return { ...p, z: lerp(run.z[i], run.z[i + 1], t), gap: lerp(run.gap[i], run.gap[i + 1], t) };
  }

  spot(st, s, l) {
    return local(this.point(st.run, st.s + s), 0, l);
  }

  /** 沿街樓梯與天橋離軌道較遠，用車站中心的直線座標，才不會被軌道的彎折打斷 */
  street(st, s, l) {
    return local({ x: st.x, y: st.y, hx: Math.cos(st.h), hy: Math.sin(st.h) }, s, l);
  }

  protect(r) {
    this.keep.insert(r, ...bounds(quad(r)));
  }

  /** 指定軌面高度的車站：站區整段放低，兩端用緩坡接回 */
  lower(run) {
    for (const st of this.stations) {
      if (!st.rail || !st.up) continue;
      const n = nearestOn(run.pts, run.cum, st.x, st.y);
      if (n.d > 20) continue;
      run.z = run.z.map((z, i) => (z > 4.2 ? Math.min(z, st.rail + Math.max(0, Math.abs(run.cum[i] - n.s) - 135) * 0.03) : z));
    }
  }

  /** 軌道要從高架道路上方跨過去：沿線先抬高，再用緩坡接回原本的高度；車站範圍保持水平 */
  lift(run) {
    const { roads } = this;
    const n = run.pts.length;
    const need = run.pts.map(([x, y], i) => {
      let z = 0;
      const w = run.gap[i] / 2 + 3;
      for (const s of roads.grid.query(x, y, w)) {
        if (!s.elev) continue;
        const q = nearestOn(s.pts, s.cum, x, y);
        if (q.d < s.hw + w) z = Math.max(z, roads.height(s, q.s) > 1.5 ? roads.height(s, q.s) + 7.4 : 0);
      }
      return run.z[i] > 4.2 ? z : 0;
    });
    const spans = this.stations.filter((st) => st.up && st.codes.some((c) => c.startsWith(run.line.id))).map((st) => ({ q: nearestOn(run.pts, run.cum, st.x, st.y), L: (st.L || PLATFORM[run.line.id] / 2) + 12 })).filter(({ q }) => q.d < 60)
      .map(({ q, L }) => run.cum.flatMap((c, i) => (Math.abs(c - q.s) < L ? [i] : [])));
    for (const span of spans) {
      const top = Math.max(...span.map((i) => need[i]));
      if (top) for (const i of span) need[i] = top + 4; // 月台下面還有一層穿堂
    }
    const z = run.z.map((v, i) => Math.max(v, need[i]));
    for (let k = 0; k < 4; k++) {
      for (let i = 1; i < n; i++) z[i] = Math.max(z[i], z[i - 1] - 0.6);
      for (let i = n - 2; i >= 0; i--) z[i] = Math.max(z[i], z[i + 1] - 0.6);
      for (const span of spans) {
        const top = Math.max(...span.map((i) => z[i]));
        for (const i of span) z[i] = top;
      }
    }
    run.z = z;
  }

  /** 軌道沿線淨空 */
  fence(run) {
    for (let s = 5; s < run.len; s += 10) {
      const p = this.point(run, s);
      this.protect(rect(p, 11, p.gap + 6.4, { z: p.z - 2.4 }));
    }
  }

  // ==================== 高架站 ====================
  raise(st) {
    let best = null;
    for (const run of this.runs) {
      if (!st.codes.some((c) => c.startsWith(run.line.id) && /^\d+$/.test(c.slice(run.line.id.length)))) continue;
      const n = nearestOn(run.pts, run.cum, st.x, st.y);
      if (!best || n.d < best.d) best = { d: n.d, run, s: n.s };
    }
    if (!best || best.d > 60) return;
    const { run } = best;
    const L = st.L || PLATFORM[run.line.id] / 2;
    const s = clamp(best.s, L + 2, run.len - L - 2);
    const mid = this.point(run, s);
    if (mid.z < 8) return;
    const gaps = [];
    for (let d = -L; d <= L; d += 5) gaps.push(this.point(run, s + d).gap);
    const wide = Math.max(...gaps);
    const slim = Math.min(...gaps);
    const island = slim >= 8;
    const [p0, p1] = island ? [0, slim / 2 - 1.65] : [wide / 2 + 1.65, st.p1 || wide / 2 + 5.6];
    const half = island ? wide / 2 + 2.3 : p1;
    const piece = slice(run.pts, run.cum, Math.max(0, s - L - 30), Math.min(run.len, s + L + 30));
    const top = mid.z + RISE;
    const hall = st.over ? top + 4.6 : mid.z - DROP;
    const deck = st.over ? top : hall; // 沿街樓梯接到哪一層
    Object.assign(st, { run, s, h: Math.atan2(mid.hy, mid.hx), L, island, p0, p1, half, top, hall, deck, hallL: st.hallL || HALL, reach: deck * PITCH, x: mid.x, y: mid.y, near: { pts: piece, cum: cumulative(piece), s0: Math.max(0, s - L - 30) } });
    run.stops.push(st);
    for (let d = -L; d < L; d += 10) this.protect(rect(this.point(run, s + d + 5), 11, half * 2 + 2, { z: st.over ? mid.z - 4 : hall - 1 }));
    this.at.insert(st, ...bounds(piece, 45));
    this.build(st);
  }

  /** 月台、穿堂與站內樓梯的樓面：{ s0, s1, l0, l1, z0, z1 } */
  build(st) {
    const { L, p0, p1, half, top, hall } = st;
    const flat = (s0, s1, l0, l1, z, kind) => st.floors.push({ s0, s1, l0: Math.min(l0, l1), l1: Math.max(l0, l1), z0: z, z1: z, kind });
    const [a, b] = [3, 15];
    if (st.over) {
      // 樓梯從月台往上到穿堂：月台完整，穿堂樓板留樓梯口
      const { hallL } = st;
      const e = p1 - 1.8;
      flat(-hallL, a, -half, half, hall, 'hall');
      flat(b, hallL, -half, half, hall, 'hall');
      flat(a, b, -e, e, hall, 'hall');
      for (const k of [1, -1]) {
        flat(-L, L, k * p0, k * p1, top, 'platform');
        st.floors.push({ s0: a, s1: b, l0: Math.min(k * e, k * p1), l1: Math.max(k * e, k * p1), z0: hall, z1: top, kind: 'ramp' });
      }
      return;
    }
    flat(-HALL, HALL, -half, half, hall, 'hall');
    if (st.island) {
      flat(-L, a, -p1, p1, top, 'platform');
      flat(b, L, -p1, p1, top, 'platform');
      for (const k of [1, -1]) flat(a, b, k * 0.95, k * p1, top, 'platform');
      st.floors.push({ s0: a, s1: b, l0: -0.95, l1: 0.95, z0: hall, z1: top, kind: 'ramp' });
    } else {
      for (const k of [1, -1]) {
        flat(-L, L, k * p0, k * (p1 - 1.8), top, 'platform');
        flat(-L, a, k * (p1 - 1.8), k * p1, top, 'platform');
        flat(b, L, k * (p1 - 1.8), k * p1, top, 'platform');
        st.floors.push({ s0: a, s1: b, l0: Math.min(k * (p1 - 1.8), k * p1), l1: Math.max(k * (p1 - 1.8), k * p1), z0: hall, z1: top, kind: 'ramp' });
      }
    }
  }

  /** 軌道或站體壓到的 OSM 建物不蓋（多半就是車站本身） */
  demolish(blocks) {
    for (const r of new Set([...this.keep.cells?.values() || []].flat())) this.raze(r, blocks);
  }

  raze(r, blocks) {
    const R = Math.hypot(r.len, r.wid) / 2;
    for (const o of blocks.osm.query(r.x, r.y, R)) if (o.ok !== false && touches(o.poly, r)) o.ok = false;
  }

  /** 沿街樓梯：從人行道爬到穿堂層，過馬路的部分是天橋 */
  climb(st, blocks, raze = false) {
    for (const side of st.sides || [1, -1]) {
      let best = null;
      for (const s of [0, 3.5, -3.5, 7, -7, 10.5, -10.5, 14, -14, 16.5, -16.5]) {
        for (const dir of [1, -1]) {
          for (let l = st.half + 0.4; l < 38; l += 0.6) {
            if (best && l >= best.l) break;
            if (this.fits(st, s, dir, side, l, raze ? null : blocks)) {
              best = { s, dir, l };
              break;
            }
          }
        }
      }
      if (!best) continue;
      if (raze && st.stairs.length) break;
      const { s, dir, l } = best;
      const foot = s + dir * st.reach;
      const [l0, l1] = [side * l, side * (l + STAIR_W)].sort((a, b) => a - b);
      const arm = [s - dir * 3, s].sort((a, b) => a - b);
      st.floors.push({ s0: Math.min(s, foot), s1: Math.max(s, foot), l0, l1, z0: dir > 0 ? st.deck : CURB, z1: dir > 0 ? CURB : st.deck, kind: 'stair' });
      st.floors.push({ s0: arm[0], s1: arm[1], l0: Math.min(side * (st.half - 0.6), side * (l + STAIR_W)), l1: Math.max(side * (st.half - 0.6), side * (l + STAIR_W)), z0: st.deck, z1: st.deck, kind: 'bridge' });
      const door = this.street(st, foot + dir * 1.1, side * (l + STAIR_W / 2));
      st.stairs.push({ s, dir, side, l, foot, ...door });
      // 樓梯下方較矮的部分走不過去
      const mid = this.street(st, foot - dir * st.reach * 0.27, side * (l + STAIR_W / 2));
      const low = rect(mid, st.reach * 0.34, STAIR_W);
      blocks.solids.insert({ poly: ccw(quad(low)), over: 0.45 }, ...bounds(quad(low)));
      const post = this.street(st, s - dir * 1.5, side * (l + STAIR_W - 0.4));
      if (!this.roads.onRoad(post.x, post.y, null, 0.5)) {
        st.stairs.at(-1).post = post;
        const c = [post.x, post.y, 0.3];
        blocks.solids.insert({ c, over: 3 }, c[0] - 0.4, c[1] - 0.4, c[0] + 0.4, c[1] + 0.4);
      }
      this.protect(rect(this.street(st, s + dir * (st.reach - 3) / 2, side * (l + STAIR_W / 2)), st.reach + 6, STAIR_W + 1.2, { z: 0 }));
      const w = l + STAIR_W - st.half;
      this.protect(rect(this.street(st, s - dir * 1.5, side * (st.half + w / 2)), 4, w + 1, { z: st.deck - 1 }));
      if (raze) {
        this.raze(rect(this.street(st, s + dir * st.reach / 2, side * (l + STAIR_W / 2)), st.reach + 5, STAIR_W + 0.6), blocks);
        this.raze(rect(this.street(st, s - dir * 1.5, side * (st.half + w / 2)), 3.4, w), blocks);
      }
    }
    if (!st.stairs.length && !raze) this.climb(st, blocks, true); // 周圍房子太密：拆一棟讓出樓梯
  }

  fits(st, s, dir, side, l, blocks) {
    const bad = (d, k, pad) => {
      const q = this.street(st, d, side * k);
      return this.roads.onRoad(q.x, q.y, null, pad) || (blocks && (blocks.areaAt(q.x, q.y, 'water') || this.inHouse(q.x, q.y, blocks)));
    };
    for (let t = -1.4; t <= st.reach; t += 1.4) for (const k of [0, STAIR_W / 2, STAIR_W]) if (bad(s + dir * (st.reach - t), l + k, 0.15)) return false;
    for (let k = st.half; k < l + STAIR_W; k += 1.5) {
      for (const d of [0, 3]) {
        const q = this.street(st, s - dir * d, side * k);
        if ((blocks && this.inHouse(q.x, q.y, blocks)) || this.underDeck(q.x, q.y, st.deck)) return false;
      }
    }
    return true;
  }

  /** 上方有沒有高架道路；給 z 時只看會不會和這個高度的天橋相撞 */
  underDeck(x, y, z = null) {
    for (const s of this.roads.grid.query(x, y, 1)) {
      if (!s.elev) continue;
      const n = nearestOn(s.pts, s.cum, x, y);
      const h = this.roads.height(s, n.s);
      if (n.d < s.hw + 1 && h > 0.5 && (z == null || (z - h < 5 && z - h > -4.5))) return true;
    }
    return false;
  }

  inHouse(x, y, blocks) {
    for (const o of blocks.osm.query(x, y, 0.5)) if (o.ok !== false && !o.base && within(o.poly, x, y)) return true;
    return false;
  }

  // ==================== 地下站出入口 ====================
  dig(st, blocks) {
    const list = [];
    for (const seg of this.roads.grid.query(st.x, st.y, 130)) {
      if (!(seg.walk > 1) || seg.tunnel || seg.length < 26) continue;
      for (let s = 9; s < seg.length - 9; s += 5) {
        for (const side of [1, -1]) {
          for (const face of [1, -1]) {
            const p = along(seg.pts, seg.cum, s);
            const c = local(p, 0, side * (seg.hw + 0.35 + BOX.wid / 2));
            const d = Math.hypot(c.x - st.x, c.y - st.y);
            if (d > 130) continue;
            list.push({ d: d + (seg.rank >= 3 ? 0 : 25), box: { x: c.x, y: c.y, hx: p.hx * face, hy: p.hy * face, len: BOX.len, wid: BOX.wid } });
          }
        }
      }
    }
    list.sort((a, b) => a.d - b.d);
    for (const { box } of list) {
      if (st.gates.length >= 4) break;
      if (st.gates.some((g) => Math.hypot(g.box.x - box.x, g.box.y - box.y) < 32) || !this.open(box, blocks)) continue;
      const front = local(box, BOX.len / 2 + 0.9, 0);
      st.gates.push({ st, no: st.gates.length + 1, x: front.x, y: front.y, z: CURB, h: Math.atan2(box.hy, box.hx), box });
      const poly = ccw(quad(box));
      blocks.solids.insert({ poly }, ...bounds(poly));
      this.protect(rect(local(box, 1, 0), box.len + 3, box.wid + 0.3, { z: 0 }));
    }
  }

  /** 真實出口：先放在實際位置，壓到車道或房子時才往旁邊挪到最近的空地 */
  site(st, blocks) {
    for (const e of st.exits) {
      if (e.door) {
        this.door(st, e, blocks);
        continue;
      }
      const c = { x: e.x, y: e.y, hx: Math.cos(e.face), hy: Math.sin(e.face) };
      let best = null;
      for (const [len, wid] of CANOPY) {
        for (let f = -12; f <= 12; f += 1) {
          for (let l = -18; l <= 18; l += 0.5) {
            const d = Math.hypot(f, l);
            if (best && d + (15 - len) >= best.d) continue;
            const box = { ...local(c, f, l), len, wid };
            if (this.open(box, blocks)) best = { d: d + (15 - len), off: d, box };
          }
        }
      }
      if (!best) continue;
      const { box } = best;
      const front = local(box, box.len / 2 + 0.9, 0);
      st.gates.push({ st, no: e.no, x: front.x, y: front.y, z: CURB, h: e.face, box, big: true, off: best.off });
      const poly = ccw(quad(box));
      blocks.solids.insert({ poly }, ...bounds(poly));
      this.protect(rect(local(box, 1, 0), box.len + 3, box.wid + 0.3, { z: 0 }));
    }
  }

  /** 開在大樓牆面上的出口：找最近的一面牆，門朝外 */
  door(st, e, blocks) {
    let best = null;
    for (const o of blocks.osm.query(e.x, e.y, 25)) {
      if (o.ok === false || o.base) continue;
      o.poly.forEach((a, i) => {
        const b = o.poly[(i + 1) % o.poly.length];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 5) return;
        const h = { hx: (b[1] - a[1]) / L, hy: (a[0] - b[0]) / L };
        const t = clamp(((e.x - a[0]) * (b[0] - a[0]) + (e.y - a[1]) * (b[1] - a[1])) / (L * L), 2.4 / L, 1 - 2.4 / L);
        const q = { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), ...h };
        const d = Math.hypot(q.x - e.x, q.y - e.y);
        const out = local(q, 1.6, 0);
        if ((best && d >= best.d) || this.roads.onRoad(out.x, out.y, null, 0.4) || this.inHouse(out.x, out.y, blocks)) return;
        best = { d, q, out };
      });
    }
    if (!best) return;
    const { q, out, d } = best;
    st.gates.push({ st, no: e.no, x: out.x, y: out.y, z: CURB, h: Math.atan2(q.hy, q.hx), box: { ...q, len: 0.4, wid: 4.4 }, door: true, off: d });
    this.protect(rect(local(q, 2, 0), 4, 4.4, { z: 0 }));
  }

  open(box, blocks) {
    for (let f = -box.len / 2; f <= box.len / 2 + 2; f += 1.2) {
      for (const l of [-box.wid / 2, 0, box.wid / 2]) {
        const q = local(box, f, l);
        if (this.roads.onRoad(q.x, q.y, null, 0.1) || this.underDeck(q.x, q.y) || blocks.areaAt(q.x, q.y, 'water') || this.inHouse(q.x, q.y, blocks)) return false;
      }
    }
    return ![...this.keep.query(box.x, box.y, 5)].some((r) => r.z < 4 && overlap(r, box));
  }

  // ==================== 橋墩 ====================
  stand(run, blocks) {
    const blocked = (x, y, r) => this.inHouse(x, y, blocks) || [...this.keep.query(x, y, 1)].some((k) => k.z === 0 && holds(k, x, y, r));
    const at = (s) => (s < 0 || s > run.len ? null : this.point(run, s));
    const site = run.stops.find((q) => q.look);
    const marks = [];
    for (let s = 14; s < run.len; s += PIER_GAP) if (!site || Math.abs(s - site.s) > site.crossing[1] + 14) marks.push(s);
    if (site) marks.push(...site.crossing.map((d) => site.s + d), ...[-60, -88].map((d) => site.s + d));
    if (site) for (let d = -site.L + 3; d <= site.L; d += 14.4) marks.push(site.s + d); // 站體下的橋墩比較密
    for (const s of marks) {
      const p = this.point(run, s);
      if (p.z < 4.2) continue;
      const q = support(this.roads, at, s, p.gap / 2 + 1.9, run.line.id === 'BR' ? { r: 0.25, blocked, step: 0.1 } : { r: 0.75, blocked }); // 復興南北路的橋墩立在中央分隔島，柱子可以貼齊車道邊緣
      if (!q) continue;
      if (site && Math.abs(s - site.s) <= site.L + 1) q.site = site;
      q.line = run.line.id;
      run.piers.push(q);
      for (const f of feet(q)) blocks.solids.insert({ c: [f.x, f.y, 0.75] }, f.x - 1, f.y - 1, f.x + 1, f.y + 1);
    }
    // 出隧道後的低矮引道是實心的
    for (let s = 5; s < run.len; s += 10) {
      const p = this.point(run, s);
      if (p.z > 4.2 || this.roads.onRoad(p.x, p.y, null, p.gap / 2)) continue;
      const poly = ccw(quad(rect(p, 10.6, p.gap + 3.8)));
      blocks.solids.insert({ poly }, ...bounds(poly));
    }
  }

  // ==================== 查詢 ====================
  /** 這個矩形是否侵入捷運用地 */
  taken(r) {
    for (const k of this.keep.query(r.x, r.y, Math.hypot(r.len, r.wid) / 2)) if (overlap(k, r)?.pen > 0.1) return true;
    return false;
  }

  /** 街道家具能不能放在這裡；top 是家具高度 */
  busy(x, y, pad = 0.5, top = 3) {
    for (const k of this.keep.query(x, y, pad)) if (k.z < top && holds(k, x, y, pad)) return true;
    return false;
  }

  /** 腳下的車站樓面，只會踩到不高於 z + 1 的樓層；不在站內回傳 null */
  floor(x, y, z) {
    let best = null;
    for (const st of this.at.query(x, y, 0)) {
      const { near } = st;
      const n = nearestOn(near.pts, near.cum, x, y);
      if (n.d > 44) continue;
      const c = Math.cos(st.h);
      const d = Math.sin(st.h);
      const far = [(x - st.x) * c + (y - st.y) * d, (x - st.x) * d - (y - st.y) * c];
      const on = [n.s + near.s0 - st.s, n.lat];
      for (const f of st.floors) {
        const [s, l] = f.kind === 'stair' || f.kind === 'bridge' ? far : on;
        if (s < f.s0 || s > f.s1 || l < f.l0 || l > f.l1) continue;
        const h = lerp(f.z0, f.z1, (s - f.s0) / (f.s1 - f.s0));
        if (h <= z + 1 && (!best || h > best.z)) best = { z: h, st, kind: f.kind, s, l };
      }
    }
    return best;
  }

  /** 玩家身邊可以進站的地方 */
  gateAt(x, y, z, deck) {
    if (deck && (deck.kind === 'hall' || deck.kind === 'platform')) return { st: deck.st };
    if (z > 1.5) return null;
    let best = null;
    for (const st of this.stations) {
      if (Math.abs(st.x - x) > 170 || Math.abs(st.y - y) > 170) continue;
      for (const g of st.gates) {
        const d = Math.hypot(g.x - x, g.y - y);
        if (d < 2.6 && (!best || d < best.d)) best = { d, st, gate: g };
      }
    }
    return best;
  }

  /** 出站後的落腳處 */
  exit(st, rnd = 0) {
    if (st.run) {
      const l = st.island ? 0 : st.p0 + 1.6; // 避開月台柱
      const q = this.spot(st, -8, l);
      return { ...q, z: st.top, h: st.h, deck: true };
    }
    const g = st.gates[Math.floor(rnd * st.gates.length)];
    return g && { x: g.x, y: g.y, z: g.z, h: g.h };
  }

  /** 可以搭車的車站：至少要有一個走得到的入口 */
  get served() { return this.stations.filter((s) => (s.run ? s.stairs.length : s.gates.length)); }
}

/** 矩形是否包含點（外擴 pad） */
function holds(r, x, y, pad = 0) {
  const dx = x - r.x;
  const dy = y - r.y;
  return Math.abs(dx * r.hx + dy * r.hy) < r.len / 2 + pad && Math.abs(dx * r.hy - dy * r.hx) < r.wid / 2 + pad;
}

const ccw = (p) => (p.reduce((a, q, i) => a + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0) < 0 ? [...p].reverse() : p);

function within(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** 多邊形與矩形是否相交：頂點互相包含，或邊上取樣點落在矩形內 */
function touches(poly, r) {
  for (const f of [-0.5, 0, 0.5]) for (const l of [-0.5, 0, 0.5]) {
    const q = local(r, f * r.len, l * r.wid);
    if (within(poly, q.x, q.y)) return true;
  }
  return poly.some((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
    for (let k = 0; k < n; k++) if (holds(r, lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n))) return true;
    return false;
  });
}
