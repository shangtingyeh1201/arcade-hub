import * as THREE from '../../../vendor/three.module.min.js';
import { peopleGeometries } from './models.js';
import { rgb } from './mesher.js';

const HIP = 0.86;
const Z = new THREE.Vector3(0, 0, 1);

/** 路人：每個身體零件一組 instance，依步伐擺動手腳 */
export class Crowd {
  constructor(scene, mats, max) {
    const geo = peopleGeometries();
    this.max = max;
    this.parts = {};
    const twice = ['arm', 'forearm', 'thigh', 'shin', 'shoe'];
    const flat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (const [k, g] of Object.entries(geo)) {
      const m = new THREE.InstancedMesh(g, k === 'umbrella' ? flat : mats.plain, max * (twice.includes(k) ? 2 : 1));
      m.count = 0;
      m.castShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      this.parts[k] = m;
    }
    this.n = {};
    this.base = new THREE.Matrix4();
    this.hip = new THREE.Matrix4();
    this.joint = new THREE.Matrix4();
    this.low = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.e = new THREE.Euler();
    this.c = new THREE.Color();
  }

  put(part, matrix, color) {
    const m = this.parts[part];
    const i = this.n[part]++;
    m.setMatrixAt(i, matrix);
    m.setColorAt(i, this.c.setRGB(...rgb(color)));
  }

  /** 接在 parent 上的關節 */
  bend(out, parent, x, y, z, angle) {
    out.makeRotationAxis(Z, angle).setPosition(x, y, z);
    return out.premultiply(parent);
  }

  update(city) {
    for (const k of Object.keys(this.parts)) this.n[k] = 0;
    let count = 0;
    for (const q of city.peds) {
      if (count++ >= this.max) break;
      this.person(q, city);
    }
    for (const [k, m] of Object.entries(this.parts)) {
      m.count = this.n[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  person(q, city) {
    // 跌倒時往後躺，最後一秒爬起來
    const fall = q.down > 0 ? Math.min(1, q.down / 1.1) : 0;
    q.tip = (q.tip || 0) + (fall - (q.tip || 0)) * 0.16;
    const swing = Math.min(1, q.v / 1.1) * (q.v > 3 ? 0.95 : 0.5) * (1 - q.tip);
    const a = Math.sin(q.phase) * swing;
    const hop = Math.abs(Math.cos(q.phase)) * 0.035 * swing;
    this.e.set(0, q.h, q.tip * 1.45, 'YZX');
    this.base.compose(this.p.set(q.x, q.z + 0.1 * q.tip + hop, -q.y), this.q.setFromEuler(this.e), this.s.setScalar(q.tall));
    this.bend(this.hip, this.base, 0, HIP, 0, -0.04 - (q.v > 3 ? 0.14 : 0));
    this.put('torso', this.hip, q.shirt);
    if (q.bag) this.put('bag', this.hip, q.brolly);
    this.bend(this.joint, this.hip, 0.01, 0.62, 0, 0.04);
    this.put('head', this.joint, q.skin);
    this.put('hair', this.joint, q.hair);
    if (q.long) this.put('longHair', this.joint, q.hair);

    const rain = city.rain > 0 && q.umbrella && q.down <= 0;
    for (const s of [1, -1]) {
      const held = rain && s > 0;
      this.bend(this.joint, this.hip, 0, 0.49, s * 0.215, held ? 0.5 : -a * s * 0.85 + q.tip * 1.6);
      this.put('arm', this.joint, q.shirt);
      this.bend(this.low, this.joint, 0, -0.26, 0, held ? 1.9 : 0.16 + swing * 0.4);
      this.put('forearm', this.low, q.skin);
      const step = a * s;
      this.bend(this.joint, this.base, 0, HIP, s * 0.085, step + q.tip * 0.5);
      this.put('thigh', this.joint, q.pants);
      this.bend(this.low, this.joint, 0, -0.41, 0, -(0.06 + Math.max(0, -Math.cos(q.phase) * s) * swing * 1.25) - q.tip * 0.9);
      this.put('shin', this.low, q.pants);
      this.put('shoe', this.low, '#23242a');
    }
    if (rain) {
      this.bend(this.joint, this.hip, 0.2, 0.36, 0.14, 0.06);
      this.put('umbrella', this.joint, q.brolly);
    }
  }
}
