import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket } from '../vehicles/mesh.js';
import { carOf } from '../vehicles/specs.js';
import { SHAPES } from '../vehicles/shapes.js';
import { shellParts } from '../vehicles/view.js';
import { clamp } from '../config.js';

/**
 * 駕駛艙與引擎蓋。獨立的一個場景，畫在賽道之上（先清除深度），所以怎麼轉都不會穿模。
 * 座標以駕駛眼睛為原點：x 右、y 上、z 後。
 */
const LOOKS = {
  gt: { skin: '#23211f', seam: '#c8202a', wheel: '#17181a', accent: '#e0343c', glow: '#ff5a4a' },
  hyper: { skin: '#26221d', seam: '#ff9a1f', wheel: '#141517', accent: '#ffab2e', glow: '#ffb347' },
  jdm: { skin: '#1d2024', seam: '#3aa0ff', wheel: '#15171a', accent: '#d8242c', glow: '#4ac3ff' },
  proto: { skin: '#17191c', seam: '#5dff9d', wheel: '#101113', accent: '#2f7bff', glow: '#5dffb0' }
};
const RIM = 0.178;
const HUB = [0, -0.325, -0.475];
const TILT = -0.36;

/** 平底方向盤的外框 */
class Rim extends THREE.Curve {
  constructor() { // THREE.Curve 是抽象類別，需要自己的建構子
    super();
  }

  getPoint(t) {
    const a = t * Math.PI * 2;
    const y = Math.sin(a) * RIM;
    const cut = -RIM * 0.78;
    return new THREE.Vector3(Math.cos(a) * RIM * 1.03, y > cut ? y : cut - (cut - y) * 0.14, 0);
  }
}

function wheelGeometry(look) {
  const b = new Bucket();
  b.geo(new THREE.TubeGeometry(new Rim(), 72, 0.0168, 12, true), look.wheel);
  // 握把加粗與縫線
  for (const s of [1, -1]) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 1.15;
      b.geo(new THREE.CapsuleGeometry(0.0195, 0.03, 4, 10), '#1f2023', new THREE.Matrix4().makeRotationZ(s * a).setPosition(s * Math.cos(a) * RIM * 1.03, Math.sin(a) * RIM, 0));
    }
    b.box(s * 0.1, -0.006, 0.004, 0.14, 0.042, 0.014, '#2a2c30', { bevel: 0.005 });
    b.box(s * 0.104, 0.002, -0.004, 0.05, 0.02, 0.006, '#0d0e10');
    for (const k of [-1, 1]) b.box(s * (0.104 + k * 0.013), 0.002, -0.008, 0.013, 0.012, 0.004, k > 0 ? look.accent : '#c9ced4');
    b.box(s * 0.128, 0.03, 0.036, 0.03, 0.078, 0.006, '#6b7178', { bevel: 0.002 }); // 換檔撥片
    b.box(s * 0.03, -0.098, 0.003, 0.018, 0.09, 0.012, '#4a4e54');
  }
  b.geo(new THREE.CylinderGeometry(0.05, 0.057, 0.032, 32).rotateX(Math.PI / 2), '#1a1b1e');
  b.geo(new THREE.TorusGeometry(0.041, 0.0026, 8, 40), look.accent, new THREE.Matrix4().makeTranslation(0, 0, 0.017));
  b.geo(new THREE.TorusGeometry(RIM * 0.99, 0.0172, 10, 6, 0.16), look.accent, new THREE.Matrix4().makeRotationZ(Math.PI / 2 - 0.08));
  return b.build({ uv: false });
}

/** 賽車手套與袖子，跟著方向盤轉 */
function handGeometry(look) {
  const b = new Bucket();
  for (const s of [1, -1]) {
    const x = s * RIM * 1.03;
    const put = (geo, color, dx, dy, dz, rx, ry, rz, sc = [1, 1, 1]) => b.geo(geo, color, new THREE.Matrix4().compose(new THREE.Vector3(x + s * dx, dy, dz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, s * ry, s * rz)), new THREE.Vector3(...sc)));
    put(new THREE.SphereGeometry(0.04, 16, 12), '#2b2d32', 0.024, 0.012, 0.03, 0.3, 0.5, 0, [0.8, 1.15, 0.62]);
    put(new THREE.CapsuleGeometry(0.0135, 0.045, 4, 10), '#33363c', -0.012, 0.052, 0.018, 0.2, 0, 0.5);
    for (let i = 0; i < 4; i++) {
      put(new THREE.CapsuleGeometry(0.0108, 0.03, 4, 8), i % 2 ? '#3b3e45' : '#33363c', 0.008, 0.045 - i * 0.0205, 0.03, 0, 0, 1.42);
      put(new THREE.CapsuleGeometry(0.0098, 0.018, 4, 8), '#2b2d32', -0.018, 0.045 - i * 0.0205, 0.012, 0.5, 0, 1.05);
    }
    put(new THREE.BoxGeometry(0.03, 0.05, 0.006), look.accent, 0.036, 0.01, 0.052, 0.2, 0.6, 0);
    // 前臂往下、往後延伸
    put(new THREE.CylinderGeometry(0.031, 0.046, 0.3, 14), '#24262b', 0.055, -0.135, 0.12, -0.75, 0, 0.34);
    put(new THREE.CylinderGeometry(0.034, 0.035, 0.035, 14), look.accent, 0.032, -0.052, 0.045, -0.75, 0, 0.34);
  }
  return b.build({ uv: false });
}

