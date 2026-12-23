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

/** 多斷面 Loft 曲面放樣：rings 沿 +X 排列，環內點依 Bottom -> +Z -> Top -> -Z 排列，外法線自動朝外 */
function loft(m, rings, color, { capStart = true, capEnd = true, crease = 0.88 } = {}) {
  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const n = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      pushTri(r0[j], r1[j], r1[k]);
      pushTri(r0[j], r1[k], r0[k]);
    }
  }
  const center = (ring) => {
    let x = 0; let y = 0; let z = 0;
    for (const p of ring) { x += p[0]; y += p[1]; z += p[2]; }
    return [x / ring.length, y / ring.length, z / ring.length];
  };
  if (capStart) {
    const r = rings[0];
    const c = center(r);
    for (let j = 0; j < n; j++) pushTri(c, r[j], r[(j + 1) % n]);
  }
  if (capEnd) {
    const r = rings[rings.length - 1];
    const c = center(r);
    for (let j = 0; j < n; j++) pushTri(c, r[(j + 1) % n], r[j]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  m.add(geo, color, null, crease);
}

/** 輪胎＋10 爪放射狀雙色立體鋁圈＋通風煞車碟盤與卡鉗，軸心朝 z */
export function tyre(m, x, y, z, r, w, rim = CHROME, caliper = '#5b6168') {
  const t = Math.min(w / 2, r * 0.28);
  // 厚實胎壁與圓潤胎肩
  m.add(new THREE.TorusGeometry(r - t, t, 10, 24), '#15171a', new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(1, 1, w / (2 * t))), SMOOTH);
  const rr = r - t * 1.12;
  const flat = (geo, color, zz) => m.add(geo, color, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, zz));
  flat(new THREE.CylinderGeometry(rr, rr, w * 0.74, 20, 1, true), '#25282d', z);
  flat(new THREE.CircleGeometry(rr, 20).rotateX(-Math.PI / 2), '#1c1f24', z + w * 0.34);
  flat(new THREE.CircleGeometry(rr, 20).rotateX(Math.PI / 2), '#1c1f24', z - w * 0.34);
  // 10 爪放射狀立體鋁圈（對標 Altis 雙色運動鋁圈）＋內層通風碟盤與卡鉗
  for (const s of [1, -1]) {
    const fz = z + s * (w * 0.35 + 0.002);
    const face = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s > 0 ? 0 : Math.PI);
    // 內層煞車碟盤與卡鉗
    m.add(new THREE.CircleGeometry(rr * 0.72, 16), '#6b727a', new THREE.Matrix4().compose(V(x, y, fz - s * 0.014), face, ONE));
    m.box(x + rr * 0.44, y + rr * 0.14, fz - s * 0.01, rr * 0.22, rr * 0.36, 0.02, caliper);
    // 10 根立體放射輪輻（成對 V 型微張，視覺更立體）
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5 + (k % 2 ? 0.05 : -0.05);
      const cx = x + Math.cos(a) * rr * 0.54;
      const cy = y + Math.sin(a) * rr * 0.54;
      const spoke = new THREE.Matrix4()
        .makeTranslation(cx, cy, fz + s * 0.004)
        .multiply(new THREE.Matrix4().makeRotationZ(a));
      m.add(new THREE.BoxGeometry(rr * 0.84, rr * 0.105, 0.014), k % 2 ? rim : '#d8dee4', spoke);
    }
    // 中央輪轂蓋 + 亮銀外唇環
    m.add(new THREE.CircleGeometry(rr * 0.24, 12), rim, new THREE.Matrix4().compose(V(x, y, fz + s * 0.01), face, ONE));
    m.add(new THREE.CircleGeometry(rr * 0.13, 10), '#2b3036', new THREE.Matrix4().compose(V(x, y, fz + s * 0.013), face, ONE));
    m.add(new THREE.TorusGeometry(rr, 0.016, 5, 22), '#e5eaef', new THREE.Matrix4().makeTranslation(x, y, fz + s * 0.004));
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

/** 輪拱半徑 */
const archOf = (b) => b.tr + 0.055;

/** 沿 X 軸多斷面放樣雕塑下體，輪拱直接從車身挖出來；回傳前後輪拱外緣的點 [x, y, z]。
 * 造型：車頭流線收窄、引擎蓋雙折線、車門腰線弧度、小鴨尾車尾 */
