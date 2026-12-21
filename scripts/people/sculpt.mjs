/** 以距離場雕出的人體、臉、髮型與衣服；負值在內部，單位公尺 */
import { joints, BONE, ARM_OUT } from '../../games/taipei-street/view/skeleton.js';

const { sin, cos, abs, min, max, hypot, sqrt, floor } = Math;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const smin = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k);

// ---------- 雜訊 ----------
const hash = (x, y, z) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const noise = (x, y, z) => {
  const i = floor(x);
  const j = floor(y);
  const k = floor(z);
  const u = step(0, 1, x - i);
  const v = step(0, 1, y - j);
  const w = step(0, 1, z - k);
  const f = (a, b) => mix(hash(i, j + a, k + b), hash(i + 1, j + a, k + b), u);
  return mix(mix(f(0, 0), f(1, 0), v), mix(f(0, 1), f(1, 1), v), w) * 2 - 1;
};
const ridge = (x, y, z) => 1 - abs(noise(x, y, z)) * 2;

// ---------- 基本形狀 ----------
export const ball = (x, y, z, cx, cy, cz, rx, ry = rx, rz = rx) => {
  const a = (x - cx) / rx;
  const b = (y - cy) / ry;
  const c = (z - cz) / rz;
  const k0 = sqrt(a * a + b * b + c * c);
  const k1 = hypot(a / rx, b / ry, c / rz);
  return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
/** 沿折線的管子；pts 每點為 [x, y, z, 半徑] */
const tube = (x, y, z, pts) => {
  let best = 1e9;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz));
    const d = hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(a[3], b[3], t);
    if (d < best) best = d;
  }
  return best;
};
/** 平滑內插表格：rows 依第一欄遞增 */
const table = (rows, u) => {
  const n = rows.length;
  if (u <= rows[0][0]) return rows[0];
  if (u >= rows[n - 1][0]) return rows[n - 1];
  let i = 1;
  while (rows[i][0] < u) i++;
  const p1 = rows[i - 1];
  const p2 = rows[i];
  const p0 = rows[max(0, i - 2)];
  const p3 = rows[min(n - 1, i + 1)];
  const h = p2[0] - p1[0];
  const t = (u - p1[0]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return p1.map((v, k) => {
    if (!k) return u;
    const m1 = i > 1 ? ((p2[k] - p0[k]) / (p2[0] - p0[0])) * h : p2[k] - v;
    const m2 = i < n - 1 ? ((p3[k] - v) / (p3[0] - p1[0])) * h : p2[k] - v;
    return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[k] + (t3 - t2) * m2;
  });
};
/** 橫切面放樣：每列 [y, 中心x, 半寬, 前深, 後深, 指數] */
const loft = (x, y, z, rows, grow = 0) => {
  const y0 = rows[0][0];
  const y1 = rows[rows.length - 1][0];
  const [, cx, w, f, b, n] = table(rows, y);
  const d = (x > cx ? f : b) + grow;
  const W = w + grow;
  const k = (abs((x - cx) / d) ** n + abs(z / W) ** n) ** (1 / n);
  const flat = (k - 1) * min(d, W) * (k < 1 ? 1 : 0.92);
  const v = max(y0 - y, y - y1);
  return min(max(flat, v), 0) + hypot(max(flat, 0), max(v, 0));
};

// ---------- 身體 ----------
const TORSO = {
  m: [
    [0.84, -0.005, 0.12, 0.07, 0.08, 2.1], [0.9, -0.005, 0.157, 0.09, 0.1, 2.2], [0.97, -0.008, 0.165, 0.094, 0.11, 2.25], [1.04, -0.008, 0.154, 0.094, 0.097, 2.3],
    [1.12, -0.01, 0.144, 0.094, 0.082, 2.3], [1.2, -0.012, 0.149, 0.099, 0.088, 2.35], [1.29, -0.015, 0.163, 0.108, 0.1, 2.4], [1.37, -0.018, 0.17, 0.11, 0.104, 2.4],
    [1.43, -0.022, 0.158, 0.087, 0.096, 2.2], [1.475, -0.025, 0.115, 0.062, 0.075, 2], [1.51, -0.02, 0.064, 0.05, 0.058, 2]
  ],
  f: [
    [0.84, -0.005, 0.125, 0.07, 0.085, 2.1], [0.9, -0.005, 0.167, 0.088, 0.108, 2.2], [0.96, -0.008, 0.171, 0.09, 0.114, 2.2], [1.03, -0.008, 0.15, 0.087, 0.093, 2.2],
    [1.11, -0.008, 0.122, 0.08, 0.07, 2.2], [1.19, -0.012, 0.127, 0.082, 0.074, 2.2], [1.28, -0.015, 0.139, 0.09, 0.084, 2.2], [1.36, -0.018, 0.145, 0.088, 0.086, 2.2],
    [1.415, -0.022, 0.134, 0.07, 0.08, 2.1], [1.46, -0.025, 0.094, 0.052, 0.064, 2], [1.51, -0.018, 0.053, 0.044, 0.05, 2]
  ]
};
const HEAVY = [[0.84, 1.14, 1.15, 1.12], [0.95, 1.17, 1.4, 1.16], [1.07, 1.3, 1.85, 1.26], [1.17, 1.28, 1.8, 1.22], [1.28, 1.17, 1.4, 1.14], [1.38, 1.1, 1.16, 1.1], [1.46, 1.12, 1.15, 1.12], [1.51, 1.2, 1.2, 1.15]];
const bodies = {};
/** 依性別與體型（heavy、muscle 為 0～1）建立一組身體參數 */
export function makeBody(sex, heavy = 0, muscle = 0) {
  const key = `${sex}${heavy}${muscle}`;
  if (bodies[key]) return bodies[key];
  const f = sex === 'f';
  const J = joints(sex);
  const [sh, el, wr] = [J[BONE.armR], J[BONE.foreR], J[BONE.handR]];
  const [hip, kn, an] = [J[BONE.thighR], J[BONE.shinR], J[BONE.footR]];
  const torso = TORSO[sex].map((r) => {
    const [, w, fr, bk] = table(HEAVY, r[0]);
    const chest = step(1.12, 1.36, r[0]) * muscle;
    return [r[0], r[1], r[2] * mix(1, w, heavy) * (1 + 0.09 * chest), r[3] * mix(1, fr, heavy) * (1 + 0.1 * chest), r[4] * mix(1, bk, heavy) * (1 + 0.1 * chest), r[5]];
  });
  const g = (f ? 0.84 : 1) * (1 + heavy * 0.2);
  const m = muscle;
  const on = (a, b, t, r, dx = 0) => [mix(a[0], b[0], t) + dx, mix(a[1], b[1], t), mix(a[2], b[2], t), r * g];
  const arm = [
    on(sh, el, 0, 0.052 + 0.01 * m), on(sh, el, 0.22, 0.05 + 0.012 * m), on(sh, el, 0.5, 0.0465 + 0.014 * m, 0.004), on(sh, el, 0.78, 0.041 + 0.006 * m, 0.002), on(sh, el, 1, 0.037 + 0.002 * m),
    on(el, wr, 0.22, 0.043 + 0.006 * m), on(el, wr, 0.5, 0.037 + 0.004 * m), on(el, wr, 0.8, 0.028), on(el, wr, 1, 0.0265), on(el, wr, 1.12, 0.024)
  ];
  const t = (f ? 1.03 : 1) * (1 + heavy * 0.17);
  const lg = (a, b, k, r, dx = 0, dz = 0) => [mix(a[0], b[0], k) + dx, mix(a[1], b[1], k), mix(a[2], b[2], k) + dz, r * t];
  const leg = [
    lg(hip, kn, -0.02, 0.083, -0.004, 0.002), lg(hip, kn, 0.2, 0.084 + 0.006 * m, 0.002, 0.003), lg(hip, kn, 0.5, 0.073 + 0.008 * m, 0.006, 0.002), lg(hip, kn, 0.82, 0.057 + 0.004 * m, 0.003), lg(hip, kn, 1, 0.053, 0.004),
    lg(kn, an, 0.12, 0.05, -0.004), lg(kn, an, 0.32, 0.055 + 0.005 * m, -0.016, 0.003), lg(kn, an, 0.6, 0.044, -0.01, 0.001), lg(kn, an, 0.85, 0.034), lg(kn, an, 1.05, 0.034)
  ];
  return (bodies[key] = { sex, f, heavy, muscle, torso, arm, leg, sh, el, wr, k: f ? 0.88 : 1 });
}

function hand(x, y, z, B) {
  const { wr } = B;
  const c = cos(ARM_OUT);
  const sn = sin(ARM_OUT);
  const s = 1 / B.k;
  const py = y - wr[1];
  const pz = z - wr[2];
  const u = (pz * sn - py * c) * s; // 沿手臂
  const v = (x - wr[0]) * s; // 前後，拇指在前
  const w = (-py * sn - pz * c) * s; // 正值朝掌心
  const r = 0.012;
  const pu = abs(u - 0.052) - 0.034 + r;
  const pv = abs(v - 0.004) - mix(0.031, 0.04, clamp(u / 0.09)) + r;
  const pw = abs(w) - 0.0145 + r;
  let d = hypot(max(pu, 0), max(pv, 0), max(pw, 0)) + min(max(pu, pv, pw), 0) - r;
  d = smin(d, tube(u, v, w, [[-0.02, 0, 0, 0.024], [0.03, 0.003, 0, 0.022]]), 0.02);
  for (const [fv, L, fr] of [[0.031, 0.07, 0.0088], [0.0125, 0.079, 0.0092], [-0.0065, 0.073, 0.0088], [-0.0245, 0.056, 0.0078]]) {
    d = smin(d, tube(u, v, w, [[0.078, fv, 0, fr * 1.05], [0.078 + L * 0.45, fv * 1.04, 0.006, fr], [0.078 + L * 0.76, fv * 1.03, 0.018, fr * 0.93], [0.078 + L, fv, 0.032, fr * 0.8]]), 0.006);
  }
  d = smin(d, tube(u, v, w, [[0.018, 0.022, 0.004, 0.015], [0.052, 0.046, 0.012, 0.0125], [0.078, 0.055, 0.018, 0.0105], [0.1, 0.056, 0.022, 0.0088]]), 0.014);
  return d * B.k;
}

function body(x, y, z, B, noHand = false) {
  const a = abs(z);
  const { f, heavy: h, muscle: m } = B;
  let d = loft(x, y, z, B.torso);
  // 臀
  d = smin(d, ball(x, y, a, -0.058, 0.915, 0.075, (f ? 0.075 : 0.068) * (1 + h * 0.12), 0.082, 0.078 * (1 + h * 0.12)), 0.045);
  // 胸與背闊肌
  if (f) d = smin(d, ball(x, y, a, 0.055 + h * 0.02, 1.268, 0.067, 0.054 + h * 0.012, 0.056 + h * 0.01, 0.054 + h * 0.01), 0.035);
  else {
    d = smin(d, ball(x, y, a, 0.058 + m * 0.012 + h * 0.014, 1.318, 0.073, 0.036 + m * 0.012 + h * 0.012, 0.055, 0.075), 0.035);
    d = smin(d, ball(x, y, a, -0.05, 1.31, 0.105 + m * 0.02, 0.06, 0.11, 0.058 + m * 0.014), 0.05);
  }
  // 斜方肌、鎖骨、頸
  const sh = B.sh;
  d = smin(d, tube(x, y, a, [[-0.03, 1.52, 0.02, 0.036], [-0.03, sh[1] + 0.03 + m * 0.012, 0.09, 0.03 + m * 0.008], [-0.02, sh[1] + 0.004, sh[2] - 0.015, 0.04]]), 0.045);
  d = smin(d, tube(x, y, a, [[0.045, 1.445, 0.018, 0.009], [0.03, 1.452, 0.09, 0.008], [0, sh[1] + 0.03, sh[2] - 0.02, 0.01]]), 0.022);
  d = smin(d, tube(x, y, z, [[-0.03, 1.44, 0, (f ? 0.047 : 0.058) * (1 + h * 0.16)], [-0.008, 1.6, 0, (f ? 0.045 : 0.055) * (1 + h * 0.14)]]), 0.03);
  if (!f) d = smin(d, ball(x, y, z, 0.045 + h * 0.008, 1.525, 0, 0.01), 0.02);
  // 腿
  let g = tube(x, y, a, B.leg);
  if (y < 0.86) g = smax(g, 0.005 - a, 0.01); // 兩腿不跨過中線
  g = smin(g, ball(x, y, a, 0.036, 0.505, B.leg[4][2], 0.027, 0.034, 0.03), 0.03);
  d = smin(d, g, 0.05);
  // 手臂
  const g0 = f ? 0.88 : 1;
  let r = tube(x, y, a, B.arm);
  r = smin(r, ball(x, y, a, sh[0], sh[1] - 0.022, sh[2] + 0.016, (0.05 + m * 0.012) * g0, 0.06 * g0, (0.04 + m * 0.012) * g0), 0.03);
  if (!noHand && y < 1.05) r = smin(r, hand(x, y, a, B), 0.02);
  return smin(d, r, mix(0.018, 0.045, step(1.3, 1.4, y)));
}

// ---------- 頭 ----------
const FACE = {
  m: { jaw: 1, chin: 1, brow: 1, nose: 1, lip: 1, cheek: 1, w: 1 },
  f: { jaw: 0.8, chin: 0.72, brow: 0.2, nose: 0.82, lip: 1.22, cheek: 1, w: 0.955 }
};
export const EYE = [0.0725, 1.6495, 0.0315];
/** heavy：臉頰與下巴較厚；muscle 在頭部代表寬下顎、高鼻的臉型 */
export function headOnly(x, y0, z0, B) {
  const y = B.f && y0 < 1.6 ? 1.6 + (y0 - 1.6) * 1.08 : y0; // 女性下半臉較短
  const F = FACE[B.sex];
  const h = B.heavy;
  const j = B.muscle;
  const z = z0 / F.w;
  const a = abs(z);
  let d = ball(x, y, z, -0.012, 1.682, 0, 0.099, 0.087, 0.0765);
  d = smin(d, ball(x, y, z, 0.03, 1.69, 0, 0.066, 0.064, 0.06), 0.03);
  d = smin(d, ball(x, y, z, 0.03, 1.612, 0, 0.056, 0.076, 0.055 + h * 0.008), 0.03);
  // 下顎與下巴
  d = smin(d, tube(x, y, a, [[0.074, 1.545, 0.008 * F.chin, 0.0145 * F.chin], [0.052, 1.549, 0.032 * F.jaw + j * 0.005, 0.0135], [0.002, 1.578, 0.05 * F.jaw + j * 0.006 + h * 0.006, 0.014 * F.jaw], [-0.006, 1.625, 0.058 * F.jaw + j * 0.004, 0.012]]), 0.03);
  d = smin(d, ball(x, y, z, 0.0815 + j * 0.003, 1.5445, 0, 0.0145, 0.0135, 0.0175 * F.chin + j * 0.004), 0.016);
  if (h) d = smin(d, ball(x, y, z, 0.03, 1.535, 0, 0.05, 0.025 * h + 0.002, 0.045), 0.03);
  // 顴骨與臉頰
  d = smin(d, ball(x, y, a, 0.058, 1.629, 0.0455, 0.02, 0.0135, 0.0185), 0.022);
  d = smin(d, ball(x, y, a, 0.057 + h * 0.004, 1.594, 0.034 + h * 0.008, 0.0235, 0.027, 0.0215 * F.cheek + h * 0.005), 0.024);
  // 眉骨、眼窩、眼皮
  d = smin(d, tube(x, y, a, [[0.0785 + 0.0025 * F.brow, 1.6685, 0.01, 0.0085], [0.0765 + 0.0025 * F.brow, 1.6735, 0.032, 0.0082], [0.058, 1.668, 0.052, 0.008]]), 0.014);
  d = smax(d, -ball(x, y, a, 0.0935, 1.651, 0.031, 0.0165, 0.0115, 0.0175), 0.013);
  d = smin(d, ball(x, y, a, EYE[0], EYE[1], EYE[2], 0.0143, 0.0138, 0.0155), 0.005);
  // 鼻
  const n = F.nose;
  d = smin(d, tube(x, y, z, [[0.083, 1.665, 0, 0.0068], [0.0925, 1.638, 0, 0.0072 + j * 0.0012], [0.1015 + j * 0.003, 1.618, 0, 0.0085 * n + j * 0.0012]]), 0.011);
  d = smin(d, ball(x, y, z, 0.1025 + j * 0.003, 1.612, 0, 0.0105 * n, 0.0095 * n, 0.0105 * n + j * 0.001), 0.007);
  d = smin(d, ball(x, y, a, 0.0915, 1.6085, 0.0115 * n + j * 0.0015, 0.0105, 0.0078, 0.0068), 0.006);
  d = smax(d, -ball(x, y, a, 0.0985, 1.6025, 0.0066, 0.0055, 0.0032, 0.0034), 0.003);
  // 口
  d = smin(d, ball(x, y, z, 0.0715, 1.5775, 0, 0.0225, 0.021, 0.029), 0.014);
  const lip = F.lip;
  d = smin(d, tube(x, y, a, [[0.0925, 1.5818, 0.004, 0.0043 * lip], [0.0905, 1.5806, 0.012, 0.0036 * lip], [0.082, 1.5776, 0.0225, 0.0018]]), 0.0045);
  d = smin(d, tube(x, y, a, [[0.092, 1.5722, 0, 0.0052 * lip], [0.0885, 1.5728, 0.012, 0.0042 * lip], [0.082, 1.5768, 0.0215, 0.0018]]), 0.0045);
  d = smax(d, -max(hypot(x - 0.0975 + z * z * 9, (y - 1.5772) * 2.4) - 0.0042, a - 0.0235), 0.002);
  d = smax(d, -ball(x, y, z, 0.0965, 1.5595, 0, 0.0075, 0.005, 0.014), 0.008);
  d = smax(d, -ball(x, y, z, 0.1, 1.592, 0, 0.0055, 0.0065, 0.0028), 0.004);
  // 太陽穴
  d = smax(d, -ball(x, y, a, 0.055, 1.69, 0.083, 0.03, 0.03, 0.012), 0.025);
  // 耳
  const ex = x + 0.006 + (y - 1.635) * 0.22;
  let e = ball(ex, y, a, 0, 1.636, 0.079, 0.0185, 0.0315, 0.0075);
  e = smax(e, -ball(ex, y, a, 0.004, 1.641, 0.0875, 0.0125, 0.0215, 0.0062), 0.004);
  e = smin(e, ball(ex, y, a, 0.0085, 1.633, 0.0785, 0.005, 0.0075, 0.0055), 0.005);
  return smin(d, e, 0.007);
}
export function skin(x, y, z, B) {
  if (y < 1.42) return body(x, y, z, B);
  if (y > 1.68) return headOnly(x, y, z, B);
  return smin(body(x, y, z, B, true), headOnly(x, y, z, B), 0.03);
}

// ---------- 頭髮 ----------
const HAIRLINE = [[-0.2, 1.565], [-0.085, 1.565], [-0.06, 1.578], [-0.035, 1.61], [-0.022, 1.668], [0.012, 1.668], [0.018, 1.625], [0.032, 1.63], [0.043, 1.685], [0.06, 1.71], [0.09, 1.722], [0.2, 1.722]];
const lineAt = (x) => {
  let i = 1;
  while (HAIRLINE[i][0] < x && i < HAIRLINE.length - 1) i++;
  const [a, b] = [HAIRLINE[i - 1], HAIRLINE[i]];
  return mix(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0])));
};
export const covered = (x, y, z) => y - lineAt(x) + noise(z * 90, x * 60, 3) * 0.003;
/** 髮量厚度 */
function thick(x, y, z, style) {
  const fringe = style === 'short' ? step(0.045, 0.075, x) * (0.01 + noise(z * 95, 1, 5) * 0.011) : style === 'bob' ? step(0.04, 0.07, x) * (0.034 + noise(z * 130, 1, 5) * 0.006) : 0;
  const h = covered(x, y, z) + fringe;
  const top = step(1.67, 1.745, y);
  const strand = noise(z * 75 + 4, x * 26, y * 26) * 0.0035 + noise(z * 160, x * 45, y * 45) * 0.0015;
  if (style === 'crew') return mix(0.004, 0.011, top) * step(-0.002, 0.02, h) + strand * 0.25 * step(0, 0.02, h) - 0.001;
  if (style === 'short') {
    const spike = noise(z * 120 + x * 40, x * 60, y * 50) * 0.004 * top;
    return (mix(0.005, 0.021, top) + strand * mix(0.25, 1, top) + spike) * step(-0.002, mix(0.026, 0.012, top), h) - 0.001;
  }
  if (style === 'thin') { // 只剩兩側與後腦
    const crown = step(0.055, 0.085, hypot(x + 0.01, (y - 1.77) * 0.9, z * 1.1));
    return 0.007 * step(0, 0.018, h) * crown * step(1.735, 1.7, y) + strand * 0.3 * crown * step(0, 0.02, h) - 0.0015;
  }
  const part = step(0, 0.02, abs(z - 0.022));
  return (0.013 + 0.006 * top) * step(-0.004, 0.016, h) * mix(0.55, 1, part) + strand * step(0, 0.015, h) - 0.001;
}
export function hair(x, y, z, B, style) {
  let d = headOnly(x, y, z, B) - thick(x, y, z, style);
  const strand = noise(z * 80, x * 80, y * 7) * 0.0045 + noise(z * 170, x * 170, y * 10) * 0.002;
  if (style === 'long' || style === 'bob') {
    const rows = style === 'long'
      ? [[1.365, -0.092, 0.075, 0.018, 0.03, 2.4], [1.45, -0.08, 0.098, 0.03, 0.04, 2.4], [1.53, -0.05, 0.094, 0.045, 0.06, 2.4], [1.62, -0.02, 0.091, 0.06, 0.09, 2.3], [1.7, -0.012, 0.086, 0.045, 0.1, 2.2], [1.74, -0.012, 0.06, 0.03, 0.08, 2.1]]
      : [[1.56, -0.022, 0.088, 0.07, 0.082, 2.5], [1.6, -0.018, 0.097, 0.075, 0.094, 2.4], [1.66, -0.014, 0.093, 0.062, 0.099, 2.3], [1.7, -0.012, 0.085, 0.045, 0.1, 2.2], [1.74, -0.012, 0.06, 0.03, 0.08, 2.1]];
    let c = loft(x, y - noise(z * 60, x * 60, 1) * 0.012, z, rows) - strand;
    c = smax(c, -ball(x, y, z, 0.075, 1.6, 0, 0.075, 0.125, style === 'bob' ? 0.066 : 0.068), 0.012); // 露出臉
    d = smin(d, c, 0.015);
  }
  if (style === 'bun') d = smin(d, ball(x, y, z, -0.105, 1.735, 0, 0.041, 0.038, 0.042) - strand * 0.8, 0.012);
  return d;
}

