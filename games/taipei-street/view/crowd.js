import * as THREE from '../../../vendor/three.module.min.js';
import { joints, PARENT, BONE, ARM_OUT, THIGH, SHIN } from './skeleton.js';
import { PeopleKit, loadPeople, rigidPart, WIDTH, PARAM, GRIP } from './people.js';

const { sin, cos, abs, min, max, PI } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const floor6 = (r) => min(5, Math.floor(r * 6));
const ease = (t) => t * t * (3 - 2 * t);
const wrap = (a) => Math.atan2(sin(a), cos(a));
const SHOES = ['#e9e8e3', '#23242a', '#5a4636', '#2c2c2c', '#9aa0a8', '#3a4a66'];
const PROP = 17;
const J = { m: joints('m'), f: joints('f') };
const PLAID = ['#7a2626', '#26406b', '#2f4a35', '#2a2c33'];
const BIKE_PANTS = ['#23262d', '#2c3f63', '#3b3a38'];
const linear = new Map();
const rgb = (hex) => {
  if (!linear.has(hex)) linear.set(hex, new THREE.Color(hex));
  return linear.get(hex);
};
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
// 綁定姿勢中手臂的方向與手肘的轉軸
const DIR = [new THREE.Vector3(0, -cos(ARM_OUT), sin(ARM_OUT)), new THREE.Vector3(0, -cos(ARM_OUT), -sin(ARM_OUT))];
const HINGE = [new THREE.Vector3(0, sin(ARM_OUT), cos(ARM_OUT)), new THREE.Vector3(0, -sin(ARM_OUT), cos(ARM_OUT))];
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();

/** 路人與騎士：骨架蒙皮的人體，依步伐、情緒與行為擺姿勢 */
export class Crowd {
  constructor(scene, lite, max) {
    this.max = max;
    this.lite = lite;
    this.kit = new PeopleKit(max);
    this.parts = null;
    this.rot = Array.from({ length: 17 }, () => new THREE.Quaternion());
    this.world = Array.from({ length: 18 }, () => new THREE.Matrix4());
    this.root = new THREE.Matrix4();
    this.m = new THREE.Matrix4();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.e = new THREE.Euler();
    this.v = new THREE.Vector3();
    this.ready = loadPeople(this.kit, scene).then((parts) => {
      this.parts = { ...parts, ...this.props(scene) };
    }).catch((err) => console.warn('人物模型載入失敗，街上暫時沒有行人', err));
  }

  /** 眼鏡、手機、雨傘 */
  props(scene) {
    const box = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const glasses = [box(0.0945, 1.654, 0, 0.002, 0.0022, 0.016)];
    for (const s of [1, -1]) {
      glasses.push(new THREE.TorusGeometry(0.0195, 0.0014, 5, 18).scale(1.12, 0.78, 1).rotateY(PI / 2).rotateY(-s * 0.12).translate(0.0925, 1.649, s * 0.0325));
      glasses.push(box(0, 0, 0, 0.098, 0.0028, 0.0018).rotateY(s * 0.237).translate(0.0425, 1.654, s * 0.0665));
    }
    return {
      glasses: rigidPart(this.kit, scene, glasses, BONE.head, 'DARK'),
      phone: rigidPart(this.kit, scene, [new THREE.BoxGeometry(0.074, 0.15, 0.008)], PROP, 'DARK'),
      screen: rigidPart(this.kit, scene, [box(0, 0, 0.0045, 0.066, 0.138, 0.001)], PROP, 'SCREEN'),
      canopy: rigidPart(this.kit, scene, [new THREE.SphereGeometry(0.72, 16, 5, 0, PI * 2, 0, PI * 0.29).scale(0.86, 0.8, 0.86).translate(0, 0.24, 0)], PROP, 'GEAR'),
      pole: rigidPart(this.kit, scene, [new THREE.CylinderGeometry(0.005, 0.005, 0.94, 6).translate(0, 0.34, 0), new THREE.CylinderGeometry(0.013, 0.013, 0.12, 8).translate(0, -0.08, 0)], PROP, 'DARK')
    };
  }

