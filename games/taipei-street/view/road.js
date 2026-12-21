import * as THREE from '../../../vendor/three.module.min.js';
import { spec } from '../sim/makes.js';
import { Mesher } from './mesher.js';
import { SOFT } from './textures.js';

/** 路面上的賽車細節：胎痕、釘刺帶，以及車尾的廠牌字樣（純文字，不是商標） */
const MARKS = 700;
const BADGES = 48;
const ROWS = 16;
const P = new THREE.Vector3();
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const ONE = new THREE.Vector3(1, 1, 1);
const BADGE_Y = { sport: 0.51, suv: 0.82, hatch: 0.71, ev: 0.58, van: 1.02 };

export class RoadDetail {
  constructor(scene, mats) {
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(MARKS * 12), 3);
    this.tone = new THREE.BufferAttribute(new Float32Array(MARKS * 4), 1);
    const idx = [];
    for (let i = 0; i < MARKS * 4; i += 4) idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
    g.setAttribute('position', this.pos);
    g.setAttribute('tone', this.tone);
    g.setIndex(idx);
    this.marks = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'attribute float tone; varying float a; varying float d; void main(){ a = tone; vec4 p = modelViewMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float a; varying float d; void main(){ gl_FragColor = vec4(.035, .035, .038, a * smoothstep(150., 60., d)); }'
    }));
    this.marks.renderOrder = 2;
    this.n = 0;
    this.trail = new Map();

    const strip = new Mesher(); // 釘刺帶一公尺一段
    strip.box(0, 0.03, 0, 0.42, 0.04, 0.98, '#17181a');
    for (let i = 0; i < 5; i++) for (const x of [-0.12, 0.12]) strip.add(new THREE.ConeGeometry(0.03, 0.11, 6), '#c9ced3', new THREE.Matrix4().makeTranslation(x, 0.1, -0.4 + i * 0.2));
    strip.box(0.2, 0.06, 0, 0.03, 0.02, 0.98, '#ffc21a');
    this.spikes = new THREE.InstancedMesh(strip.build(), mats.plain, 40);
    this.badges = this.makeBadges();
    this.spikes.count = this.badges.count = 0;
    for (const m of [this.marks, this.spikes, this.badges]) {
      m.frustumCulled = false;
      scene.add(m);
    }
  }

  makeBadges() {
    this.rows = new Map();
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = ROWS * 64;
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    this.sheet = { g: c.getContext('2d', SOFT), map };
    const geo = new THREE.PlaneGeometry(0.9, 0.113).rotateY(-Math.PI / 2);
    this.row = new THREE.InstancedBufferAttribute(new Float32Array(BADGES), 1);
    geo.setAttribute('row', this.row);
    const mat = (this.badgeMat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float row;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2(uv.x, 1. - (row + 1. - uv.y) / ${ROWS}.);`);
    };
    return new THREE.InstancedMesh(geo, mat, BADGES);
  }

  rowOf(brand) {
    if (this.rows.has(brand)) return this.rows.get(brand);
    const i = this.rows.size % ROWS;
    this.rows.set(brand, i);
    const { g, map } = this.sheet;
    g.clearRect(0, i * 64, 512, 64);
    g.font = '900 46px Arial,"Microsoft JhengHei",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(20,22,26,.85)';
    g.strokeText(brand, 256, i * 64 + 33, 500);
    g.fillStyle = '#eef1f4';
    g.fillText(brand, 256, i * 64 + 33, 500);
    map.needsUpdate = true;
    return i;
  }

  /** 替附近四輪車的車尾標上廠牌；light 是環境亮度 */
  label(cars, me, light) {
    let n = 0;
    for (const v of cars) {
      if (n >= BADGES || v.len < 3 || !v.make || v.tip || Math.abs(v.x - me.x) + Math.abs(v.y - me.y) > 34) continue;
      const k = spec(v);
      const back = -v.len / 2 - 0.03;
      Q.setFromEuler(E.set(0, v.h, 0));
      this.badges.setMatrixAt(n, M.compose(P.set(v.x + v.hx * back, (v.z || 0) + (BADGE_Y[k.body] || 0.76), -(v.y + v.hy * back)), Q, ONE));
      this.row.setX(n++, this.rowOf(k.brand));
    }
    this.badges.count = n;
    this.badges.instanceMatrix.needsUpdate = true;
    this.row.needsUpdate = true;
    this.badgeMat.color.setScalar(light);
  }

  /** 打滑的輪胎留下胎痕，並呼叫 smoke 冒煙 */
  skid(cars, dt, smoke) {
    for (const c of this.trail.keys()) if (!cars.includes(c)) this.trail.delete(c);
    for (const c of cars) {
      if (!c || c.kind === 'scooter') continue;
      if ((c.skid || 0) <= 0.18) {
        this.trail.delete(c);
        continue;
      }
      if (!this.trail.has(c)) this.trail.set(c, []);
      const t = this.trail.get(c);
      [1, -1].forEach((s, i) => {
        const l = s * (c.wid / 2 - 0.18);
        const at = { x: c.x - c.hx * c.len * 0.3 + c.hy * l, y: c.y - c.hy * c.len * 0.3 - c.hx * l, z: (c.z || 0) + 0.035 };
        if (Math.random() < dt * (10 + c.skid * 34)) smoke(at, c.skid);
        const d = t[i] ? Math.hypot(at.x - t[i].x, at.y - t[i].y) : 9;
        if (d < 0.28) return;
        if (d < 3) this.mark(t[i], at, d, c.skid);
        t[i] = at;
      });
    }
  }

  mark(a, b, d, k) {
    const i = (this.n++ % MARKS) * 4;
    const nx = (-(b.y - a.y) / d) * 0.11;
    const ny = ((b.x - a.x) / d) * 0.11;
    [[a, 1], [a, -1], [b, 1], [b, -1]].forEach(([q, s], j) => {
      this.pos.setXYZ(i + j, q.x + nx * s, q.z, -(q.y + ny * s));
      this.tone.setX(i + j, 0.22 + k * 0.5);
    });
    this.pos.needsUpdate = this.tone.needsUpdate = true;
  }

  strips(list) {
    let n = 0;
    for (const s of list) {
      Q.setFromEuler(E.set(0, Math.atan2(s.hy, s.hx), 0));
      for (let l = s.lat - s.hw + 0.5; l < s.lat + s.hw && n < 40; l++) this.spikes.setMatrixAt(n++, M.compose(P.set(s.x + s.hy * l, 0.01, -(s.y - s.hx * l)), Q, ONE));
    }
    this.spikes.count = n;
    this.spikes.instanceMatrix.needsUpdate = true;
  }
}
