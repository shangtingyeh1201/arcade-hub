import { tint } from './mesher.js';

/**
 * 捷運忠孝復興站（文湖線）的站體，依實景照片製作：
 * 混凝土喇叭柱撐起湖水綠的懸臂鋼梁，邊緣包著圓管，兩側月台上方是玻璃山牆的拱頂。
 */
const AQUA = '#86c5c6';
const PALE = '#a3d6d6';
const DEEP = '#5fa3a6';
const WHITE = '#e6eae8';
const ROOF = '#c3cac9';
const DARK = '#6f6f6c'; // 橋墩的深色混凝土
const GLASS = '#b9d8de';
const FLOOR = '#bfc3bf';
const BROWN = '#a5592c'; // 月台上方的站名橫樑
const TUBE = tint('#fff6e2', 2.6);
const UNDER = tint('#7cc4d6', 1.5);
const CEIL = tint('#c9dcf2', 1.9); // 朝下的面照到的是偏黃的地面反光，用冷色調回來

export const PLATE = { name: '忠孝復興', note: 'ZHONGXIAO FUXING', tone: [BROWN, '#ffffff'] };

export function* fuxing(view, b, m, st) {
  const { metro } = view;
  const { L, p0, p1, top, hall, hallL } = st;
  const at = (s, l, z) => {
    const q = metro.spot(st, s, l);
    return b.v(q.x, q.y, z);
  };
  const spot = (s, l) => metro.spot(st, s, l);
  /** 沿軌道的斷面往前掃；prof 是 [l, z] 的折線，從外面看由前往後時在右手邊 */
  const sweep = (mesh, s0, s1, prof, c, step = 9) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    for (let i = 0; i < n; i++) {
      const a = s0 + ((s1 - s0) * i) / n;
      const e = s0 + ((s1 - s0) * (i + 1)) / n;
      for (let k = 1; k < prof.length; k++) {
        const [l0, z0] = prof[k - 1];
        const [l1, z1] = prof[k];
        mesh.quad(at(a, l0, z0), at(e, l0, z0), at(e, l1, z1), at(a, l1, z1), typeof c === 'function' ? c(i, k) : c);
      }
    }
  };
  const twin = (mesh, s0, s1, prof, c, step) => {
    sweep(mesh, s0, s1, prof, c, step);
    sweep(mesh, s0, s1, [...prof].reverse(), c, step);
  };
  const across = (mesh, s, l0, l1, z0, z1, c) => {
    const q = [at(s, l0, z0), at(s, l1, z0), at(s, l1, z1), at(s, l0, z1)];
    mesh.quad(...q, c);
    mesh.quad(q[1], q[0], q[3], q[2], c);
  };
  const ring = (r, n = 10, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(a0 + ((a1 - a0) * i) / n), r * Math.sin(a0 + ((a1 - a0) * i) / n)]);
  /** 沿軌道方向的圓管，每 4 公尺一道接縫 */
  const pipe = (s0, s1, l, z, r) => {
    sweep(m.plain, s0, s1, ring(r).map(([x, y]) => [l + x, z + y]), (i) => (i % 2 ? AQUA : PALE), 4);
    for (const [s, k] of [[s0, -1], [s1, 1]]) {
      const p = ring(r).map(([x, y]) => at(s, l + x, z + y));
      for (let i = 1; i < p.length - 1; i++) m.plain.tri(...(k > 0 ? [p[0], p[i + 1], p[i]] : [p[0], p[i], p[i + 1]]), DEEP);
    }
  };
  /** 橫跨端面的圓管 */
  const bar = (s, l0, l1, z, r) => {
    const p = ring(r);
    for (let i = 1; i < p.length; i++) m.plain.quad(at(s + p[i - 1][0], l1, z + p[i - 1][1]), at(s + p[i - 1][0], l0, z + p[i - 1][1]), at(s + p[i][0], l0, z + p[i][1]), at(s + p[i][0], l1, z + p[i][1]), i % 3 ? AQUA : PALE);
    for (const [l, k] of [[l0, 1], [l1, -1]]) for (let i = 1; i < p.length - 2; i++) {
      const t = [p[0], p[i], p[i + 1]].map(([x, y]) => at(s + x, l, z + y));
      m.plain.tri(...(k > 0 ? t : t.reverse()), DEEP);
    }
  };
  const post = (s, l, z0, z1, w, c, mesh = m.lit) => b.box(mesh, spot(s, l), z0, z1, w, w, c);
  const pillar = (s, l, z0, z1, r, c) => {
    const q = spot(s, l);
    const p = ring(r, 8);
    for (let i = 1; i < p.length; i++) {
      const v = ([x, y], z) => b.v(q.x + x, q.y + y, z);
      m.lit.quad(v(p[i - 1], z0), v(p[i], z0), v(p[i], z1), v(p[i - 1], z1), c);
    }
  };

  // ---------- 下部結構：懸臂鋼梁 ----------
  const beam = { hi: top - 0.95, mid: 5.15, tip: 7.7 };
  for (const p of st.run.piers) {
    if (p.site !== st) continue;
    const v = (f, l, z) => b.v(p.x + p.hx * f + p.hy * (l - (p.l || 0)), p.y + p.hy * f - p.hx * (l - (p.l || 0)), z);
    const w = 0.55;
    for (const k of [1, -1]) {
      const [c, e] = [k * 2.6, k * (p1 + 0.3)];
      for (const f of [w, -w]) {
        const web = [v(f, 0, beam.mid), v(f, c, beam.mid), v(f, c, beam.hi), v(f, 0, beam.hi)];
        const arm = [v(f, c, beam.mid), v(f, e, beam.tip), v(f, e, beam.hi), v(f, c, beam.hi)];
        for (const q of [web, arm]) m.plain.quad(...((f > 0) === (k > 0) ? [q[1], q[0], q[3], q[2]] : q), AQUA);
      }
      const low = [[v(-w, 0, beam.mid), v(w, 0, beam.mid), v(w, c, beam.mid), v(-w, c, beam.mid)], [v(-w, c, beam.mid), v(w, c, beam.mid), v(w, e, beam.tip), v(-w, e, beam.tip)]];
      for (const q of low) m.plain.quad(...(k > 0 ? q : [q[1], q[0], q[3], q[2]]), UNDER);
    }
  }
  // 樓板底與側面的箱梁
  sweep(m.plain, -L, L, [[-p1, beam.hi], [-3.4, beam.hi]], UNDER);
  sweep(m.plain, -L, L, [[3.4, beam.hi], [p1, beam.hi]], UNDER);
  for (const k of [1, -1]) {
    const girder = [[k * (p1 + 0.3), 7.7], [k * (p1 + 0.3), top - 0.4]];
    sweep(m.plain, -L, L, k > 0 ? girder : [...girder].reverse(), (i) => (i % 2 ? AQUA : '#7fbdbf'));
    sweep(m.plain, -L, L, k > 0 ? [[p1 - 0.5, 7.7], [p1 + 0.3, 7.7]] : [[-p1 - 0.3, 7.7], [-p1 + 0.5, 7.7]], UNDER);
    twin(m.plain, -L, L, [[k * (p1 - 0.5), 7.7], [k * (p1 - 0.5), beam.hi]], DEEP);
  }
  yield;

  // ---------- 月台 ----------
  const slab = (s0, s1, l0, l1, z, t, c = FLOOR) => {
    sweep(m.lit, s0, s1, [[l1, z], [l0, z]], c);
    sweep(m.lit, s0, s1, [[l0, z - t], [l1, z - t]], CEIL);
    twin(m.plain, s0, s1, [[l0, z - t], [l0, z]], PALE);
    twin(m.plain, s0, s1, [[l1, z - t], [l1, z]], PALE);
    across(m.plain, s0, l0, l1, z - t, z, PALE);
    across(m.plain, s1, l0, l1, z - t, z, PALE);
  };
  const stair = st.stairs[0];
  const door = stair && [stair.s - (stair.dir > 0 ? 3 : 0), stair.s + (stair.dir > 0 ? 0 : 3)];
  const reach = { [-1]: [-L, L], 1: [-L, 27] }; // 東側的拱頂比西側短一截
  const eave = hall + 3.1;
  const inner = 4.3;
  for (const k of [1, -1]) {
    const [l0, l1] = [Math.min(k * p0, k * p1), Math.max(k * p0, k * p1)];
    slab(-L, L, l0, l1, top, 0.4);
    // 警示線與月台門
    const strip = [k * (p0 + 0.75), k * (p0 + 0.5)];
    sweep(m.lit, -L, L, [[Math.max(...strip), top + 0.015], [Math.min(...strip), top + 0.015]], '#e9b92e');
    twin(m.lit, -L, L, [[k * (p0 + 0.12), top], [k * (p0 + 0.12), top + 1.9]], (i) => (i % 2 ? '#b9ced2' : '#a9c2c8'), 2);
    for (let s = -L; s <= L; s += 4) b.box(m.lit, spot(s, k * (p0 + 0.12)), top, top + 2, 0.7, 0.22, '#dfe2e2');
    twin(m.lit, -L, L, [[k * (p0 + 0.12), top + 1.9], [k * (p0 + 0.12), top + 2.05]], '#dfe2e2');
    // 棕色站名橫樑
    const face = p0 + 0.75;
    twin(m.lit, -L + 1, L - 1, [[k * face, top + 2.75], [k * face, top + 3.55]], BROWN);
    twin(m.lit, -L + 1, L - 1, [[k * face, top + 3.55], [k * face, hall - 0.4]], '#cfd5d4');
    const uv = b.sheet.board(PLATE.name);
    for (const s of [-28, -10, 8, 26]) {
      const [z0, z1] = [top + 2.78, top + 3.5];
      const q = [at(s + k * 1.9, k * (face + 0.05), z0), at(s - k * 1.9, k * (face + 0.05), z0), at(s - k * 1.9, k * (face + 0.05), z1), at(s + k * 1.9, k * (face + 0.05), z1)];
      m.board.quad(q[1], q[0], q[3], q[2], '#ffffff', uv);
    }
    // 白色圓柱，兩道湖水綠的環
    for (let s = -L + 5; s < L; s += 9.6) {
      const l = k * 8.2;
      pillar(s, l, top, hall - 0.4, 0.42, WHITE);
      for (const z of [top + 1.5, top + 2.6]) pillar(s, l, z, z + 0.14, 0.45, DEEP);
    }
    for (const s of [-27, -16, 24, 31]) b.box(m.lit, spot(s, k * 10.4), top + 0.38, top + 0.48, 2.4, 0.5, '#7b8389');
    sweep(m.lit, -L + 1, hallL, [[k * 6.4 - 0.1, hall - 0.42], [k * 6.4 + 0.1, hall - 0.42]], TUBE);
    // 外牆：下層是月台，上層是穿堂，全是玻璃加白色框
    const wall = (s0, s1, z0, z1) => {
      if (s1 - s0 < 0.4) return;
      twin(m.lit, s0, s1, [[k * p1, z0], [k * p1, z0 + 0.9]], WHITE);
      twin(m.lit, s0, s1, [[k * p1, z0 + 0.9], [k * p1, z1]], GLASS);
      twin(m.plain, s0, s1, [[k * (p1 + 0.03), z0 + 1.9], [k * (p1 + 0.03), z0 + 1.99]], PALE);
      for (let s = s0; s <= s1 + 0.01; s += (s1 - s0) / Math.max(1, Math.round((s1 - s0) / 2.4))) post(s, k * p1, z0, z1, 0.12, PALE);
    };
    const [r0, r1] = reach[k];
    const gap = door && stair.side === k ? door : null;
    if (gap) {
      wall(-L, gap[0], top, hall - 0.5);
      wall(gap[1], r1, top, hall - 0.5);
    } else wall(-L, r1, top, hall - 0.5);
    wall(-hallL, Math.min(r1, hallL), hall, eave);
    for (const z of [hall - 0.5, eave]) twin(m.plain, r0, r1, [[k * (p1 + 0.12), z], [k * (p1 + 0.12), z + 0.5]], WHITE);
    for (let s = r0; s <= r1 + 0.1; s += (r1 - r0) / 8) pillar(s, k * (p1 + 0.15), top - 0.4, eave + 0.4, 0.38, WHITE);
    // 圓管收邊
    pipe(-L, L, k * (p1 + 0.55), top - 0.45, 0.8);
    pipe(-L + 6, r1 - 12, k * (p1 + 0.5), hall - 0.2, 0.5);
    // 拱頂
    const mid = (inner + p1 + 0.5) / 2;
    const half = (p1 + 0.5 - inner) / 2;
    const arch = (r) => Array.from({ length: 11 }, (_, i) => {
      const a = (Math.PI * i) / 10;
      return [k * mid + half * r * Math.cos(a), eave + 0.35 + 2.7 * r * Math.sin(a)];
    });
    sweep(m.plain, r0 - 0.8, r1 + 1.2, arch(1.04), (i) => (i % 2 ? ROOF : '#b7bfbe'), 4);
    sweep(m.lit, r0 - 0.8, r1 + 1.2, arch(1).reverse(), CEIL);
    for (const [s, dir] of [[r0 - 0.8, -1], [r1 + 1.2, 1]]) {
      const o = arch(1.04);
      const i = arch(0.86);
      for (let n = 1; n < o.length; n++) {
        const q = [at(s, ...i[n - 1]), at(s, ...o[n - 1]), at(s, ...o[n]), at(s, ...i[n])];
        m.plain.quad(...(dir > 0 ? [q[1], q[0], q[3], q[2]] : q), WHITE);
        m.plain.quad(...(dir > 0 ? q : [q[1], q[0], q[3], q[2]]), PALE);
      }
      // 山牆玻璃與直框
      const e = s - dir * 1;
      const c = at(e, k * mid, eave);
      for (let n = 1; n < i.length; n++) {
        m.lit.tri(c, at(e, ...i[n - 1]), at(e, ...i[n]), GLASS);
        m.lit.tri(c, at(e, ...i[n]), at(e, ...i[n - 1]), GLASS);
      }
      const span = [Math.min(k * inner, k * (p1 + 0.2)), Math.max(k * inner, k * (p1 + 0.2))];
      for (const [z0, z1] of [[top, hall - 0.5], [hall, eave]]) {
        across(m.lit, e, ...span, z0, z0 + 0.9, WHITE);
        across(m.lit, e, ...span, z0 + 0.9, z1, GLASS);
        across(m.plain, e + dir * 0.04, ...span, z1, z1 + 0.5, WHITE);
        for (let n = 0; n <= 5; n++) post(e, span[0] + ((span[1] - span[0]) * n) / 5, z0, z1, 0.12, PALE);
      }
      for (const l of span) pillar(e, l, top - 0.4, eave + 0.6, 0.5, WHITE);
      bar(e + dir * 0.9, span[0] - 0.4, span[1] + 0.8 * (k > 0 ? 1 : 0), top - 0.4, 0.8);
      bar(e + dir * 0.6, k > 0 ? span[0] : span[0] + 3.5, k > 0 ? span[1] - 3.5 : span[1], hall - 0.1, 0.55);
    }
    yield;
  }
  // 東側月台沒有拱頂的一段：圓邊雨棚與欄杆
  sweep(m.plain, reach[1][1] + 1, L, [[p1, hall - 0.3], [p1 - 0.8, hall + 0.3], [inner + 0.8, hall + 0.3], [inner, hall - 0.3]], PALE);
  sweep(m.lit, reach[1][1] + 1, L, [[inner, hall - 0.35], [p1, hall - 0.35]], CEIL);
  twin(m.lit, reach[1][1] + 1, L, [[p1, top], [p1, top + 1.15]], WHITE);
  for (const k of [1, -1]) across(m.lit, k * L, 1 * p0, p1, top, top + 1.15, WHITE);

  // ---------- 穿堂 ----------
  for (const f of st.floors) if (f.kind === 'hall') slab(f.s0, f.s1, f.l0, f.l1, hall, 0.4, '#c9ccc7');
  for (const f of st.floors) {
    if (f.kind !== 'ramp') continue;
    view.steps(b, m.lit, st, f);
    const k = Math.sign(f.l0 + f.l1);
    twin(m.lit, f.s0, f.s1, [[k * (p1 - 1.8), hall], [k * (p1 - 1.8), hall + 1.1]], GLASS);
    across(m.lit, f.s1, Math.min(k * (p1 - 1.8), k * p1), Math.max(k * (p1 - 1.8), k * p1), hall, hall + 1.1, GLASS);
  }
  // 中段的平屋頂與高窗，蓋住軌道上方
  sweep(m.plain, -hallL, hallL, [[inner, eave + 0.2], [0, eave + 0.55], [-inner, eave + 0.2]], '#aeb6b5', 4);
  sweep(m.lit, -hallL, hallL, [[-inner, eave], [inner, eave]], CEIL);
  for (const s of [-hallL, hallL]) {
    across(m.lit, s, -inner, inner, hall, hall + 0.9, WHITE);
    across(m.lit, s, -inner, inner, hall + 0.9, eave, GLASS);
  }
  for (const l of [-9, 0, 9]) sweep(m.lit, -hallL + 2, 26, [[l - 0.1, eave - 0.02], [l + 0.1, eave - 0.02]], TUBE);
  for (let l = -p1 + 2.6; l < p1 - 2.2; l += 1.15) b.box(m.lit, spot(-6, l), hall, hall + 1, 1.7, 0.24, '#6f7b85');
  for (let i = 0; i < 4; i++) b.box(m.lit, spot(-hallL + 0.8, -2 + i * 1.3), hall, hall + 1.9, 0.6, 0.95, i % 2 ? '#2f6aa8' : '#d7dade');
  yield;

  // ---------- 通往 SOGO 復興館的空橋：斜頂玻璃廊 ----------
  const s0 = st.bridge - 2.4;
  const s1 = st.bridge + 2.4;
  const far = -22.6;
  const run = (z0, z1, s, c, mesh = m.lit) => {
    const q = [at(s, far, z0), at(s, -p1, z0), at(s, -p1, z1), at(s, far, z1)];
    mesh.quad(...q, c);
    mesh.quad(q[1], q[0], q[3], q[2], c);
  };
  for (const s of [s0, s1]) {
    run(hall - 0.9, hall + 0.8, s, AQUA, m.plain);
    run(hall + 0.8, hall + 2.7, s, GLASS);
    run(hall + 2.7, hall + 2.95, s, AQUA, m.plain);
    for (let i = 0; i <= 5; i++) post(s, -p1 + ((far + p1) * i) / 5, hall + 0.8, hall + 2.7, 0.12, PALE);
  }
  m.plain.quad(at(s0, far, hall - 0.9), at(s1, far, hall - 0.9), at(s1, -p1, hall - 0.9), at(s0, -p1, hall - 0.9), UNDER);
  const c = st.bridge;
  m.plain.quad(at(s0 - 0.2, -p1, hall + 2.9), at(c, -p1, hall + 4), at(c, far, hall + 4), at(s0 - 0.2, far, hall + 2.9), PALE);
  m.plain.quad(at(c, -p1, hall + 4), at(s1 + 0.2, -p1, hall + 2.9), at(s1 + 0.2, far, hall + 2.9), at(c, far, hall + 4), PALE);
  // 面向路口的站名
  const uv = b.sheet.board(st.title);
  const sign = (s, l, z, w) => {
    const h = w * 0.375;
    m.board.quad(at(s, l + w, z), at(s, l - w, z), at(s, l - w, z + h), at(s, l + w, z + h), '#ffffff', uv);
  };
  sign(L + 1.35, -8.8, hall - 0.55 + 0.62, 2.2);
  yield;
}

/** 喇叭形橋墩：往上展開，接到鋼梁底 */
export function flare(b, m, p, z) {
  const n = 10;
  const at = (i, h, r) => {
    const a = Math.atan2(p.hy, p.hx) + (i / n) * Math.PI * 2;
    return b.v(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 1, h);
  };
  const prof = [[0, 0.95], [0.6, 0.95], [0.6, 0.8], [z - 2.1, 0.8], [z - 0.8, 1.35], [z, 2.1]];
  for (let k = 1; k < prof.length; k++) for (let i = 0; i < n; i++) m.quad(at(i, ...prof[k - 1]), at(i + 1, ...prof[k - 1]), at(i + 1, ...prof[k]), at(i, ...prof[k]), k === 1 ? '#8c8d89' : DARK);
}
