import * as THREE from '../../../vendor/three.module.min.js';
import { hash, along, offsetLine, slice } from '../../taipei-commute/map/geom.js';
import { laneLat } from '../../taipei-commute/map/graph.js';
import { LANE_W } from '../../taipei-commute/config.js';
import { ARCADE } from '../config.js';
import { cellOf, corners, insidePoly, osmHeight } from '../city/blocks.js';
import { CATEGORIES } from '../city/shops.js';
import { SignSheet, upright } from './signs.js';
import { beside } from '../city/roads.js';
import { feet } from '../city/piers.js';
import { SITES, busyAt } from '../city/sites.js';
import { MetroView, stationSigns } from './metro.js';
import { Mesher, tint } from './mesher.js';
import { BAY, BAYS, FACADES, SHOP_COUNT, TALL_COUNT, shopUV, signUV, tallUV } from './textures.js';

const GROUND_H = 3.6;
const FLOOR = 3.2;
const WALK_Z = 0.13;
const WALLS = ['#ffffff', '#f3e7d3', '#e7dcd0', '#dfe6ea', '#f0d9c8', '#e2e8dc', '#d9d4cc'];
const WHITE = '#f4f4ee';
const YELLOW = '#f2b632';
const RED = '#b5382f';
const SHOP = '#a8a39b'; // 白天的店內比街上暗
const AWNING = ['#5d7a68', '#8f9a9c', '#7b6a58', '#a7b0ad'];

/** 把一個街廓區塊轉成網格。分段執行，避免單一影格卡頓 */
export class ChunkBuilder {
  constructor(roads, blocks, graph, lite = false) {
    this.signScale = lite ? 0.6 : 1;
    this.roads = roads;
    this.blocks = blocks;
    this.walks = new Map(); // 斑馬線依區塊分組
    this.hooks = new Map();
    const put = (map, x, y, v) => {
      const k = cellOf(x, y).join();
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(v);
    };
    for (const w of graph.crosswalks) if (!w.seg.elev) put(this.walks, w.x, w.y, w);
    this.metro = blocks.metro ? new MetroView(blocks.metro) : null;
    this.exits = new Map();
    for (const c of graph.clusters) {
      for (const e of c.exits) this.exits.set(e.edge, e.s);
      for (const a of c.approaches) if (a.hook) put(this.hooks, a.hook.x, a.hook.y, a.hook);
    }
  }

  * build(cell) {
    this.ox = cell.x;
    this.oy = cell.y;
    const m = { road: new Mesher(), mark: new Mesher(), pave: new Mesher(), plain: new Mesher(), sign: new Mesher(), deck: new Mesher(), board: new Mesher(), lit: new Mesher() };
    const stacks = [...cell.lots.flatMap((l) => l.signs || []), ...cell.osm.flatMap((o) => (o.signs || []).map((s) => s.stack))];
    const rail = this.metro?.cells.get(cell.k);
    const gantries = cell.segs.filter((s) => s.elev).flatMap((s) => this.gantry(s));
    const names = [...stacks.flat().filter(Boolean), ...(rail?.stations || []).flatMap(stationSigns), ...cell.osm.filter((o) => o.titleAt != null).map((o) => ({ name: o.title, note: '', tone: ['#f4f5f3', '#8a1f2b'] })), ...gantries.map((q) => q.sign), ...cell.osm.flatMap((o) => (this.adOf(o)?.lines || []).map((name) => ({ name, note: '', tone: ['#2f3e56', '#c9bb3c'] })))];
    this.sheet = new SignSheet(names, names.map((q) => q.name).filter(upright), this.signScale);
    m.sheet = this.sheet;
    const walls = Array.from({ length: FACADES }, () => new Mesher());
    let i = 0;
    for (const s of cell.segs) {
      if (s.elev) this.deck(m, s);
      else if (!s.tunnel) this.street(m, s);
      if (++i % 2 === 0) yield;
      this.bind(cell, m.sheet);
    }
    for (const w of this.walks.get(cell.k) || []) this.zebra(m.mark, w);
    for (const h of this.hooks.get(cell.k) || []) this.hookBox(m.mark, h);
    for (const p of cell.piers) this.pier(m.plain, p, p.z, p.hw, 1.3);
    for (const q of gantries) this.overhead(m, q);
    yield;
    this.bind(cell, m.sheet);
    if (rail) {
      for (const step of this.metro.build(this, m, rail)) {
        yield step;
        this.bind(cell, m.sheet);
      }
    }
    for (const lot of cell.lots) {
      this.house(m, walls[lot.style], lot);
      if (++i % 12 === 0) {
        yield;
        this.bind(cell, m.sheet);
      }
    }
    for (const o of cell.osm) this.tower(m, walls, o);
    return { ...m, walls };
  }

  /** 多個 build 可能交錯執行，每次回來都重設原點和這一塊自己的招牌表 */
  bind(cell, sheet) {
    this.ox = cell.x;
    this.oy = cell.y;
    this.sheet = sheet;
  }

  /** 平面座標 → 區塊內的 three.js 座標 */
  v(x, y, z) { return [x - this.ox, z, this.oy - y]; }

  box(m, p, z0, z1, along_, across, color) {
    const a = Math.atan2(p.hy, p.hx);
    const c = this.v(p.x, p.y, (z0 + z1) / 2);
    m.box(c[0], c[1], c[2], along_, z1 - z0, across, color, a);
  }

