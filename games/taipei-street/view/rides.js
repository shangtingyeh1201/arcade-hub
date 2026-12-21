import * as THREE from '../../../vendor/three.module.min.js';
import { Mesher } from './mesher.js';

/**
 * 近距離用的精細車輛：側面輪廓拉伸成圓角車身，搭配平滑法線讓車漆反光連續。
 * 座標同 models.js：車頭朝 +X、y 向上、z 為左右。遠處仍用 models.js 的簡化版。
 */
const WHITE = '#ffffff';
const DARK = '#1b1d20';
const BLACK = '#111214';
const GLASS = '#182430';
const CHROME = '#c3c8cd';
const LENS = '#e6edf1';
const RED = '#9c1515';
const AMBER = '#d9841c';
const PLATE = '#f1f1ec';
const SMOOTH = 0.75;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ONE = V(1, 1, 1);
const Z = V(0, 0, 1);

/** 側面輪廓：[x, y] 直線、['q', cx, cy, x, y] 二次曲線、['a', cx, cy, r, a0, a1, cw] 圓弧 */
function shape(cmds) {
  const s = new THREE.Shape();
  cmds.forEach((c, i) => {
    if (c[0] === 'q') s.quadraticCurveTo(c[1], c[2], c[3], c[4]);
    else if (c[0] === 'a') s.absarc(c[1], c[2], c[3], c[4], c[5], c[6]);
    else if (i === 0) s.moveTo(c[0], c[1]);
    else s.lineTo(c[0], c[1]);
  });
  return s;
}

/** 輪廓沿 z 拉伸成總寬 width 的圓角塊（圓角會讓輪廓外擴 bevel） */
function slab(m, cmds, width, bevel, color, { z = 0, seg = 2, curve = 6, crease = SMOOTH } = {}) {
  const depth = Math.max(0.002, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape(cmds), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: curve });
  g.translate(0, 0, z - depth / 2);
  m.add(g, color, null, crease);
}

/** 駕駛座用：輪廓的 x 代表往前距離（相機 -z），沿 x 軸拉伸，中心在 cx */
export function slabX(m, cmds, width, bevel, color, cx = 0) {
  const depth = Math.max(0.002, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape(cmds), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(cx, 0, 0));
  m.add(g, color, null, SMOOTH);
}

/** 貼在表面上的平面多邊形（車窗、車牌）；out 為朝外方向，自動決定繞序 */
function panel(m, pts, color, out) {
  const ax = [0, 1, 2].sort((a, b) => Math.abs(out[b]) - Math.abs(out[a]))[0];
  const [u, w] = [0, 1, 2].filter((k) => k !== ax);
  const flat = pts.map((p) => new THREE.Vector2(p[u], p[w]));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) {
    const A = pts[a];
    const B = pts[b];
    const C = pts[c];
    const n = new THREE.Vector3(...B).sub(V(...A)).cross(V(...C).sub(V(...A)));
    if (n.x * out[0] + n.y * out[1] + n.z * out[2] >= 0) m.tri(A, B, C, color);
    else m.tri(A, C, B, color);
  }
}

/** 兩點之間的圓柱 */
function rod(m, a, b, r, color, seg = 8) {
  const A = V(...a);
  const B = V(...b);
  const d = B.clone().sub(A);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  m.add(new THREE.CylinderGeometry(r, r, d.length(), seg), color, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, ONE), SMOOTH);
}

