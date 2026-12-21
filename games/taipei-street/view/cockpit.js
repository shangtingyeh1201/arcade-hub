import * as THREE from '../../../vendor/three.module.min.js';
import { hood } from './wreck.js';
import { Mesher } from './mesher.js';
import { slabX } from './rides.js';
import { SOFT } from './textures.js';
import { spec } from '../sim/makes.js';

/**
 * 四輪車的駕駛艙：碳纖維平底方向盤、賽車手套、換檔撥片、數位儀表與圓形出風口。
 * 座標以眼睛為原點：x 右、y 上、z 後。配色依車型分級，不使用任何廠徽。
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BLACK = '#111214';
const THEMES = {
  sport: { rim: '#a8571f', accent: '#e8702a', dash: '#4a4d54', seam: '#e07a3c' },
  plush: { rim: '#43403c', accent: '#b9c2cb', dash: '#5c5248', seam: '#a8977c' },
  ev: { rim: '#4a4d52', accent: '#dfe5ea', dash: '#6a6e74', seam: '#9aa1a8' },
  plain: { rim: '#3a3d43', accent: '#8e969f', dash: '#55585e', seam: '#7a7f87' }
};
const RIM = 0.185;
const HUB = V(0, -0.345, -0.52);
const TILT = -0.35;

const themeOf = (k) => THEMES[k.body === 'sport' ? 'sport' : k.body === 'ev' ? 'ev' : k.plush ? 'plush' : 'plain'];

/** 碳纖維紋：深淺交錯的小方格，面朝駕駛 */
function carbon(m, x0, y0, x1, y1, z, cell = 0.011) {
  const nx = Math.max(1, Math.round((x1 - x0) / cell));
  const ny = Math.max(1, Math.round((y1 - y0) / cell));
  const at = (i, j) => [x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny, z];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) m.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), (i + j) % 4 < 2 ? '#33363b' : '#5b6067');
}

/** 平底方向盤上角度 a 的位置（0 在右側，逆時針） */
function rimAt(a) {
  const y = Math.sin(a) * RIM;
  const cut = -RIM * 0.8;
  return V(Math.cos(a) * RIM, y > cut ? y : cut - (cut - y) * 0.12, 0);
}
class Arc extends THREE.Curve {
  constructor(a, b) {
    super();
    Object.assign(this, { a, b });
  }

  getPoint(t) { return rimAt(this.a + (this.b - this.a) * t); }
}

function steering(t) {
  const m = new Mesher();
  const D = Math.PI / 180;
  const arc = (a, b, r, color) => m.add(new THREE.TubeGeometry(new Arc(a * D, b * D), Math.max(6, Math.round((b - a) / 4)), r, 10), color, null, 0.8);
  // 上下是碳纖維，左右握把包皮革，12 點鐘有色標
  arc(48, 86, 0.0165, '#4b4f56');
  arc(94, 132, 0.0165, '#4b4f56');
  arc(86, 94, 0.0172, t.accent);
  arc(-52, 48, 0.0185, t.rim);
  arc(132, 232, 0.0185, t.rim);
  arc(232, 308, 0.0165, '#4b4f56');
  const face = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  for (const s of [1, -1]) {
    // 橫幅：碳纖面板、控制鍵與後方換檔撥片
    m.box(s * 0.118, -0.012, -0.006, 0.1, 0.05, 0.014, BLACK);
    carbon(m, s > 0 ? 0.07 : -0.168, -0.034, s > 0 ? 0.168 : -0.07, 0.01, 0.0016);
    m.box(s * 0.108, 0, 0.004, 0.04, 0.016, 0.006, '#2c2f34');
    for (const k of [-1, 0, 1]) m.box(s * 0.108 + k * 0.012, 0, 0.0075, 0.008, 0.007, 0.002, k ? '#aeb5bc' : t.accent);
    m.add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.008, 12), s > 0 ? '#c8202a' : '#2f7bff', face.clone().setPosition(s * 0.112, -0.024, 0.005));
    m.box(s * 0.143, 0.03, -0.034, 0.026, 0.062, 0.005, '#4a4e54');
    m.box(s * 0.156, 0.03, -0.0335, 0.005, 0.06, 0.007, t.accent);
    m.box(s * 0.034, -0.096, -0.004, 0.02, 0.1, 0.012, '#555960');
  }
  // 中央氣囊蓋：同心圓環，沒有廠徽
  m.add(new THREE.CylinderGeometry(0.066, 0.072, 0.036, 28), '#3d4046', face.clone().setPosition(0, -0.012, 0), 0.8);
  m.add(new THREE.TorusGeometry(0.047, 0.0028, 6, 32), t.accent, new THREE.Matrix4().makeTranslation(0, -0.012, 0.0185));
  m.add(new THREE.CircleGeometry(0.044, 28), '#4c5057', new THREE.Matrix4().makeTranslation(0, -0.012, 0.0186));
  return m.build();
}

