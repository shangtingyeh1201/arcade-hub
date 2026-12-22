import * as THREE from '../../../vendor/three.module.min.js';
import { cellOf } from '../city/blocks.js';
import { BOX, HALL } from '../city/metro.js';
import { Mesher, tint } from './mesher.js';

const CONCRETE = '#b4b3ad';
const SHADE = '#94958f';
const UNDER = tint('#b9bab4', 1.5); // 朝下的面只吃得到地面反光，調亮才不會一片黑
const TUBE = tint('#fff6e2', 2.6); // 燈管
const CEIL = tint('#c9cbc8', 1.5);
const STEEL = '#8f979c';
const GLASS = '#9fc3cf';
const FLOOR = '#c9c6be';
const INSIDE = new Set([GLASS, '#d7d9d6', '#a9cbd6', '#c5cccd']);
const YELLOW = '#e9b92e';

/** 站名牌：站名加上車站編號，底色取第一條路線的顏色 */
export const stationSign = (st) => ({ name: st.title, note: st.codes.join(' '), tone: ['#17324f', '#ffffff'] });

/** 把高架軌道、車站與出入口放進街廓網格，跟著街廓一起載入與釋放 */
export class MetroView {
  constructor(metro) {
    this.metro = metro;
    this.cells = new Map();
    const put = (x, y, key, v) => {
      const k = cellOf(x, y).join();
      if (!this.cells.has(k)) this.cells.set(k, { tracks: [], piers: [], stations: [], gates: [] });
      const c = this.cells.get(k);
      if (!c[key].includes(v)) c[key].push(v);
    };
    for (const run of metro.runs) {
      for (let i = 0; i < run.pts.length - 1; i++) {
        const [x, y] = run.pts[i];
        put(x, y, 'tracks', `${run.id},${i}`);
      }
      for (const p of run.piers) put(p.x, p.y, 'piers', p);
    }
    for (const st of metro.stations) {
      if (st.run) put(st.x, st.y, 'stations', st);
      for (const g of st.gates) {
        put(g.box.x, g.box.y, 'gates', g);
        put(g.box.x, g.box.y, 'stations', st); // 需要站名貼圖
      }
    }
  }

  * build(b, m, { tracks, piers, stations, gates }) {
    let n = 0;
    for (const t of tracks) {
      const [r, i] = t.split(',').map(Number);
      this.track(b, m, this.metro.runs[r], i);
      if (++n % 10 === 0) yield;
    }
    for (const p of piers) b.pier(m.plain, p, p.z - 0.35, p.gap / 2 + 1.9, 2);
    yield;
    for (const st of stations) {
      if (!st.run) continue;
      yield* this.station(b, m, st);
    }
    for (const g of gates) this.entrance(b, m, g);
  }

