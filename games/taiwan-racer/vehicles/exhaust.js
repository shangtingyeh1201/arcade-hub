import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket } from './mesh.js';
import { nitroOf } from './specs.js';

/** 排氣管位置：依噴射系統的出口數排列。回傳 [x, y, f] 陣列 */
export function pipeSpots(car, shape, nitroId) {
  const { pipes } = nitroOf(nitroId);
  const [x, y, f] = shape.exhaust[0];
  const mid = x < 0.3; // 中央出口的車款
  if (pipes === 1) return [{ x: mid ? 0 : x, y, f, r: 0.058 }];
  if (pipes === 2) return [1, -1].map((s) => ({ x: s * x, y, f, r: 0.05 }));
  if (mid) return [1, -1].flatMap((s) => [0.062, 0.19].map((q) => ({ x: s * q, y, f, r: 0.04 })));
  return [1, -1].flatMap((s) => [-0.056, 0.056].map((q) => ({ x: s * (x + q), y, f, r: 0.04 })));
}

const TINTS = { single: ['#cfd5dc', '#8fa3bd'], twin: ['#e8cfa0', '#b06a2c'], quad: ['#c9c2ee', '#5b55c4'] };

export function pipeGeometry(car, shape, nitroId, detail = 2) {
  const out = new Bucket();
  const [shine, burnt] = TINTS[nitroId];
  const seg = [8, 14, 28][detail];
  for (const p of pipeSpots(car, shape, nitroId)) {
    const tube = (r0, r1, f0, f1, color) => {
      const g = new THREE.CylinderGeometry(r1, r0, Math.abs(f0 - f1), seg, 1, true).rotateX(Math.PI / 2);
      out.geo(g, color, new THREE.Matrix4().makeTranslation(p.x, p.y, -(f0 + f1) / 2));
    };
    tube(p.r * 0.96, p.r, p.f + 0.2, p.f + 0.03, shine);
    tube(p.r, p.r * 1.06, p.f + 0.03, p.f - 0.045, burnt);
    tube(p.r * 0.84, p.r * 0.88, p.f + 0.14, p.f - 0.045, '#1a1614');
    out.geo(new THREE.RingGeometry(p.r * 0.86, p.r * 1.07, seg), burnt, new THREE.Matrix4().makeTranslation(p.x, p.y, -(p.f - 0.045)));
    out.geo(new THREE.CircleGeometry(p.r * 0.86, seg), '#050404', new THREE.Matrix4().makeTranslation(p.x, p.y, -(p.f + 0.1)));
  }
  return out.build({ uv: false });
}

/**
 * 全部車輛的尾焰合成一個 InstancedMesh：每個排氣口一根火焰，用著色器畫出核心、外焰與抖動。
 */
const MAX = 26;
export class Flames {
  constructor() {
    // 三片交叉的長條，從任何角度看都有厚度
    const g = new THREE.BufferGeometry();
    const pos = [];
    const uv = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const v = (side, t) => {
        pos.push(c * side, s * side, t);
        uv.push(side * 0.5 + 0.5, t);
      };
      for (const [side, t] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) v(side, t);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    for (const key of ['cA', 'cB', 'cC']) g.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3));
    this.time = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      uniforms: { time: this.time },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 cA, cB, cC, info; varying vec3 a, b, c; varying vec2 q; varying vec2 k;
        void main(){ a = cA; b = cB; c = cC; q = uv; k = info.xy;
          vec3 p = position; float wide = info.z * (1. + 1.5 * p.z * (1. - p.z)) * mix(1., .55, p.z);
          p.xy *= wide; p.z *= info.x;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.); }`,
      fragmentShader: `
        varying vec3 a, b, c; varying vec2 q; varying vec2 k; uniform float time;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
        void main(){
          float t = q.y, x = abs(q.x * 2. - 1.);
          float wob = n(vec2(q.x * 3. + k.y, t * 5. - time * 22.)) ;
          float edge = mix(.62, .04, pow(t, .8)) + (wob - .5) * .3 * (.2 + t);
          float body = smoothstep(edge, edge * .25, x) * smoothstep(1., .55, t + wob * .22);
          float core = smoothstep(edge * .62, 0., x) * smoothstep(.62, .0, t);
          // 衝擊波鑽石
          float dia = pow(max(0., cos(t * 34.)), 6.) * smoothstep(.55, .05, t) * smoothstep(.3, .0, x);
          vec3 col = mix(c, b, smoothstep(.95, .25, t)) * body * 1.5 + a * (core * 2.6 + dia * 1.7);
          gl_FragColor = vec4(col, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.mesh = new THREE.InstancedMesh(g, mat, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.m = new THREE.Matrix4();
    this.n = 0;
  }

  begin(time) {
    this.n = 0;
    this.time.value = time;
  }

  /** matrix 是車身的世界矩陣；power 0–1 決定火焰長度 */
  add(matrix, spot, nitroId, power) {
    if (this.n >= MAX || power < 0.02) return;
    const i = this.n++;
    const { colors, pipes } = nitroOf(nitroId);
    const g = this.mesh.geometry;
    ['cA', 'cB', 'cC'].forEach((key, k) => {
      const c = TINT.set(colors[k]);
      g.attributes[key].setXYZ(i, c.r, c.g, c.b);
    });
    const long = (pipes === 2 ? 1.35 : pipes === 4 ? 1.05 : 1.15) * power;
    g.attributes.info.setXYZ(i, long, i * 3.7, spot.r * (pipes === 2 ? 2.1 : 1.75) * (0.7 + power * 0.3));
    this.m.copy(matrix).multiply(LOCAL.makeTranslation(spot.x, spot.y, -(spot.f - 0.05)));
    this.mesh.setMatrixAt(i, this.m);
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const key of ['cA', 'cB', 'cC', 'info']) this.mesh.geometry.attributes[key].needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
const TINT = new THREE.Color();
const LOCAL = new THREE.Matrix4();