/** 握住方向盤的賽車手套；原點在握點，s 為 1 是右手 */
function glove(t, s) {
  const m = new Mesher();
  const dark = '#3f4249';
  const put = (geo, color, x, y, z, rx, ry, rz, scale = V(1, 1, 1)) => m.add(geo, color, new THREE.Matrix4().compose(V(s * x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, s * ry, s * rz)), scale), 0.9);
  put(new THREE.SphereGeometry(0.043, 14, 10), dark, 0.03, -0.01, 0.026, 0.35, 0.5, 0, V(0.78, 1.12, 0.62)); // 手背
  put(new THREE.CapsuleGeometry(0.015, 0.05, 4, 8), dark, -0.012, 0.036, 0.022, 0.2, 0, 0.42); // 拇指
  for (let i = 0; i < 4; i++) { // 四根手指繞過握把
    const y = 0.03 - i * 0.0215;
    put(new THREE.CapsuleGeometry(0.0118, 0.032, 4, 8), i % 2 ? '#4c5058' : dark, 0.013, y, 0.031, 0, 0, 1.4);
    put(new THREE.CapsuleGeometry(0.0108, 0.02, 4, 8), dark, -0.017, y, 0.017, 0.5, 0, 1.05);
    m.box(s * 0.03, y, 0.0425, 0.02, 0.0125, 0.006, t.accent); // 指節護墊
  }
  m.box(s * 0.045, -0.02, 0.05, 0.02, 0.05, 0.005, t.accent, -s * 0.5);
  return m.build();
}

/** 前臂：長度 1、從原點往 +y，之後依手腕與手肘位置伸縮 */
function forearm(t) {
  const m = new Mesher();
  const ring = (r0, r1, y0, y1, color) => m.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 14), color, new THREE.Matrix4().makeTranslation(0, (y0 + y1) / 2, 0), 0.9);
  ring(0.031, 0.035, 0, 0.12, '#3f4249');
  ring(0.0375, 0.0385, 0.1, 0.17, t.accent);
  ring(0.036, 0.046, 0.16, 0.6, '#3d434e');
  ring(0.046, 0.056, 0.6, 1, '#3d434e');
  return m.build();
}

/** 圓形出風口 */
function vent(m, x, y, z, r, t) {
  const face = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  m.add(new THREE.CylinderGeometry(r + 0.008, r + 0.012, 0.05, 24), '#33363b', face.clone().setPosition(x, y, z - 0.02), 0.8);
  m.add(new THREE.CircleGeometry(r, 24), '#08090a', new THREE.Matrix4().makeTranslation(x, y, z + 0.006));
  m.add(new THREE.TorusGeometry(r, 0.006, 8, 28), t.accent, new THREE.Matrix4().makeTranslation(x, y, z + 0.007), 0.8);
  for (let i = -2; i <= 2; i++) {
    const h = i * r * 0.34;
    m.box(x, y + h, z + 0.008, Math.sqrt(r * r - h * h) * 1.86, 0.004, 0.006, '#565b62');
  }
  m.add(new THREE.CylinderGeometry(r * 0.24, r * 0.24, 0.012, 14), '#3a3d42', face.clone().setPosition(x, y, z + 0.01));
}