  update(city, cam, riders = []) {
    const parts = this.parts;
    if (!parts) return;
    const dt = clamp(city.time - (this.time ?? city.time), 0, 0.1);
    this.time = city.time;
    this.eye = cam ? cam.getWorldPosition(this.eye || new THREE.Vector3()) : null;
    for (const p of Object.values(parts)) p.n = 0;
    const far = (q) => (q.x - this.eye.x) ** 2 + (q.y + this.eye.z) ** 2;
    const all = [...city.peds.map((q) => ({ q, d: far(q) })), ...riders.map((v) => ({ q: this.rider(v), d: far(v), v }))];
    all.sort((a, b) => a.d - b.d);
    const fine = this.lite ? 3 : 7;
    const reach = this.lite ? 7 : 12;
    let i = 0;
    for (const { q, d, v } of all) {
      if (i >= this.max) break;
      this.person(q, city, dt, i++, i <= fine && d < reach * reach, Math.sqrt(d), v);
    }
    for (const p of Object.values(parts)) {
      p.mesh.visible = p.n > 0;
      p.mesh.geometry.instanceCount = p.n;
      if (p.n) p.attr.needsUpdate = true;
    }
    this.kit.tex.needsUpdate = true;
  }

  /** 機車騎士的外型，第一次出現時決定 */
  rider(v) {
    if (v.driver) return v.driver;
    const id = (this.riderId = (this.riderId || 0) + 1) * 7 + 3;
    const sex = id % 3 ? 'm' : 'f';
    return (v.driver = {
      id, sex, age: 'adult', build: 'avg', top: 'long', bottom: 'pants', hairdo: 'bald', skin: ['#e0b48f', '#d9a57c', '#c99067'][id % 3], hair: '#17130f',
      shirt: ['#3f6ea8', '#22262e', '#7b8794', '#4f8f6a', '#8a7a62', '#b23a3a'][id % 6], pants: BIKE_PANTS[id % 3], brolly: v.helmet || '#f2f2ee', tall: 1, v: 0, phase: 0, helmet: true
    });
  }

  shift(y) {
    return (this.t ||= new THREE.Matrix4()).makeTranslation(0, y, 0);
  }

  put(name, row) {
    const p = this.parts[name];
    p.ids[p.n++] = row;
  }

  // ==================== 姿勢 ====================
  /** 手臂：往前擺 swing、離開身體 out、上臂內旋 twist、手肘彎曲 bend；side 0 右 1 左 */
  arm(side, [swing, out, twist, bend, wrist = 0.1]) {
    const s = side ? -1 : 1;
    const b = side ? BONE.armL : BONE.armR;
    const r = this.rot;
    r[b].setFromAxisAngle(Z, swing).multiply(qa.setFromAxisAngle(X, s * (ARM_OUT - out))).multiply(qb.setFromAxisAngle(DIR[side], -s * twist));
    r[b + 1].setFromAxisAngle(HINGE[side], bend);
    r[b + 2].setFromAxisAngle(HINGE[side], wrist);
  }

