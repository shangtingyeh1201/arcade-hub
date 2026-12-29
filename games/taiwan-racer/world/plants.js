import * as THREE from '../../../vendor/three.module.min.js';
import { canvasTexture } from './textures.js';
import { airy } from './air.js';
import { seeded } from '../config.js';

/** 樹木與草叢：樹幹是立體的，樹冠用多片葉叢貼圖拼成，法線朝外所以受光像一整團。 */

function leafTexture(name, draw, w = 256, h = 256) {
  return canvasTexture(name, w, h, (g) => {
    g.clearRect(0, 0, w, h);
    draw(g, seeded(name.length * 71 + 13), w, h);
    // 透明處補上相近的顏色，縮小後邊緣才不會發白
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    let [r, gr, b, n] = [0, 0, 0, 0];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; n++; }
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 30) { d[i] = r / n; d[i + 1] = gr / n; d[i + 2] = b / n; d[i + 3] = 1; }
    g.putImageData(img, 0, 0);
  }, { repeat: false });
}

const LEAVES = {
  broad: (g, rnd, w, h) => {
    for (let i = 0; i < 420; i++) {
      const a = rnd() * 6.283;
      const r = Math.sqrt(rnd()) * w * 0.44;
      const x = w / 2 + Math.cos(a) * r;
      const y = h / 2 + Math.sin(a) * r * 0.92;
      const l = 0.35 + 0.65 * (1 - y / h) * (0.6 + rnd() * 0.6);
      g.fillStyle = `rgb(${70 + 90 * l},${100 + 105 * l},${38 + 40 * l})`;
      g.save();
      g.translate(x, y);
      g.rotate(rnd() * 6.283);
      g.beginPath();
      g.ellipse(0, 0, 7 + rnd() * 7, 3 + rnd() * 3, 0, 0, 6.283);
      g.fill();
      g.restore();
    }
  },
  needle: (g, rnd, w, h) => {
    g.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const t = i / 34;
      const y = h * (0.12 + t * 0.8);
      const len = w * (0.12 + 0.34 * t) * (0.8 + rnd() * 0.3);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 15; k++) {
          const q = k / 15;
          const l = 0.35 + rnd() * 0.6;
          g.strokeStyle = `rgb(${46 + 60 * l},${84 + 78 * l},${52 + 44 * l})`;
          g.lineWidth = 2.6;
          const x = w / 2 + s * len * q;
          const yy = y + len * q * 0.35;
          g.beginPath();
          g.moveTo(x, yy);
          g.lineTo(x + s * (5 + rnd() * 7), yy + 5 + rnd() * 9);
          g.stroke();
        }
      }
    }
  },
  blade: (g, rnd, w, h) => {
    for (let i = 0; i < 62; i++) {
      const x = w * (0.2 + rnd() * 0.6);
      const lean = (rnd() - 0.5) * w * 0.75;
      const top = h * (0.18 + rnd() * 0.5);
      const l = 0.4 + rnd() * 0.6;
      g.strokeStyle = `rgb(${95 + 85 * l},${112 + 80 * l},${50 + 45 * l})`;
      g.lineWidth = 2 + rnd() * 3;
      g.beginPath();
      g.moveTo(x, h);
      g.quadraticCurveTo(x + lean * 0.2, (h + top) / 2, x + lean, top);
      g.stroke();
    }
  },
  plume: (g, rnd, w, h) => {
    LEAVES.blade(g, rnd, w, h);
    for (let i = 0; i < 15; i++) {
      const x = w * (0.25 + rnd() * 0.5);
      const lean = (rnd() - 0.5) * w * 0.4;
      const top = h * (0.03 + rnd() * 0.2);
      g.strokeStyle = '#b9ab7a';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, h * 0.8);
      g.quadraticCurveTo(x, h * 0.4, x + lean, top + 20);
      g.stroke();
      for (let k = 0; k < 40; k++) {
        const t = k / 40;
        g.strokeStyle = `rgba(${226 + rnd() * 24},${208 + rnd() * 30},${176 + rnd() * 40},.9)`;
        g.lineWidth = 2.2;
        const px = x + lean * (1 - t * 0.35);
        const py = top + t * h * 0.24;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + (rnd() - 0.35) * 24 * (0.4 + t), py + 9);
        g.stroke();
      }
    }
  },
  palm: (g, rnd, w, h) => {
    g.strokeStyle = '#8aa24b';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, h * 0.62);
    g.quadraticCurveTo(w * 0.5, h * 0.12, w, h * 0.72);
    g.stroke();
    for (let i = 0; i < 70; i++) {
      const t = i / 70;
      const x = w * t;
      const y = h * ((1 - t) * (1 - t) * 0.62 + 2 * t * (1 - t) * 0.12 + t * t * 0.72);
      const l = 0.4 + rnd() * 0.6;
      g.strokeStyle = `rgb(${60 + 80 * l},${98 + 84 * l},${42 + 36 * l})`;
      g.lineWidth = 3.4;
      const len = h * 0.36 * Math.sin(Math.min(1, t * 1.15 + 0.1) * Math.PI * 0.92) + 6;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + len * 0.25, y + s * len * 0.35, x + len * 0.42, y + len * (s > 0 ? 0.9 : 0.2) * (s > 0 ? 1 : -1.2));
        g.stroke();
      }
    }
  }
};