  /** 一節軌道：箱型梁、胸牆、鋼軌 */
  track(b, meshes, run, i) {
    const { metro } = this;
    const p = [i, i + 1].map((k) => {
      const [x, y] = run.pts[k];
      const [ax, ay] = run.pts[Math.max(0, k - 1)];
      const [bx, by] = run.pts[Math.min(run.pts.length - 1, k + 1)];
      const L = Math.hypot(bx - ax, by - ay) || 1;
      return { x, y, hx: (bx - ax) / L, hy: (by - ay) / L, z: run.z[k], gap: run.gap[k], w: run.gap[k] / 2 + 1.9 };
    });
    const at = (k, l, z) => b.v(p[k].x + p[k].hy * l, p[k].y - p[k].hx * l, Math.max(0.01, p[k].z + z));
    // 斷面（右側為正，逆時針），以 [半寬倍率, 額外寬度, 高度] 表示
    const inside = metro.stations.some((s) => s.run === run && Math.abs(run.cum[i] + 5 - s.s) < s.L + 1);
    const m = inside ? meshes.lit : meshes.plain; // 站內的梁底也照得到燈光
    const wall = inside ? -0.3 : 0.85;
    const face = (l0, z0, l1, z1, c) => m.quad(at(0, l0(0), z0), at(1, l0(1), z0), at(1, l1(1), z1), at(0, l1(0), z1), c);
    const edge = (s, d = 0) => (k) => s * (p[k].w - d);
    const girder = (s) => (k) => s * p[k].w * 0.5;
    const low = p[0].z < 4.2;
    for (const s of [1, -1]) {
      const f = s > 0 ? face : (l0, z0, l1, z1, c) => face(l1, z1, l0, z0, c);
      f(edge(s), low ? -9 : -0.8, edge(s), wall, i % 2 ? CONCRETE : '#b9b8b2');
      if (!inside) {
        f(edge(s), wall, edge(s, 0.22), wall, '#c4c3bd');
        f(edge(s, 0.22), wall, edge(s, 0.22), -0.35, SHADE);
      }
      if (!low) {
        f(girder(s), -1.05, edge(s), -0.8, UNDER);
        f(girder(s), -2.25, girder(s), -1.05, '#a5a5a0');
      }
      // 兩條鋼軌與中間的軌道板
      const c = (k) => (s * p[k].gap) / 2;
      const strip = (d0, d1, z, color) => m.quad(at(0, c(0) + d1, z), at(1, c(1) + d1, z), at(1, c(1) + d0, z), at(0, c(0) + d0, z), color);
      strip(-1.15, 1.15, -0.2, '#8b8a84');
      for (const r of [-0.72, 0.72]) strip(r - 0.05, r + 0.05, 0, '#cfd3d6');
    }
    if (!low) face(girder(-1), -2.25, girder(1), -2.25, tint('#a3a49f', 1.35));
    m.quad(at(0, p[0].w - 0.2, -0.35), at(1, p[1].w - 0.2, -0.35), at(1, -p[1].w + 0.2, -0.35), at(0, -p[0].w + 0.2, -0.35), '#777872');
  }