// ---------- 衣服 ----------
/** 布料皺褶：脊狀雜訊 */
const folds = (x, y, z, sx, sy, sz) => ridge(x * sx, y * sy, z * sz) * 0.65 + ridge(x * sx * 1.9 + 7, y * sy * 1.9, z * sz * 1.9) * 0.35;
const shirtRows = {};
function drape(B, type) {
  const key = B.sex + B.heavy + B.muscle + type;
  if (shirtRows[key]) return shirtRows[key];
  const snug = type === 'tank';
  const ease = snug ? 0.008 : type === 'long' ? 0.02 : 0.015;
  const chest = table(B.torso, B.f ? 1.27 : 1.33);
  const pad = B.f ? 0.022 : 0.012;
  // 布料從胸部往下垂，不貼進腰身
  return (shirtRows[key] = B.torso.map((r) => {
    const hip = step(1.06, 0.95, r[0]) * 0.014; // 蓋過褲腰
    const hang = step(1.3, 1.1, r[0]) * (snug ? 0.35 : B.f ? 0.62 : 0.9);
    return [r[0], r[1], mix(r[2], max(r[2], chest[2]), hang) + ease + hip, mix(r[3], max(r[3], chest[3] + pad), hang) + ease + hip * 0.6, mix(r[4], max(r[4], chest[4] * 0.94), hang) + ease + hip * 0.6, r[5]];
  }));
}
export function shirt(x, y, z, B, type) {
  const a = abs(z);
  const { sh, el, wr, f, heavy: h, muscle: m } = B;
  const snug = type === 'tank';
  const ease = snug ? 0.008 : type === 'long' ? 0.02 : 0.015;
  let d = loft(x, y, z, drape(B, type));
  if (f) d = smin(d, ball(x, y, a, 0.058 + h * 0.02, 1.262, 0.062, 0.058 + h * 0.012, 0.066 + h * 0.01, 0.062 + h * 0.01), 0.05);
  else d = smin(d, ball(x, y, a, 0.06 + m * 0.012 + h * 0.014, 1.315, 0.072, 0.042 + m * 0.012 + h * 0.012, 0.06, 0.08), 0.05);
  d = smin(d, ball(x, y, a, -0.055, 0.92, 0.075, 0.08 + ease * 0.6 + h * 0.012, 0.085, 0.08 + h * 0.01), 0.05);
  d = smin(d, tube(x, y, a, [[-0.03, 1.52, 0.02, 0.043], [-0.03, sh[1] + 0.03 + m * 0.012, 0.09, 0.038 + m * 0.008], [-0.018, sh[1] + 0.006, sh[2] - 0.01, 0.046]]), 0.045);
  d = smin(d, tube(x, y, a, [[0.045, 1.445, 0.0, 0.021], [0.03, 1.452, 0.09, 0.019]]), 0.03);
  // 袖子
  const g = (f ? 0.86 : 1) * (1 + h * 0.2);
  const on = (p, q, t, r) => [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t), r * g];
  const sleeve = snug ? B.arm.slice(0, 4).map((p) => [p[0], p[1], p[2], p[3] + 0.008])
    : type === 'long'
      ? [on(sh, el, 0, 0.06 + m * 0.01), on(sh, el, 0.4, 0.058 + m * 0.012), on(sh, el, 0.8, 0.055 + m * 0.005), on(sh, el, 1, 0.053), on(el, wr, 0.3, 0.054 + m * 0.004), on(el, wr, 0.75, 0.046), on(el, wr, 0.9, 0.044), on(el, wr, 1.06, 0.036)]
      : [on(sh, el, 0, 0.058 + m * 0.01), on(sh, el, 0.35, 0.061 + m * 0.013), on(sh, el, 0.75, 0.063 + m * 0.012)];
  let s = tube(x, y, a, sleeve);
  s = smin(s, ball(x, y, a, sh[0], sh[1] - 0.016, sh[2] + 0.02, 0.052 + m * 0.012 + ease * 0.5, 0.062, 0.041 + m * 0.012 + ease * 0.4), 0.03);
  d = smin(d, s, mix(0.025, 0.05, step(1.28, 1.38, y)));
  if (snug) return d - folds(x, y, z, 5, 16, 5) * 0.0015;
  // 皺褶：腋下放射、腰間橫褶、下襬直褶、手肘與袖口
  const pit = Math.exp(-(((a - 0.15) / 0.07) ** 2) - ((y - 1.3) / 0.09) ** 2);
  const waist = Math.exp(-(((y - 1.04) / 0.1) ** 2)) * (1 - h * 0.6);
  let w = folds(x + a * 0.6, y + a * 0.9, a * 0.3, 9, 15, 9) * 0.011 * pit + folds(x, y + z * 0.35, z, 4.5, 17, 4.5) * 0.0095 * waist + folds(x, y, z, 14, 2.2, 14) * 0.0085 * step(1.12, 0.9, y);
  if (type === 'long') {
    const bend = Math.exp(-((hypot(y - el[1], a - el[2]) / 0.09) ** 2));
    const cuff = Math.exp(-((hypot(y - wr[1], a - wr[2]) / 0.08) ** 2));
    const along = (y - sh[1]) * -cos(ARM_OUT) + (a - sh[2]) * sin(ARM_OUT);
    w += ridge(along * 26 + x * 9, x * 8, a * 5) * 0.0095 * max(bend, cuff * 0.8);
  }
  w += noise(x * 11, y * 9, z * 11) * 0.0022;
  return d - w;
}
export function pants(x, y, z, B, type) {
  const a = abs(z);
  const { leg, f, heavy: h } = B;
  const ease = 0.009;
  let d = loft(x, y, z, (B.waist ||= B.torso.filter((r) => r[0] < 1.2)), ease);
  d = smin(d, ball(x, y, a, -0.058, 0.915, 0.075, (f ? 0.075 : 0.068) * (1 + h * 0.12) + ease, 0.09, 0.08 * (1 + h * 0.12) + ease), 0.045);
  const hz = leg[0][2];
  const k = (f ? 0.9 : 1) * (1 + h * 0.16);
  const pts = type === 'shorts'
    ? [[0, 0.95, hz, 0.094 * k], [0.004, 0.78, hz + 0.004, 0.092 * k], [0.006, 0.6, hz + 0.006, 0.085 * k], [0.006, 0.45, hz + 0.006, 0.086 * k]]
    : [[0, 0.95, hz, 0.094 * k], [0.004, 0.78, hz + 0.003, 0.092 * k], [0.006, 0.6, hz + 0.001, 0.077 * k], [0.004, 0.48, hz, 0.07 * k], [-0.006, 0.3, hz, 0.066 * k], [-0.008, 0.12, hz, 0.061 * k], [-0.004, 0, hz, 0.064 * k]];
  const legs = tube(x, y, a, pts);
  d = smin(d, y < 0.86 ? smax(legs, 0.007 - a, 0.012) : legs, 0.035);
  const crotch = Math.exp(-(((y - 0.86) / 0.08) ** 2)) * step(-0.02, 0.05, x);
  let w = folds(x, y - a * 1.1, 0, 5, 17, 1) * 0.01 * crotch + noise(x * 10, y * 8, z * 10) * 0.002;
  if (type === 'shorts') w += folds(x, y, z, 13, 3, 13) * 0.005 * step(0.72, 0.5, y);
  else {
    const knee = Math.exp(-(((y - 0.49) / 0.09) ** 2));
    w += folds(x, y + a * 0.3, z, 5, 20, 5) * 0.009 * knee * step(0.03, -0.03, x) + ridge(x * 6 + z * 6, y * 30, 2) * 0.0085 * step(0.24, 0.07, y) + folds(x, y, z, 9, 3, 9) * 0.0028 * step(0.8, 0.6, y);
  }
  return d - w;
}
export function skirt(x, y, z, B) {
  const h = B.heavy;
  const rows = (B.skirt ||= [[0.48, 0, 0.215, 0.165, 0.175, 2.1], [0.6, 0, 0.205, 0.15, 0.163, 2.1], [0.75, 0, 0.192, 0.128, 0.148, 2.15], [0.88, -0.004, 0.182, 0.108, 0.13, 2.2], [0.97, -0.008, 0.172, 0.098, 0.116, 2.2], [1.05, -0.008, 0.146, 0.094, 0.095, 2.2], [1.1, -0.008, 0.135, 0.09, 0.085, 2.2]]
    .map((r) => [r[0], r[1], r[2] * (1 + h * 0.17), r[3] * (1 + h * 0.4), r[4] * (1 + h * 0.14), r[5]]));
  const ang = Math.atan2(z, x * 1.25);
  const pleat = (sin(ang * 13 + noise(0, y * 3, ang * 2) * 1.2) * 0.011 + sin(ang * 5 + 1) * 0.006) * step(0.98, 0.55, y);
  return loft(x, y, z, rows) - pleat;
}
const LAST = [[0, 0.03, 0.085], [0.12, 0.034, 0.098], [0.35, 0.034, 0.1], [0.55, 0.042, 0.078], [0.75, 0.047, 0.058], [0.92, 0.038, 0.047], [1, 0.024, 0.04]];
export function shoe(x, y, z, B) {
  const s = 1 / (B.f ? 0.92 : 1);
  const X = (x + 0.01) * s;
  const Y = y * s;
  const Z = (abs(z) - B.leg[0][2]) * s;
  const [, w, top] = table(LAST, clamp((X + 0.085) / 0.27));
  const upper = smax(hypot(max(abs(Z) - w + 0.02, 0), max(Y - top + 0.024, 0)) - 0.024, max(-0.082 - X, X - 0.182), 0.03);
  const sole = smax(smax(abs(Z) - w - 0.006, abs(Y - 0.014) - 0.014, 0.012), max(-0.088 - X, X - 0.188), 0.03);
  let d = smin(smax(upper, -Y + 0.004, 0.004), sole, 0.004);
  d = smin(d, tube(X, Y, Z, [[-0.022, 0.085, 0, 0.04], [-0.022, 0.115, 0, 0.043]]), 0.03);
  d -= max(0, sin((X - 0.03) * 260)) * 0.0022 * step(0.02, 0.04, X) * step(0.115, 0.1, X) * step(0.02, 0.012, abs(Z)); // 鞋帶
  return d / s;
}