/** 儀表畫面：轉速弧、檔位、時速與換檔燈 */
class Cluster {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 256;
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.generateMipmaps = false;
    this.map.minFilter = THREE.LinearFilter;
    this.mat = new THREE.MeshBasicMaterial({ map: this.map, toneMapped: false, fog: false });
    this.key = '';
  }

  draw(car, accent) {
    if ((this.skip = !this.skip) === false) return; // 隔一格更新，肉眼看不出差別
    const k = spec(car);
    const ev = !k.gears;
    const rpm = Math.min(1, car.rpm || 0);
    const v = Math.round(Math.abs(car.v) * 3.6);
    const gear = car.v < -0.3 ? 'R' : ev ? 'D' : Math.abs(car.v) < 0.3 && !car.gas ? 'N' : String(car.gear || 1);
    const low = car.hp < 40 || car.flat;
    const key = `${Math.round(rpm * 60)}|${v}|${gear}|${low}`;
    if (key === this.key) return;
    this.key = key;
    const g = this.canvas.getContext('2d', SOFT);
    const font = (w, s) => { g.font = `${w} ${s}px system-ui,"Microsoft JhengHei",sans-serif`; };
    g.fillStyle = '#07090c';
    g.fillRect(0, 0, 512, 256);
    const cx = 256;
    const cy = 148;
    const R = 112;
    const a0 = Math.PI * 0.86;
    const span = Math.PI * 1.28;
    const arc = (from, to, color) => {
      g.strokeStyle = color;
      g.lineWidth = 18;
      g.beginPath();
      g.arc(cx, cy, R, a0 + span * from, a0 + span * to);
      g.stroke();
    };
    arc(0, 1, '#1d232b');
    if (!ev) arc(0.86, 1, '#6b1712');
    arc(0, Math.max(0.002, rpm), rpm > 0.86 && !ev ? '#ff3b26' : accent);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#8f9aa6';
    font(700, 17);
    const n = ev ? 0 : k.vmax > 60 ? 8 : 7;
    for (let i = 0; i <= n && n; i++) {
      const a = a0 + (span * i) / n;
      g.fillText(String(i), cx + Math.cos(a) * (R - 25), cy + Math.sin(a) * (R - 25));
    }
    g.fillStyle = rpm > 0.9 && !ev ? '#ff5a43' : '#ffffff';
    font(900, 92);
    g.fillText(gear, cx, cy - 6);
    g.fillStyle = '#ffffff';
    font(800, 58);
    g.textAlign = 'right';
    g.fillText(String(v), 126, 104);
    g.textAlign = 'left';
    g.fillStyle = '#8f9aa6';
    font(700, 20);
    g.fillText('km/h', 78, 146);
    g.fillText(ev ? '電量' : '油量', 392, 88);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i < 5 ? '#58d08c' : '#2a3038';
      g.fillRect(392 + i * 13, 106, 9, 20);
    }
    if (low) {
      g.fillStyle = '#ff5a43';
      g.fillText(car.flat ? '爆胎' : '車損', 392, 148);
    }
    for (let i = 0; i < 10 && !ev; i++) { // 換檔燈：接近紅線時由左到右亮起
      g.fillStyle = rpm <= 0.62 + i * 0.034 ? '#151a20' : i < 5 ? '#37d67a' : i < 8 ? '#ffc21a' : '#ff3b26';
      g.fillRect(118 + i * 28, 14, 22, 12);
    }
    this.map.needsUpdate = true;
  }

  dispose() {
    this.map.dispose();
    this.mat.dispose();
  }
}

/** 儀表台、中控、A 柱與鏡子外殼 */
function interior(car, k, t) {
  const m = new Mesher();
  const wide = k.body === 'ev'; // 電動車：極簡大螢幕
  slabX(m, [[0.62, -0.72], [0.6, -0.44], ['q', 0.62, -0.335, 0.78, -0.315], [1.1, -0.34], [1.14, -0.72]], 2.0, 0.03, t.dash, 0.38);
  m.box(0.38, -0.326, -0.655, 1.96, 0.004, 0.004, t.seam);
  carbon(m, wide ? -0.52 : 0.2, -0.415, 1.3, -0.365, -0.562, 0.014);
  m.box(0.75, -0.421, -0.562, 1.1, 0.005, 0.006, t.accent);
  // 儀表罩
  slabX(m, [[0.62, -0.385], [0.6, -0.232], ['q', 0.64, -0.182, 0.76, -0.197], [0.86, -0.32]], 0.4, 0.02, '#3a3c42');
  m.box(0, -0.283, -0.584, 0.355, 0.19, 0.01, '#0a0b0d');
  if (!wide) for (const x of [0.36, 0.52]) vent(m, x, -0.32, -0.58, 0.052, t);
  vent(m, 1.2, -0.34, -0.58, 0.05, t);
  vent(m, -0.36, -0.33, -0.58, 0.046, t);
  // 中控螢幕
  const [sw, sh, sy, sz] = wide ? [0.4, 0.23, -0.35, -0.55] : [0.24, 0.12, -0.485, -0.55];
  m.box(0.44, sy, sz, sw, sh, 0.016, '#0a0b0d');
  m.box(0.44, sy, sz + 0.009, sw - 0.016, sh - 0.016, 0.002, '#16283a');
  m.box(0.4, sy - 0.01, sz + 0.0105, sw * 0.5, 0.006, 0.001, '#38d08a');
  m.box(0.45, sy, sz + 0.0105, 0.006, sh * 0.7, 0.001, '#4c6f92');
  m.box(0.44 - sw * 0.3, sy + sh * 0.18, sz + 0.0105, sw * 0.24, 0.004, 0.001, '#4c6f92');
  // 中央鞍座與排檔
  m.box(0.4, -0.72, -0.3, 0.26, 0.2, 0.62, '#44464c');
  m.box(0.4, -0.618, -0.34, 0.2, 0.006, 0.4, '#2b2e33');
  if (!wide) {
    for (let i = 0; i < 5; i++) m.box(0.36 + i * 0.04, -0.565, -0.543, 0.026, 0.014, 0.012, i === 2 ? '#c8202a' : '#3a3d43');
    m.add(new THREE.CylinderGeometry(0.036, 0.05, 0.05, 18), '#232529', new THREE.Matrix4().makeTranslation(0.4, -0.595, -0.36), 0.8);
    m.add(new THREE.CylinderGeometry(0.008, 0.01, 0.1, 10), '#9aa0a6', new THREE.Matrix4().makeTranslation(0.4, -0.54, -0.36));
    m.add(new THREE.SphereGeometry(0.027, 16, 12), t.rim, new THREE.Matrix4().makeTranslation(0.4, -0.48, -0.36), 0.8);
    m.add(new THREE.TorusGeometry(0.019, 0.003, 6, 20), t.accent, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0.4, -0.459, -0.36));
  }
  // A 柱、車頂前緣、遮陽板與車門
  for (const [x0, x1] of [[-0.6, -0.48], [1.36, 1.24]]) {
    const a = V(x0, -0.36, -1.0);
    const b = V(x1, 0.43, -0.42);
    const d = b.clone().sub(a);
    m.add(new THREE.CylinderGeometry(0.034, 0.05, d.length(), 10), '#4a4d53', new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 0.75)), 0.8);
  }
  m.box(0.38, 0.43, -0.18, 1.86, 0.06, 0.56, '#5a5d63');
  for (const x of [0, 0.76]) m.box(x, 0.392, -0.33, 0.46, 0.016, 0.16, '#6a6d73');
  m.box(-0.63, -0.5, -0.3, 0.1, 0.36, 1.4, '#44474d');
  m.box(-0.575, -0.36, -0.4, 0.01, 0.03, 0.9, t.seam);
  // 車內後照鏡與左側後照鏡的外殼
  m.box(0.36, 0.292, -0.62, 0.292, 0.086, 0.022, BLACK);
  m.box(0.36, 0.36, -0.64, 0.02, 0.08, 0.02, BLACK);
  m.box(-0.82, -0.27, -0.86, 0.27, 0.17, 0.05, car.color);
  return m.build();
}