/** 儀表台、A 柱、門板、後照鏡。w 是車內半寬，side 是車身中線相對眼睛的位置 */
function cabinGeometry(car, look, mid) {
  const b = new Bucket();
  const proto = car.id === 'proto';
  const low = car.hgt < 1.2;
  const w = proto ? 0.56 : 0.76;
  const top = low ? 0.145 : 0.2; // 眼睛到車頂
  const [L, R] = [mid - w, mid + w];
  // 儀表台上緣：微微隆起的曲面
  const rows = [[-0.262, -0.6], [-0.222, -0.635], [-0.208, -0.72], [-0.212, -0.86], [-0.235, -1.08]];
  const n = 22;
  const at = (i, r) => {
    const t = i / n;
    const x = L - 0.05 + (R - L + 0.1) * t;
    const bulge = 0.03 * Math.exp(-(((x - 0) / 0.2) ** 2)) * (r < 3 ? 1 : 0.4);
    return [x, rows[r][0] + bulge - 0.05 * (2 * t - 1) ** 4, -rows[r][1]];
  };
  const open = (i) => Math.abs(L - 0.05 + (R - L + 0.1) * ((i + 0.5) / n)) < 0.18; // 儀表的開口
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) if (r > 1 || !open(i)) b.quad(at(i, r), at(i + 1, r), at(i + 1, r + 1), at(i, r + 1), look.skin, true);
  // 儀表台正面
  for (let i = 0; i < n; i++) {
    if (open(i)) continue;
    const a = at(i, 0);
    const c = at(i + 1, 0);
    b.quad([a[0], a[1] - 0.3, a[2] - 0.05], [c[0], c[1] - 0.3, c[2] - 0.05], c, a, '#1a1a1c', true);
    b.quad([a[0], a[1] - 0.004, a[2] - 0.004], [c[0], c[1] - 0.004, c[2] - 0.004], [c[0], c[1] + 0.004, c[2] - 0.003], [a[0], a[1] + 0.004, a[2] - 0.003], look.seam, true);
  }
  // 儀表遮光罩
  b.box(0, -0.158, 0.61, 0.37, 0.016, 0.15, '#141416', { bevel: 0.007 });
  for (const s of [1, -1]) b.box(s * 0.178, -0.265, 0.62, 0.016, 0.22, 0.13, '#141416', { bevel: 0.006 });
  b.box(0, -0.275, 0.655, 0.35, 0.25, 0.02, '#08090a');
  b.box(0, -0.375, 0.625, 0.36, 0.02, 0.07, '#1a1a1c', { bevel: 0.004 });
  b.box(0, -0.5, 0.63, 0.4, 0.24, 0.05, '#131315'); // 儀表下方封住，不會看穿到車外
  // 出風口
  for (const x of [L + 0.12, mid - 0.09, mid + 0.09, R - 0.12]) {
    if (Math.abs(x) < 0.22) continue;
    b.geo(new THREE.TorusGeometry(0.036, 0.006, 8, 26), look.accent, new THREE.Matrix4().makeTranslation(x, -0.33, -0.575));
    b.geo(new THREE.CircleGeometry(0.034, 24), '#08090a', new THREE.Matrix4().makeTranslation(x, -0.33, -0.574));
    for (let k = -1; k <= 1; k++) b.box(x, -0.33 + k * 0.016, 0.57, 0.056, 0.004, 0.006, '#50555b');
  }
  // 中控台與開關
  b.box(mid, -0.47, 0.34, proto ? 0.12 : 0.24, 0.16, 0.6, '#17181a', { bevel: 0.02 });
  for (let i = 0; i < 6; i++) b.box(mid + (i - 2.5) * 0.034, -0.382, 0.46, 0.022, 0.012, 0.03, i === 0 ? '#c8202a' : '#8d949c', { bevel: 0.003 });
  // 擋風玻璃框：A 柱往後上方斜
  const base = 0.98;
  const pillar = (x0, x1, wide) => {
    const p = [x0, -0.17, base];
    const q = [x1, top + 0.02, 0.2];
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(...u);
    const dir = new THREE.Vector3(u[0], u[1], -u[2]).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const g = new THREE.BoxGeometry(wide, len, 0.05, 1, 1, 1);
    b.geo(g, '#1d1d1f', new THREE.Matrix4().compose(new THREE.Vector3((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, -(p[2] + q[2]) / 2), quat, new THREE.Vector3(1, 1, 1)));
  };
  pillar(L - 0.06, L + 0.06, 0.05);
  pillar(R + 0.06, R - 0.06, 0.05);
  b.box(mid, top + 0.045, 0.16, (R - L) + 0.1, 0.07, 0.16, '#1b1b1d', { bevel: 0.02 });
  b.box(mid, top + 0.09, -0.3, (R - L) + 0.2, 0.05, 0.9, '#232326', { bevel: 0.01 });
  // 門板與車窗下緣
  for (const [x, s] of [[L - 0.04, -1], [R + 0.04, 1]]) {
    b.box(x, -0.36, 0.1, 0.06, 0.42, 1.7, '#1d1d1f', { bevel: 0.015 });
    b.box(x - s * 0.02, -0.17, 0.1, 0.03, 0.02, 1.6, look.seam, { bevel: 0.004 });
  }
  // 後照鏡
  b.box(mid, top - 0.026, 0.42, 0.19, 0.05, 0.022, '#0d0d0f', { bevel: 0.01 });
  b.box(mid, top + 0.01, 0.41, 0.02, 0.04, 0.02, '#0d0d0f');
  if (proto || car.id === 'jdm') {
    // 防滾籠
    const tube = (a, c, r = 0.017) => {
      const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], -(c[2] - a[2]));
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
      b.geo(new THREE.CylinderGeometry(r, r, d.length(), 10), look.accent, new THREE.Matrix4().compose(new THREE.Vector3((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, -(a[2] + c[2]) / 2), quat, new THREE.Vector3(1, 1, 1)));
    };
    for (const x of [L + 0.02, R - 0.02]) {
      tube([x - Math.sign(mid - x) * 0.01, -0.2, 0.93], [x + Math.sign(mid - x) * 0.06, top, 0.16]);
      tube([x + Math.sign(mid - x) * 0.06, top, 0.16], [x + Math.sign(mid - x) * 0.06, top, -0.6]);
    }
    tube([L + 0.08, top, 0.16], [R - 0.08, top, 0.16]);
  }
  return b.build({ uv: false });
}