function sculptLowerBody(paint, b, half) {
  const { nose, tail, y0, belt, lip, cab, fw, rw, tr } = b;
  const [r0, f0] = cab;
  const xs = [
    tail - 0.05, tail + 0.04, tail + 0.24, r0,
    rw - 0.44, rw, rw + 0.44, -0.35, 0.35,
    fw - 0.44, fw, fw + 0.44, f0,
    f0 + (nose - f0) * 0.42, f0 + (nose - f0) * 0.78,
    nose - 0.14, nose + 0.03, nose + 0.09
  ].sort((a, c) => a - c);

  // 輪拱：圓弧上取密一點的斷面，前後各多一個緊貼的斷面收成直邊
  const R = archOf(b);
  const wheels = [rw, fw];
  const arch = (x) => {
    const d = Math.min(...wheels.map((w) => Math.abs(x - w)));
    return d <= R + 1e-6 ? tr + Math.sqrt(Math.max(0, R * R - d * d)) : 0;
  };
  const cuts = wheels.flatMap((w) => [w - R - 0.004, ...Array.from({ length: 13 }, (_, k) => w - R * Math.cos((k * Math.PI) / 12)), w + R + 0.004]);

  // 去除過近的重複斷面
  const stations = [];
  for (const x of xs) {
    if (wheels.some((w) => Math.abs(x - w) < R + 0.05)) continue;
    if (!stations.length || x - stations[stations.length - 1] > 0.055) stations.push(x);
  }

  stations.push(...cuts);
  stations.sort((a, c) => a - c);

  const edges = [[], []];
  const rings = stations.map((x) => {
    // 1) 俯視流線寬度（車頭鼻頭收窄、車尾微微收窄、輪拱微外擴）
    let wFactor = 1.0;
    if (x > f0) {
      const t = Math.max(0, Math.min(1, (x - f0) / (nose + 0.09 - f0)));
      wFactor = 1.0 - 0.06 * t - 0.14 * Math.pow(t, 2.5);
    } else if (x < r0) {
      const t = Math.max(0, Math.min(1, (r0 - x) / (r0 - (tail - 0.05))));
      wFactor = 1.0 - 0.04 * t - 0.09 * Math.pow(t, 2.2);
    }
    // 輪拱處肌肉外擴（fender flare）
    const dF = Math.abs(x - fw);
    const dR = Math.abs(x - rw);
    const archR = tr + 0.15;
    const flare = (dF < archR ? Math.cos((dF / archR) * Math.PI * 0.5) : 0)
      + (dR < archR ? Math.cos((dR / archR) * Math.PI * 0.5) : 0);
    const hw = half * wFactor + flare * 0.028;

    // 2) 上緣高度（引擎蓋自然流線下壓、車尾微翹小鴨尾）
    let topY = belt;
    let hoodCrease = 0;
    if (x > f0) {
      const t = Math.max(0, Math.min(1, (x - f0) / (nose + 0.09 - f0)));
      if (t < 0.84) {
        const u = t / 0.84;
        topY = belt - (belt - lip) * Math.pow(u, 1.38);
        hoodCrease = Math.sin(u * Math.PI) * 0.022; // Altis 引擎蓋兩側肌肉折線
      } else {
        const u = (t - 0.84) / 0.16;
        topY = lip - (lip - (y0 + 0.18)) * Math.pow(u, 1.65);
      }
    } else if (x < r0) {
      const t = Math.max(0, Math.min(1, (r0 - x) / (r0 - (tail - 0.05))));
      if (t < 0.78) {
        const u = t / 0.78;
        topY = belt + 0.015 * Math.sin(u * Math.PI) - 0.03 * u;
      } else {
        const u = (t - 0.78) / 0.22;
        topY = belt - 0.03 - (belt - y0 - 0.22) * Math.pow(u, 1.7);
      }
    }

    // 3) 下緣高度（前後保桿略為上揚的離去角與接近角）
    let botY = y0;
    if (x > nose - 0.16) botY = y0 + 0.05 * Math.min(1, (x - (nose - 0.16)) / 0.25);
    else if (x < tail + 0.18) botY = y0 + 0.08 * Math.min(1, ((tail + 0.18) - x) / 0.25);

    const h = Math.max(0.08, topY - botY);
    const yMid = botY + h * 0.46;
    const cut = arch(x);
    const yShoulder = Math.max(botY + h * 0.84, cut && cut + 0.05); // 低車身的葉子板要高過輪拱
    const crown = x > f0 ? 0.028 * (1 - Math.max(0, (x - (nose - 0.12)) / 0.25)) : 0.018;

    const zBot = hw * 0.84;
    const zSill = hw * 0.96;
    const zMid = hw * 1.015;
    const zSh = hw * 0.94;
    const zCrease = hw * 0.56;
    const yCrease = Math.max(topY + hoodCrease, yShoulder + 0.012);
    // 外側由下往上；落在輪拱裡的點都收到輪拱邊緣
    const hull = [[botY + h * 0.04, zBot], [botY + h * 0.18, zSill], [yMid, zMid], [yShoulder, zSh]];
    const y1 = Math.max(cut, botY);
    let rim = zBot;
    for (let i = 0; i < 3; i++) {
      const [[ya, za], [yb, zb]] = [hull[i], hull[i + 1]];
      if (y1 >= ya) rim = za + (zb - za) * Math.min(1, (y1 - ya) / (yb - ya));
    }
    const side = hull.map(([y, z]) => (cut && y < y1 ? [y1, rim] : [y, z]));
    if (cut) edges[Math.abs(x - fw) < Math.abs(x - rw) ? 0 : 1].push([x, y1, rim]);
    const zIn = half - 0.26; // 輪拱內壁
    const right = [[botY, zIn], [cut ? y1 : botY, zIn], ...side, [yCrease, zCrease]];

    // 平滑閉合橫斷面（底部 -> 輪拱內壁 -> 右側裙 -> 右車門外弧 -> 右腰線 -> 右引擎蓋折線 -> 中央微拱 -> 左對稱）
    return [
      [x, botY, 0],
      ...right.map(([y, z]) => [x, y, z]),
      [x, topY + crown, 0],
      ...right.map(([y, z]) => [x, y, -z]).reverse()
    ];
  });

  loft(paint, rings, WHITE, { capStart: true, capEnd: true, crease: 0.95 });
  return edges;
}