/** 輪胎＋五爪輪圈，軸心朝 z */
export function tyre(m, x, y, z, r, w, rim = CHROME) {
  const t = Math.min(w / 2, r * 0.3);
  m.add(new THREE.TorusGeometry(r - t, t, 6, 18), '#17181a', new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(1, 1, w / (2 * t))), SMOOTH);
  const rr = r - t * 1.15;
  const flat = (geo, color, zz) => m.add(geo, color, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, zz));
  flat(new THREE.CylinderGeometry(rr, rr, w * 0.7, 16, 1, true), rim, z);
  flat(new THREE.CircleGeometry(rr, 16).rotateX(-Math.PI / 2), rim, z + w * 0.35);
  flat(new THREE.CircleGeometry(rr, 16).rotateX(Math.PI / 2), rim, z - w * 0.35);
  // 鋁圈：銀色盤面上五個深色鏤空，中間輪轂蓋
  for (const s of [1, -1]) {
    const fz = z + s * (w * 0.35 + 0.002);
    const face = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s > 0 ? 0 : Math.PI);
    for (let k = 0; k < 5; k++) {
      const a = (k * 2 * Math.PI) / 5 + 0.3;
      m.add(new THREE.CircleGeometry(rr * 0.27, 7), '#1c1e21', new THREE.Matrix4().compose(V(x + Math.cos(a) * rr * 0.56, y + Math.sin(a) * rr * 0.56, fz), face, V(0.8, 1.15, 1).applyAxisAngle(Z, 0)).multiply(new THREE.Matrix4().makeRotationZ(a)));
    }
    m.add(new THREE.CircleGeometry(rr * 0.2, 8), '#6f757b', new THREE.Matrix4().compose(V(x, y, fz + s * 0.002), face, ONE));
    m.add(new THREE.TorusGeometry(rr, 0.014, 3, 16), '#dfe3e6', new THREE.Matrix4().makeTranslation(x, y, fz));
  }
}

// ==================== 轎車、掀背、休旅、電動、跑車 ====================
/**
 * 各車型的比例。L 是造型本身的全長（畫面依車款實際長度微調）、
 * nose/tail 車頭車尾位置、y0 底盤、belt 腰線、lip 引擎蓋前緣高度、
 * cab 車艙四角 [後下, 前下, 前上, 後上, 車頂高]、tr 輪胎半徑、lamp 頭燈高、tl 尾燈高。
 */
export const BODIES = {
  sedan: { L: 4.45, nose: 2.17, tail: -2.13, y0: 0.3, belt: 0.88, lip: 0.77, cab: [-1.6, 1.1, 0.3, -0.92, 1.42], fw: 1.37, rw: -1.36, tr: 0.33, lamp: 0.6, tl: 0.68, pillar: -0.38 },
  hatch: { L: 4.15, nose: 1.98, tail: -1.98, y0: 0.3, belt: 0.92, lip: 0.8, cab: [-1.94, 1.02, 0.24, -1.42, 1.48], fw: 1.24, rw: -1.28, tr: 0.33, lamp: 0.63, tl: 0.82, pillar: -0.42 },
  suv: { L: 4.5, nose: 2.14, tail: -2.12, y0: 0.42, belt: 1.06, lip: 0.98, cab: [-2.04, 1.0, 0.34, -1.62, 1.66], fw: 1.33, rw: -1.33, tr: 0.38, lamp: 0.78, tl: 0.92, pillar: -0.4, clad: true },
  ev: { L: 4.5, nose: 2.17, tail: -2.13, y0: 0.29, belt: 0.86, lip: 0.72, cab: [-1.88, 1.22, 0.3, -0.7, 1.42], fw: 1.42, rw: -1.42, tr: 0.35, lamp: 0.58, tl: 0.7, pillar: -0.36, clean: true, roof: GLASS },
  sport: { L: 4.45, nose: 2.17, tail: -2.12, y0: 0.24, belt: 0.76, lip: 0.56, cab: [-1.72, 1.02, 0.12, -0.5, 1.17], fw: 1.36, rw: -1.33, tr: 0.35, lamp: 0.46, tl: 0.62, pillar: -0.62, wide: 1.86, wing: true, low: true }
};