/** 葉片材質：雙面、依高度隨風擺動 */
function leafMaterial(name, { tint = '#ffffff', sway = 1 } = {}, time) {
  const mat = new THREE.MeshStandardMaterial({ map: leafTexture(`leaf-${name}`, LEAVES[name]), color: tint, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, envMapIntensity: 0.5 });
  return airy(mat, (sh) => {
    sh.uniforms.wind = time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float wind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * .13 + instanceMatrix[3].z * .17;
          transformed.xz += vec2(sin(wind * 1.7 + ph + position.y * .6), cos(wind * 1.3 + ph)) * ${(0.02 * sway).toFixed(3)} * max(0., position.y);
        #endif`);
    // 葉子兩面都用同一個朝外的法線，背光面不會突然變黑
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .05;');
  }, `leaf-${sway}`);
}

class Cards {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
  }

  /** 一張葉片；center 與法線決定受光方向 */
  add(x, y, z, w, h, ry, tilt, cx, cy, cz, uv = [0, 0, 1, 1], pivot = 0) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, ry, 0, 'YXZ'));
    const corner = (a, b) => new THREE.Vector3(a * w, (b + pivot) * h, 0).applyMatrix4(m).add(new THREE.Vector3(x, y, z));
    const q = [corner(-0.5, -0.5), corner(0.5, -0.5), corner(0.5, 0.5), corner(-0.5, 0.5)];
    const t = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.p.push(q[i].x, q[i].y, q[i].z);
      const n = new THREE.Vector3(q[i].x - cx, q[i].y - cy, q[i].z - cz).normalize();
      this.n.push(n.x, n.y, n.z);
      this.u.push(...t[i]);
    }
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    return g;
  }
}

/** 樹幹直接畫在葉片貼圖以外會多一次繪製，這裡用細長的深色圓柱另外做 */
export function trunkGeometry(h, r0, r1, lean = 0) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 7, 3, true).translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + lean * (p.getY(i) / h) ** 2);
  g.computeVertexNormals();
  return g;
}

function crown(cards, { y, rx, ry, count, size, seed, tilt = 0.5 }) {
  const rnd = seeded(seed);
  for (let i = 0; i < count; i++) {
    // 黃金角分布，葉叢平均包住樹冠
    const t = (i + 0.5) / count;
    const a = i * 2.39996;
    const v = 1 - 1.75 * t;
    const r = Math.sqrt(Math.max(0, 1 - v * v));
    const k = 0.62 + rnd() * 0.25;
    const s = size * (0.8 + rnd() * 0.45);
    cards.add(Math.cos(a) * r * rx * k, y + v * ry * k, Math.sin(a) * r * rx * k, s, s, a + Math.PI / 2 + (rnd() - 0.5), (rnd() - 0.5) * tilt * 2, 0, y - ry * 0.45, 0);
  }
  return cards;
}

