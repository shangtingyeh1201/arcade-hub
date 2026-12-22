import { Grid, bounds, hash, along } from '../../taipei-commute/map/geom.js';
import { toXY } from '../../taipei-commute/map/projection.js';
import { overlap } from '../../taipei-commute/sim/collision.js';
import { CHUNK, ARCADE, LANDMARK_101 } from '../config.js';
import { beside, dist2 } from './roads.js';
import { locate, assign, dress, fronted } from './shops.js';
import { Metro } from './metro.js';
import { support, feet } from './piers.js';
import { Trains } from '../sim/trains.js';
import { pickMake, outfit } from '../sim/makes.js';

/**
 * 街廓生成。OSM 只有部分建物，其餘沿街補上台北常見的連棟店面與公寓：
 * 大路旁有騎樓，巷弄是四五樓公寓。同一條路每次生成的結果都固定。
 */
export function insidePoly(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const unpack = (list, from) => {
  const out = [];
  for (let i = from; i + 1 < list.length; i += 2) out.push([list[i], list[i + 1]]);
  const a = out[0];
  const b = out[out.length - 1];
  if (out.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05) out.pop();
  return out;
};
const area = (p) => p.reduce((a, q, i) => {
  const r = p[(i + 1) % p.length];
  return a + q[0] * r[1] - r[0] * q[1];
}, 0) / 2;
/** 先比外框再細算；o 需有 poly 與 bb */
const inside = (o, x, y) => x >= o.bb[0] && y >= o.bb[1] && x <= o.bb[2] && y <= o.bb[3] && insidePoly(o.poly, x, y);
export const cellOf = (x, y) => [Math.floor(x / CHUNK), Math.floor(y / CHUNK)];

export class Blocks {
  /** shops 是真實店家快照（可省略，省略時全部使用通用店面）；metro 是捷運資料，沒有就不蓋車站 */
  constructor(roads, scenery, shops = null, metro = null) {
    this.roads = roads;
    this.cells = new Map();
    this.lots = new Grid(30);
    this.solids = new Grid(20);
    this.areas = new Grid(80); // 公園與水域
    this.osm = new Grid(60);
    this.segsBy = new Map();
    this.osmBy = new Map();
    const push = (map, x, y, v) => {
      const k = cellOf(x, y).join();
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(v);
    };
    for (const s of roads.all) {
      const m = along(s.pts, s.cum, s.length / 2);
      push(this.segsBy, m.x, m.y, s);
    }
    /** 實景街區：建物輪廓與樓層都是真實資料，大路旁不再補虛構的房子 */
    this.real = scenery.real?.areas.map((a) => a.box) || [];
    const rows = scenery.real?.buildings || [];
    for (const [i, b] of [...scenery.buildings, ...rows].entries()) {
      const real = i >= scenery.buildings.length;
      const poly = unpack(b, real ? 5 : 1);
      if (poly.length < 3) continue;
      if (area(poly) < 0) poly.reverse();
      const bb = bounds(poly);
      const o = { id: this.osmBy.size * 7 + poly.length * 131 + Math.round(poly[0][0]), h: b[0], poly, bb, ok: null };
      if (real) Object.assign(o, { real, base: b[1], kind: b[2], color: b[3], title: b[4] });
      this.osm.insert(o, ...bb);
      push(this.osmBy, (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2, o);
    }
    this.parks = [];
    this.water = [];
    for (const [list, kind] of [[scenery.parks, 'park'], [scenery.water, 'water']]) {
      for (const raw of list) {
        const poly = unpack(raw, 0);
        if (poly.length < 3) continue;
        if (area(poly) < 0) poly.reverse();
        const a = { kind, poly, bb: bounds(poly) };
        this[kind === 'park' ? 'parks' : 'water'].push(a);
        this.areas.insert(a, ...a.bb);
      }
    }
    const [tx, ty] = toXY(LANDMARK_101.lon, LANDMARK_101.lat);
    this.tower = { x: tx, y: ty, poly: [[tx - 32, ty - 32], [tx + 32, ty - 32], [tx + 32, ty + 32], [tx - 32, ty + 32]] };
    this.tower.bb = bounds(this.tower.poly);
    this.solids.insert({ poly: this.tower.poly }, ...this.tower.bb);
    this.metro = metro ? new Metro(metro, roads, this) : null; // 要在店家找建物之前，先拆掉軌道壓到的房子
    this.trains = this.metro && new Trains(this.metro);
    this.shopsBy = new Map();
    for (const q of shops ? locate(roads, shops) : []) {
      const o = this.building(q);
      if (o) (o.shops ||= []).push(q);
      else {
        const k = `${q.seg.id},${q.side}`;
        if (!this.shopsBy.has(k)) this.shopsBy.set(k, []);
        this.shopsBy.get(k).push(q);
      }
    }
  }

  /** 從街道往店家方向看過去的第一棟真實建物；座標常標在建物外緣，所以往後多找幾公尺 */
  building(q) {
    const L = Math.hypot(q.x - q.px, q.y - q.py);
    if (L < 0.5) return null;
    for (let d = Math.max(1, q.seg.hw); d < Math.max(L, q.seg.hw) + 10; d += 1.5) {
      const x = q.px + ((q.x - q.px) * d) / L;
      const y = q.py + ((q.y - q.py) * d) / L;
      for (const b of this.osm.query(x, y, 0)) if (!b.base && inside(b, x, y) && this.osmOk(b)) return b;
    }
    return null;
  }

  /** 把這一側的真實店家分配到剛蓋好的店面 */
  tenants(seg, side, lots) {
    const list = this.shopsBy.get(`${seg.id},${side}`);
    if (!list) return;
    const slots = lots.flatMap((lot) => {
      const n = Math.max(1, Math.round(lot.len / 7));
      lot.signs = Array.from({ length: n }, () => []);
      return lot.signs.map((stack, k) => ({ stack, s: lot.s + side * lot.len * (0.5 - (k + 0.5) / n), room: lot.floors - 1 }));
    });
    assign(slots, list);
    for (const lot of lots) if (lot.signs.some((s) => s.some(Boolean))) lot.shop = true;
  }

  areaAt(x, y, kind) {
    for (const a of this.areas.query(x, y, 0)) if (a.kind === kind && inside(a, x, y)) return a;
    return null;
  }

  /** OSM 建物若壓到道路中心線（例如跨站大樓）就不蓋，避免擋住車流 */
  osmOk(o) {
    if (o.ok != null) return o.ok;
    if (o.base > 5) return (o.ok = true); // 懸空的量體，底下可以通行
    const cx = (o.bb[0] + o.bb[2]) / 2;
    const cy = (o.bb[1] + o.bb[3]) / 2;
    const r = Math.max(o.bb[2] - o.bb[0], o.bb[3] - o.bb[1]) / 2;
    o.ok = true;
    if (Math.abs(cx - this.tower.x) < 60 && Math.abs(cy - this.tower.y) < 60) o.ok = false;
    for (const s of this.roads.grid.query(cx, cy, r)) {
      for (let d = 0; o.ok && d <= s.length; d += 4) {
        const p = along(s.pts, s.cum, d);
        for (const q of [-0.6, 0, 0.6]) if (inside(o, p.x + p.hy * s.hw * q, p.y - p.hx * s.hw * q)) o.ok = false;
      }
      if (!o.ok) break;
    }
    return o.ok;
  }

  free(lot) {
    const { x, y, hx, hy } = lot;
    const a = lot.len / 2;
    const b = lot.wid / 2;
    const pts = [];
    const at = (i, j) => [x + hx * a * i + hy * b * j, y + hy * a * i - hx * b * j];
    const n = Math.ceil(lot.len / 4); // 取樣要比巷子密，才不會整條漏掉
    const m = Math.ceil(lot.wid / 4);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) pts.push(at((i / n) * 2 - 1, (j / m) * 2 - 1));
    const r = Math.hypot(a, b);
    for (const s of this.roads.grid.query(x, y, r)) {
      const need = (s.hw + (s.elev ? 1.5 : s.walk) - 0.35) ** 2;
      for (const p of pts) if (dist2(s, p[0], p[1]) < need) return false;
    }
    const t = this.tower;
    if (Math.abs(x - t.x) < 50 && Math.abs(y - t.y) < 50) return false;
    if (this.metro?.taken(lot)) return false;
    for (const o of this.lots.query(x, y, r)) if (overlap(lot, o)?.pen > 0.25) return false;
    for (const o of this.osm.query(x, y, r)) {
      if (!this.osmOk(o)) continue;
      if (pts.some((p) => inside(o, p[0], p[1]))) return false;
      for (const q of o.poly) {
        const f = (q[0] - x) * hx + (q[1] - y) * hy;
        const l = (q[0] - x) * hy - (q[1] - y) * hx;
        if (Math.abs(f) < a && Math.abs(l) < b) return false;
      }
    }
    for (const p of [at(-1, -1), at(-1, 1), at(0, 0), at(1, -1), at(1, 1)]) {
      for (const g of this.areas.query(p[0], p[1], 0)) if (inside(g, p[0], p[1])) return false;
    }
    return true;
  }

  /** 分段執行的生成器：呼叫端可以把工作攤到多個影格 */
  * build(cx, cy) {
    const k = `${cx},${cy}`;
    const cell = { k, cx, cy, x: (cx + 0.5) * CHUNK, y: (cy + 0.5) * CHUNK, segs: this.segsBy.get(k) || [], lots: [], osm: [], trees: [], lamps: [], parked: [], piers: [], ready: false };
    for (const o of this.osmBy.get(k) || []) {
      if (!this.osmOk(o)) continue;
      if (o.shops && !o.signs) dress(o, storeys(o));
      if (o.real && !o.base) this.storefront(o);
      cell.osm.push(o);
      if (!o.base) this.solids.insert({ poly: o.poly }, ...o.bb);
    }
    yield;
    for (const s of cell.segs) {
      if (s.elev) {
        this.piers(cell, s);
        this.deckLamps(cell, s);
      }
      if (!fronted(s)) continue;
      for (const side of [1, -1]) {
        this.frontage(cell, s, side, 0);
        yield;
        this.frontage(cell, s, side, 1);
        this.furniture(cell, s, side);
        yield;
      }
    }
    cell.ready = true;
    this.cells.set(k, cell);
    return cell;
  }

  force(cx, cy) {
    const k = `${cx},${cy}`;
    if (!this.cells.has(k)) {
      const it = this.build(cx, cy);
      while (!it.next().done);
    }
    return this.cells.get(k);
  }

  /** 高架橋墩：避開底下的車道，跨過馬路時改用門形架 */
  piers(cell, seg) {
    const { roads } = this;
    const at = (s) => (s < 0 || s > seg.length ? null : { ...beside(seg, s, 0), z: roads.height(seg, s) });
    const blocked = (x, y, r) => Boolean(this.metro?.busy(x, y, r, 0.1)) || [...this.osm.query(x, y, r)].some((o) => this.osmOk(o) && inside(o, x, y));
    for (let s = Math.min(13, seg.length / 2); s < seg.length; s += 26) {
      if (roads.height(seg, s) < 3.5) continue;
      const q = support(roads, at, s, seg.hw, { r: 0.65, self: seg, blocked });
      if (!q || q.z < 3) continue;
      cell.piers.push({ ...q, hw: seg.hw });
      for (const f of feet(q)) this.solids.insert({ c: [f.x, f.y, 0.65] }, f.x - 1, f.y - 1, f.x + 1, f.y + 1);
    }
  }

  /** 高架道路上的路燈，立在有護欄的那一側 */
  deckLamps(cell, seg) {
    if (seg.hw < 3.4) return;
    for (let s = 18; s < seg.length - 6; s += 38) {
      const z = this.roads.height(seg, s);
      const lat = z > 3 && this.roads.fence(seg, s, 1);
      if (!lat || lat < seg.hw - 0.5 || lat === Infinity) continue;
      cell.lamps.push({ ...beside(seg, s, lat + 0.12), side: 1, z: z + 0.6 });
    }
  }

  inReal(x, y) {
    return this.real.some((b) => x > b[0] && x < b[2] && y > b[1] && y < b[3]);
  }

  /** 實景建物面向街道的牆：一樓補上店面；已經有真實店家的格子不動 */
  storefront(o) {
    if (o.fronts || o.h < 6) return; // 只算一次
    o.fronts = [];
    let wide = 0;
    o.poly.forEach((a, i) => {
      const b = o.poly[(i + 1) % o.poly.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 3.5) return;
      const nx = (b[1] - a[1]) / L;
      const ny = (a[0] - b[0]) / L;
      const x = (a[0] + b[0]) / 2 + nx * 1.5;
      const y = (a[1] + b[1]) / 2 + ny * 1.5;
      for (const q of this.osm.query(x, y, 0.5)) if (q !== o && !q.base && this.osmOk(q) && inside(q, x, y)) return;
      let rank = -1;
      for (const s of this.roads.grid.query(x, y, 12)) {
        if (!fronted(s)) continue;
        const reach = s.hw + s.walk + 9;
        if (dist2(s, x, y) < reach * reach && dist2(s, x + nx * 4, y + ny * 4) < dist2(s, x, y)) rank = Math.max(rank, s.rank);
      }
      const far = o.title && L > wide && [...this.roads.grid.query(x, y, 45)].some((s) => s.rank >= 3 && !s.elev && dist2(s, x, y) < 45 ** 2 && dist2(s, x + nx * 8, y + ny * 8) < (Math.sqrt(dist2(s, x, y)) - 6) ** 2);
      if (far) { // 大樓名稱掛在正對大路、最寬的那面牆，前面有廣場也算
        wide = L;
        o.titleAt = i;
      }
      if (rank < 0) return;
      const n = Math.max(1, Math.round(L / 7));
      for (let k = 0; k < n; k++) {
        if (hash(o.id + i * 17 + k) > (rank >= 2 ? 0.92 : 0.45)) continue;
        if (o.signs?.some((s) => s.i === i && s.stack[0] && s.t0 < (k + 1) / n - 0.01 && s.t1 > k / n + 0.01)) continue;
        o.fronts.push({ i, t0: k / n, t1: (k + 1) / n });
      }
    });
  }

  /** row 0 是臨街店面，row 1 是後面的公寓 */
  frontage(cell, seg, side, row) {
    const main = seg.rank >= 2;
    const made = [];
    const mid = along(seg.pts, seg.cum, seg.length / 2);
    const real = this.inReal(mid.x, mid.y);
    const near = real && [...new Set(this.roads.grid.query(mid.x, mid.y, seg.length / 2 + 30))].filter((q) => q.rank >= 2 && fronted(q));
    if (real && (main || row)) return; // 實景街區的大路只蓋真實建物，巷子裡才補沒有資料的空缺
    let s = 1;
    let n = 0;
    while (s < seg.length - 5) {
      const id = seg.way * 13 + Math.round(s * 10) * 7 + (side > 0 ? 3 : 0) + row * 5 + seg.id;
      const r = hash(id);
      const big = main && r > 0.86;
      let w = big ? 16 + r * 8 : row ? 10 + r * 6 : 5.4 + hash(id + 1) * 3.4;
      w = Math.min(w, seg.length - 1 - s);
      const depth = big ? 18 : row ? 11 : 10 + hash(id + 2) * 5;
      let lot = null;
      for (const d of [depth, 7]) {
        const front = seg.hw + seg.walk + (row ? 17.5 : 0);
        const p = beside(seg, s + w / 2, side * (front + d / 2));
        const t = { x: p.x, y: p.y, hx: p.hx * side, hy: p.hy * side, len: w, wid: d };
        if (!(near && near.some((q) => dist2(q, t.x, t.y) < (q.hw + q.walk + 16) ** 2)) && this.free(t)) {
          lot = t;
          break;
        }
        if (row) break;
      }
      if (!lot) {
        s += 2.5;
        continue;
      }
      const q = hash(id + 3);
      lot.id = id;
      lot.row = row;
      lot.s = s + w / 2;
      made.push(lot);
      lot.arcade = main && !row ? ARCADE : 0;
      lot.shop = !row && (main || q < 0.3);
      lot.floors = big ? 8 + Math.floor(q * 8) : row ? 4 + Math.floor(q * 4) : seg.rank >= 3 ? 4 + Math.floor(q * q * 9) : seg.rank === 2 ? 3 + Math.floor(q * 4) : 3 + Math.floor(q * 3);
      lot.style = big ? (q < 0.6 ? 2 : 3) : Math.floor(hash(id + 4) * 2.99) % 3 === 2 ? 4 : Math.floor(hash(id + 4) * 2);
      this.lots.insert(lot, ...rectBounds(lot, 0));
      cell.lots.push(lot);
      const g = lot.arcade;
      const body = corners(lot, g);
      this.solids.insert({ poly: body }, ...bounds(body));
      if (g) {
        for (const e of [-1, 1]) {
          const f = e * (w / 2 - 0.3);
          const l = -lot.wid / 2 + 0.3;
          const c = [lot.x + lot.hx * f + lot.hy * l, lot.y + lot.hy * f - lot.hx * l, 0.34];
          this.solids.insert({ c }, c[0] - 0.4, c[1] - 0.4, c[0] + 0.4, c[1] + 0.4);
        }
      }
      s += w + (hash(id + 5) < (main ? 0.04 : 0.12) ? 1.6 : 0);
      if (++n > 400) break;
    }
    if (!row) this.tenants(seg, side, made);
  }

  /** 行道樹、路燈、路邊停放的機車與汽車 */
  furniture(cell, seg, side) {
    const { roads } = this;
    const main = seg.walk > 1;
    const clear = (p, pad) => !roads.onRoad(p.x, p.y, null, pad) && !this.areaAt(p.x, p.y, 'water') && !this.metro?.busy(p.x, p.y, 0.6, 7);
    if (main) {
      for (let s = 9; s < seg.length - 7; s += 13) {
        const p = beside(seg, s, side * (seg.hw + 0.9));
        if (!clear(p, 0.3)) continue;
        const i = Math.round((s - 9) / 13);
        const c = [p.x, p.y, 0.22];
        if (i % 3 === 1) cell.lamps.push({ ...p, side, h: Math.atan2(-p.hx * side, p.hy * side) + Math.PI });
        else if (seg.rank >= 3 && hash(seg.id * 5 + i + side) < 0.85) cell.trees.push({ x: p.x, y: p.y, size: 0.8 + hash(seg.id + i * 3) * 0.5 });
        else continue;
        this.solids.insert({ c }, c[0] - 0.3, c[1] - 0.3, c[0] + 0.3, c[1] + 0.3);
      }
      for (let s = 11.5; s < seg.length - 12; s += 13) {
        const r = hash(seg.id * 17 + Math.round(s) + side * 3);
        if (r > 0.42) continue;
        const n = 5 + Math.floor(r * 14);
        for (let i = 0; i < n; i++) {
          const p = beside(seg, s + i * 0.78, side * (seg.hw + 1));
          if (!clear(p, 0.7)) break;
          const h = Math.atan2(-p.hx * side, p.hy * side) + Math.PI + (hash(seg.id + i * 9 + Math.round(s)) - 0.5) * 0.2;
          cell.parked.push(parked('scooter', p, h, hash(i * 7 + seg.id + Math.round(s)), 0.13));
        }
      }
    }
    const e = seg.edges.length === 2 ? seg.edges[side > 0 ? 0 : 1] : seg.edges[0];
    if (seg.rank <= 3 && e && e.hw - e.lane0 > 5.2 && (side > 0 || seg.edges.length === 2)) {
      for (let s = 16; s < seg.length - 22; s += 7) {
        const r = hash(seg.id * 23 + Math.round(s) + side);
        const p = beside(seg, s, side * (seg.hw - 1));
        if (r > 0.16 || roads.onRoad(p.x, p.y, seg) || this.metro?.busy(p.x, p.y, 1, 2)) continue;
        cell.parked.push(parked(r < 0.03 ? 'van' : r < 0.05 ? 'taxi' : 'car', p, Math.atan2(p.hy * side, p.hx * side), hash(seg.id + Math.round(s)), 0));
      }
    }
  }

  /** 把半徑 r 的圓推出所有實體；z 是腳下高度，已經站在樓梯上的人不會被樓梯擋住。回傳 { x, y, nx, ny } 或 null */
  resolve(x, y, r, z = 0) {
    let hit = null;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const o of this.solids.query(x, y, r)) {
        if (o.over && z > o.over) continue;
        const n = o.c ? circleOut(o.c, x, y, r) : polyOut(o.poly, x, y, r);
        if (!n) continue;
        x += n.nx * n.pen;
        y += n.ny * n.pen;
        hit = { nx: n.nx, ny: n.ny };
        moved = true;
      }
      if (!moved) break;
    }
    return hit && { x, y, ...hit };
  }

  /** 兩點之間是否有建物擋住 */
  blocked(x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0);
    for (let d = 4; d < L; d += 5) {
      const x = x0 + ((x1 - x0) * d) / L;
      const y = y0 + ((y1 - y0) * d) / L;
      for (const o of this.solids.query(x, y, 0)) if (o.poly && insidePoly(o.poly, x, y)) return true;
    }
    return false;
  }
}