/** 3D 圓弧穹頂車艙：流暢溜背弧線＋橫向拱起車頂＋弧形車窗 */
function sculptCabin(paint, trim, b, half) {
  const { belt } = b;
  const [r0, f0, f1, r1, top] = b.cab;
  const cabH = top - belt;
  const hw = (y) => {
    const t = Math.max(0, Math.min(1, (y - belt) / cabH));
    // Tumblehome 弧形內收：底部貼合肩線、上部圓潤收窄
    return (half - 0.075) - 0.21 * Math.pow(t, 1.18);
  };

  // 車艙沿 X 軸平滑斷面（從後擋下緣 -> C柱 -> 圓弧車頂 -> A柱 -> 前擋下緣）
  const profile = [
    [r0 + 0.02, belt - 0.01],
    [r0 + (r1 - r0) * 0.45, belt + cabH * 0.52],
    [r1 - 0.06, top - 0.045],
    [r1 + 0.18, top + 0.008],
    [(r1 + f1) * 0.5, top + 0.022],
    [f1 - 0.16, top + 0.002],
    [f1 + 0.06, top - 0.055],
    [f0 - (f0 - f1) * 0.46, belt + cabH * 0.48],
    [f0 - 0.02, belt - 0.01]
  ];

  const rings = profile.map(([x, y]) => {
    const w = hw(Math.min(top, y));
    const yBase = belt - 0.03;
    const crown = Math.max(0, (y - belt) / cabH) * 0.036;
    const wBase = hw(belt);
    return [
      [x, yBase, 0],
      [x, yBase, wBase * 0.92],
      [x, (yBase + y) * 0.5, (wBase + w) * 0.51],
      [x, y - 0.015, w],
      [x, y + crown * 0.72, w * 0.58],
      [x, y + crown, 0],
      [x, y + crown * 0.72, -w * 0.58],
      [x, y - 0.015, -w],
      [x, (yBase + y) * 0.5, -(wBase + w) * 0.51],
      [x, yBase, -wBase * 0.92]
    ];
  });
  loft(paint, rings, WHITE, { capStart: true, capEnd: true, crease: 0.92 });

  // 玻璃直接取車艙曲面往外浮一點，才不會被板金穿出來。a、c 是斷面序號（可帶小數），edge 是左右留邊
  const glaze = (a, c, nx, ny, color, edge = 0.16) => {
    const at = (r, k) => rings[Math.floor(r)][k].map((v, d) => v + (rings[Math.min(rings.length - 1, Math.ceil(r))][k][d] - v) * (r % 1));
    const row = (r) => {
      const top5 = [3, 4, 5, 6, 7].map((k) => at(r, k));
      const inset = (o, q) => o.map((v, d) => v + (q[d] - v) * edge);
      return [inset(top5[0], top5[1]), top5[1], top5[2], top5[3], inset(top5[4], top5[3])].map(([x, y, z]) => [x + nx * 0.014, y + ny * 0.014, z]);
    };
    const rows = [a, ...rings.keys(), c].filter((r, k, all) => r >= a && r <= c && all.indexOf(r) === k).sort((m, n) => m - n).map(row);
    for (let m = 0; m < rows.length - 1; m++) {
      for (let k = 0; k < 4; k++) trim.quad(rows[m][k], rows[m + 1][k], rows[m + 1][k + 1], rows[m][k + 1], color);
    }
  };
  glaze(6.12, 7.9, 0.6, 0.8, GLASS); // 前擋
  glaze(0.12, 1.9, -0.6, 0.8, GLASS); // 後擋
  if (b.roof) glaze(3, 5, 0, 1, b.roof, 0.3); // 電動車全景玻璃車頂

  // 側車窗、高亮黑 B 柱、後三角窗隔柱 & 鍍鉻窗框 DLO（對標 Altis 照片）
  const fx = (y) => f0 - ((y - belt) * (f0 - f1)) / Math.max(0.1, top - 0.03 - belt);
  const rx = (y) => r0 + ((y - belt) * (r1 - r0)) / Math.max(0.1, top - 0.02 - belt);
  const lo = belt + 0.045;
  const hi = top - 0.055;
  const midY = (lo + hi) * 0.52;
  for (const s of [1, -1]) {
    const side = (x, y, d = 0.012) => [x, y, s * (hw(y) + d)];
    const xR0 = rx(lo) + 0.14;
    const xF0 = fx(lo) - 0.06;
    const xF1 = fx(hi) - 0.08;
    const xR1 = rx(hi) + 0.1;
    // 深黑隔熱紙側窗
    panel(trim, [
      side(xR0, lo),
      side(xF0, lo),
      side(fx(midY) - 0.07, midY),
      side(xF1, hi),
      side((xF1 + xR1) * 0.5, hi + 0.018),
      side(xR1, hi),
      side(rx(midY) + 0.12, midY)
    ], GLASS, [0, 0.15, s]);

    // 高亮黑 B 柱與後門小三角窗柱
    const px = b.pillar;
    panel(trim, [side(px - 0.048, lo - 0.005, 0.016), side(px + 0.048, lo - 0.005, 0.016), side(px + 0.042, hi + 0.016, 0.016), side(px - 0.042, hi + 0.016, 0.016)], BLACK, [0, 0.15, s]);
    if (!b.low) {
      const qx = r1 + 0.12;
      panel(trim, [side(qx - 0.022, lo, 0.015), side(qx + 0.022, lo, 0.015), side(qx + 0.016, hi, 0.015), side(qx - 0.016, hi, 0.015)], BLACK, [0, 0.15, s]);
    }
    // 亮銀鍍鉻車窗外框（DLO 飾條：下緣水平＋上緣流線弧）
    const dloColor = b.low ? BLACK : '#dce2e8';
    rod(trim, side(xR0 - 0.02, lo - 0.006, 0.016), side(xF0 + 0.02, lo - 0.006, 0.016), 0.011, dloColor, 6);
    rod(trim, side(xF0, lo, 0.016), side(xF1, hi + 0.005, 0.016), 0.011, dloColor, 6);
    rod(trim, side(xF1, hi + 0.005, 0.016), side((xF1 + xR1) * 0.5, hi + 0.022, 0.016), 0.011, dloColor, 6);
    rod(trim, side((xF1 + xR1) * 0.5, hi + 0.022, 0.016), side(xR1, hi + 0.005, 0.016), 0.011, dloColor, 6);
    rod(trim, side(xR1, hi + 0.005, 0.016), side(xR0 - 0.02, lo - 0.006, 0.016), 0.011, dloColor, 6);
  }

  // 前擋雙雨刷 + 車頂鯊魚鰭天線
  const wy0 = belt + 0.04;
  const wy1 = belt + 0.115;
  rod(trim, [fx(wy0) + 0.042, wy0, -0.54], [fx(wy1) + 0.045, wy1, -0.03], 0.01, BLACK, 5);
  rod(trim, [fx(wy0) + 0.042, wy0, 0.04], [fx(wy1) + 0.045, wy1, 0.52], 0.01, BLACK, 5);
  if (!b.low) {
    slab(paint, [[r1 + 0.16, top + 0.01], [r1 + 0.34, top + 0.01], [r1 + 0.2, top + 0.085], [r1 + 0.14, top + 0.07]], 0.032, 0.006, WHITE);
  }
  return { hw, fx, rx };
}