  // ==================== 高架站 ====================
  * station(b, m, st) {
    const { metro } = this;
    const { L, half, top, hall, p0, p1, island } = st;
    let spot = 'spot'; // 天橋改用 'street' 直線座標
    const at = (s, l, z) => {
      const q = metro[spot](st, s, l);
      return b.v(q.x, q.y, z);
    };
    const color = st.lines.find((q) => q.id === st.run.line.id).color;
    /** 沿軌道方向的長條：每 8 公尺一段，才能跟著彎 */
    const sweep = (mesh, s0, s1, f) => {
      const n = Math.max(1, Math.ceil((s1 - s0) / 8));
      for (let i = 0; i < n; i++) f(s0 + ((s1 - s0) * i) / n, s0 + ((s1 - s0) * (i + 1)) / n, i, mesh);
    };
    const upward = (s0, s1, l0, l1, z, c) => sweep(m.plain, s0, s1, (a, e) => m.lit.quad(at(a, l1, z), at(e, l1, z), at(e, l0, z), at(a, l0, z), c));
    const downward = (s0, s1, l0, l1, z, c) => sweep(m.plain, s0, s1, (a, e) => m.plain.quad(at(a, l0, z), at(e, l0, z), at(e, l1, z), at(a, l1, z), c));
    const glow = (c) => (INSIDE.has(c) ? m.lit : m.plain); // 室內的牆與玻璃晚上會亮
    /** 直立面；out 為 1 時朝右（+l） */
    const side = (s0, s1, l, z0, z1, c, out) => sweep(m.plain, s0, s1, (a, e) => (out > 0 ? glow(c).quad(at(a, l, z0), at(e, l, z0), at(e, l, z1), at(a, l, z1), c) : glow(c).quad(at(e, l, z0), at(a, l, z0), at(a, l, z1), at(e, l, z1), c)));
    /** 橫切面；out 為 1 時朝前（+s） */
    const end = (s, l0, l1, z0, z1, c, out) => (out > 0 ? glow(c).quad(at(s, l1, z0), at(s, l0, z0), at(s, l0, z1), at(s, l1, z1), c) : glow(c).quad(at(s, l0, z0), at(s, l1, z0), at(s, l1, z1), at(s, l0, z1), c));
    const both = (f, ...a) => {
      f(...a, 1);
      f(...a, -1);
    };
    const slab = (s0, s1, l0, l1, z, t, c) => {
      upward(s0, s1, l0, l1, z, c);
      downward(s0, s1, l0, l1, z - t, UNDER);
      side(s0, s1, l1, z - t, z, CONCRETE, 1);
      side(s0, s1, l0, z - t, z, CONCRETE, -1);
      end(s1, l0, l1, z - t, z, CONCRETE, 1);
      end(s0, l0, l1, z - t, z, CONCRETE, -1);
    };
    /** 欄杆：下半玻璃、上緣扶手 */
    const rail = (s0, s1, l, z, h = 1.15) => {
      both(side, s0, s1, l, z, z + h, GLASS);
      both(side, s0, s1, l, z + h, z + h + 0.08, STEEL);
    };
    const railX = (s, l0, l1, z, h = 1.15) => {
      both(end, s, l0, l1, z, z + h, GLASS);
      both(end, s, l0, l1, z + h, z + h + 0.08, STEEL);
    };
    const post = (s, l, z0, z1, w = 0.28, c = STEEL) => b.box(m.lit, metro[spot](st, s, l), z0, z1, w, w, c);

    for (const f of st.floors) {
      if (f.kind === 'ramp') this.steps(b, m.lit, st, f);
      else if (f.kind === 'stair') this.steps(b, m.lit, st, f, true);
      else if (f.kind === 'bridge') {
        spot = 'street';
        slab(f.s0, f.s1, f.l0, f.l1, f.z0 - 0.01, 0.5, FLOOR);
        const far = Math.abs(f.l1) > Math.abs(f.l0) ? f.l1 : f.l0;
        const stair = st.stairs.find((q) => Math.sign(q.side) === Math.sign(far));
        rail(f.s0, f.s1, far, f.z0);
        const inner = Math.sign(far) * stair.l;
        const body = Math.sign(far) * half;
        // 接樓梯的那一側留開口
        const open = stair.dir > 0 ? f.s1 : f.s0;
        const shut = stair.dir > 0 ? f.s0 : f.s1;
        railX(shut, Math.min(body, far), Math.max(body, far), f.z0);
        railX(open, Math.min(body, inner), Math.max(body, inner), f.z0);
        upward(f.s0 - 0.3, f.s1 + 0.3, f.l0, f.l1, f.z0 + 2.75, '#d5dadd'); // 雨棚
        downward(f.s0 - 0.3, f.s1 + 0.3, f.l0, f.l1, f.z0 + 2.7, STEEL);
        for (const s of [f.s0, f.s1]) post(s, far, f.z0, f.z0 + 2.72, 0.14);
        if (stair.post) b.column(m.plain, { ...stair.post }, f.z0 - 0.5, 0.3, CONCRETE);
        spot = 'spot';
      } else if (f.kind === 'platform') slab(f.s0, f.s1, f.l0, f.l1, f.z0, 0.45, FLOOR);
    }
    yield;

    // 穿堂層：樓板、玻璃帷幕，樓梯接入處留門
    slab(-HALL, HALL, -half, half, hall, 0.7, '#cfccc4');
    const lid = st.run && hall + 3.05;
    for (const k of [1, -1]) {
      const stair = st.stairs.find((q) => q.side === k);
      const door = stair ? [Math.min(stair.s, stair.s - stair.dir * 3), Math.max(stair.s, stair.s - stair.dir * 3)] : null;
      for (const [a, e] of door ? [[-HALL, door[0]], [door[1], HALL]] : [[-HALL, HALL]]) {
        if (e - a < 0.5) continue;
        both(side, a, e, k * half, hall, hall + 1, '#d7d9d6');
        both(side, a, e, k * half, hall + 1, hall + 2.7, '#a9cbd6');
        for (let s = a; s <= e; s += 4) post(s, k * half, hall, lid, 0.16, '#e4e6e4');
      }
      both(side, -HALL, HALL, k * half, hall + 2.7, lid, color); // 路線識別色帶
      // 面向馬路的站名
      const w = 5.4;
      const h = w * 0.1875;
      const s0 = door && door[1] > -2 && door[0] < 2 ? (door[1] < 9 ? 12 : -12) : 0;
      const z = lid + 0.1;
      const q = [at(s0 - k * w * -1, k * (half + 0.32), z), at(s0 - k * w, k * (half + 0.32), z)];
      const u = [at(s0 - k * w * -1, k * (half + 0.32), z + h * 2), at(s0 - k * w, k * (half + 0.32), z + h * 2)];
      m.board.quad(q[1], q[0], u[0], u[1], '#ffffff', b.sheet.board(st.title));
      m.plain.quad(q[0], q[1], u[1], u[0], STEEL);
    }
    both(end, -HALL, -half, half, hall, lid, '#c5cccd');
    both(end, HALL, -half, half, hall, lid, '#c5cccd');
    // 驗票閘門與售票機
    for (let l = -half + 1.6; l < half - 1.2; l += 1.15) {
      const g = metro.spot(st, 0.2, l);
      if (Math.abs(l) > 0.4) b.box(m.lit, g, hall, hall + 1, 1.7, 0.24, '#6f7b85');
    }
    for (let i = 0; i < 4; i++) b.box(m.lit, metro.spot(st, -HALL + 0.6, -1.8 + i * 1.2), hall, hall + 1.9, 0.6, 0.9, i % 2 ? '#2f6aa8' : '#d7dade');
    yield;

    // 月台：警示線、欄杆、雨棚
    const rows = island ? [[-p1, p1]] : [[p0, p1], [-p1, -p0]];
    for (const [l0, l1] of rows) {
      const edges = island ? [l0, l1] : [Math.abs(l0) < Math.abs(l1) ? l0 : l1];
      for (const e of edges) {
        const into = e === l0 ? 1 : -1;
        upward(-L, L, Math.min(e + into * 0.55, e + into * 0.75), Math.max(e + into * 0.55, e + into * 0.75), top + 0.015, YELLOW);
        // 月台門：半高玻璃，列車停靠時的車門間距
        sweep(m.plain, -L, L, (a, z) => {
          for (const o of [1, -1]) {
            const [x, y] = o > 0 ? [a, z] : [z, a];
            m.lit.quad(at(x, e + into * 0.12, top), at(y, e + into * 0.12, top), at(y, e + into * 0.12, top + 1.25), at(x, e + into * 0.12, top + 1.25), '#b7ccd2');
          }
          b.box(m.lit, metro.spot(st, a, e + into * 0.12), top, top + 1.35, 1, 0.22, '#dfe2e2');
        });
      }
      if (!island) {
        const back = Math.abs(l0) < Math.abs(l1) ? l1 : l0;
        rail(-L, L, back, top, 1.2);
      }
      for (const s of [-L, L]) railX(s, l0, l1, top, 1.2);
      // 樓梯開口的欄杆
      const hole = island ? [-0.95, 0.95] : [Math.sign(l1 + l0) * (p1 - 1.8)];
      for (const h of hole) rail(3, 13.4, h, top, 1);
      const outer = Math.sign(l0 + l1) * p1;
      railX(3, island ? -0.95 : Math.min(hole[0], outer), island ? 0.95 : Math.max(hole[0], outer), top, 1);
      // 長椅
      for (const s of [-L + 9, -L + 20, L - 9]) b.box(m.plain, metro.spot(st, s, (l0 + l1) / 2 + (island ? 0 : Math.sign(l1) * 1.1)), top + 0.38, top + 0.46, 2.4, 0.45, '#7b8389');
    }
    const roof = top + 4.3;
    const wing = half + 0.7;
    sweep(m.plain, -L - 1, L + 1, (a, e, i) => {
      // V 形屋頂：中央低、兩側翹起
      for (const k of [1, -1]) {
        const q = [at(a, 0, roof + 0.25), at(e, 0, roof + 0.25), at(e, k * wing, roof + 1.1), at(a, k * wing, roof + 1.1)];
        const u = [at(a, 0, roof), at(e, 0, roof), at(e, k * wing, roof + 0.9), at(a, k * wing, roof + 0.9)];
        if (k > 0) {
          m.plain.quad(q[3], q[2], q[1], q[0], '#dfe4e5');
          m.lit.quad(u[0], u[1], u[2], u[3], i % 2 ? UNDER : CEIL);
          m.plain.quad(u[3], u[2], q[2], q[3], color);
        } else {
          m.plain.quad(q[0], q[1], q[2], q[3], '#dfe4e5');
          m.lit.quad(u[3], u[2], u[1], u[0], i % 2 ? UNDER : CEIL);
          m.plain.quad(u[2], u[3], q[3], q[2], color);
        }
      }
      for (const l of island ? [-p1 * 0.55, p1 * 0.55] : [p1 - 0.12, -p1 + 0.12]) {
        const s = a + 4;
        if (s < L && !(island && s > 2 && s < 15 && Math.abs(l) < 1.2)) post(s, l, top, roof + 0.25 + (Math.abs(l) / wing) * 0.62, 0.24, '#e2e5e5');
      }
    });
    // 燈管：月台屋頂下與穿堂上方
    for (const l of island ? [-p1 * 0.75, p1 * 0.75] : [p0 + 1, -p0 - 1]) {
      const z = roof - 0.04 + (Math.abs(l) / wing) * 0.9;
      sweep(m.plain, -L + 1, L - 1, (a) => m.lit.quad(at(a, l - 0.09, z), at(a + 5, l - 0.09, z), at(a + 5, l + 0.09, z), at(a, l + 0.09, z), TUBE));
    }
    for (const k of [1, -1]) sweep(m.plain, -HALL + 1, HALL - 1, (a) => m.lit.quad(at(a, k * (half - 0.9) - 0.1, lid), at(a + 4, k * (half - 0.9) - 0.1, lid), at(a + 4, k * (half - 0.9) + 0.1, lid), at(a, k * (half - 0.9) + 0.1, lid), TUBE));
    // 月台上的站名吊牌，兩面都看得到
    for (const s of [-L * 0.55, L * 0.6]) {
      for (const [l0, l1] of rows) {
        const c = (l0 + l1) / 2;
        const [a, e] = [c - 1.5, c + 1.5];
        const z = top + 2.55;
        const uv = b.sheet.board(st.title);
        m.board.quad(at(s - 0.05, a, z), at(s - 0.05, e, z), at(s - 0.05, e, z + 0.56), at(s - 0.05, a, z + 0.56), '#ffffff', uv);
        m.board.quad(at(s + 0.05, e, z), at(s + 0.05, a, z), at(s + 0.05, a, z + 0.56), at(s + 0.05, e, z + 0.56), '#ffffff', uv);
        for (const l of [a + 0.2, e - 0.2]) post(s, l, z + 0.56, roof + 0.3, 0.05);
      }
    }
    yield;
  }

