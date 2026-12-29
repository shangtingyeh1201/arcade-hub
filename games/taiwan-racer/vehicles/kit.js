import * as THREE from '../../../vendor/three.module.min.js';
import { bevelBox } from './mesh.js';

/** 空力套件與外掛件：前下擾流、側裙、後照鏡、尾翼、擴散器、車牌。座標 z = -f。 */
const M = new THREE.Matrix4();
const at = (x, y, f, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, -f);

/** 俯視輪廓往上擠出的薄板；pts 是 [x, f] 的右半邊，由前中央到後中央 */
function slab(pts, y, h, bevel = 0.006) {
  const s = new THREE.Shape();
  pts.forEach(([x, f], i) => (i ? s.lineTo(x, f) : s.moveTo(x, f)));
  [...pts].reverse().forEach(([x, f]) => { if (x > 1e-4) s.lineTo(-x, f); });
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 });
  // 形狀在 xy 平面：y 就是 f，擠出方向變成車子的上方
  g.applyMatrix4(M.makeRotationX(-Math.PI / 2));
  g.translate(0, y + bevel, 0);
  return g;
}

/** 翼型截面沿 x 方向擠出 */
function wing(span, chord, thick, camber = 0.12, twist = 0) {
  const s = new THREE.Shape();
  const n = 12;
  const top = [];
  const low = [];
  for (let i = 0; i <= n; i++) {
    const t = (1 - Math.cos((i / n) * Math.PI)) / 2;
    const body = thick * 5 * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4);
    const bend = -camber * chord * 4 * t * (1 - t) * 0.35;
    top.push([t * chord, bend + body * chord]);
    low.push([t * chord, bend - body * chord * 0.6]);
  }
  [...top, ...low.reverse()].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: span, bevelEnabled: false, steps: 1 });
  g.translate(-chord / 2, 0, -span / 2);
  g.rotateZ(twist);
  g.rotateY(-Math.PI / 2); // 弦向變成車子的前後
  return g;
}

