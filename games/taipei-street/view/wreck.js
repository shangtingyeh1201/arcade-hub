import * as THREE from '../../../vendor/three.module.min.js';
import { Mesher, tint } from './mesher.js';
import { SOFT } from './textures.js';

/** 車輛損毀的畫面：車身凹陷與刮痕（著色器）、火花、碎片、煙霧、擋風玻璃裂痕 */
const NAMES = ['dentA', 'dentB', 'dentC'];
const NOISE = `
float wreckHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wreckNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(wreckHash(i), wreckHash(i + vec3(1,0,0)), f.x), mix(wreckHash(i + vec3(0,1,0)), wreckHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(wreckHash(i + vec3(0,0,1)), wreckHash(i + vec3(1,0,1)), f.x), mix(wreckHash(i + vec3(0,1,1)), wreckHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float wreckMask(vec4 d, vec3 p){ if (d.z <= 0.) return 0.; float r = .42 + d.z * 1.5;
  return smoothstep(1., 0., length(vec3(p.xz - d.xy, (p.y - .62) * .75)) / r); }`;

/** 讓材質讀取每台車的凹痕：頂點往內推，並在片段上加皺褶、刮痕與髒汙 */
export function wreckable(mat) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 dentA, dentB, dentC; varying vec3 vWreck; varying vec4 vDentA, vDentB, vDentC;${NOISE}
vec3 wreckPush(vec4 d, vec3 p){ float k = wreckMask(d, p); float n = wreckNoise(p * 7.); return vec3(cos(d.w), (n - .6) * .35, sin(d.w)) * d.z * k * (.65 + .7 * n); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vWreck = position; vDentA = dentA; vDentB = dentB; vDentC = dentC;
if (dentA.z > 0.) transformed += wreckPush(dentA, position) + wreckPush(dentB, position) + wreckPush(dentC, position);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWreck; varying vec4 vDentA, vDentB, vDentC;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float wreckAmt = 0.;
if (vDentA.z > 0.) {
  wreckAmt = min(1., wreckMask(vDentA, vWreck) * (.5 + vDentA.z * 2.) + wreckMask(vDentB, vWreck) * (.5 + vDentB.z * 2.) + wreckMask(vDentC, vWreck) * (.5 + vDentC.z * 2.));
  float line = wreckNoise(vec3(vWreck.x * 1.6, vWreck.y * 85. + vWreck.x * 9., vWreck.z * 1.6));
  float chip = wreckNoise(vWreck * 11.) * .65 + wreckNoise(vWreck * 31.) * .35;
  float bare = max(smoothstep(.8, .86, line) * smoothstep(.1, .4, wreckAmt), smoothstep(.7 - wreckAmt * .12, .73 - wreckAmt * .12, chip) * smoothstep(.45, .8, wreckAmt));
  diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .5 * wreckAmt * wreckNoise(vWreck * 4.)), vec3(.3, .3, .31), bare * .8);
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (wreckAmt > .01) {
  float wreckH = -wreckAmt * (wreckNoise(vWreck * 4.5) * .26 + wreckNoise(vWreck * 12.) * .05);
  vec3 wx = dFdx(-vViewPosition), wy = dFdy(-vViewPosition);
  vec3 r1 = cross(wy, normal), r2 = cross(normal, wx);
  float wd = dot(wx, r1);
  normal = normalize(abs(wd) * normal - sign(wd) * (dFdx(wreckH) * r1 + dFdy(wreckH) * r2));
}`);
  };
  return mat;
}

/** 替一組 { paint, trim } 掛上每台車各自的凹痕屬性 */
export function dentable(set) {
  const n = set.paint.instanceMatrix.count;
  const attrs = NAMES.map(() => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  for (const m of [set.paint, set.trim]) {
    const g = new THREE.BufferGeometry(); // 幾何與其他組共用，屬性各自獨立
    for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a);
    g.setIndex(m.geometry.index);
    NAMES.forEach((k, i) => g.setAttribute(k, attrs[i]));
    m.geometry = g;
  }
  set.dents = attrs;
  return set;
}

export function setDents(set, i, v) {
  for (let k = 0; k < 3; k++) {
    const a = set.dents[k];
    const d = v.dents?.[k];
    if (!d && !a.array[i * 4 + 2]) continue;
    if (d) a.setXYZW(i, d.f, d.l, d.d, d.a);
    else a.setXYZW(i, 0, 0, 0, 0);
    a.needsUpdate = true;
  }
}

/** 駕駛座看得到的引擎蓋；crush 0～1 決定拱起與皺褶程度 */
export function hood(color, crush) {
  const m = new Mesher();
  const nx = 10;
  const nz = 7;
  const at = (i, k) => {
    const u = i / nx;
    const t = k / nz;
    const w = Math.sin(u * 23.1 + k * 4.7) * 0.5 + Math.sin(i * 3.3 + t * 17) * 0.5;
    const fold = Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.17 + w * 0.035;
    return [-0.41 + u * 1.57, -0.44 - t * 0.06 + crush * (k ? fold : 0), -1.05 - t * 1.15 * (1 - crush * 0.28)];
  };
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < nz; k++) m.quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), crush ? tint(color, 0.85 + Math.sin(i * 5.1 + k * 7.7) * 0.15 * crush) : color);
  }
  return m.build();
}

/** 擋風玻璃裂痕：蛛網狀放射線 */
function crackTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d', SOFT);
  let seed = 5;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [cx, cy, size] of [[735, 190, 330], [180, 330, 210]]) {
    const arms = Array.from({ length: 17 }, (_, i) => (i / 17) * Math.PI * 2 + (r() - 0.5) * 0.25);
    const rays = arms.map((a) => {
      const pts = [[cx, cy]];
      const len = size * (0.45 + r() * 0.75);
      for (let d = 18; d < len; d += 26) pts.push([cx + Math.cos(a + (r() - 0.5) * 0.12) * d, cy + Math.sin(a + (r() - 0.5) * 0.12) * d]);
      return pts;
    });
    const line = (pts, w, a) => {
      g.strokeStyle = `rgba(235,244,248,${a})`;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
      g.stroke();
    };
    for (const p of rays) line(p, 1.6, 0.8);
    for (let k = 1; k < 7; k++) {
      rays.forEach((p, i) => {
        const q = rays[(i + 1) % rays.length];
        if (p[k] && q[k] && r() < 0.78 - k * 0.07) line([p[k], q[k]], 1.1, 0.55);
      });
    }
    const f = g.createRadialGradient(cx, cy, 2, cx, cy, 46);
    f.addColorStop(0, 'rgba(240,248,250,.75)');
    f.addColorStop(1, 'rgba(240,248,250,0)');
    g.fillStyle = f;
    g.fillRect(cx - 50, cy - 50, 100, 100);
  }
  return new THREE.CanvasTexture(c);
}

export function crackedGlass() {
  const mat = new THREE.MeshBasicMaterial({ map: crackTexture(), transparent: true, opacity: 0, depthWrite: false, fog: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.95).rotateX(0.6).translate(0.38, 0, -0.7), mat);
  m.renderOrder = 6;
  m.frustumCulled = false;
  return m;
}

const PUFFS = 260;
const BITS = 150;
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const C = new THREE.Color();
const rand = (a, b) => a + Math.random() * (b - a);

/** 火花、煙塵（點）與碎片（小方塊）。座標沿用 three.js 慣例 */
export class Wreckage {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    this.at = new THREE.BufferAttribute(new Float32Array(PUFFS * 3), 3);
    this.tone = new THREE.BufferAttribute(new Float32Array(PUFFS * 4), 4);
    this.size = new THREE.BufferAttribute(new Float32Array(PUFFS), 1);
    g.setAttribute('position', this.at);
    g.setAttribute('tone', this.tone);
    g.setAttribute('size', this.size);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { h: { value: 600 } },
      vertexShader: 'attribute vec4 tone; attribute float size; uniform float h; varying vec4 c; void main(){ c = tone; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(300., size * h / max(.2, -p.z)); }',
      fragmentShader: 'varying vec4 c; void main(){ float k = smoothstep(.5, .08, length(gl_PointCoord - .5)); if (k * c.a + k * c.r < .004) discard; gl_FragColor = c * k; }'
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.chips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshPhongMaterial({ shininess: 90, specular: '#888888' }), BITS);
    this.chips.frustumCulled = false;
    this.chips.count = 0;
    scene.add(this.points, this.chips);
    this.puffs = [];
    this.bits = [];
  }

  /** 相撞：力道越大火花與碎片越多 */
  crash({ force, at, own, len }) {
    if (!at) return;
    const k = Math.min(1, force / 14);
    const o = [at.x, at.z + (len > 3 ? 0.65 : 0.5), -at.y];
    const n = [at.nx, 0, -at.ny];
    const out = (s) => [n[0] * s + rand(-1, 1) * s * 0.8, rand(0.3, 1) * s * 0.6, n[2] * s + rand(-1, 1) * s * 0.8];
    for (let i = 0; i < 8 + k * 40; i++) this.puff({ p: [...o], v: out(rand(2, 5 + force * 0.5)), life: rand(0.2, 0.6), size: rand(0.012, 0.03), kind: 'spark' });
    for (let i = 0; i < 3 + k * 8; i++) this.puff({ p: [...o], v: out(rand(0.3, 1.4)), life: rand(0.8, 1.8), size: rand(0.35, 0.7), kind: 'dust' });
    if (force < 3.2) return;
    const tones = ['#dfeaf0', '#dfeaf0', '#1d1f23', '#c43a2a', own, at.color || own];
    for (let i = 0; i < 6 + k * 34; i++) {
      const t = Math.floor(Math.random() * tones.length);
      const s = t < 2 ? [rand(0.015, 0.045), 0.006, rand(0.015, 0.045)] : [rand(0.04, 0.16), rand(0.008, 0.02), rand(0.03, 0.11)];
      this.chip({ p: [...o], v: out(rand(1.2, 2.5 + force * 0.28)), floor: at.z + 0.012, s, color: tones[t] });
    }
  }

  /** 撞到人揚起的灰塵 */
  thud(at) {
    for (let i = 0; i < 7; i++) this.puff({ p: [at.x, at.z + rand(0.2, 0.9), -at.y], v: [rand(-1, 1), rand(0.2, 0.7), rand(-1, 1)], life: rand(0.5, 1), size: rand(0.3, 0.5), kind: 'dust' });
  }

  /** 拳頭或東西打中的小爆點 */
  pop(at, hard) {
    for (let i = 0; i < (hard ? 9 : 5); i++) this.puff({ p: [at.x, at.z, -at.y], v: [rand(-1.3, 1.3), rand(-0.3, 1.2), rand(-1.3, 1.3)], life: rand(0.18, 0.4), size: rand(0.07, hard ? 0.2 : 0.14), kind: 'dust' });
  }

  puff(p) {
    if (this.puffs.length >= PUFFS) this.puffs.shift();
    this.puffs.push({ ...p, t: 0 });
  }

  chip(b) {
    if (this.bits.length >= BITS) this.bits.shift();
    this.bits.push({ ...b, t: 0, r: [rand(0, 6), rand(0, 6), rand(0, 6)], w: [rand(-9, 9), rand(-9, 9), rand(-9, 9)] });
  }

  /** 受損的車持續冒煙：越嚴重越濃越黑 */
  smoke(v, dt, bad) {
    if (Math.random() > dt * (5 + bad * 13)) return;
    const f = v.kind === 'scooter' ? -0.5 : v.len * 0.4;
    this.puff({
      p: [v.x + v.hx * f + rand(-0.25, 0.25), (v.z || 0) + (v.kind === 'scooter' ? 0.6 : 0.95), -(v.y + v.hy * f) + rand(-0.25, 0.25)],
      v: [rand(-0.15, 0.25), rand(0.7, 1.3), rand(-0.2, 0.2)], life: rand(1.6, 3), size: rand(0.35, 0.6), kind: 'smoke', bad
    });
  }

  update(city, height, light) {
    const dt = Math.min(0.1, Math.max(0, city.time - (this.time ?? city.time)));
    this.time = city.time;
    const me = city.player;
    for (const v of [me.car, ...city.loose, ...city.traffic.list, ...city.sliding]) {
      if (!v || Math.abs(v.x - me.x) + Math.abs(v.y - me.y) > 90) continue;
      if (v.slide && Math.abs(v.slide.vx) + Math.abs(v.slide.vy) > 2.5) { // 輪胎或車身刮地
        const at = [v.x + rand(-1, 1) * v.wid, (v.z || 0) + 0.12, -v.y + rand(-1, 1) * v.wid];
        if (Math.random() < dt * 22) this.puff({ p: at, v: [rand(-0.4, 0.4), rand(0.2, 0.6), rand(-0.4, 0.4)], life: rand(0.6, 1.3), size: rand(0.3, 0.6), kind: 'dust' });
        if (v.tip && Math.random() < dt * 60) this.puff({ p: at, v: [v.slide.vx * 0.5 + rand(-1, 1), rand(0.5, 2), -v.slide.vy * 0.5 + rand(-1, 1)], life: rand(0.2, 0.5), size: rand(0.012, 0.025), kind: 'spark' });
      }
      const bad = v.hp != null && v.hp < 45 ? 1 - v.hp / 45 : v.wear > 0.5 ? 0.15 : -1;
      if (bad >= 0) this.smoke(v, dt, Math.min(1, bad));
    }
    for (const list of [this.puffs, this.bits]) {
      for (const q of list) q.t += dt;
    }
    this.puffs = this.puffs.filter((q) => q.t < q.life);
    this.bits = this.bits.filter((q) => q.t < 25);
    const { points: { geometry: g, material } } = this;
    material.uniforms.h.value = height;
    this.puffs.forEach((q, i) => {
      const spark = q.kind === 'spark';
      q.v[1] -= spark ? 9.8 * dt : q.v[1] * dt * 0.6;
      for (let k = 0; k < 3; k++) q.p[k] += q.v[k] * dt;
      if (!spark) {
        q.v[0] *= 1 - dt;
        q.v[2] *= 1 - dt;
      }
      const u = q.t / q.life;
      this.at.setXYZ(i, ...q.p);
      this.size.setX(i, spark ? q.size : q.size * (1 + u * (q.kind === 'smoke' ? 3.2 : 1.8)));
      if (spark) this.tone.setXYZW(i, 1.6 * (1 - u), 1.0 * (1 - u) ** 1.5, 0.35 * (1 - u) ** 3, 0);
      else {
        const a = (q.kind === 'smoke' ? 0.2 + q.bad * 0.3 : 0.3) * (1 - u) * Math.min(1, q.t * 8);
        const c = (q.kind === 'smoke' ? 0.78 - q.bad * 0.66 : 0.6) * light;
        this.tone.setXYZW(i, c * a, c * a, c * a * 1.02, a);
      }
    });
    g.setDrawRange(0, this.puffs.length);
    for (const a of [this.at, this.tone, this.size]) a.needsUpdate = true;
    this.bits.forEach((q, i) => {
      if (q.p[1] > q.floor || q.v[1] > 0) {
        q.v[1] -= 9.8 * dt;
        for (let k = 0; k < 3; k++) {
          q.p[k] += q.v[k] * dt;
          q.r[k] += q.w[k] * dt;
        }
        if (q.p[1] <= q.floor) {
          q.p[1] = q.floor;
          q.v = q.v[1] < -1.5 ? [q.v[0] * 0.45, -q.v[1] * 0.3, q.v[2] * 0.45] : [0, 0, 0];
          if (!q.v[1]) q.r[0] = q.r[2] = 0; // 平躺在地上
        }
      }
      this.chips.setMatrixAt(i, M.compose(P.set(...q.p), Q.setFromEuler(E.set(...q.r)), S.set(...q.s)));
      this.chips.setColorAt(i, C.set(q.color));
    });
    this.chips.count = this.bits.length;
    this.chips.instanceMatrix.needsUpdate = true;
    if (this.chips.instanceColor) this.chips.instanceColor.needsUpdate = true;
  }
}