  // ==================== 道路 ====================
  ribbon(m, seg, pts, z, color) {
    const L = offsetLine(pts, -seg.hw);
    const R = offsetLine(pts, seg.hw);
    for (let i = 1; i < pts.length; i++) {
      const a = this.v(...L[i - 1], z);
      const b = this.v(...R[i - 1], z);
      const c = this.v(...R[i], z);
      const d = this.v(...L[i], z);
      this.flat(m, [b, c, d, a], color);
    }
  }

  /** 朝上的四邊形，貼圖採世界座標 */
  flat(m, q, color, scale = 7) {
    const k = m.pos.length / 3;
    const c = typeof color === 'string' ? tint(color, 1) : color;
    for (const p of q) m.vert(p, [0, 1, 0], (p[0] + this.ox) / scale, (p[2] - this.oy) / scale, c);
    m.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  street(m, seg) {
    const shade = seg.rank >= 3 ? '#f2f2f2' : seg.rank === 2 ? '#e4e4e4' : '#d4d3d0';
    this.ribbon(m.road, seg, seg.pts, 0, shade);
    // 端點補圓，避免轉折處露出縫隙
    for (const p of [seg.pts[0], seg.pts[seg.pts.length - 1]]) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const b = ((i + 1) / 8) * Math.PI * 2;
        const c = this.v(p[0], p[1], 0);
        const q = this.v(p[0] + Math.cos(a) * seg.hw, p[1] + Math.sin(a) * seg.hw, 0);
        const r = this.v(p[0] + Math.cos(b) * seg.hw, p[1] + Math.sin(b) * seg.hw, 0);
        this.flat(m.road, [c, q, r, c], shade);
      }
    }
    if (seg.walk > 1) for (const side of [1, -1]) this.sidewalk(m, seg, side);
    if (!seg.banned && seg.rank >= 2) this.lines(m.mark, seg);
  }

  sidewalk(m, seg, side) {
    const far = seg.hw + seg.walk + ARCADE + 0.4;
    const ok = (s) => {
      for (const l of [seg.hw + 0.3, seg.hw + 2.4, seg.hw + seg.walk]) {
        const p = beside(seg, s, side * l);
        if (this.roads.onRoad(p.x, p.y, seg)) return false;
      }
      return true;
    };
    const step = 2.5;
    const n = Math.max(1, Math.round(seg.length / step));
    const at = (i, l, z) => {
      const p = beside(seg, (i / n) * seg.length, side * l);
      return this.v(p.x, p.y, z);
    };
    let prev = false;
    for (let i = 0; i < n; i++) {
      const good = ok(((i + 0.5) / n) * seg.length);
      if (good) {
        const a = at(i, seg.hw, WALK_Z);
        const b = at(i, far, WALK_Z);
        const c = at(i + 1, far, WALK_Z);
        const d = at(i + 1, seg.hw, WALK_Z);
        this.flat(m.pave, side > 0 ? [b, c, d, a] : [a, d, c, b], '#ffffff', 2.4);
        // 路緣石
        const a0 = [a[0], 0, a[2]];
        const d0 = [d[0], 0, d[2]];
        if (side > 0) m.plain.quad(d0, a0, a, d, '#a9a7a0');
        else m.plain.quad(a0, d0, d, a, '#a9a7a0');
      }
      if (good !== prev) {
        const e0 = at(i, seg.hw, 0);
        const e1 = at(i, far, 0);
        const t0 = at(i, seg.hw, WALK_Z);
        const t1 = at(i, far, WALK_Z);
        if (good === side > 0) m.plain.quad(e0, e1, t1, t0, '#a9a7a0');
        else m.plain.quad(e1, e0, t0, t1, '#a9a7a0');
      }
      prev = good;
    }
  }

  /** 邊的標線範圍：避開路口 */
  range(e) {
    const through = (v) => v.segs.length <= 2 || v.segs.some((o) => o !== e.seg && o.name === e.seg.name && o.name && o.rank >= e.seg.rank);
    const s0 = this.exits.get(e) ?? (through(e.from) ? 0 : 7);
    const s1 = e.stop ? e.stop.s - 0.5 : through(e.to) ? e.len : e.len - 7;
    return [s0, s1];
  }

  stripe(m, e, s0, s1, lat, w, color) {
    if (s1 - s0 < 0.3) return;
    const pts = slice(e.pts, e.cum, s0, s1);
    const L = offsetLine(pts, lat - w / 2);
    const R = offsetLine(pts, lat + w / 2);
    for (let i = 1; i < pts.length; i++) this.flat(m, [this.v(...R[i - 1], 0.012), this.v(...R[i], 0.012), this.v(...L[i], 0.012), this.v(...L[i - 1], 0.012)], color);
  }

  lines(m, seg) {
    for (const e of seg.edges) {
      if (e.from.cluster && e.from.cluster === e.to.cluster) continue;
      const [s0, s1] = this.range(e);
      if (s1 - s0 < 4) continue;
      for (let l = 1; l < e.lanes; l++) {
        const lat = e.lane0 + l * LANE_W;
        const solid = e.stop ? Math.max(s0, s1 - 26) : s1;
        for (let s = s0 + 3; s < solid - 4; s += 10) this.stripe(m, e, s, s + 4, lat, 0.12, WHITE);
        if (e.stop) this.stripe(m, e, solid, s1, lat, 0.12, WHITE);
      }
      this.stripe(m, e, s0, s1, e.hw - 0.14, 0.12, seg.rank >= 3 ? RED : WHITE);
      if (seg.oneway) this.stripe(m, e, s0, s1, e.lane0 - 0.1, 0.12, YELLOW);
      else if (e === seg.edges[0]) {
        const r = e.rev ? this.range(e.rev) : [0, e.len];
        const a = Math.max(s0, e.len - r[1]);
        const b = Math.min(s1, e.len - r[0]);
        this.stripe(m, e, a, b, -0.13, 0.12, YELLOW);
        if (seg.rank >= 3) this.stripe(m, e, a, b, 0.13, 0.12, YELLOW);
      }
      if (e.stop) {
        const w = e.hw - 0.2 - e.lane0;
        const mid = (e.hw - 0.2 + e.lane0) / 2;
        this.stripe(m, e, s1, s1 + 0.4, mid, w, WHITE);
        if (seg.rank >= 3 && s1 - s0 > 14) { // 機車停等區
          this.stripe(m, e, s1 - 4.9, s1 - 4.7, mid, w, WHITE);
          this.stripe(m, e, s1 - 4.7, s1, e.lane0 + 0.15, 0.14, WHITE);
          this.stripe(m, e, s1 - 4.7, s1, e.hw - 0.3, 0.14, WHITE);
        }
      }
    }
  }

  zebra(m, w) {
    const r = w.hw - 0.4;
    for (let l = -r; l < r; l += 0.95) {
      const p = { x: w.x + w.hy * (l + 0.24), y: w.y - w.hx * (l + 0.24) };
      const c = (f, k) => this.v(p.x + w.hx * f + w.hy * k, p.y + w.hy * f - w.hx * k, 0.014);
      this.flat(m, [c(-1.5, 0.24), c(1.5, 0.24), c(1.5, -0.24), c(-1.5, -0.24)], WHITE);
    }
  }

  hookBox(m, h) {
    const bar = (f0, f1, l0, l1) => {
      const c = (f, l) => this.v(h.x + h.hx * f + h.hy * l, h.y + h.hy * f - h.hx * l, 0.014);
      this.flat(m, [c(f0, l1), c(f1, l1), c(f1, l0), c(f0, l0)], WHITE);
    };
    const a = h.l / 2;
    const b = h.w / 2;
    bar(-a, -a + 0.14, -b, b);
    bar(a - 0.14, a, -b, b);
    bar(-a, a, -b, -b + 0.14);
    bar(-a, a, b - 0.14, b);
  }

  // ==================== 高架 ====================
  /** 橋墩：單柱加上往兩側展開的帽樑，或跨過馬路的門形架。z 是橋面高，w 是橋面半寬 */
  pier(m, p, z, w, depth, color = '#a9a9a4') {
    const at = (f, l, h) => this.v(p.x + p.hx * f + p.hy * l, p.y + p.hy * f - p.hx * l, h);
    const top = z - depth;
    const dark = '#8c8d89';
    if (p.a == null) {
      const l = p.l || 0;
      const wide = w * 0.72;
      this.column(m, p, top - 1.3, 0.75, color);
      // 帽樑：下窄上寬
      const lo = 0.8;
      for (const f of [-0.75, 0.75]) {
        const q = [at(f, -lo, top - 1.6), at(f, lo, top - 1.6), at(f, wide - l, top), at(f, -wide - l, top)];
        if (f > 0) m.quad(q[1], q[0], q[3], q[2], color);
        else m.quad(...q, color);
      }
      m.quad(at(-0.75, lo, top - 1.6), at(0.75, lo, top - 1.6), at(0.75, wide - l, top), at(-0.75, wide - l, top), dark);
      m.quad(at(0.75, -lo, top - 1.6), at(-0.75, -lo, top - 1.6), at(-0.75, -wide - l, top), at(0.75, -wide - l, top), dark);
      return;
    }
    for (const f of feet(p)) this.column(m, f, top - 1.2, 0.7, color);
    const mid = (p.a + p.b) / 2;
    this.box(m, { ...p, x: p.x + p.hy * mid, y: p.y - p.hx * mid }, top - 1.3, top, 1.5, p.b - p.a + 1.8, color);
  }

  /** 八角柱，附基座 */
  column(m, p, h, r, color) {
    const n = 8;
    const at = (i, z, k = 1) => {
      const a = Math.atan2(p.hy, p.hx) + ((i + 0.5) / n) * Math.PI * 2;
      return this.v(p.x + Math.cos(a) * r * k, p.y + Math.sin(a) * r * k, z);
    };
    for (let i = 0; i < n; i++) {
      m.quad(at(i, 0.5), at(i + 1, 0.5), at(i + 1, h), at(i, h), color);
      m.quad(at(i, 0, 1.12), at(i + 1, 0, 1.12), at(i + 1, 0.5, 1.12), at(i, 0.5, 1.12), i % 2 ? '#e8b92c' : '#26282b'); // 防撞警示條
      m.quad(at(i, 0.5, 1.12), at(i + 1, 0.5, 1.12), at(i + 1, 0.5), at(i, 0.5), '#8c8d89');
    }
  }

  /** 快速道路上的門形標誌：每條長路段一座 */
  gantry(seg) {
    if (!seg.banned || !seg.name || seg.length < 110 || /匝道|交流道/.test(seg.name) || hash(seg.id * 3 + 1) > 0.6) return [];
    const s = seg.length * 0.55;
    const z = this.roads.height(seg, s);
    if (z < 4) return [];
    const flip = !seg.oneway && hash(seg.id) < 0.5 ? -1 : 1;
    const p = beside(seg, s, 0);
    return [{ x: p.x, y: p.y, hx: p.hx * flip, hy: p.hy * flip, z, hw: seg.hw, sign: { name: seg.name, tone: ['#0b7a45', '#ffffff'], note: '' } }];
  }

  overhead(m, q) {
    const at = (f, l, z) => this.v(q.x + q.hx * f + q.hy * l, q.y + q.hy * f - q.hx * l, q.z + z);
    const pole = (l) => this.box(m.plain, { x: q.x + q.hy * l, y: q.y - q.hx * l, hx: q.hx, hy: q.hy }, q.z, q.z + 6.4, 0.3, 0.3, '#8d9499');
    pole(q.hw + 0.12);
    pole(-q.hw - 0.12);
    for (const z of [5.1, 6.3]) this.box(m.plain, q, q.z + z - 0.1, q.z + z + 0.1, 0.24, q.hw * 2 + 0.4, '#8d9499');
    const w = Math.min(4.2, q.hw - 0.4);
    const h = w * 0.375;
    m.board.quad(at(-0.2, -w, 5.7 - h / 2), at(-0.2, w, 5.7 - h / 2), at(-0.2, w, 5.7 + h / 2), at(-0.2, -w, 5.7 + h / 2), '#ffffff', this.sheet.board(q.sign.name));
    m.plain.quad(at(-0.1, w, 5.7 - h / 2), at(-0.1, -w, 5.7 - h / 2), at(-0.1, -w, 5.7 + h / 2), at(-0.1, w, 5.7 + h / 2), '#6d757a');
  }

  deck(m, seg) {
    const { n, lim, open } = this.roads.fences(seg);
    const at = (i, l, dz) => {
      const s = (i / n) * seg.length;
      const p = beside(seg, s, l);
      return this.v(p.x, p.y, Math.max(0.01, this.roads.height(seg, s) + dz)); // 坡道起點的結構不可以沉到地面下
    };
    const w = seg.hw;
    const c0 = '#b9b8b2';
    const wallish = seg.banned && hash(seg.way * 7 + 3) < 0.3; // 部分路段有隔音牆
    for (let i = 0; i < n; i++) {
      const j = i + 1;
      const top = [at(i, w, 0.02), at(j, w, 0.02), at(j, -w, 0.02), at(i, -w, 0.02)];
      this.flat(m.deck, top, '#e9e9e9');
      if (i % 3 === 0) {
        for (let l = -w + LANE_W + 0.5; l < w - 1.5; l += LANE_W) m.plain.quad(at(i, l + 0.07, 0.05), at(j, l + 0.07, 0.05), at(j, l - 0.07, 0.05), at(i, l - 0.07, 0.05), WHITE);
      }
      const high = this.roads.height(seg, ((i + 0.5) / n) * seg.length);
      if (high < 0.25) continue;
      const h = high > 1 ? 0.9 : 0.14; // 坡道起點只有路緣，與碰撞一致
      for (const s of [1, -1]) {
        const k = s > 0 ? 1 : 0;
        if (open[k][i]) continue;
        const e = [s * lim[k][i], s * lim[k][j]];
        const o = e.map((v) => v + s * 0.25);
        const wall = (a, b, c, d) => (s > 0 ? m.plain.quad(a, b, c, d, c0) : m.plain.quad(b, a, d, c, c0));
        wall(at(i, o[0], -0.7), at(j, o[1], -0.7), at(j, o[1], h), at(i, o[0], h));
        if (high < 3.4 && !this.roads.onRoad(...this.under(seg, i, n, o[0] + s * 0.3))) wall(at(i, o[0], -9), at(j, o[1], -9), at(j, o[1], -0.5), at(i, o[0], -0.5)); // 引道兩側是實牆
        if (wallish && high > 4) {
          const c = i % 2 ? '#7fa39a' : '#89aca2';
          const q = [at(i, o[0], h), at(j, o[1], h), at(j, o[1], 2.7), at(i, o[0], 2.7)];
          m.plain.quad(...q, c);
          m.plain.quad(q[1], q[0], q[3], q[2], c);
          this.box(m.plain, beside(seg, (i / n) * seg.length, o[0]), high + h, high + 2.8, 0.16, 0.2, '#6d757a');
        }
        wall(at(j, e[1], 0), at(i, e[0], 0), at(i, e[0], h), at(j, e[1], h));
        wall(at(i, o[0], h), at(j, o[1], h), at(j, e[1], h), at(i, e[0], h));
      }
      // 箱型梁：兩側懸臂往內收，中間是梁底
      const b = w * 0.56;
      m.plain.quad(at(i, w, -0.55), at(i, b, -0.85), at(j, b, -0.85), at(j, w, -0.55), '#9b9c97');
      m.plain.quad(at(j, -w, -0.55), at(j, -b, -0.85), at(i, -b, -0.85), at(i, -w, -0.55), '#9b9c97');
      if (high > 1.8) {
        m.plain.quad(at(i, b, -1.45), at(j, b, -1.45), at(j, b, -0.8), at(i, b, -0.8), '#a4a5a0');
        m.plain.quad(at(j, -b, -1.45), at(i, -b, -1.45), at(i, -b, -0.8), at(j, -b, -0.8), '#a4a5a0');
        m.plain.quad(at(i, -b, -1.45), at(j, -b, -1.45), at(j, b, -1.45), at(i, b, -1.45), i % 4 === 3 ? tint('#8d8e89', 1.3) : tint('#a0a19c', 1.35));
      }
    }
  }

  under(seg, i, n, l) {
    const p = beside(seg, ((i + 0.5) / n) * seg.length, l);
    return [p.x, p.y];
  }

  // ==================== 建物 ====================
  wall(m, p, q, z0, z1, color, u0, v0) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.max(1, Math.round(L / BAY));
    const f = Math.max(1, Math.round((z1 - z0) / FLOOR));
    m.quad(this.v(...p, z0), this.v(...q, z0), this.v(...q, z1), this.v(...p, z1), color, [u0 / BAYS, v0 / BAYS, (u0 + n) / BAYS, (v0 + f) / BAYS]);
  }

  house(m, walls, lot) {
    const r = (k) => hash(lot.id * 3 + k);
    const top = GROUND_H + (lot.floors - 1) * FLOOR;
    const c = WALLS[Math.floor(r(1) * WALLS.length)];
    const up = corners(lot);
    const low = corners(lot, lot.arcade);
    const u = Math.floor(r(2) * BAYS);
    const v = Math.floor(r(3) * BAYS);
    for (let i = 0; i < 4; i++) {
      const p = up[i];
      const q = up[(i + 1) % 4];
      this.wall(walls, p, q, GROUND_H, top, c, u + i, v);
      const a = low[i];
      const b = low[(i + 1) % 4];
      const z0 = lot.arcade || lot.shop ? 0 : -0.1;
      if (i === 3 && lot.shop) {
        // 一樓店面；寬店面重複數間
        const n = Math.max(1, Math.round(lot.len / 7));
        for (let k = 0; k < n; k++) {
          const stack = lot.signs?.[k] || [];
          const s = stack[0] ? CATEGORIES[stack[0].cat].front : Math.floor(hash(lot.id + k * 11) * SHOP_COUNT);
          const at = (t, z) => this.v(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z);
          m.sign.quad(at(k / n, 0.1), at((k + 1) / n, 0.1), at((k + 1) / n, GROUND_H), at(k / n, GROUND_H), SHOP, shopUV(s));
          const face = this.faceOf(lot);
          this.signboard(m, face, k / n, (k + 1) / n, stack[0]?.name, s);
          this.upper(m, face, k / n, (k + 1) / n, stack);
        }
      } else if (i === 3 && !lot.arcade) {
        this.wall(walls, a, b, z0, GROUND_H, c, u + i, v + 1);
        this.door(m.plain, a, b, r(5));
      } else m.plain.quad(this.v(...a, z0), this.v(...b, z0), this.v(...b, GROUND_H), this.v(...a, GROUND_H), tint(c, 0.62));
    }
    if (lot.arcade) {
      const a = this.v(...up[0], GROUND_H);
      const b = this.v(...up[3], GROUND_H);
      const d = this.v(...low[3], GROUND_H);
      const e = this.v(...low[0], GROUND_H);
      m.plain.quad(a, b, d, e, '#b8b4aa');
      for (const s of [-1, 1]) {
        const f = s * (lot.len / 2 - 0.3);
        const l = -lot.wid / 2 + 0.3;
        this.box(m.plain, { x: lot.x + lot.hx * f + lot.hy * l, y: lot.y + lot.hy * f - lot.hx * l, hx: lot.hx, hy: lot.hy }, 0, GROUND_H, 0.6, 0.6, tint(c, 0.75));
      }
    }
    if (lot.shop && lot.floors > 2 && r(6) < 0.62) this.hanging(m, lot, r);
    this.roof(m.plain, up, top, lot, r);
  }

  door(m, a, b, r) {
    const t = 0.25 + r * 0.4;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / L;
    const uy = (b[1] - a[1]) / L;
    const at = (d, z) => this.v(a[0] + ux * (L * t + d) + uy * 0.03, a[1] + uy * (L * t + d) - ux * 0.03, z);
    m.quad(at(-0.55, 0), at(0.55, 0), at(0.55, 2.15), at(-0.55, 2.15), r < 0.5 ? '#7a2b22' : '#4d5a52');
  }

  /** 騎樓上緣的橫式招牌 */
  faceOf(lot) {
    return (t, out, z) => {
      const f = lot.len / 2 - lot.len * t; // 從外面看由左到右
      const l = -lot.wid / 2 - out;
      return this.v(lot.x + lot.hx * f + lot.hy * l, lot.y + lot.hy * f - lot.hx * l, z);
    };
  }

  /** 二樓以上的店：招牌掛在該層窗下 */
  upper(m, face, t0, t1, stack) {
    for (let k = 1; k < stack.length; k++) if (stack[k]) this.signboard(m, face, t0, t1, stack[k].name, 0, GROUND_H + (k - 1) * FLOOR + 1.35);
  }

  /** at(t, 離牆距離, 高度) 給出牆面座標；有 name 用真實店名，否則用通用招牌 s */
  signboard(m, at, t0, t1, name, s, z0 = GROUND_H - 0.15) {
    const a = t0 + 0.02;
    const b = t1 - 0.02;
    const z1 = z0 + (z0 > GROUND_H ? 0.85 : 1.05);
    const q = 0.28;
    (name ? m.board : m.sign).quad(at(a, q, z0), at(b, q, z0), at(b, q, z1), at(a, q, z1), '#ffffff', name ? this.sheet.board(name) : signUV(s));
    const g = '#70747a';
    m.plain.quad(at(a, 0, z0), at(a, q, z0), at(a, q, z1), at(a, 0, z1), g);
    m.plain.quad(at(b, q, z0), at(b, 0, z0), at(b, 0, z1), at(b, q, z1), g);
    m.plain.quad(at(a, 0, z0), at(b, 0, z0), at(b, q, z0), at(a, q, z0), g);
    m.plain.quad(at(a, q, z1), at(b, q, z1), at(b, 0, z1), at(a, 0, z1), g);
  }

  /** 伸出牆面的直式招牌，兩面都看得到 */
  hanging(m, lot, r) {
    const f = (r(7) < 0.5 ? -1 : 1) * (lot.len / 2 - 0.7);
    const h = Math.min(4.2 + r(8) * 2, (lot.floors - 1) * FLOOR - 1.2);
    const z0 = GROUND_H + 1.3;
    const wide = h / 4;
    const at = (d, out, z) => {
      const l = -lot.wid / 2 - out;
      return this.v(lot.x + lot.hx * (f + d) + lot.hy * l, lot.y + lot.hy * (f + d) - lot.hx * l, z);
    };
    const real = (lot.signs || []).flat().filter(Boolean);
    const own = real.find((q) => upright(q.name));
    if (real.length && !own) return;
    const uv = own ? this.sheet.tall(own.name) : tallUV(Math.floor(r(9) * TALL_COUNT));
    const mesh = own ? m.board : m.sign;
    const o = 0.3;
    const t = 0.12;
    mesh.quad(at(t, o, z0), at(t, o + wide, z0), at(t, o + wide, z0 + h), at(t, o, z0 + h), '#ffffff', uv);
    mesh.quad(at(-t, o + wide, z0), at(-t, o, z0), at(-t, o, z0 + h), at(-t, o + wide, z0 + h), '#ffffff', uv);
    m.plain.quad(at(t, o + wide, z0), at(-t, o + wide, z0), at(-t, o + wide, z0 + h), at(t, o + wide, z0 + h), '#5d6167');
    for (const z of [z0 + 0.4, z0 + h - 0.4]) m.plain.quad(at(0, 0, z), at(0, o, z), at(0, o, z + 0.08), at(0, 0, z + 0.08), '#3a3d42');
  }

  roof(m, poly, z, lot, r) {
    const [a, b, c, d] = poly.map((p) => this.v(...p, z));
    m.quad(a, b, c, d, '#98978f');
    const spot = (f, l) => ({ x: lot.x + lot.hx * f * lot.len + lot.hy * l * lot.wid, y: lot.y + lot.hy * f * lot.len - lot.hx * l * lot.wid, hx: lot.hx, hy: lot.hy });
    if (r(10) < 0.45 && lot.floors < 8) { // 頂樓加蓋鐵皮屋
      const c0 = ['#7f9c8c', '#8d5a48', '#6f8fa8', '#b5b8b6'][Math.floor(r(11) * 4)];
      this.box(m, spot(0.02, 0.12), z, z + 2.5, lot.len * 0.86, lot.wid * 0.6, c0);
    } else if (r(12) < 0.7) { // 水塔
      for (let i = 0; i < 2; i++) {
        const p = spot(-0.2 + i * 0.3, 0.1);
        const q = this.v(p.x, p.y, z + 1.5);
        m.add(new THREE.CylinderGeometry(0.65, 0.65, 1.6, 9), '#c9ced2', new THREE.Matrix4().makeTranslation(...q));
        this.box(m, p, z, z + 0.7, 1, 1, '#777b7e');
      }
    }
  }

  /** 實景建物的一樓店面、女兒牆、屋頂水塔與大樓名稱 */
  crown(m, o, h, c) {
    const { poly } = o;
    const face = (i) => {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return (t, out, z) => this.v(p[0] + (q[0] - p[0]) * t + ((q[1] - p[1]) / L) * out, p[1] + (q[1] - p[1]) * t - ((q[0] - p[0]) / L) * out, z);
    };
    for (const { i, t0, t1 } of o.fronts || []) {
      const f = face(i);
      const s = Math.floor(hash(o.id + i * 31 + Math.round(t0 * 50)) * SHOP_COUNT);
      m.sign.quad(f(t0, 0.06, 0.1), f(t1, 0.06, 0.1), f(t1, 0.06, GROUND_H), f(t0, 0.06, GROUND_H), SHOP, shopUV(s));
      this.signboard(m, f, t0, t1, null, s);
      const r = hash(o.id + i * 7 + Math.round(t0 * 90));
      if (h > 9 && r < 0.5 && busyAt(poly[i][0], poly[i][1])) { // 直式招牌
        const L = Math.hypot(poly[(i + 1) % poly.length][0] - poly[i][0], poly[(i + 1) % poly.length][1] - poly[i][1]);
        const tall = 3.4 + r * 5;
        const [z0, wide, e] = [GROUND_H + 1.2 + r, tall / 4, 0.11 / L];
        const t = t0 + 0.4 / L;
        const uv = tallUV(Math.floor(r * 997) % TALL_COUNT);
        m.sign.quad(f(t + e, 0.25, z0), f(t + e, 0.25 + wide, z0), f(t + e, 0.25 + wide, z0 + tall), f(t + e, 0.25, z0 + tall), '#ffffff', uv);
        m.sign.quad(f(t - e, 0.25 + wide, z0), f(t - e, 0.25, z0), f(t - e, 0.25, z0 + tall), f(t - e, 0.25 + wide, z0 + tall), '#ffffff', uv);
        m.plain.quad(f(t - e, 0.25 + wide, z0), f(t + e, 0.25 + wide, z0), f(t + e, 0.25 + wide, z0 + tall), f(t - e, 0.25 + wide, z0 + tall), '#5d6167');
        for (const z of [z0 + 0.4, z0 + tall - 0.4]) m.plain.quad(f(t, 0, z), f(t, 0.25, z), f(t, 0.25, z + 0.08), f(t, 0, z + 0.08), '#3a3d42');
      }
    }
    if (h < 6) return;
    poly.forEach((p, i) => {
      const f = face(i);
      m.plain.quad(f(0, 0.04, h), f(1, 0.04, h), f(1, 0.04, h + 0.9), f(0, 0.04, h + 0.9), tint(c, 0.8));
      m.plain.quad(f(1, -0.1, h), f(0, -0.1, h), f(0, -0.1, h + 0.9), f(1, -0.1, h + 0.9), tint(c, 0.7));
    });
    const [x0, y0, x1, y1] = o.bb;
    const x = (x0 + x1) / 2;
    const y = (y0 + y1) / 2;
    const w = Math.min(x1 - x0, y1 - y0);
    if (w > 9 && insidePoly(poly, x, y) && insidePoly(poly, x + 3, y + 3) && insidePoly(poly, x - 3, y - 3)) {
      const r = hash(o.id + 9) * 0.6;
      this.box(m.plain, { x, y, hx: Math.cos(r), hy: Math.sin(r) }, h, h + 3, 4.2, 3.4, tint(c, 0.75));
      this.column(m.plain, { x: x + 1.2, y, hx: 1, hy: 0 }, h + 5, 0.8, '#b9bfc2');
    }
    if (o.titleAt != null) {
      const f = face(o.titleAt);
      const p = poly[o.titleAt];
      const q = poly[(o.titleAt + 1) % poly.length];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const half = Math.min(0.46, 9 / L);
      const tall = half * 2 * L * 0.1875;
      m.board.quad(f(0.5 - half, 0.3, h - tall - 1), f(0.5 + half, 0.3, h - tall - 1), f(0.5 + half, 0.3, h - 1), f(0.5 - half, 0.3, h - 1), '#ffffff', this.sheet.board(o.title));
    }
  }

  /** 掛在這棟樓屋頂的廣告 */
  adOf(o) {
    if (!o.real) return null;
    for (const s of Object.values(SITES)) for (const a of s.ads || []) if (insidePoly(o.poly, a.x, a.y)) return a;
    return null;
  }

  /** 屋頂廣告：浪板圍出一圈看板，文字在正對路口的那一面 */
  billboard(m, o, h, ad) {
    const { poly } = o;
    const [z0, z1] = [h + 0.6, h + 8.2];
    let best = null;
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [nx, ny] = [(q[1] - p[1]) / L, (p[0] - q[0]) / L];
      const [dx, dy] = [ad.to[0] - (p[0] + q[0]) / 2, ad.to[1] - (p[1] + q[1]) / 2];
      const face = (nx * dx + ny * dy) / Math.hypot(dx, dy) + (L > 5 ? 0 : -2);
      if (!best || face > best.face) best = { face, p, q, L, nx, ny };
      const at = (d, out, z) => this.v(p[0] + ((q[0] - p[0]) * d) / L + nx * out, p[1] + ((q[1] - p[1]) * d) / L + ny * out, z);
      const n = Math.max(2, Math.round(L / 0.55));
      for (let k = 0; k < n; k++) { // 浪板的凹凸
        const [a, e, c] = [(k * L) / n, ((k + 1) * L) / n, ((k + 0.5) * L) / n];
        m.plain.quad(at(a, 0.1, z0), at(c, 0.2, z0), at(c, 0.2, z1), at(a, 0.1, z1), '#435064');
        m.plain.quad(at(c, 0.2, z0), at(e, 0.1, z0), at(e, 0.1, z1), at(c, 0.2, z1), '#394557');
      }
      m.plain.quad(at(L, -0.1, z0), at(0, -0.1, z0), at(0, -0.1, z1), at(L, -0.1, z1), '#565e64');
    });
    const { p, q, L, nx, ny } = best;
    const w = Math.min(L * 0.96, 16);
    const t = (w * 72) / 384;
    const at = (d, z) => this.v(p[0] + ((q[0] - p[0]) * d) / L + nx * 0.24, p[1] + ((q[1] - p[1]) * d) / L + ny * 0.24, z);
    const a = (L - w) / 2;
    const top = (z0 + z1) / 2 + t * 1.04;
    ad.lines.forEach((name, i) => {
      const z = top - t * 1.08 * (i + 1);
      m.board.quad(at(a, z), at(a + w, z), at(a + w, z + t), at(a, z + t), '#ffffff', this.sheet.board(name));
    });
  }

  /** 住商大樓的外掛物：樓板線、冷氣室外機、雨遮 */
  clutter(m, o, h, c) {
    const old = o.kind !== 2 && o.kind !== 6 && !o.title; // 帷幕牆與百貨外牆是乾淨的
    if (!old) return;
    const line = tint(c, 0.82);
    const low = tint(c, 0.5);
    o.poly.forEach((p, i) => {
      const q = o.poly[(i + 1) % o.poly.length];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L < 3) return;
      const [nx, ny] = [(q[1] - p[1]) / L, (p[0] - q[0]) / L];
      const at = (d, out, z) => this.v(p[0] + ((q[0] - p[0]) * d) / L + nx * out, p[1] + ((q[1] - p[1]) * d) / L + ny * out, z);
      const block = (d0, d1, out, z0, z1, face, top, under) => {
        m.plain.quad(at(d0, out, z0), at(d1, out, z0), at(d1, out, z1), at(d0, out, z1), face);
        m.plain.quad(at(d0, out, z1), at(d1, out, z1), at(d1, 0, z1), at(d0, 0, z1), top);
        m.plain.quad(at(d0, 0, z0), at(d1, 0, z0), at(d1, out, z0), at(d0, out, z0), under);
        m.plain.quad(at(d0, 0, z0), at(d0, out, z0), at(d0, out, z1), at(d0, 0, z1), top);
        m.plain.quad(at(d1, out, z0), at(d1, 0, z0), at(d1, 0, z1), at(d1, out, z1), top);
      };
      const bays = Math.max(1, Math.round(L / BAY));
      const w = L / bays;
      for (let z = (o.base || 0) + FLOOR; z < h - 1; z += FLOOR) {
        block(0, L, 0.14, z - 0.12, z + 0.06, line, line, low);
        for (let k = 0; k < bays; k++) {
          const r = hash(o.id * 7 + i * 131 + k * 17 + Math.round(z) * 3);
          const d = (k + 0.5) * w;
          if (r < 0.3 && z > 4) {
            const s = r < 0.15 ? 0.25 : -0.75;
            const y = z + 0.12;
            block(d + s, d + s + 0.82, 0.42, y, y + 0.58, '#c4c6c1', '#d0d1cc', '#6c6e6c');
            m.plain.quad(at(d + s + 0.08, 0.43, y + 0.08), at(d + s + 0.52, 0.43, y + 0.08), at(d + s + 0.52, 0.43, y + 0.5), at(d + s + 0.08, 0.43, y + 0.5), '#4c5154');
          } else if (r > 0.86) { // 雨遮
            const e = AWNING[Math.floor(r * 400) % 4];
            const [a, b, y] = [d - w * 0.42, d + w * 0.42, z + 2.75];
            const f = [at(a, 0.75, y - 0.32), at(b, 0.75, y - 0.32), at(b, 0, y), at(a, 0, y)];
            m.plain.quad(...f, e);
            m.plain.quad(f[1], f[0], f[3], f[2], tint(e, 0.7));
          }
        }
      }
    });
  }

  tower(m, walls, o) {
    const h = osmHeight(o);
    const kind = o.kind ?? (h > 45 ? 2 + (o.id & 1) : [0, 1, 4, 3][Math.floor(hash(o.id + 2) * 4)]);
    const c = o.color || WALLS[Math.floor(hash(o.id + 1) * WALLS.length)];
    const { poly } = o;
    const z0 = o.base || 0;
    let u = o.id % 4;
    poly.forEach((p, i) => { // 貼圖沿著牆連續，弧形外牆的窗帶才接得起來
      const q = poly[(i + 1) % poly.length];
      const n = Math.hypot(q[0] - p[0], q[1] - p[1]) / BAY;
      if (o.real) walls[kind].quad(this.v(...p, z0), this.v(...q, z0), this.v(...q, h), this.v(...p, h), c, [u / BAYS, 0, (u + n) / BAYS, Math.round((h - z0) / FLOOR) / BAYS]);
      else this.wall(walls[kind], p, q, 0, h, c, i, o.id % 4);
      u += n;
    });
    if (o.real) {
      this.crown(m, o, h, c);
      const ad = this.adOf(o);
      if (ad) this.billboard(m, o, h, ad);
      if (busyAt((o.bb[0] + o.bb[2]) / 2, (o.bb[1] + o.bb[3]) / 2)) this.clutter(m, o, h, c);
    }
    for (const { i, t0, t1, stack } of o.signs || []) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const face = (t, out, z) => this.v(p[0] + (q[0] - p[0]) * t + ((q[1] - p[1]) / L) * out, p[1] + (q[1] - p[1]) * t - ((q[0] - p[0]) / L) * out, z);
      if (stack[0]) {
        m.sign.quad(face(t0, 0.06, 0.1), face(t1, 0.06, 0.1), face(t1, 0.06, GROUND_H), face(t0, 0.06, GROUND_H), SHOP, shopUV(CATEGORIES[stack[0].cat].front));
        this.signboard(m, face, t0, t1, stack[0].name);
      }
      this.upper(m, face, t0, t1, stack);
    }
    const flat = poly.map((p) => new THREE.Vector2(p[0], p[1]));
    for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
      m.plain.tri(...t.map((i) => this.v(...poly[i], h)), '#95948d', [0, 1, 0]);
      if (z0) m.plain.tri(...[...t].reverse().map((i) => this.v(...poly[i], z0)), tint('#b9bab4', 1.3), [0, -1, 0]);
    }
  }
}

