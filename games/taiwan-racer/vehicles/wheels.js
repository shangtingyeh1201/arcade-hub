import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket, bevelBox } from './mesh.js';
import { canvasTexture } from '../world/textures.js';

/** 輪胎與輪框。輪子的軸向是 x，外側朝 +x；左邊的輪子轉 180 度使用。 */
const spin = (a) => new THREE.Matrix4().makeRotationX(a);

/** 沿半徑方向長出的輪幅。stations：[半徑, 軸向位置, 半寬, 厚度]，中間微微隆起 */
function spoke(out, stations, angle, color, edge = '#ffffff', skew = 0) {
  const m = spin(angle);
  const p = (r, x, w) => new THREE.Vector3(x, r, w + skew * r).applyMatrix4(m);
  const ring = stations.map(([r, x, w, t]) => [p(r, x - t, -w), p(r, x - t * 0.25, -w), p(r, x, -w * 0.62), p(r, x, w * 0.62), p(r, x - t * 0.25, w), p(r, x - t, w)]);
  const col = [color, edge, color, edge, color];
  for (let i = 1; i < ring.length; i++) {
    for (let k = 0; k < 5; k++) {
      const [a, b, c, d] = [ring[i - 1][k], ring[i - 1][k + 1], ring[i][k + 1], ring[i][k]];
      face(out, a, b, c, d, col[k]);
    }
  }
}

const U = new THREE.Vector3();
const V = new THREE.Vector3();
function face(out, a, b, c, d, color) {
  // 雙面：薄輪幅從裡外都看得到
  U.subVectors(c, a);
  V.subVectors(d, b);
  const n = U.cross(V).normalize();
  if (n.x < 0) n.negate();
  const put = (q) => out.vert(q.x, q.y, -q.z, n.x, n.y, -n.z, rgb(color));
  for (const q of [a, b, c, a, c, d, a, c, b, a, d, c]) put(q);
}
const memo = new Map();
function rgb(hex) {
  if (!memo.has(hex)) memo.set(hex, new THREE.Color(hex).toArray());
  return memo.get(hex);
}

/** 旋轉體；profile 是 [半徑, 軸向位置] */
function lathe(profile, seg) {
  const g = new THREE.LatheGeometry(profile.map(([r, x]) => new THREE.Vector2(r, x)), seg);
  g.rotateZ(-Math.PI / 2); // y 軸轉到 +x
  return g;
}

const RIM_LOOKS = {
  five: { face: '#c9cdd3', edge: '#f2f4f6', barrel: '#8d939b', lip: '#eceff2', metal: 0.95, rough: 0.2 },
  mesh: { face: '#3b3f46', edge: '#7c838d', barrel: '#2a2d32', lip: '#a4abb4', metal: 0.9, rough: 0.28 },
  gold: { face: '#c48a24', edge: '#ffd878', barrel: '#8a6018', lip: '#e2b252', metal: 0.95, rough: 0.26 },
  aero: { face: '#17191d', edge: '#3a3f47', barrel: '#1b1d21', lip: '#9aa2ac', metal: 0.55, rough: 0.34 }
};
export const rimLook = (id) => RIM_LOOKS[id];

