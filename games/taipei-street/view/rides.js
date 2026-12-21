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

// ==================== 轎車 ====================
export function sedanHi(o = {}) {
  const paint = new Mesher();
  const trim = new Mesher();
  const FW = 1.37;
  const RW = -1.36;
  const R = 0.45; // 輪拱輪廓半徑（圓角內縮後約 0.39）
  // 下車身：前後保桿、引擎蓋、行李廂與輪拱
  slab(paint, [
    [-1.92, 0.3], [RW - R, 0.3], ['a', RW, 0.3, R, Math.PI, 0, true], [FW - R, 0.3], ['a', FW, 0.3, R, Math.PI, 0, true],
    [2.02, 0.3], ['q', 2.16, 0.3, 2.17, 0.44], [2.18, 0.58], ['q', 2.17, 0.72, 2.0, 0.77], [1.1, 0.87],
    [-1.6, 0.89], ['q', -2.08, 0.92, -2.13, 0.8], [-2.17, 0.56], ['q', -2.17, 0.32, -2.02, 0.3]
  ], 1.8, 0.055, WHITE, { seg: 3, curve: 9 });
  // 車艙：上窄下寬
  const hw = (y) => 0.78 - (y - 0.88) * 0.5;
  paint.prism([[-1.6, 0.88], [1.1, 0.88], [0.3, 1.4], [-0.92, 1.42]], hw, WHITE);
  slab(paint, [[-0.9, 1.36], [0.27, 1.36], [0.24, 1.41], [-0.88, 1.43]], 1.02, 0.05, WHITE);
  // 車窗
  const fx = (y) => 1.1 - (y - 0.88) * (0.8 / 0.52);
  const rx = (y) => -1.6 + (y - 0.88) * (0.68 / 0.54);
  for (const s of [1, -1]) {
    const side = (x, y, d = 0.004) => [x, y, s * (hw(y) + d)];
    panel(trim, [side(-1.45, 0.93), side(fx(0.93) - 0.07, 0.93), side(fx(1.36) - 0.07, 1.36), side(rx(1.37) + 0.08, 1.37)], GLASS, [0, 0.1, s]);
    panel(trim, [side(-0.43, 0.92, 0.008), side(-0.33, 0.92, 0.008), side(-0.33, 1.38, 0.008), side(-0.43, 1.38, 0.008)], BLACK, [0, 0.1, s]);
  }
  const shield = (f, y0, y1, n, k) => panel(trim, [[f(y0) + k, y0, -(hw(y0) - 0.05)], [f(y0) + k, y0, hw(y0) - 0.05], [f(y1) + k, y1, hw(y1) - 0.05], [f(y1) + k, y1, -(hw(y1) - 0.05)]], GLASS, n);
  shield(fx, 0.91, 1.37, [0.55, 0.84, 0], 0.006);
  shield(rx, 0.91, 1.39, [-0.6, 0.8, 0], -0.006);

  // 燈具、水箱罩與車牌
  slab(trim, [[2.12, 0.6], [2.27, 0.6], [2.22, 0.73], [2.06, 0.79]], 0.4, 0.015, LENS, { z: 0.57 });
  slab(trim, [[2.12, 0.6], [2.27, 0.6], [2.22, 0.73], [2.06, 0.79]], 0.4, 0.015, LENS, { z: -0.57 });
  slab(trim, [[2.17, 0.61], [2.26, 0.61], [2.21, 0.7], [2.12, 0.72]], 0.62, 0.015, BLACK);
  slab(trim, [[2.2, 0.38], [2.28, 0.38], [2.28, 0.54], [2.2, 0.56]], 0.9, 0.02, BLACK);
  for (const s of [1, -1]) slab(trim, [[-2.28, 0.68], [-2.12, 0.7], [-2.08, 0.84], [-2.22, 0.84]], 0.46, 0.015, RED, { z: s * 0.56 });
  trim.box(2.295, 0.47, 0, 0.02, 0.13, 0.4, PLATE);
  trim.box(2.307, 0.47, 0, 0.006, 0.06, 0.3, '#24272b');
  trim.box(-2.27, 0.57, 0, 0.02, 0.14, 0.4, PLATE);
  trim.box(-2.282, 0.57, 0, 0.006, 0.065, 0.3, '#24272b');
  trim.box(-2.22, 0.34, 0, 0.08, 0.08, 1.5, DARK);

  for (const s of [1, -1]) {
    // 後照鏡
    slab(paint, [[0.88, 0.94], [1.04, 0.94], [1.02, 1.05], [0.9, 1.06]], 0.2, 0.03, WHITE, { z: s * 0.99 });
    trim.box(0.96, 0.93, s * 0.86, 0.08, 0.04, 0.14, DARK);
    trim.box(0.865, 1.0, s * 0.99, 0.01, 0.08, 0.16, '#3a4a56');
    // 車門縫、門把與側裙
    for (const x of [0.93, -0.38, -1.47]) trim.box(x, 0.62, s * 0.902, 0.012, 0.48, 0.004, DARK);
    for (const x of [0.36, -0.93]) trim.box(x, 0.8, s * 0.905, 0.14, 0.03, 0.012, CHROME);
    trim.box(-0.01, 0.27, s * 0.83, 1.62, 0.07, 0.12, DARK);
    for (const x of [FW, RW]) tyre(trim, x, 0.33, s * 0.77, 0.33, 0.22);
  }
  for (const x of [FW, RW]) trim.box(x, 0.5, 0, 0.84, 0.36, 1.56, '#0e0f11');
  trim.box(0, 0.25, 0, 3.9, 0.08, 1.5, DARK);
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