  /** 腿：在身體側面解兩段式 IK。foot 為腳踝相對髖關節的 [前後, 高低]，pitch 為骨盆前傾 */
  leg(side, fx, fy, tilt, pitch, open = 0) {
    const b = side ? BONE.thighL : BONE.thighR;
    const L = clamp(Math.hypot(fx, fy), 0.25, THIGH + SHIN - 0.002);
    const knee = PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - L * L) / (2 * THIGH * SHIN), -1, 1));
    const up = Math.atan2(fx, -fy) + Math.acos(clamp((THIGH * THIGH + L * L - SHIN * SHIN) / (2 * THIGH * L), -1, 1));
    const r = this.rot;
    r[b].setFromAxisAngle(Z, up - pitch).multiply(qa.setFromAxisAngle(X, (side ? 1 : -1) * open));
    r[b + 1].setFromAxisAngle(Z, -knee);
    r[b + 2].setFromAxisAngle(Z, tilt - (up - knee));
  }

  euler(b, x, y, z) {
    this.rot[b].setFromEuler(this.e.set(x, y, z, 'YZX'));
  }

  person(q, city, dt, row, fine, dist, v) {
    const t = city.time;
    const f = q.sex === 'f';
    const bind = J[f ? 'f' : 'm'];
    const id = q.id;
    const rnd = (n) => abs(sin(id * 12.9898 + n * 78.233) * 43758.5453) % 1;
    const old = q.age === 'old';
    const hips = { x: 0, y: 0.955, z: 0, pitch: 0 };

    if (v) this.sit(q, v, hips);
    else {
      this.stride(q, dt, t, hips, old, rnd);
      const angle = q.limp > 0 && q.v > 0.2 ? max(0, sin(q.gait * PI * 2)) * 0.07 : 0;
      this.e.set(angle, q.h, 0, 'YZX');
      this.root.compose(this.p.set(q.x, q.z, -q.y), qa.setFromEuler(this.e), this.s.setScalar(q.tall));
      if (q.down > 0 && q.fly < 1) { // 被撞飛：在空中翻轉，落地時剛好轉完
        const h = 0.55;
        this.m.makeRotationFromEuler(this.e.set(0, (rnd(30) - 0.5) * 2.4 * q.fly, (rnd(31) < 0.5 ? -1 : 1) * PI * 2 * ease(q.fly), 'YZX'));
        this.root.multiply(this.shift(h)).multiply(this.m).multiply(this.shift(-h));
      }
    }

    // 看向玩家：交談或盯著看時轉頭，近距離時眼神也會跟上
    let yaw = 0;
    let nod = 0;
    if (this.eye && dist < 9 && !v && !(q.down > 0)) {
      const a = wrap(Math.atan2(-(this.eye.z + q.y), this.eye.x - q.x) - q.h);
      const care = q.act === 'talk' || q.act === 'stare' || q.act === 'angry' || q.act === 'fight' ? 1 : dist < 3.5 && rnd(5) < 0.6 ? 0.7 : 0;
      if (abs(a) < 1.5) {
        yaw = clamp(a, -1.05, 1.05) * care;
        nod = clamp(Math.atan2(this.eye.y - q.z - 1.62 * q.tall, max(0.6, dist)), -0.4, 0.4) * care;
      }
    }
    q.look = lerp(q.look || 0, yaw, min(1, dt * 6));
    q.lookUp = lerp(q.lookUp || 0, nod, min(1, dt * 6));
    if (this.reading) q.lookUp = lerp(q.lookUp, -0.42, 0.2);
    if (q.act === 'talk') nod = sin(t * 3.1 + id) * 0.04 + sin(t * 1.3 + id) * 0.03;
    else nod = 0;
    const stoop = old ? 0.1 : 0;
    this.euler(BONE.neck, 0, q.look * 0.35, q.lookUp * 0.4 + this.lift * 0.5 - stoop * 0.6);
    this.euler(BONE.head, sin(t * 0.6 + id) * 0.025, q.look * 0.6, q.lookUp * 0.6 + this.lift * 0.5 + nod + stoop * 1.4);

    // 骨架矩陣
    const w = this.world;
    const o = row * WIDTH * 4;
    this.rowAt = o;
    for (let b = 0; b < 17; b++) {
      const at = bind[b];
      const up = PARENT[b];
      if (up < 0) this.m.compose(this.p.set(hips.x, hips.y, hips.z), this.rot[b], this.s.setScalar(1));
      else {
        this.p.set(at[0] - bind[up][0], at[1] - bind[up][1], at[2] - bind[up][2]);
        // 手臂放下時肩頭跟著下沉內收，肩線才自然
        if (b === BONE.armR || b === BONE.armL) this.p.add(this.v.set(0, -0.013, b === BONE.armR ? -0.012 : 0.012));
        this.m.compose(this.p, this.rot[b], this.s.setScalar(1));
      }
      w[b].multiplyMatrices(up < 0 ? this.root : w[up], this.m);
      this.write(o + b * 12, w[b].elements, at);
    }
    const held = this.hold(q, city);
    if (held) this.write(o + PROP * 12, w[PROP].elements, [0, 0, 0]);
    this.looks(q, t, o + PARAM * 4, rnd, old);
    q.grip = lerp(q.grip || 0, q.act === 'fight' && !(q.down > 0) ? 1 : 0, min(1, dt * 12));
    this.kit.data[o + GRIP * 4] = this.kit.data[o + GRIP * 4 + 1] = q.grip;
    this.dress(q, row, fine, held, rnd);
  }

  write(o, e, at) {
    const d = this.kit.data;
    for (let r = 0; r < 3; r++) {
      d[o + r * 4] = e[r];
      d[o + r * 4 + 1] = e[4 + r];
      d[o + r * 4 + 2] = e[8 + r];
      d[o + r * 4 + 3] = e[12 + r] - e[r] * at[0] - e[4 + r] * at[1] - e[8 + r] * at[2];
    }
  }

  /** 走路與站姿：支撐腳貼地往後，擺動腳抬起往前 */
  stride(q, dt, t, hips, old, rnd) {
    this.lift = 0;
    this.reading = false;
    const id = q.id;
    const fall = q.down > 0 ? min(q.hurt === 'trip' ? 0.42 : 1, q.down / 1.6) : 0; // 輕撞只會坐倒
    q.tip = lerp(q.tip || 0, fall, min(1, dt * (fall > (q.tip || 0) ? 9 : 5)));
    const speed = q.v / q.tall;
    const run = clamp((speed - 2.1) / 0.8, 0, 1);
    const len = lerp(clamp(0.62 + 0.5 * speed, 0.7, 1.5), 1.25 + 0.27 * speed, run) * (q.limp > 0 ? 0.8 : 1);
    q.gait = ((q.gait ?? rnd(1)) + (speed * dt) / len) % 1;
    const go = clamp(speed / 0.5, 0, 1);
    const duty = lerp(0.62, 0.36, run);
    const g = q.gait;
    const wave = cos(g * PI * 2); // 右腳著地時為 1
    const bob = cos(g * PI * 4);
    const sway = sin(t * 0.7 + id * 2.1);

    let crouch = 0;
    let lean = lerp(0.02, 0.16, run) * go + (old ? 0.1 : 0);
    const fear = q.mood?.fear || 0;
    const loose = rnd(8);
    // [前擺, 外張, 內旋, 手肘, 手腕]
    const swing = lerp(0.42, 0.75, run) * go;
    const bend = lerp(0.22, 1.45, run);
    let R = [-wave * swing + 0.02, 0.11 + run * 0.08, 0.35, lerp(0.2, bend + max(0, -wave) * 0.28, go)];
    let L = [wave * swing + 0.02, 0.11 + run * 0.08, 0.35, lerp(0.2, bend + max(0, wave) * 0.28, go)];
    const calm = !q.act && !(q.stun > 0) && q.v < 0.25 && !(q.down > 0);
    switch (q.act) {
      case 'talk': {
        const beat = sin(t * 2.3 + id);
        const more = clamp(q.sayT > 0 ? 1 : 0.25, 0, 1);
        q.gest = lerp(q.gest || 0, more, min(1, dt * 4));
        R = [0.12 + q.gest * (0.38 + beat * 0.16), 0.16 + q.gest * 0.08, 0.45 - q.gest * 0.3, 0.35 + q.gest * (1.15 + sin(t * 3.7 + id) * 0.25), -0.25];
        L = loose < 0.5 ? [0.12 + q.gest * (0.3 - beat * 0.14), 0.18, 0.4 - q.gest * 0.2, 0.35 + q.gest * (1.05 + sin(t * 3.1 + id) * 0.2), -0.2] : [-0.12, 0.34, 0.5, 0.95, 0.2];
        break;
      }
      case 'angry':
        R = [1.75 + sin(t * 11) * 0.14, 0.2, 0.1, 1.15 + sin(t * 11) * 0.3, 0.2];
        L = [0.2, 0.4, 0.3, 1.0 + sin(t * 5) * 0.12, 0.3];
        lean += 0.13;
        break;
      case 'fight': { // 雙拳護臉，出拳時手臂打直
        const k = q.fist ? (q.fist.t < 0.17 ? ease(q.fist.t / 0.17) : ease(max(0, 1 - (q.fist.t - 0.17) / 0.25))) : 0;
        const hop = sin(t * 7 + id) * 0.05;
        const guard = [1.12 + hop, 0.1, 0.42, 2.3, 0.05];
        const jab = [1.62, 0.04, 0.3, 0.12, 0];
        R = guard.map((g0, i) => lerp(g0, jab[i], q.fist?.side === 0 ? k : 0));
        L = guard.map((g0, i) => lerp(g0 - (i ? 0 : 0.1), jab[i], q.fist?.side === 1 ? k : 0));
        lean += 0.12 + k * 0.12;
        crouch = 0.05;
        break;
      }
      case 'film':
        R = [1.02, 0.05, 0.62, 1.12, -0.05];
        L = [1.0, 0.05, 0.72, 1.12, -0.05];
        break;
      case 'help':
        if (q.v < 0.6) {
          crouch = 0.42;
          lean += 0.42;
          R = [1.0, 0.12, 0.3, 0.55];
          L = [0.8, 0.1, 0.35, 0.75];
        }
        break;
      default:
        if (fear > 0.5 && q.v < 1) {
          R = [0.75, 0.22, 0.75, 2.05, -0.4];
          L = [0.65, 0.22, 0.8, 2.1, -0.4];
          lean -= 0.1;
        } else if (calm) {
          if (loose < 0.3 && !old) { // 低頭滑手機
            R = [0.42, 0.06, 0.72, 1.55, -0.1];
            L = [-0.02, 0.1, 0.35, 0.25];
            this.reading = true;
          } else if (loose < 0.5) { // 雙手抱胸
            R = [0.42, 0.14, 1.22, 1.75, 0.1];
            L = [0.34, 0.14, 1.28, 1.85, 0.1];
          } else if (loose < 0.65) { // 手插口袋
            R = [-0.16, 0.24, 0.35, 0.62, 0];
            L = [-0.16, 0.24, 0.35, 0.62, 0];
          }
        }
    }
    if (q.stun > 0) { // 挨打：上身後仰，手亂揮
      const k = min(1, q.stun * 3.5);
      lean -= 0.42 * k;
      R = [lerp(R[0], 0.9, k), lerp(R[1], 0.75, k), R[2], lerp(R[3], 0.7, k), 0];
      L = [lerp(L[0], 0.7, k), lerp(L[1], 0.8, k), L[2], lerp(L[3], 0.9, k), 0];
    }
    const br = sin(t * 1.7 + id) * 0.012;
    const hipYaw = wave * 0.1 * go;
    const roll = sin(g * PI * 2) * 0.05 * go + (go < 0.5 ? sway * 0.025 : 0);
    hips.y = 0.955 - lerp(0.012, lerp(0.028, 0.06, run), go) + bob * lerp(-0.014, 0.022, run) * go - crouch;
    hips.z = go < 0.5 ? sway * 0.018 : 0;

    // 腳步
    const step = (phase, side) => {
      const p = phase % 1;
      const half = len * duty * 0.5;
      let x;
      let y = 0.085;
      let tilt;
      if (p < duty) {
        const s = p / duty;
        x = half * (1 - 2 * s);
        const strike = max(0, 1 - s / 0.16);
        const off = max(0, (s - 0.62) / 0.38);
        tilt = strike * lerp(0.32, 0.05, run) - ease(off) * lerp(0.62, 0.85, run);
        y += ease(off) * lerp(0.075, 0.1, run) + strike * 0.012;
      } else {
        const s = (p - duty) / (1 - duty);
        x = lerp(-half, half, ease(s));
        y += lerp(0.075, 0.1, run) * (1 - s) + sin(s * PI) * lerp(0.045, 0.24, run);
        tilt = lerp(lerp(-0.62, -0.85, run), lerp(0.32, 0.05, run), ease(min(1, s * 1.15)));
      }
      const rest = [side ? 0.035 : -0.03, 0.085];
      return [lerp(rest[0], x, go) - 0.012, lerp(rest[1], y, go), tilt * go];
    };
    const feet = [step(g, 0), step(g + 0.5, 1)];
    if (q.limp > 0) feet[1][1] = min(feet[1][1], 0.1);

    // 跌倒：先坐倒再往後躺，起身時反向
    const tip = q.tip;
    if (tip > 0.01) {
      const sitK = ease(clamp(tip * 1.8, 0, 1));
      const lie = ease(clamp((tip - 0.4) / 0.6, 0, 1));
      hips.y = lerp(hips.y, 0.125, sitK);
      hips.x = lerp(0, -0.3, sitK);
      hips.pitch = lie * 1.5 + sitK * (1 - lie) * 0.35;
      lean = lerp(lean, lie * 0.02 - sitK * (1 - lie) * 0.2, sitK);
      feet[0] = [lerp(feet[0][0], 0.36, sitK), lerp(feet[0][1], 0.085, sitK), lerp(feet[0][2], 0, sitK)];
      feet[1] = [lerp(feet[1][0], 0.5, sitK), lerp(feet[1][1], 0.075, sitK), lerp(feet[1][2], 0.5, sitK)];
      const arms = [lerp(-0.85, -0.12, lie), lerp(0.35, 0.75, lie), 0.1, lerp(0.15, 0.5, lie), -0.3];
      R = R.map((a, i) => lerp(a, arms[i] ?? 0, sitK));
      L = L.map((a, i) => lerp(a, (arms[i] ?? 0) * (i === 3 ? 1.8 : 1), sitK));
      R[4] ??= 0;
      L[4] ??= 0;
      this.lift = -lie * 0.18;
    }

    this.euler(BONE.hips, roll, hipYaw, hips.pitch);
    this.euler(BONE.spine, -roll * 0.7, -hipYaw * 0.9, -lean * 0.55);
    this.euler(BONE.chest, -roll * 0.4, -hipYaw * 1.1, -lean * 0.45 + br);
    this.lift += lean * 0.75 * (1 - tip);
    for (const side of [0, 1]) {
      const [x, y, tilt] = feet[side];
      const c = cos(hips.pitch);
      const s = sin(hips.pitch);
      this.leg(side, x - hips.x - s * 0.03, y - hips.y + c * 0.03, tilt, hips.pitch, (calm ? 0.035 : 0.005) + crouch * 0.25 + tip * 0.1);
    }
    this.arm(0, R);
    this.arm(1, L);
  }

  /** 騎車坐姿 */
  sit(q, v, hips) {
    this.lift = 0;
    this.reading = false;
    this.e.set(v.roll || 0, v.h, v.pitch || 0, 'YZX');
    this.root.compose(this.p.set(v.x, v.z || 0, -v.y), qa.setFromEuler(this.e), this.s.setScalar(1));
    Object.assign(hips, { x: -0.215, y: 0.86, z: 0, pitch: 0.1 });
    this.euler(BONE.hips, 0, 0, 0.1);
    this.euler(BONE.spine, 0, 0, -0.2);
    this.euler(BONE.chest, 0, 0, -0.14);
    this.lift = 0.22;
    const stop = abs(v.v) < 0.6;
    this.leg(0, 0.35, -0.41, 0, 0.1, 0.08);
    if (stop) this.leg(1, 0.2, -0.735, 0, 0.1, 0.32); // 等紅燈時左腳著地
    else this.leg(1, 0.35, -0.41, 0, 0.1, 0.08);
    const reach = q.sex === 'f' ? [1.52, 0.41, 1.26, 0.15, 0.31] : [1.48, 0.43, 1.24, 0.28, 0.21]; // 手掌剛好落在握把上
    this.arm(0, reach);
    this.arm(1, reach);
  }

  /** 手持物的位置：手機貼在掌心、雨傘保持直立 */
  hold(q, city) {
    const m = this.world[PROP];
    const hand = this.world[BONE.handR];
    if (city.rain > 0 && q.umbrella && !(q.down > 0) && !q.act && !q.helmet) {
      // 重擺右手握傘
      this.arm(0, [0.62, 0.1, 0.35, 1.5, 0]);
      this.fix(q, [BONE.armR, BONE.foreR, BONE.handR]);
      this.p.set(0.012, -0.075, 0.03).applyMatrix4(hand);
      this.e.set(0.04, q.h, 0.05, 'YZX');
      m.compose(this.p, qa.setFromEuler(this.e), this.s.setScalar(q.tall));
      return 'umbrella';
    }
    if (q.act === 'film' || this.reading) {
      // 手機握在掌心，螢幕朝向自己的眼睛
      const c = cos(ARM_OUT);
      const s = sin(ARM_OUT);
      const at = new THREE.Vector3(0.022, -c * 0.085 - s * 0.024, s * 0.085 - c * 0.024).applyMatrix4(hand);
      const n = new THREE.Vector3(0.075, 0.07, 0).applyMatrix4(this.world[BONE.head]).sub(at).normalize();
      const right = new THREE.Vector3(0, 1, 0).cross(n).normalize();
      m.makeBasis(right, n.clone().cross(right), n).setPosition(at);
      return 'phone';
    }
    return null;
  }

  /** 姿勢改動後重算部分骨頭 */
  fix(q, list) {
    const bind = J[q.sex === 'f' ? 'f' : 'm'];
    for (const b of list) {
      const up = PARENT[b];
      const at = bind[b];
      this.m.compose(this.p.set(at[0] - bind[up][0], at[1] - bind[up][1], at[2] - bind[up][2]), this.rot[b], this.s.setScalar(1));
      this.world[b].multiplyMatrices(this.world[up], this.m);
      this.write(this.rowAt + b * 12, this.world[b].elements, at);
    }
  }

  // ==================== 外型 ====================
  looks(q, t, o, rnd, old) {
    const d = this.kit.data;
    const set = (i, c, a) => {
      d[o + i * 4] = c.r;
      d[o + i * 4 + 1] = c.g;
      d[o + i * 4 + 2] = c.b;
      d[o + i * 4 + 3] = a;
    };
    const heavy = q.build === 'heavy' ? 0.6 + rnd(11) * 0.4 : q.build === 'slim' ? -0.18 : rnd(11) * 0.22;
    const muscle = q.build === 'muscle' ? 0.9 : q.sex === 'm' ? rnd(12) * 0.35 : 0;
    const style = q.top === 'shirt' ? (rnd(13) < 0.45 ? 2 : 5) : q.top === 'tee' ? [0, 0, 1, 3, 3, 4][floor6(rnd(13))] : q.top === 'long' ? [0, 0, 1, 4, 5, 0][floor6(rnd(13))] : 0;
    set(0, rgb(q.skin), heavy);
    set(1, rgb(q.shirt), muscle);
    set(2, rgb(q.pants), q.helmet ? 0 : style);
    set(3, rgb(q.hair), q.beard ? 0.55 + rnd(14) * 0.45 : q.sex === 'm' ? rnd(14) * 0.14 : 0);
    set(4, rgb(SHOES[q.id % SHOES.length]), old ? 0.75 + rnd(15) * 0.25 : q.age === 'adult' ? rnd(15) * 0.3 : 0);
    set(5, rgb(style === 2 ? PLAID[q.id % PLAID.length] : q.brolly), q.tattoo ? 1 : 0);
    // 眨眼、眼神、嘴型
    const beat = (t * 0.27 + rnd(16)) % 1;
    const hurt = q.down > 1.2 ? 0.75 : 0;
    d[o + 24] = max(q.dead ? 1 : hurt, beat < 0.028 ? 1 - abs(beat / 0.014 - 1) : 0.06 + (q.mood?.anger > 0.5 ? 0.22 : 0));
    d[o + 25] = clamp(sin(t * 0.43 + q.id * 3) * 0.35 - (q.look || 0) * 0.2, -0.8, 0.8);
    d[o + 26] = this.reading ? -0.6 : 0;
    d[o + 27] = q.sayT > 0 ? clamp(0.45 + 0.4 * sin(t * 17 + q.id) + 0.3 * sin(t * 11.3), 0, 1) : hurt * 0.4;
    const m = q.mood || {};
    d[o + 28] = clamp((m.fear || 0) - (m.anger || 0) * 1.3, -1, 1);
    d[o + 29] = 0;
    d[o + 30] = rnd(17) * 10;
    d[o + 31] = q.cap ? 1 : 0;
    const thin = q.hairdo === 'bald';
    d[o + 32] = thin ? 0.12 : 1;
    d[o + 33] = q.sex === 'f' ? 0.35 + rnd(18) * 0.65 : 0;
    d[o + 34] = q.sex === 'm' ? rnd(19) * 1.3 - 0.2 : rnd(19) * 0.6;
    d[o + 35] = q.top === 'bare' ? 0 : q.sex === 'f' ? 0.968 : 0.935;
  }

  dress(q, row, fine, held, rnd) {
    const s = q.sex === 'f' ? 'f' : 'm';
    const l = fine ? 'hi' : 'lo';
    const put = (k) => this.put(`${s}_${k}_${l}`, row);
    put('head');
    if (fine) put('eye');
    put('hand');
    put('shoe');
    const bare = q.top === 'bare';
    const top = bare ? null : q.top === 'tank' ? 'tank' : q.top === 'long' ? 'long' : 'tee';
    put(bare || top === 'tank' ? 'bust' : 'nape');
    if (top !== 'long') put('arm');
    if (bare || top === 'tank') put('trunk');
    if (top) put(`top-${top}`);
    if (q.top === 'shirt') put('collar');
    put(q.bottom === 'skirt' && s === 'f' ? 'skirt' : q.bottom === 'shorts' ? 'shorts' : 'pants');
    if (q.bottom !== 'pants') put('leg');
    if (q.helmet) this.put(`u_helmet_${l}`, row);
    else {
      if (q.cap) this.put(`u_cap_${l}`, row);
      const do_ = q.hairdo;
      let h = null;
      if (s === 'm') h = do_ === 'long' ? 'long' : do_ === 'bald' ? (rnd(20) < 0.6 ? 'thin' : null) : q.cap || rnd(20) < 0.35 ? 'crew' : 'short';
      else h = do_ === 'long' ? 'long' : do_ === 'bun' ? 'bun' : rnd(20) < 0.65 ? 'bob' : 'short';
      if (q.cap && s === 'f' && h !== 'long') h = null;
      if (h) put(`hair-${h}`);
    }
    if (q.bag && !bare && !q.helmet) this.put(`u_pack_${l}`, row);
    if (q.chain && fine && top !== 'long') this.put(`${s}_chain_hi`, row);
    if (q.glasses && !q.helmet) this.put('glasses', row);
    if (held === 'phone') {
      this.put('phone', row);
      this.put('screen', row);
    } else if (held === 'umbrella') {
      this.put('canopy', row);
      this.put('pole', row);
    }
  }
}