/** 公園與水域只建一次 */
export function areaGeometry(list, color) {
  const m = new Mesher();
  for (const { poly } of list) {
    const flat = poly.map((p) => new THREE.Vector2(p[0], p[1]));
    for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) m.tri(...t.map((i) => [poly[i][0], 0, -poly[i][1]]), color, [0, 1, 0]);
  }
  return m.build();
}

/** 路線里程 d 處最外側車道的中心 */
const laneAt = (gps, d) => {
  const { e } = gps.spans.find((s) => s.d1 >= d) || gps.spans[gps.spans.length - 1];
  return laneLat(e, e.lanes - 1);
};

/** 導航箭頭：沿路線取樣 */
export function routeDots(gps, from, n, gap, roads) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = from + i * gap;
    if (d > gps.len) break;
    const p = along(gps.pts, gps.cum, d);
    if (gps.spans) { // 畫在最外側車道，抵達時自然靠近路邊；前後取平均，換路時不會突然跳開
      const lat = [-9, -4.5, 0, 4.5, 9].reduce((a, k) => a + laneAt(gps, d + k), 0) / 5;
      p.x += p.hy * lat;
      p.y -= p.hx * lat;
    }
    const span = gps.spans?.find((s) => s.d0 <= d && s.d1 >= d);
    out.push({ ...p, z: span ? roads.edgeHeight(span.e, span.s0 + d - span.d0) : 0 });
  }
  return out;
}