/** 車身側面輪廓；arch 為 false 時省略輪拱（遠距離簡化版） */
function shell(b, arch = true) {
  const { nose: n, tail: t, y0, belt, lip, cab } = b;
  const R = b.tr + 0.12;
  const wheel = (x) => (arch ? [[x - R, y0], ['a', x, y0, R, Math.PI, 0, true]] : []);
  return [
    [t + 0.21, y0], ...wheel(b.rw), ...wheel(b.fw),
    [n - 0.15, y0], ['q', n - 0.01, y0, n, y0 + 0.13], [n + 0.01, lip - 0.19], ['q', n, lip - 0.05, n - 0.17, lip], [cab[1], belt - 0.01],
    [cab[0], belt + 0.01], ['q', t + 0.05, belt + 0.03, t, belt - 0.09], [t - 0.04, y0 + 0.26], ['q', t - 0.04, y0 + 0.02, t + 0.11, y0]
  ];
}

export function carHi(kind = 'sedan', o = {}) {
  const b = BODIES[kind];
  const paint = new Mesher();
  const trim = new Mesher();
  const { nose, tail, belt, y0 } = b;
  const [r0, f0, f1, r1, top] = b.cab;
  const W = b.wide || 1.8;
  const half = W / 2;
  slab(paint, shell(b), W, 0.055, WHITE, { seg: 3, curve: 9 });
  // 車艙：上窄下寬
  const hw = (y) => half - 0.12 - (y - belt) * 0.5;
  paint.prism([[r0, belt], [f0, belt], [f1, top - 0.02], [r1, top]], hw, WHITE);
  slab(b.roof ? trim : paint, [[r1 + 0.02, top - 0.06], [f1 - 0.03, top - 0.06], [f1 - 0.06, top - 0.01], [r1 + 0.04, top + 0.01]], hw(top) * 2 + 0.02, 0.05, b.roof || WHITE);
  // 車窗
  const fx = (y) => f0 - ((y - belt) * (f0 - f1)) / (top - 0.02 - belt);
  const rx = (y) => r0 + ((y - belt) * (r1 - r0)) / (top - belt);
  const lo = belt + 0.05;
  const hi = top - 0.05;
  for (const s of [1, -1]) {
    const side = (x, y, d = 0.004) => [x, y, s * (hw(y) + d)];
    panel(trim, [side(rx(lo) + 0.1, lo), side(fx(lo) - 0.07, lo), side(fx(hi) - 0.07, hi), side(rx(hi) + 0.08, hi)], GLASS, [0, 0.1, s]);
    const px = b.pillar;
    panel(trim, [side(px - 0.05, lo - 0.01, 0.008), side(px + 0.05, lo - 0.01, 0.008), side(px + 0.05, hi + 0.01, 0.008), side(px - 0.05, hi + 0.01, 0.008)], BLACK, [0, 0.1, s]);
  }
  const shield = (f, a, c, n, k) => panel(trim, [[f(a) + k, a, -(hw(a) - 0.05)], [f(a) + k, a, hw(a) - 0.05], [f(c) + k, c, hw(c) - 0.05], [f(c) + k, c, -(hw(c) - 0.05)]], GLASS, n);
  shield(fx, belt + 0.03, top - 0.05, [0.55, 0.84, 0], 0.006);
  shield(rx, belt + 0.03, top - 0.03, [-0.6, 0.8, 0], -0.006);

  // 頭燈、水箱罩、保桿開口與車牌
  const h = b.lamp;
  const thin = b.low ? 0.09 : b.clean ? 0.1 : 0.13;
  for (const s of [1, -1]) {
    slab(trim, [[nose - 0.05, h], [nose + 0.1, h], [nose + 0.05, h + thin], [nose - 0.11, h + thin + 0.05]], 0.4, 0.015, LENS, { z: s * (half - 0.33) });
    if (b.low) slab(trim, [[nose - 0.02, y0 + 0.08], [nose + 0.09, y0 + 0.08], [nose + 0.08, y0 + 0.22], [nose - 0.02, y0 + 0.2]], 0.42, 0.015, BLACK, { z: s * 0.6 });
  }
  if (!b.clean && !b.low) slab(trim, [[nose, h + 0.01], [nose + 0.09, h + 0.01], [nose + 0.04, h + 0.11], [nose - 0.05, h + 0.12]], half * 2 - 1.18, 0.015, BLACK);
  if (!b.low) slab(trim, [[nose + 0.03, y0 + 0.08], [nose + 0.11, y0 + 0.08], [nose + 0.11, h - 0.06], [nose + 0.03, h - 0.04]], b.clean ? 1.2 : 0.9, 0.02, BLACK);
  // 尾燈：電動車與跑車是貫穿式
  if (b.clean || b.low) slab(trim, [[tail - 0.09, b.tl], [tail + 0.02, b.tl], [tail + 0.02, b.tl + 0.07], [tail - 0.07, b.tl + 0.07]], W - 0.3, 0.012, RED);
  else for (const s of [1, -1]) slab(trim, [[tail - 0.15, b.tl], [tail + 0.01, b.tl + 0.02], [tail + 0.05, b.tl + 0.16], [tail - 0.09, b.tl + 0.16]], 0.46, 0.015, RED, { z: s * (half - 0.34) });
  const py = y0 + 0.2;
  trim.box(nose + 0.125, py - 0.02, 0, 0.02, 0.13, 0.4, PLATE);
  trim.box(nose + 0.137, py - 0.02, 0, 0.006, 0.06, 0.3, '#24272b');
  trim.box(tail - 0.115, py + 0.04, 0, 0.03, 0.14, 0.4, PLATE);
  trim.box(tail - 0.132, py + 0.04, 0, 0.006, 0.065, 0.3, '#24272b');
  trim.box(tail - 0.08, y0 + 0.04, 0, 0.08, b.low ? 0.14 : 0.08, 1.5, DARK);

  const mx = f0 - 0.14;
  const my = belt + 0.06;
  for (const s of [1, -1]) {
    // 後照鏡
    slab(paint, [[mx - 0.08, my], [mx + 0.08, my], [mx + 0.06, my + 0.11], [mx - 0.06, my + 0.12]], 0.2, 0.03, WHITE, { z: s * (half + 0.09) });
    trim.box(mx, my - 0.01, s * (half - 0.04), 0.08, 0.04, 0.14, DARK);
    trim.box(mx - 0.095, my + 0.06, s * (half + 0.09), 0.01, 0.08, 0.16, '#3a4a56');
    // 車門縫、門把與側裙
    const mid = (y0 + belt) / 2 + 0.03;
    const tall = belt - y0 - 0.1;
    for (const x of b.low ? [0.86, -0.66] : [0.93, -0.38, Math.max(b.rw + 0.02, r0 + 0.13)]) trim.box(x, mid, s * (half + 0.002), 0.012, tall, 0.004, DARK);
    for (const x of b.low ? [-0.42] : [0.36, -0.93]) trim.box(x, belt - 0.08, s * (half + 0.005), 0.14, 0.03, 0.012, b.clean ? DARK : CHROME);
    trim.box(-0.01, y0 - 0.03, s * (half - 0.07), 1.62, 0.07, 0.12, DARK);
    if (b.clad) { // 休旅車的黑色防刮飾板與車頂架
      trim.box(-0.01, y0 + 0.07, s * (half + 0.004), 1.66, 0.14, 0.02, DARK);
      rod(trim, [r1 + 0.1, top + 0.06, s * 0.52], [f1 - 0.1, top + 0.06, s * 0.52], 0.018, CHROME, 6);
    }
    if (b.low) slab(trim, [[-0.98, 0.44], [-0.66, 0.42], [-0.72, 0.62], [-0.98, 0.66]], 0.02, 0, BLACK, { z: s * (half + 0.006) }); // 側進氣口
    for (const x of [b.fw, b.rw]) tyre(trim, x, b.tr, s * (half - 0.13), b.tr, b.low ? 0.28 : 0.22, b.low || b.clad ? '#4a4e54' : CHROME);
  }
  for (const x of [b.fw, b.rw]) trim.box(x, y0 + 0.2, 0, b.tr * 2 + 0.18, 0.36, W - 0.24, '#0e0f11');
  trim.box(0, y0 - 0.05, 0, 3.7, 0.08, 1.5, DARK);
  if (b.wing) { // 尾翼、排氣管與引擎蓋散熱孔
    slab(trim, [[tail + 0.02, belt + 0.2], [tail + 0.34, belt + 0.22], [tail + 0.34, belt + 0.245], [tail + 0.02, belt + 0.235]], W - 0.16, 0.012, BLACK);
    for (const s of [1, -1]) {
      trim.box(tail + 0.2, belt + 0.1, s * 0.5, 0.12, 0.22, 0.02, BLACK);
      rod(trim, [tail - 0.13, y0 + 0.1, s * 0.42], [tail + 0.02, y0 + 0.1, s * 0.42], 0.055, CHROME, 12);
      trim.box(r0 + 0.42, belt + 0.03, s * 0.3, 0.34, 0.012, 0.26, BLACK);
    }
  }
  if (b.low) for (const s of [1, -1]) trim.box(tail - 0.03, y0 + 0.26, s * 0.62, 0.05, 0.1, 0.34, BLACK);
  if (o.taxi) {
    slab(trim, [[-0.52, 1.44], [-0.18, 1.44], [-0.24, 1.6], [-0.46, 1.6]], 0.6, 0.02, '#fff6cf');
    trim.box(-0.35, 1.47, 0, 0.3, 0.04, 0.68, DARK);
  }
  if (o.police) {
    trim.box(-0.35, 1.48, 0, 0.3, 0.06, 1.1, DARK);
    for (const s of [1, -1]) {
      trim.box(0.1, 0.64, s * 0.904, 2.9, 0.18, 0.004, '#1456b8');
      trim.box(0.1, 0.52, s * 0.904, 2.9, 0.04, 0.004, '#d42a2a');
    }
  }
  return { paint, trim };
}