  /** 樓梯：踏階、斜底與扶手；street 為真時加上雨棚 */
  steps(b, m, st, f, street = false) {
    const { metro } = this;
    const spot = street ? 'street' : 'spot';
    const at = (s, l, z) => {
      const q = metro[spot](st, s, l);
      return b.v(q.x, q.y, z);
    };
    const n = street ? Math.round(st.hall / 0.3) : 22;
    const { l0, l1 } = f;
    const h = (s) => f.z0 + ((f.z1 - f.z0) * (s - f.s0)) / (f.s1 - f.s0);
    const up = f.z1 > f.z0;
    for (let i = 0; i < n; i++) {
      const a = f.s0 + ((f.s1 - f.s0) * i) / n;
      const e = f.s0 + ((f.s1 - f.s0) * (i + 1)) / n;
      const z = (h(a) + h(e)) / 2;
      const rise = Math.abs(h(e) - h(a));
      m.quad(at(a, l1, z), at(e, l1, z), at(e, l0, z), at(a, l0, z), i % 2 ? '#a7a69f' : '#b1b0a9');
      if (up) m.quad(at(a, l0, z - rise), at(a, l1, z - rise), at(a, l1, z), at(a, l0, z), '#8b8a84');
      else m.quad(at(e, l1, z - rise), at(e, l0, z - rise), at(e, l0, z), at(e, l1, z), '#8b8a84');
    }
    const [a, e] = [f.s0, f.s1];
    const quad2 = (p, q, r, s, c) => {
      m.quad(p, q, r, s, c);
      m.quad(q, p, s, r, c);
    };
    const t = 0.42;
    const lo = (s, d) => Math.max(0.01, h(s) + d);
    m.quad(at(a, l0, lo(a, -t)), at(e, l0, lo(e, -t)), at(e, l1, lo(e, -t)), at(a, l1, lo(a, -t)), SHADE);
    for (const l of [l0, l1]) {
      quad2(at(a, l, lo(a, -t)), at(e, l, lo(e, -t)), at(e, l, h(e) + 0.2), at(a, l, h(a) + 0.2), CONCRETE);
      quad2(at(a, l, h(a) + 0.2), at(e, l, h(e) + 0.2), at(e, l, h(e) + 1), at(a, l, h(a) + 1), GLASS);
      quad2(at(a, l, h(a) + 1), at(e, l, h(e) + 1), at(e, l, h(e) + 1.08), at(a, l, h(a) + 1.08), STEEL);
    }
    if (!street) return;
    const r = 2.75;
    m.quad(at(a, l1, h(a) + r), at(e, l1, h(e) + r), at(e, l0, h(e) + r), at(a, l0, h(a) + r), '#d5dadd');
    m.quad(at(a, l0, h(a) + r - 0.06), at(e, l0, h(e) + r - 0.06), at(e, l1, h(e) + r - 0.06), at(a, l1, h(a) + r - 0.06), STEEL);
    for (const s of [a + 0.4, (a + e) / 2, e - 0.3]) for (const l of [l0, l1]) b.box(m, metro.street(st, s, l), Math.max(0, h(s)), h(s) + r, 0.1, 0.1, STEEL);
  }