export function plantKit(time) {
  const bark = airy(new THREE.MeshStandardMaterial({ color: '#4b3b2c', roughness: 0.95 }), null, 'plain');
  const kit = { bark, sets: {} };
  const def = (name, trunk, near, far, material) => { kit.sets[name] = { trunk, near: near.build(), far: far.build(), material }; };
  const broad = leafMaterial('broad', { tint: '#8f9c74' }, time);
  def('broad', trunkGeometry(3.4, 0.2, 0.11, 0.25), crown(new Cards(), { y: 4.6, rx: 2.5, ry: 2.05, count: 26, size: 2.45, seed: 3 }), crown(new Cards(), { y: 4.6, rx: 2.3, ry: 1.9, count: 6, size: 4.3, seed: 5 }), broad);
  def('bush', null, crown(new Cards(), { y: 0.75, rx: 1.25, ry: 0.85, count: 9, size: 1.7, seed: 8 }), crown(new Cards(), { y: 0.75, rx: 1.1, ry: 0.8, count: 3, size: 2.5, seed: 9 }), broad);
  // 針葉樹：一層層往上縮的枝條
  const pine = (levels, blades) => {
    const c = new Cards();
    for (let i = 0; i < levels; i++) {
      const t = i / (levels - 1);
      const y = 1.2 + t * 6.6;
      const r = 1.95 * (1 - t) + 0.35;
      for (let k = 0; k < blades; k++) {
        const a = (k / blades) * Math.PI * 2 + i * 1.1;
        c.add(Math.cos(a) * r * 0.5, y, Math.sin(a) * r * 0.5, r * 1.35, 1.9 + (1 - t) * 0.6, a + Math.PI / 2, -0.95, 0, y - 1.6, 0);
      }
    }
    for (let k = 0; k < 2; k++) c.add(0, 4.7, 0, 3.6, 8.2, (k * Math.PI) / 2, 0, 0, 2.4, 0);
    return c;
  };
  def('pine', trunkGeometry(4, 0.17, 0.08), pine(6, 5), pine(1, 0), leafMaterial('needle', { tint: '#8ea392', sway: 0.5 }, time));
  const tuft = (n, w, h) => {
    const c = new Cards();
    for (let i = 0; i < n; i++) c.add(Math.cos(i * 2.4) * 0.18, h / 2 - 0.12, Math.sin(i * 2.4) * 0.18, w, h, (i / n) * Math.PI, 0, 0, -h * 0.8, 0);
    return c;
  };
  def('reed', null, tuft(4, 1.9, 1.9), tuft(2, 2, 1.9), leafMaterial('plume', { tint: '#c2baa0', sway: 2.2 }, time));
  def('bamboo', null, tuft(3, 1.9, 0.95), tuft(1, 2.4, 0.95), leafMaterial('blade', { tint: '#a8a26c', sway: 1.4 }, time));
  // 海邊的椰子樹與林投
  const palm = (n, w) => {
    const c = new Cards();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i % 2) * 0.2;
      const x = 0.7 + Math.cos(a) * w * 0.46;
      c.add(x, 6.45 - (i % 3) * 0.3, Math.sin(a) * w * 0.46, w, w * 0.62, -a, [0.25, -0.25, -0.75][i % 3], 0.7, 4.6, 0);
    }
    return c;
  };
  def('palm', trunkGeometry(6.3, 0.19, 0.12, 0.7), palm(17, 3.1), palm(7, 3.5), leafMaterial('palm', { tint: '#9dab7c', sway: 0.7 }, time));
  return kit;
}