export function rimGeometry(id, R, width, detail = 2) {
  const out = new Bucket();
  const look = RIM_LOOKS[id];
  const r = R * 0.755;
  const w = width / 2;
  const seg = [10, 22, 48][detail];
  // 外唇、內桶
  out.geo(lathe([[r + 0.012, w - 0.004], [r + 0.012, w + 0.006], [r - 0.002, w + 0.008], [r - 0.014, w - 0.004], [r - 0.024, w - 0.03]], seg), look.lip);
  out.geo(lathe([[r - 0.024, w - 0.03], [r - 0.03, w * 0.3], [r - 0.02, -w]], seg), look.barrel);

  const hubX = id === 'five' ? w - 0.115 : id === 'aero' ? w - 0.02 : w - 0.07;
  const rimX = w - 0.012;
  const end = r - 0.018;
  if (id === 'five') {
    for (let i = 0; i < 5; i++) {
      spoke(out, [[0.045, hubX, 0.034, 0.035], [0.1, hubX + 0.012, 0.03, 0.035], [r * 0.62, hubX + 0.052, 0.026, 0.03], [r * 0.86, rimX - 0.024, 0.033, 0.026], [end, rimX - 0.01, 0.052, 0.022]], (i / 5) * Math.PI * 2, look.face, look.edge);
    }
  } else if (id === 'mesh') {
    const n = detail ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      spoke(out, [[0.04, hubX, 0.013, 0.03], [r * 0.5, hubX + 0.028, 0.012, 0.026]], a, look.face, look.edge);
      for (const s of [1, -1]) spoke(out, [[r * 0.48, hubX + 0.027, 0.009, 0.024], [end, rimX - 0.008, 0.011, 0.02]], a, look.face, look.edge, s * 0.16);
    }
  } else if (id === 'gold') {
    for (let i = 0; i < 6; i++) {
      spoke(out, [[0.045, hubX + 0.01, 0.03, 0.04], [r * 0.45, hubX + 0.035, 0.027, 0.04], [r * 0.82, rimX - 0.014, 0.027, 0.034], [end, rimX - 0.006, 0.034, 0.026]], (i / 6) * Math.PI * 2, look.face, look.edge);
    }
  } else {
    // 幾乎封閉的碳纖蓋：只留細長散熱縫
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const half = Math.PI / n;
      for (let k = 0; k < 4; k++) {
        const wide = (q) => Math.tan(half) * q * 0.86;
        const r0 = 0.05 + ((end - 0.05) * k) / 4;
        const r1 = 0.05 + ((end - 0.05) * (k + 1)) / 4;
        const x = (q) => hubX + 0.016 * Math.sin((q / end) * Math.PI);
        spoke(out, [[r0, x(r0), wide(r0), 0.012], [r1, x(r1), wide(r1), 0.012]], a, k % 2 ? '#1d2025' : '#14161a', '#5d646e');
      }
    }
  }
  // 輪轂蓋與螺帽
  out.geo(lathe([[0, hubX + 0.022], [0.02, hubX + 0.022], [0.032, hubX + 0.014], [0.05, hubX + 0.004], [0.056, hubX - 0.03]], detail > 1 ? 24 : 10), look.edge);
  if (detail > 1) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const g = new THREE.CylinderGeometry(0.007, 0.007, 0.02, 6).rotateZ(Math.PI / 2);
      out.geo(g, '#d9dde2', new THREE.Matrix4().makeTranslation(hubX + 0.016, Math.cos(a) * 0.04, Math.sin(a) * 0.04));
    }
  }
  // 煞車碟盤
  const d = r * 0.8;
  out.geo(lathe([[0.06, 0.012], [d, 0.012], [d, -0.012], [0.06, -0.012]], [8, 18, 36][detail]), '#5a5e64');
  if (detail > 1) {
    const holes = new Bucket();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const q = d * (0.62 + 0.13 * (i % 3));
      holes.geo(new THREE.CircleGeometry(0.006, 6).rotateY(Math.PI / 2), '#101113', new THREE.Matrix4().makeTranslation(0.0128, Math.cos(a) * q, Math.sin(a) * q));
    }
    out.p.push(...holes.p);
    out.n.push(...holes.n);
    out.c.push(...holes.c);
    out.t.push(...holes.t);
  }
  return out.build({ uv: false });
}

/** 卡鉗不跟著輪子轉，直接併進車身的深色件 */
export function caliper(out, x, y, f, R, side, color = '#d3121b') {
  const r = R * 0.755 * 0.72;
  const m = new THREE.Matrix4().makeRotationX(0.5).setPosition(x, y, -f);
  const g = bevelBox(0.07, 0.075, 0.16, 0.012);
  g.translate(side * 0.01, 0, r * 0.98);
  out.geo(g, color, m);
}