/** 遠距離的簡化版：同樣的比例，但只有車身、玻璃與輪子 */
export function carLo(kind) {
  const b = BODIES[kind];
  const paint = new Mesher();
  const trim = new Mesher();
  const { nose, tail, belt, y0, lip } = b;
  const [r0, f0, f1, r1, top] = b.cab;
  const half = (b.wide || 1.8) / 2;
  paint.prism([[tail, y0], [nose, y0], [nose + 0.04, lip - 0.14], [nose - 0.14, lip], [f0, belt], [r0, belt + 0.02], [tail, belt - 0.04], [tail - 0.05, y0 + 0.28]], (y) => (y < y0 + 0.1 ? half - 0.05 : half), WHITE);
  const cabin = (y) => half - 0.08 - (y - belt) * 0.45;
  trim.prism([[r0, belt], [f0, belt], [f1, top - 0.05], [r1, top - 0.04]], cabin, GLASS);
  (b.roof ? trim : paint).prism([[r1 - 0.03, top - 0.06], [f1 + 0.03, top - 0.07], [f1 - 0.06, top], [r1 + 0.05, top + 0.01]], (y) => cabin(y) + 0.015, b.roof || WHITE);
  for (const s of [1, -1]) {
    trim.box(nose - 0.02, b.lamp + 0.05, s * (half - 0.28), 0.12, 0.12, 0.4, '#f3f6f8');
    trim.box(tail - 0.03, b.tl + 0.07, s * (half - 0.26), 0.07, 0.12, 0.36, '#8c1414');
    for (const x of [b.fw, b.rw]) trim.wheel(x, b.tr, s * (half - 0.1), b.tr, 0.2);
  }
  trim.box(0, y0 - 0.05, 0, 3.8, 0.1, 1.55, DARK);
  if (b.wing) trim.box(tail + 0.16, belt + 0.22, 0, 0.3, 0.03, half * 2 - 0.16, BLACK);
  return { paint, trim };
}