/** OSM 建物的樓高與樓層數；沒有高度資料時推估 */
export const osmHeight = (o) => o.h || 3.6 + Math.floor(3 + hash(o.id) * 6) * 3.2;
export const storeys = (o) => Math.max(1, Math.round((osmHeight(o) - 0.4) / 3.2));

function parked(kind, p, h, r, z) {
  const dim = { scooter: [1.85, 0.7], car: [4.4, 1.8], taxi: [4.5, 1.8], van: [4.9, 1.9] }[kind];
  const cars = ['#f2f3f5', '#c4c9d1', '#34383f', '#7d1f2c', '#24466f', '#8a8f98', '#e4dfd2'];
  const bikes = ['#eceef1', '#c8303a', '#2a62c4', '#23272e', '#e0a32a', '#35936f', '#8fa3b5'];
  const list = kind === 'scooter' ? bikes : cars;
  const v = {
    kind, x: p.x, y: p.y, z, h, hx: Math.cos(h), hy: Math.sin(h), len: dim[0], wid: dim[1], v: 0, static: true, blink: 0,
    color: kind === 'taxi' ? '#ffc400' : kind === 'van' ? '#eceae4' : list[Math.floor(r * list.length)]
  };
  return outfit(v, pickMake(kind, hash(p.x * 3.1 + p.y * 7.7)), hash(p.y * 5.3 + p.x));
}