/** 儀表畫面 */
class Dash {
  constructor(look, redline) {
    this.look = look;
    this.redline = redline;
    this.c = document.createElement('canvas');
    this.c.width = 512;
    this.c.height = 224;
    this.g = this.c.getContext('2d', { willReadFrequently: true });
    this.map = new THREE.CanvasTexture(this.c);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.generateMipmaps = false;
    this.map.minFilter = THREE.LinearFilter;
    this.key = '';
  }

  draw({ kmh, gear, rpm, nitro, boost, place, count }) {
    const r = clamp(rpm / this.redline, 0, 1);
    const key = `${kmh}|${gear}|${Math.round(r * 60)}|${Math.round(nitro * 40)}|${boost}|${place}`;
    if (key === this.key) return;
    this.key = key;
    const { g, look } = this;
    const [w, h] = [512, 224];
    g.fillStyle = '#05070a';
    g.fillRect(0, 0, w, h);
    // 上方轉速條
    const n = 30;
    for (let i = 0; i < n; i++) {
      const on = i / n < r;
      const hot = i / n > 0.84;
      g.fillStyle = on ? (hot ? '#ff3b30' : i / n > 0.62 ? '#ffd23f' : look.glow) : '#1b2026';
      const top = 22 - Math.sin((i / n) * Math.PI) * 9;
      g.fillRect(18 + i * 16, top, 12, 42);
    }
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = r > 0.93 ? '#ff3b30' : '#ffffff';
    g.font = '900 126px "Segoe UI", Arial, sans-serif';
    g.fillText(gear, 256, 184);
    g.font = '800 74px "Segoe UI", Arial, sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText(kmh, 110, 164);
    g.font = '700 22px Arial, sans-serif';
    g.fillStyle = '#8b97a5';
    g.fillText('km/h', 110, 194);
    g.fillText(`P${place}/${count}`, 402, 118);
    g.fillText('NITRO', 402, 194);
    g.fillStyle = '#1b2026';
    g.fillRect(330, 136, 146, 26);
    g.fillStyle = boost ? '#ffffff' : '#37b6ff';
    g.fillRect(330, 136, 146 * nitro, 26);
    this.map.needsUpdate = true;
  }
}