// ==================== 小貨車 ====================
export function vanHi() {
  const paint = new Mesher();
  const trim = new Mesher();
  slab(paint, [[0.95, 0.44], [2.3, 0.44], ['q', 2.38, 0.46, 2.38, 0.6], [2.36, 0.95], [2.08, 1.82], [0.95, 1.86]], 1.74, 0.07, WHITE);
  slab(paint, [[-2.36, 0.46], [0.9, 0.46], [0.9, 2.2], [-2.36, 2.2]], 1.86, 0.05, WHITE, { seg: 2 });
  panel(trim, [[2.4, 1.05, -0.74], [2.4, 1.05, 0.74], [2.12, 1.76, 0.7], [2.12, 1.76, -0.7]], GLASS, [0.9, 0.35, 0]);
  for (const s of [1, -1]) {
    panel(trim, [[1.18, 1.18, s * 0.875], [1.95, 1.18, s * 0.875], [1.95, 1.72, s * 0.875], [1.3, 1.78, s * 0.875]], GLASS, [0, 0, s]);
    slab(trim, [[2.3, 0.66], [2.43, 0.66], [2.42, 0.8], [2.3, 0.8]], 0.3, 0.012, LENS, { z: s * 0.6 });
    trim.box(-2.43, 0.66, s * 0.76, 0.04, 0.18, 0.2, RED);
    trim.box(1.92, 1.52, s * 1.0, 0.08, 0.28, 0.16, DARK);
    trim.box(1.92, 1.4, s * 0.92, 0.06, 0.03, 0.12, DARK);
    for (const x of [1.6, -1.5]) tyre(trim, x, 0.34, s * 0.78, 0.34, 0.22);
    trim.box(-0.7, 0.5, s * 0.94, 3.1, 0.02, 0.01, DARK);
  }
  trim.box(-2.43, 1.3, 0, 0.02, 1.5, 0.012, DARK);
  trim.box(2.43, 0.47, 0, 0.02, 0.13, 0.4, PLATE);
  trim.box(-2.43, 0.55, 0, 0.02, 0.14, 0.4, PLATE);
  trim.box(2.38, 0.5, 0, 0.08, 0.2, 1.6, DARK);
  trim.box(-0.7, 0.4, 0, 4.4, 0.1, 1.6, DARK);
  return { paint, trim };
}