export function tyreGeometry(R, width, detail = 2) {
  const r = R * 0.755;
  const w = width / 2;
  const s = 0.026;
  const profile = [
    [r - 0.004, -w + 0.012], [r + 0.014, -w - 0.004], [(r + R) / 2, -w - 0.01], [R - s, -w + 0.004], [R - 0.006, -w + s * 0.9],
    [R, -w * 0.4], [R, w * 0.4],
    [R - 0.006, w - s * 0.9], [R - s, w - 0.004], [(r + R) / 2, w + 0.01], [r + 0.014, w + 0.004], [r - 0.004, w - 0.012]
  ];
  // 遠處的輪子只留胎壁與胎面三段
  const line = detail ? profile : [profile[0], profile[3], profile[8], profile[11]];
  const g = lathe(line, [12, 22, 48][detail]);
  return g;
}

/** 四種胎紋：u 沿圓周、v 由內側胎壁到外側胎壁 */
export const tyreTexture = (id) => canvasTexture(`tyre-${id}`, 1024, 256, (g, w, h) => {
  g.fillStyle = '#1b1c1e';
  g.fillRect(0, 0, w, h);
  // 胎面大約在 0.36～0.64 之間；胎壁在兩側
  const a = h * 0.36;
  const b = h * 0.64;
  g.fillStyle = id === 'semi' ? '#202124' : '#232427';
  g.fillRect(0, a, w, b - a);
  g.strokeStyle = '#08080a';
  g.fillStyle = '#08080a';
  const n = id === 'rain' ? 48 : id === 'street' ? 40 : id === 'drift' ? 26 : 18;
  if (id !== 'semi') for (const t of id === 'rain' ? [0.18, 0.4, 0.6, 0.82] : [0.3, 0.7]) g.fillRect(0, a + (b - a) * t - 2.5, w, id === 'rain' ? 7 : 5);
  g.lineWidth = id === 'rain' ? 6 : id === 'semi' ? 5 : 4;
  for (let i = 0; i < n; i++) {
    const x = (i / n) * w;
    const step = w / n;
    g.beginPath();
    if (id === 'semi') {
      g.moveTo(x, a + 6);
      g.quadraticCurveTo(x + step * 0.5, a + (b - a) * 0.3, x + step * 0.62, a + (b - a) * 0.46);
      g.moveTo(x + step * 0.5, b - 6);
      g.quadraticCurveTo(x + step, a + (b - a) * 0.7, x + step * 1.1, a + (b - a) * 0.54);
    } else if (id === 'rain') {
      g.moveTo(x, a - 4);
      g.lineTo(x + step * 0.9, (a + b) / 2);
      g.lineTo(x, b + 4);
    } else {
      g.moveTo(x, a - 3);
      g.lineTo(x + step * 0.55, a + (b - a) * 0.28);
      g.moveTo(x + step * 0.55, a + (b - a) * 0.72);
      g.lineTo(x, b + 3);
      g.moveTo(x + step * 0.3, a + (b - a) * 0.36);
      g.lineTo(x + step * 0.7, a + (b - a) * 0.64);
    }
    g.stroke();
  }
  if (id === 'drift') {
    // 磨耗的胎面
    g.fillStyle = 'rgba(96,94,92,.35)';
    for (let i = 0; i < 160; i++) g.fillRect((i * 397) % w, a + ((i * 53) % (b - a)), 20 + ((i * 31) % 60), 1.5);
  }
  // 外側胎壁的字與色環（v 大的那一側是外側）
  const mark = { street: '#8b8f95', semi: '#ffcf1f', drift: '#ff4a3d', rain: '#3fa2ff' }[id];
  const text = { street: 'STREET  GT', semi: 'SEMI SLICK', drift: 'DRIFT  PRO', rain: 'RAIN  MAX' }[id];
  g.save();
  g.fillStyle = mark;
  g.font = '900 21px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate((i + 0.5) * (w / 4), h * 0.165);
    g.scale(1, -1);
    g.fillText(text, 0, 0, w / 5);
    g.restore();
  }
  if (id !== 'street') {
    g.globalAlpha = 0.9;
    g.fillRect(0, h * 0.235, w, 3);
  }
  g.restore();
});