export function carHi(kind = 'sedan', o = {}) {
  const b = BODIES[kind];
  const paint = new Mesher();
  const trim = new Mesher();
  const { nose, tail, belt, y0 } = b;
  const [r0, f0, f1, r1, top] = b.cab;
  const W = b.wide || 1.8;
  const half = W / 2;

  // 1) 流線 3D 曲面車身下體 + 圓弧穹頂車艙
  const arches = sculptLowerBody(paint, b, half);
  const archR = archOf(b);
  sculptCabin(paint, trim, b, half);

  // 2) Altis 級立體車頭：鷹眼燻黑雙魚眼頭燈、J 型 LED 日行燈、飛翼上飾條、5 層橫柵梯形氣壩、C 型鍍鉻霧燈框
  const h = b.lamp;
  const thin = b.low ? 0.09 : b.clean ? 0.095 : 0.125;
  const noseW = half * 0.84;

  for (const s of [1, -1]) {
    const lz = s * (noseW - 0.18);
    // 燻黑鷹眼頭燈底殼（往車側葉子板斜拉銳利眼角）
    slab(trim, [[nose - 0.16, h + 0.02], [nose + 0.07, h - 0.01], [nose + 0.04, h + thin], [nose - 0.2, h + thin + 0.055]], 0.38, 0.014, '#14181e', { z: lz });
    // 雙圓形魚眼投射燈透鏡 + 內部銀環
    for (const dz of [-0.07, 0.075]) {
      trim.add(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 12).rotateZ(Math.PI / 2), '#e8f1f8', new THREE.Matrix4().makeTranslation(nose + 0.06, h + thin * 0.48, lz + s * dz));
      trim.add(new THREE.TorusGeometry(0.04, 0.007, 5, 14).rotateY(Math.PI / 2), '#dce3e8', new THREE.Matrix4().makeTranslation(nose + 0.078, h + thin * 0.48, lz + s * dz));
    }
    // 銳利 J 型亮白 LED 日行燈光條
    rod(trim, [nose + 0.082, h + 0.01, lz - s * 0.16], [nose + 0.068, h + 0.018, lz + s * 0.16], 0.011, '#ffffff', 6);
    rod(trim, [nose + 0.068, h + 0.018, lz + s * 0.16], [nose - 0.12, h + thin + 0.035, lz + s * 0.2], 0.01, '#f0f7ff', 6);

    // 前保桿兩側 C 型鍍鉻霧燈框 + 圓形深邃霧燈（Altis 經典視覺）
    if (!b.low && !b.clean) {
      const fz = s * (noseW - 0.12);
      const fy0 = y0 + 0.09;
      const fy1 = h - 0.08;
      trim.box(nose + 0.055, (fy0 + fy1) * 0.5, fz, 0.1, fy1 - fy0, 0.19, '#14171c');
      trim.add(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12).rotateZ(Math.PI / 2), '#dce6ef', new THREE.Matrix4().makeTranslation(nose + 0.098, fy0 + 0.055, fz + s * 0.02));
      // C 型鍍鉻飾條（上橫、外側豎、下橫）
      rod(trim, [nose + 0.108, fy1 + 0.01, fz - s * 0.12], [nose + 0.1, fy1, fz + s * 0.08], 0.011, '#e6ecf0', 6);
      rod(trim, [nose + 0.1, fy1, fz + s * 0.08], [nose + 0.1, fy0, fz + s * 0.06], 0.011, '#e6ecf0', 6);
      rod(trim, [nose + 0.1, fy0, fz + s * 0.06], [nose + 0.108, fy0 + 0.005, fz - s * 0.1], 0.011, '#e6ecf0', 6);
    }
    if (b.low) {
      slab(trim, [[nose - 0.02, y0 + 0.06], [nose + 0.09, y0 + 0.06], [nose + 0.08, y0 + 0.22], [nose - 0.02, y0 + 0.2]], 0.44, 0.015, BLACK, { z: s * 0.56 });
    }
  }

  // 飛翼式亮黑上水箱飾條 + 亮銀鍍鉻下緣 + 中央橢圓鍍鉻廠徽
  if (!b.clean && !b.low) {
    const span = noseW * 2 - 0.62;
    slab(trim, [[nose + 0.01, h + 0.02], [nose + 0.1, h + 0.01], [nose + 0.07, h + 0.095], [nose - 0.02, h + 0.105]], span, 0.01, '#111418');
    rod(trim, [nose + 0.102, h + 0.025, -span * 0.5], [nose + 0.108, h + 0.022, 0], 0.011, '#e4eaf0', 6);
    rod(trim, [nose + 0.108, h + 0.022, 0], [nose + 0.102, h + 0.025, span * 0.5], 0.011, '#e4eaf0', 6);
    // 中央廠徽黑底＋橢圓鍍鉻環
    trim.add(new THREE.CylinderGeometry(0.062, 0.062, 0.022, 16).rotateZ(Math.PI / 2), '#12151a', new THREE.Matrix4().compose(V(nose + 0.104, h + 0.032, 0), new THREE.Quaternion(), V(1, 0.78, 1.25)));
    trim.add(new THREE.TorusGeometry(0.052, 0.009, 6, 18).rotateY(Math.PI / 2), '#eef2f6', new THREE.Matrix4().compose(V(nose + 0.116, h + 0.032, 0), new THREE.Quaternion(), V(1, 0.76, 1.22)));
    trim.box(nose + 0.118, h + 0.044, 0, 0.008, 0.012, 0.072, '#eef2f6');
    trim.box(nose + 0.118, h + 0.028, 0, 0.008, 0.046, 0.012, '#eef2f6');

    // 大型梯形運動下氣壩＋5 層橫向立體格柵
    const gTop = h - 0.055;
    const gBot = y0 + 0.065;
    const gW = Math.min(1.06, noseW * 1.44);
    slab(trim, [[nose + 0.02, gBot], [nose + 0.105, gBot], [nose + 0.095, gTop], [nose + 0.01, gTop]], gW, 0.016, '#121418');
    for (let k = 0; k < 5; k++) {
      const gy = gBot + 0.025 + ((gTop - gBot - 0.05) * k) / 4;
      const gw = gW * (1 - k * 0.045);
      trim.box(nose + 0.114 - k * 0.002, gy, 0, 0.012, 0.011, gw, '#2c3138');
    }
  } else if (b.clean) {
    // 電動車極簡俐落下進氣口＋貫穿日行燈細條
    slab(trim, [[nose + 0.02, y0 + 0.06], [nose + 0.1, y0 + 0.06], [nose + 0.09, y0 + 0.18], [nose + 0.02, y0 + 0.18]], 1.05, 0.015, '#121418');
    rod(trim, [nose + 0.095, h + 0.05, -noseW * 0.72], [nose + 0.095, h + 0.05, noseW * 0.72], 0.009, '#f2f8ff', 6);
  }

  // 3) 立體車尾燈組（紅底燻黑＋亮白倒車燈條＋貫穿鍍鉻飾條）與雙出排氣管
  if (b.clean || b.low) {
    slab(trim, [[tail - 0.08, b.tl], [tail + 0.02, b.tl], [tail + 0.02, b.tl + 0.075], [tail - 0.06, b.tl + 0.075]], W - 0.34, 0.012, RED);
    trim.box(tail - 0.084, b.tl + 0.038, 0, 0.008, 0.016, W - 0.42, '#ff5448');
  } else {
    for (const s of [1, -1]) {
      slab(trim, [[tail - 0.1, b.tl], [tail + 0.02, b.tl + 0.01], [tail + 0.05, b.tl + 0.14], [tail - 0.07, b.tl + 0.14]], 0.46, 0.014, RED, { z: s * (half * 0.84 - 0.18) });
      trim.box(tail - 0.105, b.tl + 0.04, s * (half * 0.84 - 0.15), 0.012, 0.026, 0.24, '#e6eef2');
    }
    // 車尾貫穿鍍鉻飾條
    rod(trim, [tail - 0.095, b.tl + 0.08, -(half * 0.84 - 0.34)], [tail - 0.095, b.tl + 0.08, half * 0.84 - 0.34], 0.01, '#dfe6ec', 6);
  }
  for (const s of [1, -1]) trim.box(tail - 0.085, y0 + 0.14, s * (half * 0.84 - 0.16), 0.02, 0.03, 0.2, '#b91c1c');
  if (!b.clean && !b.wing) {
    rod(trim, [tail - 0.1, y0 + 0.05, 0.46], [tail + 0.02, y0 + 0.05, 0.46], 0.034, CHROME, 10);
  }

  // 前後車牌與後下擾流
  const py = y0 + 0.19;
  trim.box(nose + 0.122, py - 0.01, 0, 0.02, 0.13, 0.4, PLATE);
  trim.box(nose + 0.134, py - 0.01, 0, 0.006, 0.06, 0.3, '#24272b');
  trim.box(tail - 0.1, py + 0.04, 0, 0.03, 0.14, 0.4, PLATE);
  trim.box(tail - 0.118, py + 0.04, 0, 0.006, 0.065, 0.3, '#24272b');
  trim.box(tail - 0.07, y0 + 0.045, 0, 0.08, b.low ? 0.14 : 0.08, 1.38, DARK);

  // 4) 車側細節：水滴後照鏡（附方向燈）、外拉式立體門把、車門縫、立體輪眉與 10 爪大輪圈
  const mx = f0 - 0.18;
  const my = belt + 0.04;
  for (const s of [1, -1]) {
    // 水滴流線後照鏡 + 方向燈銀條
    slab(paint, [[mx - 0.07, my], [mx + 0.09, my + 0.01], [mx + 0.06, my + 0.11], [mx - 0.06, my + 0.115]], 0.21, 0.032, WHITE, { z: s * (half + 0.085) });
    trim.box(mx + 0.098, my + 0.055, s * (half + 0.095), 0.01, 0.016, 0.13, '#eef4f8');
    trim.box(mx, my - 0.015, s * (half - 0.035), 0.08, 0.04, 0.14, DARK);
    trim.box(mx - 0.088, my + 0.055, s * (half + 0.085), 0.01, 0.078, 0.16, '#3a4a56');

    // 車門縫、立體外拉式車門把手與側裙折線
    const mid = (y0 + belt) / 2 + 0.02;
    const tall = belt - y0 - 0.12;
    for (const x of b.low ? [0.84, -0.64] : [0.9, -0.38, Math.max(b.rw + 0.04, r0 + 0.14)]) {
      // 後門縫落在輪拱上方時，只留輪拱以上那段
      const d = Math.min(Math.abs(x - b.fw), Math.abs(x - b.rw));
      const low = Math.max(mid - tall / 2, d < archR + 0.02 ? b.tr + Math.sqrt(Math.max(0, archR * archR - d * d)) + 0.04 : 0);
      const high = mid + tall / 2;
      if (high - low > 0.03) trim.box(x, (low + high) / 2, s * (half + 0.012), 0.01, high - low, 0.004, DARK);
    }
    for (const x of b.low ? [-0.42] : [0.34, -0.92]) {
      // 外拉門把（立體弧形把手）
      slab(b.clean ? trim : paint, [[x - 0.075, belt - 0.105], [x + 0.075, belt - 0.105], [x + 0.065, belt - 0.07], [x - 0.065, belt - 0.07]], 0.028, 0.008, b.clean ? DARK : WHITE, { z: s * (half + 0.016) });
      if (!b.clean) trim.box(x, belt - 0.088, s * (half + 0.032), 0.11, 0.01, 0.005, CHROME);
    }
    // 運動側裙折條
    trim.box(0, y0 + 0.015, s * (half - 0.04), 1.72, 0.065, 0.09, b.clad ? DARK : '#23272c');
    if (b.clad) {
      trim.box(0, y0 + 0.085, s * (half + 0.008), 1.7, 0.13, 0.024, DARK);
      rod(trim, [r1 + 0.1, top + 0.065, s * 0.52], [f1 - 0.1, top + 0.065, s * 0.52], 0.018, CHROME, 6);
    }
    if (b.low) slab(trim, [[-0.98, 0.44], [-0.66, 0.42], [-0.72, 0.62], [-0.98, 0.66]], 0.02, 0, BLACK, { z: s * (half + 0.014) });

    // 四個輪拱：凹進去的深黑內襯 + 沿車身曲面的輪眉 + 10 爪雙色鋁圈
    for (const [i, x] of [b.fw, b.rw].entries()) {
      const face = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s > 0 ? 0 : Math.PI);
      trim.add(new THREE.CircleGeometry(archR + 0.01, 18, 0, Math.PI), '#0b0d10', new THREE.Matrix4().compose(V(x, b.tr, s * (half - 0.128)), face, ONE));
      // 輪眉（SUV 為黑色防刮輪眉，轎車為車身同色）
      const archMesh = b.clad ? trim : paint;
      const archCol = b.clad ? DARK : WHITE;
      const lip = new THREE.CatmullRomCurve3(arches[i].map(([ex, ey, ez]) => V(ex, ey, s * (ez - 0.004))));
      archMesh.add(new THREE.TubeGeometry(lip, 20, b.clad ? 0.032 : 0.016, 6), archCol, null, SMOOTH);
      tyre(trim, x, b.tr, s * (half - (b.low ? 0.14 : 0.115)), b.tr, b.low ? 0.28 : 0.23, b.low || b.clad ? '#52575e' : '#cfd5dc', b.low ? '#d92626' : '#5b6168');
    }
  }

  for (const x of [b.fw, b.rw]) trim.box(x, y0 + 0.2, 0, b.tr * 2 + 0.18, 0.36, W - 0.26, '#0e0f11');
  trim.box(0, y0 - 0.04, 0, 3.7, 0.08, 1.48, DARK);

  if (b.wing) {
    slab(trim, [[tail + 0.02, belt + 0.2], [tail + 0.34, belt + 0.22], [tail + 0.34, belt + 0.245], [tail + 0.02, belt + 0.235]], W - 0.18, 0.012, BLACK);
    for (const s of [1, -1]) {
      trim.box(tail + 0.2, belt + 0.1, s * 0.5, 0.12, 0.22, 0.02, BLACK);
      rod(trim, [tail - 0.13, y0 + 0.1, s * 0.42], [tail + 0.02, y0 + 0.1, s * 0.42], 0.055, CHROME, 12);
      trim.box(r0 + 0.42, belt + 0.03, s * 0.3, 0.34, 0.012, 0.26, BLACK);
    }
  }
  if (b.low) for (const s of [1, -1]) trim.box(tail - 0.03, y0 + 0.26, s * 0.62, 0.05, 0.1, 0.34, BLACK);
  if (o.taxi) {
    slab(trim, [[-0.52, top + 0.03], [-0.18, top + 0.03], [-0.24, top + 0.19], [-0.46, top + 0.19]], 0.6, 0.02, '#fff6cf');
    trim.box(-0.35, top + 0.055, 0, 0.3, 0.04, 0.68, DARK);
  }
  if (o.police) {
    trim.box(-0.35, top + 0.065, 0, 0.3, 0.06, 1.12, DARK);
    trim.box(-0.35, top + 0.13, -0.32, 0.24, 0.09, 0.42, '#dc2626');
    trim.box(-0.35, top + 0.13, 0.32, 0.24, 0.09, 0.42, '#2563eb');
    trim.box(-0.35, top + 0.13, 0, 0.24, 0.09, 0.18, '#f1f5f9');
    for (const s of [1, -1]) {
      trim.box(0, 0.64, s * (half + 0.016), 1.9, 0.17, 0.005, '#1456b8');
      trim.box(0, 0.53, s * (half + 0.016), 1.9, 0.04, 0.005, '#d42a2a');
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
  // 前輪、前叉、前煞車碟盤、後避震與前土除
  slab(paint, [[0.44, 0.44], ['q', 0.64, 0.6, 0.86, 0.44], [0.84, 0.41], ['q', 0.64, 0.55, 0.46, 0.41]], 0.14, 0.015, WHITE);
  for (const s of [1, -1]) {
    rod(trim, [0.5, 0.92, s * 0.075], [0.64, 0.24, s * 0.075], 0.022, '#9aa0a6');
    rod(trim, [-0.56, 0.62, s * 0.145], [-0.62, 0.3, s * 0.145], 0.018, '#c8342a', 6);
  }
  tyre(trim, 0.64, 0.24, 0, 0.24, 0.1, '#aeb4ba', '#b83227');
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

// ==================== 台北低底盤公車（精細版） ====================
export function busHi() {
  const paint = new Mesher();
  const trim = new Mesher();
  // 圓角流線公車車體（下裙板與車頂）
  slab(paint, [
    [-5.6, 0.36], [5.52, 0.36], ['q', 5.66, 0.38, 5.68, 0.56], [5.68, 1.2],
    [5.54, 2.86], ['q', 5.46, 3.04, 5.2, 3.04], [-5.44, 3.04], ['q', -5.62, 3.02, -5.64, 2.84], [-5.64, 0.52]
  ], 2.48, 0.07, WHITE, { seg: 3, curve: 8 });

  // 前後擋風玻璃與車側大片深色車窗帶
  panel(trim, [[5.7, 1.18, -1.14], [5.7, 1.18, 1.14], [5.58, 2.52, 1.12], [5.58, 2.52, -1.12]], GLASS, [0.98, 0.18, 0]);
  panel(trim, [[-5.66, 1.45, -1.08], [-5.66, 1.45, 1.08], [-5.66, 2.58, 1.08], [-5.66, 2.58, -1.08]], GLASS, [-1, 0, 0]);
  for (const s of [1, -1]) {
    panel(trim, [[-5.35, 1.26, s * 1.252], [5.38, 1.26, s * 1.252], [5.38, 2.56, s * 1.252], [-5.35, 2.56, s * 1.252]], GLASS, [0, 0, s]);
    for (let i = -4; i <= 4; i++) trim.box(i * 1.18, 1.91, s * 1.258, 0.065, 1.32, 0.012, BLACK);
    // 車側防撞橡膠條與反光側燈
    trim.box(0, 0.94, s * 1.255, 10.9, 0.065, 0.02, DARK);
    for (const x of [-4.1, 0.2, 4.1]) trim.box(x, 0.62, s * 1.256, 0.14, 0.045, 0.012, AMBER);
    // 頭燈、方向燈、霧燈與尾燈組
    slab(trim, [[5.62, 0.68], [5.72, 0.68], [5.72, 0.88], [5.62, 0.88]], 0.36, 0.015, LENS, { z: s * 0.92 });
    trim.box(5.71, 0.92, s * 0.92, 0.025, 0.045, 0.32, AMBER);
    trim.box(-5.67, 0.96, s * 1.06, 0.04, 0.44, 0.18, RED);
    trim.box(-5.67, 1.24, s * 1.06, 0.04, 0.12, 0.18, AMBER);
    // 公車大型兔子耳後照鏡與支架
    rod(trim, [5.52, 2.26, s * 1.18], [5.74, 2.32, s * 1.38], 0.018, DARK, 6);
    rod(trim, [5.52, 1.88, s * 1.18], [5.74, 1.92, s * 1.38], 0.018, DARK, 6);
    slab(trim, [[5.68, 1.82], [5.8, 1.82], [5.8, 2.38], [5.68, 2.38]], 0.2, 0.02, DARK, { z: s * 1.38 });
    // 四顆大輪胎與五爪輪圈
    for (const x of [3.55, -3.2]) tyre(trim, x, 0.48, s * 1.06, 0.48, 0.3, '#c8ced4');
  }
  // 前擋雙雨刷
  rod(trim, [5.72, 1.24, -0.92], [5.7, 1.38, -0.08], 0.014, BLACK, 6);
  rod(trim, [5.72, 1.24, 0.08], [5.7, 1.38, 0.92], 0.014, BLACK, 6);
  // 車頭 LED 路線顯示屏（深黑箱體 + 暖橘 LED 字幕光條）
  trim.box(5.6, 2.74, 0, 0.06, 0.34, 1.96, '#0d1014');
  trim.box(5.64, 2.74, 0, 0.015, 0.16, 1.56, '#f59e0b');
  // 右側前後雙開折疊門與鍍鉻門縫
  for (const x of [4.62, -0.35]) {
    trim.box(x, 1.48, 1.26, 1.16, 2.22, 0.02, '#1b242c');
    trim.box(x, 1.48, 1.272, 0.04, 2.22, 0.015, CHROME);
  }
  // 前後保桿、車牌與車頂雙空調機組
  trim.box(5.66, 0.46, 0, 0.1, 0.26, 2.38, DARK);
  trim.box(5.72, 0.56, 0, 0.02, 0.16, 0.48, PLATE);
  trim.box(-5.67, 0.58, 0, 0.02, 0.16, 0.48, PLATE);
  trim.box(0, 0.3, 0, 10.6, 0.12, 2.1, DARK);
  slab(trim, [[-3.1, 3.04], [1.6, 3.04], [1.2, 3.34], [-2.7, 3.34]], 1.72, 0.04, '#d3d7da');
  trim.box(-0.75, 3.35, 0, 3.2, 0.03, 1.2, '#8b9298');
  return { paint, trim };
}

// ==================== 砂石車 ====================
/** 平頭駕駛室加上傾卸車斗；far 為真時省略輪圈與小零件 */
export function truckHi(far = false) {
  const paint = new Mesher();
  const trim = new Mesher();
  const RUST = '#6b5140';
  // 駕駛室
  slab(paint, [[2.05, 0.75], [3.68, 0.75], ['q', 3.78, 0.77, 3.78, 0.95], [3.76, 1.6], [3.56, 2.62], ['q', 3.52, 2.72, 3.4, 2.72], [2.05, 2.72]], 2.3, 0.05, WHITE);
  panel(trim, [[3.82, 1.62, -1.02], [3.82, 1.62, 1.02], [3.65, 2.5, 0.98], [3.65, 2.5, -0.98]], GLASS, [0.98, 0.2, 0]);
  trim.box(3.8, 0.62, 0, 0.16, 0.34, 2.34, '#c9cdc9');
  trim.box(3.83, 1.2, 0, 0.02, 0.22, 1.3, DARK);
  trim.box(3.89, 0.62, 0, 0.02, 0.16, 0.42, PLATE);
  // 大梁與車斗：外側有直肋，斗內堆砂石、蓋著帆布
  for (const s of [1, -1]) trim.box(-0.6, 0.86, s * 0.42, 6, 0.24, 0.12, DARK);
  trim.box(-1.05, 1.1, 0, 5.3, 0.16, 2.3, DARK);
  for (const s of [1, -1]) {
    trim.box(-1.05, 1.78, s * 1.16, 5.3, 1.24, 0.07, RUST);
    trim.box(-1.05, 2.42, s * 1.17, 5.36, 0.12, 0.13, '#4f3c30');
    for (let i = 0; i < 7; i++) trim.box(-3.5 + i * 0.82, 1.78, s * 1.22, 0.09, 1.24, 0.07, '#5b4536');
    panel(trim, [[2.5, 1.66, s * 1.205], [3.5, 1.66, s * 1.205], [3.36, 2.44, s * 1.205], [2.5, 2.44, s * 1.205]], GLASS, [0, 0, s]);
    trim.box(3.8, 0.98, s * 0.86, 0.05, 0.2, 0.4, LENS);
    trim.box(3.81, 0.98, s * 1.12, 0.05, 0.18, 0.1, AMBER);
    trim.box(-3.74, 0.86, s * 0.92, 0.06, 0.18, 0.4, RED);
    trim.box(3.72, 2.05, s * 1.36, 0.08, 0.52, 0.2, DARK);
    trim.box(0.9, 0.7, s * 1.08, 1.5, 0.36, 0.05, '#c7b02c'); // 側防撞欄
    for (const x of [2.75, -1.6, -2.75]) {
      trim.wheel(x, 0.5, s * 0.99, 0.5, 0.32);
      if (far) continue;
      rod(trim, [x, 0.5, s * 1.14], [x, 0.5, s * 1.2], 0.13, '#5d6266', 10);
      for (let k = 0; k < 8; k++) trim.box(x + Math.cos(k * 0.785) * 0.2, 0.5 + Math.sin(k * 0.785) * 0.2, s * 1.165, 0.035, 0.035, 0.03, '#4a4f53');
    }
  }
  trim.box(1.58, 1.9, 0, 0.09, 1.5, 2.36, RUST);
  trim.box(-3.68, 1.76, 0, 0.08, 1.2, 2.3, RUST);
  trim.box(-3.74, 0.6, 0, 0.02, 0.18, 0.5, PLATE);
  slab(trim, [[-3.6, 2.36], [1.5, 2.36], [1.1, 2.56], [-0.4, 2.74], [-1.9, 2.58], [-3.2, 2.62]], 2.16, 0.05, '#2c3330');
  return { paint, trim };
}