// ==================== 機車（速克達） ====================
export function scooterHi() {
  const paint = new Mesher();
  const trim = new Mesher();
  // 前擋板、腳踏板與側裙
  slab(paint, [[0.3, 0.42], [0.46, 0.44], ['q', 0.62, 0.62, 0.56, 0.98], [0.4, 1.0], ['q', 0.31, 0.72, 0.3, 0.46]], 0.4, 0.05, WHITE);
  slab(trim, [[0.25, 0.44], [0.31, 0.44], [0.36, 0.95], [0.3, 0.95]], 0.34, 0.02, '#2b2d30');
  slab(trim, [[-0.3, 0.35], [0.3, 0.35], [0.3, 0.4], [-0.3, 0.4]], 0.3, 0.02, '#26282b');
  slab(paint, [[-0.34, 0.24], [0.3, 0.24], [0.34, 0.36], [-0.34, 0.36]], 0.36, 0.03, WHITE);
  // 座墊下的車身與座墊
  slab(paint, [[-0.3, 0.36], [-0.16, 0.4], [-0.22, 0.74], [-0.86, 0.8], ['q', -0.96, 0.78, -0.92, 0.66], [-0.7, 0.54], [-0.42, 0.5]], 0.4, 0.05, WHITE);
  slab(trim, [[-0.2, 0.76], [-0.84, 0.82], ['q', -0.9, 0.9, -0.78, 0.92], ['q', -0.5, 0.94, -0.26, 0.9], ['q', -0.13, 0.86, -0.16, 0.8]], 0.3, 0.05, '#1e1c1b');
  slab(trim, [[-0.7, 0.86], [-0.94, 0.84], [-0.94, 0.88], [-0.7, 0.9]], 0.36, 0.012, '#2a2c2f');
  // 車尾燈、方向燈、車牌與後土除
  trim.box(-0.955, 0.72, 0, 0.04, 0.07, 0.22, RED);
  for (const s of [1, -1]) {
    trim.box(-0.94, 0.7, s * 0.16, 0.04, 0.04, 0.05, AMBER);
    trim.box(0.585, 0.86, s * 0.15, 0.04, 0.04, 0.06, AMBER);
  }
  slab(trim, [[-0.86, 0.6], [-0.98, 0.56], [-0.98, 0.6], [-0.86, 0.66]], 0.16, 0.01, DARK);
  trim.box(-0.99, 0.49, 0, 0.015, 0.12, 0.2, PLATE);
  trim.box(-0.997, 0.49, 0, 0.006, 0.05, 0.15, '#24272b');
  // 引擎、搖臂與排氣管
  trim.box(-0.42, 0.3, -0.12, 0.56, 0.15, 0.11, '#3a3d41');
  rod(trim, [-0.34, 0.34, 0.17], [-0.82, 0.34, 0.17], 0.058, '#2b2d30', 12);
  rod(trim, [-0.46, 0.355, 0.188], [-0.72, 0.355, 0.188], 0.05, CHROME, 12);
  rod(trim, [-0.82, 0.335, 0.17], [-0.88, 0.335, 0.17], 0.024, '#0c0d0e');
  // 前輪、前叉與前土除
  slab(paint, [[0.44, 0.44], ['q', 0.64, 0.6, 0.86, 0.44], [0.84, 0.41], ['q', 0.64, 0.55, 0.46, 0.41]], 0.14, 0.015, WHITE);
  for (const s of [1, -1]) rod(trim, [0.5, 0.92, s * 0.075], [0.64, 0.24, s * 0.075], 0.022, '#9aa0a6');
  tyre(trim, 0.64, 0.24, 0, 0.24, 0.1, '#aeb4ba');
  tyre(trim, -0.6, 0.24, 0, 0.24, 0.12, '#aeb4ba');
  // 龍頭：車頭蓋、大燈、儀表、把手與後照鏡
  slab(paint, [[0.3, 1.0], [0.52, 1.0], ['q', 0.62, 1.04, 0.56, 1.12], [0.34, 1.16], ['q', 0.26, 1.12, 0.29, 1.02]], 0.36, 0.04, WHITE);
  slab(trim, [[0.55, 1.02], [0.62, 1.03], [0.6, 1.09], [0.54, 1.1]], 0.22, 0.01, LENS);
  slab(trim, [[0.56, 0.74], [0.61, 0.76], [0.6, 0.82], [0.55, 0.82]], 0.14, 0.008, LENS);
  trim.box(0.4, 1.17, 0, 0.14, 0.012, 0.2, '#101214');
  for (const s of [1, -1]) {
    rod(trim, [0.38, 1.1, s * 0.22], [0.38, 1.1, s * 0.37], 0.022, BLACK, 10);
    trim.box(0.43, 1.11, s * 0.28, 0.12, 0.012, 0.02, CHROME);
    rod(trim, [0.4, 1.14, s * 0.2], [0.37, 1.28, s * 0.26], 0.006, DARK, 6);
    trim.add(new THREE.SphereGeometry(0.06, 12, 8), DARK, new THREE.Matrix4().compose(V(0.37, 1.3, s * 0.27), new THREE.Quaternion(), V(0.3, 0.5, 0.85)), SMOOTH);
  }
  return { paint, trim };
}