/** 回傳 { group, spin, wheel, hands, cluster, hood, accent } */
export function racer(car, mats) {
  const k = spec(car);
  const t = themeOf(k);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(interior(car, k, t), mats.cabin));

  // 鏡面左右相反；兩面鏡子共用同一張後方畫面
  const mirror = (w, h, x, y, z, u0, u1) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const { uv } = geo.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, u1 - uv.getX(i) * (u1 - u0));
    const mesh = new THREE.Mesh(geo, mats.mirror);
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  mirror(0.276, 0.072, 0.36, 0.292, -0.608, 0, 1);
  mirror(0.245, 0.145, -0.82, -0.27, -0.834, 0.42, 0.92);

  const cluster = new Cluster();
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.165), cluster.mat);
  dial.position.set(0, -0.272, -0.577);
  group.add(dial);

  const wheel = new THREE.Group();
  wheel.position.copy(HUB);
  wheel.rotation.x = TILT;
  const spin = new THREE.Mesh(steering(t), mats.cabin);
  wheel.add(spin);
  const hands = [1, -1].map((s) => {
    const hand = new THREE.Mesh(glove(t, s), mats.cabin);
    const arm = new THREE.Mesh(forearm(t), mats.cabin);
    wheel.add(hand);
    group.add(arm);
    return { s, hand, arm };
  });
  group.add(wheel);
  let bonnet = null;
  if (k.body !== 'van') group.add((bonnet = new THREE.Mesh(hood(car.color, 0), mats.plain)));
  group.traverse((o) => { o.frustumCulled = false; });
  return { group, spin, wheel, hands, cluster, kind: car.kind, hood: bonnet, accent: t.accent };
}

const A = V(0, 0, 0);
const B = V(0, 0, 0);
const UP = V(0, 1, 0);
const AXIS = V(0, 0, 1);
/** 方向盤轉動時手跟著轉，角度太大就停在原處讓方向盤滑過去；前臂從手腕連到手肘 */
export function steerHands(cab, turn) {
  cab.spin.rotation.z = turn;
  const a = Math.max(-1.15, Math.min(1.15, turn));
  cab.wheel.updateMatrix();
  for (const { s, hand, arm } of cab.hands) {
    hand.position.copy(rimAt((s > 0 ? 0.12 : Math.PI - 0.12) + a));
    hand.rotation.z = a * 0.85;
    A.set(s * 0.052, -0.05, 0.05).applyAxisAngle(AXIS, hand.rotation.z).add(hand.position).applyMatrix4(cab.wheel.matrix);
    B.set(s * 0.33, -0.66, -0.05).sub(A);
    arm.position.copy(A);
    arm.scale.set(1, B.length(), 1);
    arm.quaternion.setFromUnitVectors(UP, B.normalize());
  }
}