/** 矩形四角（逆時針）。局部座標：+len 沿路、側向 -wid/2 是臨街面；inset 讓臨街面內縮 */
export function corners(lot, inset = 0) {
  const a = lot.len / 2;
  const b = lot.wid / 2;
  const at = (f, l) => [lot.x + lot.hx * f + lot.hy * l, lot.y + lot.hy * f - lot.hx * l];
  return [at(-a, -b + inset), at(-a, b), at(a, b), at(a, -b + inset)];
}
const rectBounds = (lot, inset) => bounds(corners(lot, inset));

function circleOut([cx, cy, cr], x, y, r) {
  const dx = x - cx;
  const dy = y - cy;
  const d = Math.hypot(dx, dy);
  if (d >= r + cr) return null;
  return d < 1e-6 ? { nx: 1, ny: 0, pen: r + cr } : { nx: dx / d, ny: dy / d, pen: r + cr - d };
}

function polyOut(poly, x, y, r) {
  let bd = Infinity;
  let bx = 0;
  let by = 0;
  let ex = 0;
  let ey = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
    const px = a[0] + dx * t;
    const py = a[1] + dy * t;
    const d = (x - px) ** 2 + (y - py) ** 2;
    if (d < bd) {
      bd = d;
      bx = px;
      by = py;
      const L = Math.sqrt(L2);
      ex = dy / L; // 逆時針多邊形的外法向量
      ey = -dx / L;
    }
  }
  const d = Math.sqrt(bd);
  if (insidePoly(poly, x, y)) return { nx: ex, ny: ey, pen: d + r };
  if (d >= r) return null;
  return d < 1e-6 ? { nx: ex, ny: ey, pen: r } : { nx: (x - bx) / d, ny: (y - by) / d, pen: r - d };
}