  // ==================== 地下站出入口 ====================
  entrance(b, m, g) {
    const { st, box } = g;
    const L = BOX.len / 2;
    const W = BOX.wid / 2;
    const at = (f, l, z) => b.v(box.x + box.hx * f + box.hy * l, box.y + box.hy * f - box.hx * l, z);
    const q = (mesh, p, c) => mesh.quad(...p, c);
    const two = (p, c) => {
      q(m.plain, p, c);
      q(m.plain, [p[1], p[0], p[3], p[2]], c);
    };
    const z0 = 0.13;
    const hi = 2.95; // 開口那一側較高
    const lo = 2.5;
    // 側牆：石材牆裙加玻璃
    for (const s of [1, -1]) {
      two([at(-L, s * W, 0), at(L, s * W, 0), at(L, s * W, 1.05), at(-L, s * W, 1.05)], '#8d9296');
      two([at(-L, s * W, 1.05), at(L - 0.5, s * W, 1.05), at(L - 0.5, s * W, hi - 0.1), at(-L, s * W, lo - 0.05)], GLASS);
      for (const f of [-L, -L / 3, L / 3, L - 0.5]) b.box(m.plain, { x: box.x + box.hx * f + box.hy * s * W, y: box.y + box.hy * f - box.hx * s * W, hx: box.hx, hy: box.hy }, 0, lo + ((f + L) / (2 * L)) * (hi - lo), 0.14, 0.14, '#dfe3e4');
    }
    two([at(-L, W, 0), at(-L, -W, 0), at(-L, -W, lo), at(-L, W, lo)], '#7c8388');
    // 往下的樓梯：越往裡面越暗
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = L - 0.35 - (i / n) * (2 * L - 0.6);
      const e = L - 0.35 - ((i + 1) / n) * (2 * L - 0.6);
      const k = 1 - i / n;
      const c = [0.36 * k + 0.02, 0.36 * k + 0.02, 0.35 * k + 0.025];
      const z = z0 + 0.06 + (1 - k) * 0.03; // 街面是實心的，用深色踏面表示往下的樓梯
      m.lit.quad(at(e, W - 0.08, z), at(a, W - 0.08, z), at(a, -W + 0.08, z), at(e, -W + 0.08, z), c);
      m.lit.quad(at(a - 0.05, W - 0.08, z + 0.012), at(a, W - 0.08, z + 0.012), at(a, -W + 0.08, z + 0.012), at(a - 0.05, -W + 0.08, z + 0.012), YELLOW);
    }
    m.plain.quad(at(-L + 0.35, -W + 0.08, 0.1), at(-L + 0.35, W - 0.08, 0.1), at(-L + 0.35, W - 0.08, 2.2), at(-L + 0.35, -W + 0.08, 2.2), '#15191d');
    // 屋頂與色帶
    const o = 0.35;
    m.plain.quad(at(-L - o, W + o, lo + 0.18), at(L + o, W + o, hi + 0.18), at(L + o, -W - o, hi + 0.18), at(-L - o, -W - o, lo + 0.18), '#d9dee0');
    m.lit.quad(at(-L - o, -W - o, lo), at(L + o, -W - o, hi), at(L + o, W + o, hi), at(-L - o, W + o, lo), CEIL);
    m.lit.quad(at(-L + 1, -0.1, lo + 0.02), at(L - 0.4, -0.1, hi - 0.07), at(L - 0.4, 0.1, hi - 0.07), at(-L + 1, 0.1, lo + 0.02), TUBE);
    const { color } = st.lines[0];
    const band = st.lines[1]?.color || color;
    m.plain.quad(at(-L - o, W + o, lo), at(L + o, W + o, hi), at(L + o, W + o, hi + 0.18), at(-L - o, W + o, lo + 0.18), color);
    m.plain.quad(at(L + o, -W - o, hi), at(-L - o, -W - o, lo), at(-L - o, -W - o, lo + 0.18), at(L + o, -W - o, hi + 0.18), band);
    m.plain.quad(at(-L - o, -W - o, lo), at(-L - o, W + o, lo), at(-L - o, W + o, lo + 0.18), at(-L - o, -W - o, lo + 0.18), color);
    // 正面站名牌
    const uv = b.sheet.board(st.title);
    const y = hi + 0.18;
    m.board.quad(at(L + o, W + 0.2, hi - 0.32), at(L + o, -W - 0.2, hi - 0.32), at(L + o, -W - 0.2, y), at(L + o, W + 0.2, y), '#ffffff', uv);
    // 路邊立柱招牌，遠處就看得到
    const pole = { x: box.x + box.hx * (L + 0.5) + box.hy * (W + 0.12), y: box.y + box.hy * (L + 0.5) - box.hx * (W + 0.12), hx: box.hx, hy: box.hy };
    b.box(m.plain, pole, 0, 4.9, 0.14, 0.14, '#5e676d');
    const cross = (d, z, k) => b.v(pole.x + box.hy * d + box.hx * k, pole.y - box.hx * d + box.hy * k, z);
    m.board.quad(cross(1.4, 4.2, 0.09), cross(-1.4, 4.2, 0.09), cross(-1.4, 4.73, 0.09), cross(1.4, 4.73, 0.09), '#ffffff', uv);
    m.board.quad(cross(-1.4, 4.2, -0.09), cross(1.4, 4.2, -0.09), cross(1.4, 4.73, -0.09), cross(-1.4, 4.73, -0.09), '#ffffff', uv);
  }
}

