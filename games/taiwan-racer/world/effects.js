import * as THREE from '../../../vendor/three.module.min.js';
import { AIR, AIR_GLSL } from './air.js';

/** 輪胎煙、火花、胎痕、車底陰影與燈光光斑。數量都有上限，跑再久也不會變慢。 */

/** 面向鏡頭的粒子。solid 為真用一般混合（煙），否則疊加（火花） */
export class Particles {
  constructor(max, { glow = false } = {}) {
    this.max = max;
    this.list = [];
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.setIndex(q.index);
    g.setAttribute('position', q.attributes.position);
    g.setAttribute('uv', q.attributes.uv);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.dir = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('at', this.at);
    g.setAttribute('tint', this.tint);
    g.setAttribute('dir', this.dir);
    g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...AIR },
      vertexShader: `attribute vec4 at, tint, dir; varying vec2 q; varying vec4 c; varying float r, low; varying vec3 vw;
        void main(){ q = uv * 2. - 1.; c = tint; r = dir.w; vw = at.xyz; vec4 v = viewMatrix * vec4(at.xyz, 1.);
          vec3 d = (viewMatrix * vec4(dir.xyz, 0.)).xyz; float l = length(d.xy);
          vec2 x = l > .001 ? d.xy / l : vec2(1., 0.); vec2 y = vec2(-x.y, x.x);
          float ca = cos(dir.w), sa = sin(dir.w); vec2 p = position.xy;
          ${glow ? 'v.xy += (x * p.x * (1. + l * .5) + y * p.y * .22) * at.w;' : 'vec2 o = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca + .3) * at.w; v.xy += o; low = o.y + .12;'}
          gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 q; varying vec4 c; varying float r, low; varying vec3 vw; ${AIR_GLSL}
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
        void main(){ float d = length(q);
          ${glow ? 'float a = smoothstep(1., .0, d); gl_FragColor = vec4(c.rgb * a * c.a, 1.);' : `
          float a = smoothstep(1., .15, d + (n(q * 2.6 + r * 9.) - .5) * .75) * c.a * smoothstep(0., .55, low); if (a < .004) discard; // 貼近路面時淡出，煙才不會被路面切出一條線
          gl_FragColor = vec4(breathe(c.rgb * (.82 + .3 * n(q * 1.7 + r * 5.)), vw, cameraPosition), a);`}
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = glow ? 19 : 18;
    this.next = 0;
  }

  add(p) {
    p.age = 0;
    p.spin = p.spin ?? Math.random() * 6.28;
    if (this.list.length < this.max) this.list.push(p);
    else {
      this.list[this.next] = p; // 滿了就取代最舊的
      this.next = (this.next + 1) % this.max;
    }
  }

  update(dt) {
    const { list, at, tint, dir } = this;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      const t = p.age / p.life;
      p.vy += (p.g || 0) * dt;
      const slow = Math.exp(-(p.drag || 0) * dt);
      p.vx *= slow;
      p.vz *= slow;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.floor !== undefined && p.y < p.floor) {
        p.y = p.floor;
        p.vy *= -0.4;
      }
      at.setXYZW(n, p.x, p.y, p.z, p.size + (p.grow || 0) * t);
      const a = p.a * (t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88);
      tint.setXYZW(n, p.r, p.gr, p.b, a);
      dir.setXYZW(n, p.vx * 0.05, p.vy * 0.05, p.vz * 0.05, p.spin);
      list[n++] = p;
    }
    list.length = n;
    if (n < this.max) this.next = 0;
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const x of [at, tint, dir]) {
      x.clearUpdateRanges();
      x.addUpdateRange(0, n * 4);
      x.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

/** 胎痕：固定長度的環狀緩衝，新的蓋掉最舊的 */
export class Skids {
  constructor(max = 700) {
    this.max = max;
    this.i = 0;
    this.pos = new Float32Array(max * 6 * 3);
    this.fade = new Float32Array(max * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('fade', new THREE.BufferAttribute(this.fade, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'attribute float fade; varying float f; void main(){ f = fade; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float f; void main(){ gl_FragColor = vec4(.012, .012, .013, f); }'
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.last = new Map();
  }

  /** key 分辨是哪個輪子；on 為 false 時中斷 */
  mark(key, on, x, y, z, rx, rz, strength) {
    const old = this.last.get(key);
    if (!on) {
      if (old) this.last.delete(key);
      return;
    }
    const w = 0.12;
    const now = { x, z, a: [x - rx * w, y, z - rz * w], b: [x + rx * w, y, z + rz * w], s: strength };
    if (!old) {
      this.last.set(key, now);
      return;
    }
    const d = Math.hypot(x - old.x, z - old.z);
    if (d < 0.45) return;
    this.last.set(key, now);
    if (d > 6) return;
    const k = this.i * 18;
    const quad = [old.a, old.b, now.b, old.a, now.b, now.a];
    quad.forEach((p, i) => this.pos.set(p, k + i * 3));
    this.fade.set([old.s, old.s, now.s, old.s, now.s, now.s], this.i * 6);
    const send = (attr, size) => {
      attr.addUpdateRange(this.i * size, size);
      attr.needsUpdate = true;
    };
    send(this.mesh.geometry.attributes.position, 18);
    send(this.mesh.geometry.attributes.fade, 6);
    this.i = (this.i + 1) % this.max;
  }

  /** 每格畫完後清掉上傳範圍 */
  flush() {
    /** @type {any} */
    const { position, fade } = this.mesh.geometry.attributes;
    position.clearUpdateRanges();
    fade.clearUpdateRanges();
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

/** 貼在路面上的光斑與陰影；shade 為真是變暗（車底陰影），否則是疊加的燈光 */
export class Decals {
  constructor(max, shade) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('tint', this.tint);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: shade ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 tint; varying vec4 c; varying vec2 q; void main(){ c = tint; q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: shade
        ? 'varying vec4 c; varying vec2 q; void main(){ vec2 e = max(abs(q) - vec2(.46, .62), 0.) / vec2(.54, .38); float a = 1. - smoothstep(0., 1., length(e)); gl_FragColor = vec4(0., 0., 0., a * c.a); }'
        : `varying vec4 c; varying vec2 q; void main(){
            float a = c.a > 1.5 ? smoothstep(.0, .22, q.y * .5 + .5) * pow(max(0., 1. - (q.y * .5 + .5)), 1.6) * exp(-pow(q.x / (.28 + .55 * (q.y * .5 + .5)), 2.) * 2.) : pow(max(0., 1. - length(q)), 2.);
            gl_FragColor = vec4(c.rgb * a, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
    });
    this.mesh = new THREE.InstancedMesh(g, this.mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = shade ? 3 : 4;
    this.n = 0;
  }