/** 挑出車身前半段當引擎蓋；從車內或引擎蓋視角都看得到同一塊塗裝、車燈與進氣口 */
function bonnet(src, from) {
  const p = src.attributes.position.array;
  const keep = [];
  for (let i = 0; i < p.length; i += 9) {
    const z = Math.max(p[i + 2], p[i + 5], p[i + 8]);
    const y = Math.min(p[i + 1], p[i + 4], p[i + 7]);
    if (z < -from && y > 0.42) keep.push(i / 3);
  }
  const g = new THREE.BufferGeometry();
  for (const name of Object.keys(src.attributes)) {
    const { array: a, itemSize: size } = src.attributes[name];
    const out = new Float32Array(keep.length * 3 * size);
    keep.forEach((v, k) => out.set(a.subarray(v * size, (v + 3) * size), k * 3 * size));
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  return g;
}

/** 引擎蓋在前後位置 f 的高度 */
export function bonnetHeight(car, f) {
  const p = shellParts(car).paint.attributes.position.array;
  let best = 0.6;
  for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 0.5 && Math.abs(-p[i + 2] - f) < 0.12) best = Math.max(best, p[i + 1]);
  return best;
}

export class Cockpit {
  constructor(setup, materials, { env, mood, sun }) {
    const car = carOf(setup.car);
    const look = LOOKS[car.id];
    const eye = SHAPES[car.id].eye;
    this.car = car;
    this.eye = eye;
    this.hoodEye = [0, bonnetHeight(car, 0.55) + 0.3, 0.55];
    this.scene = new THREE.Scene();
    this.scene.environment = env;
    this.scene.environmentIntensity = mood.night > 0.5 ? 0.35 : 0.5;
    const light = new THREE.DirectionalLight(mood.sunColor, mood.sunPower * 0.32);
    light.position.copy(sun);
    this.hemi = new THREE.HemisphereLight(mood.hemi[0], '#2a2622', mood.night > 0.5 ? 0.9 : 1.1);
    this.sun = light;
    this.scene.add(light, light.target, this.hemi);
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.03, 12);
    this.cam.rotation.order = 'YXZ';

    const mat = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide });
    this.room = new THREE.Group();
    this.room.position.set(eye[0], eye[1], -eye[2]);
    const mid = -eye[0]; // 車身中線
    this.room.add(new THREE.Mesh(cabinGeometry(car, look, mid), mat));
    const face = new THREE.Group();
    face.position.fromArray(HUB);
    face.rotation.x = TILT;
    this.spin = new THREE.Group();
    this.spin.add(new THREE.Mesh(wheelGeometry(look), mat), new THREE.Mesh(handGeometry(look), mat));
    face.add(this.spin);
    this.room.add(face);
    this.dash = new Dash(look, car.redline);
    this.screen = new THREE.MeshBasicMaterial({ map: this.dash.map, color: new THREE.Color(1.35, 1.35, 1.35) });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.1094), this.screen);
    panel.position.set(0, -0.302, -0.622);
    panel.rotation.x = -0.2;
    this.room.add(panel);
    this.scene.add(this.room);

    const geo = shellParts(car);
    const cover = (from) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(bonnet(geo.paint, from), materials.paint(setup)));
      for (const key of ['trim', 'glass', 'carbon', 'head']) if (geo[key]) g.add(new THREE.Mesh(bonnet(geo[key], from), materials[key]));
      return g;
    };
    this.hood = cover(0.98);
    this.nose = cover(0.5);
    this.scene.add(this.hood, this.nose);
  }

  /** look：鏡頭相對車頭的轉角；mode：cockpit 或 hood */
  update(car, info, { mode, fov, aspect, look, pitch, roll, night }) {
    const inside = mode === 'cockpit';
    this.room.visible = inside;
    this.hood.visible = inside;
    this.nose.visible = !inside;
    const { cam } = this;
    const eye = inside ? this.eye : this.hoodEye;
    cam.position.set(eye[0], eye[1], -eye[2]);
    cam.rotation.set(pitch, -look, roll);
    cam.fov = fov;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    if (inside) {
      this.spin.rotation.z = -clamp(car.steer * 3.4, -1.9, 1.9);
      this.dash.draw(info);
    }
    // 光線跟著車頭方向轉
    const s = Math.sin(info.heading);
    const c = Math.cos(info.heading);
    const d = info.sun;
    this.sun.position.set(d.x * c + d.z * s, d.y, -d.x * s + d.z * c);
    this.sun.intensity = info.shade * info.sunPower * 0.55;
    this.hemi.intensity = (night ? 1.5 : 1.9) * (0.5 + info.shade * 0.5);
  }

  dispose() {
    this.scene.traverse((/** @type {any} */ o) => o.geometry?.dispose());
    this.mat.dispose();
    this.screen.dispose();
    this.dash.map.dispose();
  }
}