// ==================== 列車 ====================
/** 一節車廂：x 向前，原點在軌面中央。body 可套路線色，glow 是夜間會亮的車窗 */
function carriage(len, tall, color) {
  const body = new Mesher();
  const glass = new Mesher();
  const W = 1.4;
  const H = tall;
  const side = [[0.35, 0.95], [0.55, W], [H - 0.55, W], [H - 0.12, 0.95], [H, 0]];
  const a = len / 2;
  for (const s of [1, -1]) {
    for (let i = 1; i < side.length; i++) {
      const [z0, w0] = side[i - 1];
      const [z1, w1] = side[i];
      const p = [[-a, z0, s * w0], [a, z0, s * w0], [a, z1, s * w1], [-a, z1, s * w1]];
      if (s < 0) p.reverse();
      body.quad(...p, i === 4 ? '#b9bfc2' : '#eef1f2');
    }
    const strip = (z0, z1, c, m, o) => {
      const p = [[-a, z0, s * (W + o)], [a, z0, s * (W + o)], [a, z1, s * (W + o)], [-a, z1, s * (W + o)]];
      if (s < 0) p.reverse();
      m.quad(...p, c);
    };
    strip(0.75, 1.05, color, body, 0.012);
    const doors = len > 15 ? 4 : 2;
    const w = (len - 0.8) / doors;
    for (let i = 0; i < doors; i++) {
      const c = -a + 0.4 + (i + 0.5) * w;
      const pane = (x0, x1, z0, z1) => {
        const p = [[x0, z0, s * (W + 0.015)], [x1, z0, s * (W + 0.015)], [x1, z1, s * (W + 0.015)], [x0, z1, s * (W + 0.015)]];
        if (s < 0) p.reverse();
        glass.quad(...p, '#ffffff');
      };
      for (const d of [-0.36, 0.36]) pane(c + d - 0.27, c + d + 0.27, 1.5, 2.6);
      pane(c - w / 2 + 0.15, c - 0.95, 1.55, 2.6);
      pane(c + 0.95, c + w / 2 - 0.15, 1.55, 2.6);
    }
  }
  for (const e of [1, -1]) {
    const pts = [...side.map(([z, w]) => [z, w]), ...side.slice(0, -1).reverse().map(([z, w]) => [z, -w])];
    for (let i = 1; i < pts.length - 1; i++) {
      const t = [pts[0], pts[i], pts[i + 1]].map(([z, w]) => [e * a, z, w]);
      if (e > 0) t.reverse();
      body.tri(...t, '#dfe3e5');
    }
    const f = e * (a + 0.02);
    const p = [[f, 1.45, e * 1.05], [f, 1.45, e * -1.05], [f, 2.65, e * -0.9], [f, 2.65, e * 0.9]];
    glass.quad(...p, '#ffffff');
  }
  body.box(0, 0.25, 0, len * 0.86, 0.4, 1.9, '#3b4046');
  return { body: body.build(), glass: glass.build() };
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const P = new THREE.Vector3();
const E = new THREE.Euler();
const ONE = new THREE.Vector3(1, 1, 1);

/** 行駛中的列車，每條路線一組 instance */
export class TrainView {
  constructor(scene, trains, mats) {
    this.trains = trains;
    this.glass = new THREE.MeshBasicMaterial({ color: '#26323a' });
    this.sets = {};
    for (const line of trains.lines) {
      const geo = carriage(line.len, line.id === 'BR' ? 3.3 : 3.7, line.color);
      const make = (g, mat, shadow) => {
        const m = new THREE.InstancedMesh(g, mat, 60);
        m.count = 0;
        m.visible = m.frustumCulled = false;
        m.castShadow = m.receiveShadow = shadow;
        m.layers.set(1); // 不畫進後照鏡
        scene.add(m);
        return m;
      };
      this.sets[line.id] = { body: make(geo.body, mats.lit, true), glass: make(geo.glass, this.glass, false) };
    }
  }

  update(time, eye, night, reach) {
    const n = {};
    for (const c of this.trains.near(time, eye.x, eye.y, reach)) {
      const set = this.sets[c.line];
      const i = n[c.line] || 0;
      if (i >= 60) continue;
      n[c.line] = i + 1;
      M.compose(P.set(c.x, c.z, -c.y), Q.setFromEuler(E.set(0, c.h, c.pitch, 'YZX')), ONE);
      set.body.setMatrixAt(i, M);
      set.glass.setMatrixAt(i, M);
    }
    this.glass.color.setRGB(0.05 + night * 2.2, 0.08 + night * 1.95, 0.1 + night * 1.4);
    for (const [id, s] of Object.entries(this.sets)) {
      for (const m of [s.body, s.glass]) {
        m.count = n[id] || 0;
        m.visible = m.count > 0;
        if (m.count) m.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