  begin() {
    this.n = 0;
  }

  /** 以車身矩陣為準，放在 (x, z) 處、大小 w × l */
  add(matrix, x, z, w, l, color, a = 1, y = 0.035) {
    LOCAL.makeScale(w, 1, l).setPosition(x, y, z);
    this.mesh.setMatrixAt(this.n, M.multiplyMatrices(matrix, LOCAL));
    this.tint.setXYZW(this.n++, color[0], color[1], color[2], a);
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.tint.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.dispose();
  }
}
const M = new THREE.Matrix4();
const LOCAL = new THREE.Matrix4();

/** 對手頭上的名次與名字 */
export class NameTag {
  constructor(name) {
    this.name = name;
    this.c = document.createElement('canvas');
    this.c.width = 256;
    this.c.height = 72;
    this.g = this.c.getContext('2d', { willReadFrequently: true });
    this.map = new THREE.CanvasTexture(this.c);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.generateMipmaps = false;
    this.map.minFilter = THREE.LinearFilter;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, transparent: true, depthWrite: false, fog: false }));
    this.sprite.renderOrder = 30;
    this.place = 0;
  }

  set(place) {
    if (place === this.place) return;
    this.place = place;
    const { g } = this;
    g.clearRect(0, 0, 256, 72);
    g.fillStyle = 'rgba(8,12,18,.72)';
    g.beginPath();
    g.roundRect(4, 6, 248, 60, 14);
    g.fill();
    g.fillStyle = place <= 3 ? '#ffc93c' : '#e8edf3';
    g.beginPath();
    g.roundRect(4, 6, 66, 60, 14);
    g.fill();
    g.fillStyle = '#0a0e14';
    g.font = '900 42px "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(place, 37, 38);
    g.fillStyle = '#ffffff';
    g.font = '800 36px "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';
    g.fillText(this.name, 161, 38, 170);
    this.map.needsUpdate = true;
  }

  redraw() {
    const p = this.place;
    this.place = 0;
    if (p) this.set(p);
  }

  dispose() {
    this.map.dispose();
    this.sprite.material.dispose();
  }
}