/** 側面輪廓的薄板（x 方向是厚度）；pts 是 [f, y] */
function plate(pts, thick) {
  const s = new THREE.Shape();
  pts.forEach(([f, y], i) => (i ? s.lineTo(f, y) : s.moveTo(f, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

export function addKit(out, car, shape, detail) {
  const F = shape.body[0][0];
  const [b1, b2] = [shape.body[2], shape.body[3]];
  const low = b2[1];
  const { paint, trim, carbon, tail } = out;

  // ---------- 前下擾流 ----------
  const bowed = (x, f) => f - shape.bow[0] * (x / 0.95) ** 2;
  const lip = [0, 0.25, 0.45, 0.62, 0.76, 0.86].map((x) => [x, bowed(x, F + (car.id === 'gt' ? -0.03 : 0.015)) - (x > 0.8 ? 0.05 : 0)]);
  carbon.geo(slab([...lip, [b1[2] + 0.1, F - 0.6], [0.6, F - 0.72], [0, F - 0.72]], low - 0.022, 0.02), '#ffffff');
  if (detail > 0 && car.id !== 'gt') {
    // 側邊立片
    for (const s of [1, -1]) carbon.geo(bevelBox(0.012, 0.13, 0.3, 0.003), '#ffffff', at(s * (b1[2] + 0.1), low + 0.05, F - 0.5, 0, s * 0.18));
  }

  // ---------- 側裙 ----------
  const len = car.base - car.wheel * 2 - 0.16;
  carbon.geo(slab([[0, len / 2], [b2[2] + 0.075, len / 2 - 0.02], [b2[2] + 0.1, -len / 2 + 0.06], [0, -len / 2 + 0.02]], low - 0.03, 0.03), '#ffffff', at(0, 0, 0.03));

  // ---------- 後照鏡 ----------
  if (car.id !== 'proto') {
    const [, , , ex] = shape.cabin[1];
    const mf = shape.cabin[1][0] - 0.08;
    const my = shape.cabin[1][4] + 0.005;
    const shell = new THREE.SphereGeometry(1, detail > 1 ? 18 : 8, detail > 1 ? 12 : 6);
    shell.scale(0.105, 0.062, 0.075);
    paint.geo(shell, '#ffffff', at(ex + 0.3, my, mf, 0, -0.12), true);
    trim.geo(new THREE.CircleGeometry(0.056, 14).scale(1.55, 0.86, 1), '#7d8a97', at(ex + 0.3, my, mf - 0.062), true);
    carbon.geo(bevelBox(0.2, 0.014, 0.05, 0.004), '#ffffff', at(ex + 0.16, my - 0.05, mf + 0.01, 0, 0, 0.12), true);
  } else {
    for (const s of [1, -1]) {
      paint.geo(bevelBox(0.13, 0.08, 0.09, 0.02), '#ffffff', at(s * 0.72, 0.93, 1.2));
      carbon.geo(bevelBox(0.012, 0.16, 0.05, 0.003), '#ffffff', at(s * 0.76, 0.84, 1.2, 0, 0, s * 0.2));
    }
  }

  // ---------- 後擴散器 ----------
  const B = shape.body.at(-1)[0];
  const rearLow = shape.body.at(-4)[1];
  trim.quad([-0.62, low - 0.01, B + 0.75], [0.62, low - 0.01, B + 0.75], [0.7, rearLow + 0.07, B + 0.03], [-0.7, rearLow + 0.07, B + 0.03], '#0a0b0c', true);
  const fins = detail > 0 ? [0.12, 0.31, 0.5] : [0.31];
  for (const x of fins) {
    for (const s of [1, -1]) {
      carbon.geo(plate([[B + 0.6, low + 0.0], [B + 0.02, rearLow - 0.1], [B - 0.0, rearLow + 0.02], [B + 0.1, rearLow + 0.05], [B + 0.6, low + 0.04]], 0.011), '#ffffff', at(s * x, 0, 0));
    }
  }

  // ---------- 車牌與倒車燈 ----------
  if (shape.plate) {
    const [py, pf] = shape.plate;
    trim.box(0, py, pf - 0.004, 0.36, 0.15, 0.014, '#16181b', { bevel: 0.004 });
    trim.box(0, py, pf - 0.012, 0.335, 0.125, 0.008, '#eef0f2', { bevel: 0.002 });
    if (detail > 0) {
      // 車牌上的字：幾個小方塊就看得出是車牌
      const cols = [-0.13, -0.095, -0.06, 0.0, 0.04, 0.08, 0.12];
      for (const [i, x] of cols.entries()) trim.box(x, py - 0.004, pf - 0.0175, 0.022, i % 3 === 1 ? 0.06 : 0.066, 0.002, '#1c2b22', { bevel: 0 });
    }
  }
  if (detail > 0) {
    tail.geo(bevelBox(0.16, 0.022, 0.012, 0.003), '#ffffff', at(0, rearLow + 0.05, B - 0.012));
  }

  WINGS[shape.wing](out, car, shape, detail, B);
}

const WINGS = {
  /** 小鴨尾：車尾蓋上翹的一片 */
  duck({ paint, carbon, tail }, car, shape, detail, B) {
    paint.geo(wing(1.3, 0.26, 0.09, -0.12, 0.2), '#ffffff', at(0, 0.945, B + 0.17));
    carbon.geo(wing(1.34, 0.055, 0.1, 0, 0.45), '#ffffff', at(0, 0.982, B + 0.05));
    if (detail > 0) tail.geo(bevelBox(0.3, 0.012, 0.01, 0.002), '#ffffff', at(0, 0.965, B + 0.022));
  },
  /** 主動式尾翼：低矮、兩根短柱 */
  blade({ paint, carbon, trim }, car, shape, detail, B) {
    paint.geo(wing(1.66, 0.3, 0.05, 0.16, 0.12), '#ffffff', at(0, 1.03, B + 0.16));
    for (const s of [1, -1]) {
      trim.geo(plate([[B + 0.3, 0.84], [B + 0.12, 0.84], [B + 0.08, 1.02], [B + 0.24, 1.03]], 0.022), '#101114', at(s * 0.52, 0, 0));
      carbon.geo(plate([[B + 0.32, 0.99], [B - 0.01, 1.0], [B - 0.02, 1.09], [B + 0.3, 1.06]], 0.012), '#ffffff', at(s * 0.83, 0, 0));
    }
    // 引擎蓋上的進氣脊
    if (detail > 0) for (const s of [1, -1]) carbon.geo(plate([[-0.6, 0.98], [-1.7, 0.84], [-1.75, 0.87], [-0.62, 1.04]], 0.012), '#ffffff', at(s * 0.46, 0, 0, 0, s * -0.1));
  },
  /** 大型 GT 尾翼：鵝頸支架、端板 */
  gt({ carbon, trim, paint }, car, shape, detail, B) {
    carbon.geo(wing(1.72, 0.32, 0.055, 0.22, 0.16), '#ffffff', at(0, 1.3, B + 0.12));
    if (detail > 0) carbon.geo(wing(1.72, 0.06, 0.07, 0, 0.6), '#ffffff', at(0, 1.35, B - 0.035));
    for (const s of [1, -1]) {
      trim.geo(plate([[B + 0.42, 0.88], [B + 0.3, 0.88], [B + 0.16, 1.2], [B + 0.08, 1.33], [B + 0.14, 1.37], [B + 0.24, 1.26]], 0.016), '#1a1c20', at(s * 0.42, 0, 0));
      carbon.geo(plate([[B + 0.32, 1.2], [B - 0.06, 1.18], [B - 0.08, 1.42], [B + 0.3, 1.36]], 0.01), '#ffffff', at(s * 0.865, 0, 0));
    }
    paint.geo(wing(1.4, 0.12, 0.08, -0.1, 0.3), '#ffffff', at(0, 0.945, B + 0.09));
  },
  /** 原型車：全寬雙層尾翼、鯊魚鰭、車頂進氣口 */
  lm({ carbon, trim, paint, tail }, car, shape, detail, B) {
    carbon.geo(wing(1.84, 0.3, 0.05, 0.22, 0.2), '#ffffff', at(0, 0.99, B + 0.1));
    carbon.geo(wing(1.84, 0.13, 0.05, 0.2, 0.62), '#ffffff', at(0, 1.06, B - 0.08));
    for (const s of [1, -1]) {
      paint.geo(plate([[B + 0.42, 0.6], [B - 0.1, 0.56], [B - 0.17, 1.12], [B + 0.16, 1.12]], 0.014), '#ffffff', at(s * 0.925, 0, 0));
      trim.geo(plate([[B + 0.3, 0.62], [B + 0.14, 0.62], [B + 0.06, 1.0], [B + 0.18, 1.0]], 0.014), '#17191d', at(s * 0.3, 0, 0));
    }
    paint.geo(plate([[-0.5, 0.98], [-0.62, 1.1], [-2.1, 1.02], [-2.12, 0.6], [-1.5, 0.78]], 0.016), '#ffffff');
    trim.geo(bevelBox(0.2, 0.085, 0.34, 0.03, 0.7), '#0a0b0d', at(0, 1.085, -0.16));
    if (detail > 0) {
      trim.geo(bevelBox(0.15, 0.05, 0.02, 0.01), '#000000', at(0, 1.09, 0.015));
      tail.geo(bevelBox(0.05, 0.2, 0.012, 0.003), '#ffffff', at(0, 0.62, B - 0.014));
      for (const s of [1, -1]) for (const y of [0.42, 0.52]) carbon.geo(wing(0.14, 0.2, 0.05, 0.2, 0.35), '#ffffff', at(s * 0.985, y - 0.06, F0 - 0.4));
    }
  }
};
const F0 = 2.35;