// ---------- 配件 ----------
export const cap = (x, y, z, B) => {
  const dome = max(headOnly(x, max(y, 1.69), z, B) - 0.0175, 1.69 + max(0, -x) * 0.12 - y);
  const bx = x - 0.085;
  const brimY = 1.7 - z * z * 3.2 - max(bx, 0) * 0.42;
  const brim = max(abs(y - brimY) - 0.0035, hypot(max(bx, 0) / 0.088, z / 0.07) * 0.07 - 0.07, 0.055 - x);
  return smin(dome, brim, 0.006);
};
export const helmet = (x, y, z) => {
  const o = ball(x, y, z, -0.008, 1.672, 0, 0.138, 0.128, 0.116);
  return smax(smax(o, 1.605 - max(0, -x) * 0.25 - y, 0.012), -ball(x, y, z, 0.15, 1.612, 0, 0.1, 0.07, 0.12), 0.012);
};
const box = (x, y, z, c, s, r) => {
  const q = [abs(x - c[0]) - s[0] + r, abs(y - c[1]) - s[1] + r, abs(z) - s[2] + r];
  return hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(...q), 0) - r;
};
export const pack = (x, y, z) => smin(box(x, y, z, [-0.205, 1.225], [0.062, 0.2, 0.135], 0.05), box(x, y, z, [-0.272, 1.13], [0.03, 0.085, 0.1], 0.025), 0.012) - noise(x * 14, y * 12, z * 14) * 0.004;
