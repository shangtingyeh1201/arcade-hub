import * as THREE from '../../../vendor/three.module.min.js';
import { makeRng } from '../../taipei-commute/map/geom.js';
import { Mesher } from './mesher.js';
import { SOFT } from './textures.js';

/** 行道樹：樹幹用立體網格，樹冠是一片片帶透明邊的葉叢，邊緣才不會像氣球 */
export function trunk() {
  const m = new Mesher();
  m.box(0, 0.08, 0, 1.25, 0.14, 1.25, '#7e6656');
  m.box(0, 0.12, 0, 1.05, 0.08, 1.05, '#4b3f35');
  const limb = (a, b, r0, r1, c = '#594c41') => {
    const A = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(A);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    m.add(new THREE.CylinderGeometry(r1, r0, d.length(), 7), c, new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), q, new THREE.Vector3(1, 1, 1)), 0.9);
  };
  limb([0, 0, 0], [0.06, 2.5, 0.03], 0.18, 0.12);
  limb([0.06, 2.4, 0.03], [0.85, 4.1, 0.35], 0.09, 0.04);
  limb([0.06, 2.4, 0.03], [-0.75, 4.0, -0.4], 0.09, 0.04);
  limb([0.06, 2.4, 0.03], [0.05, 5.0, -0.2], 0.1, 0.03);
  limb([0.2, 2.9, 0.1], [0.1, 3.9, 0.95], 0.05, 0.025);
  return m.build();
}

export function crown() {
  const rng = makeRng(23);
  const pos = [];
  const nor = [];
  const uv = [];
  const col = [];
  const idx = [];
  const c = new THREE.Color();
  const clumps = [[0, 4.4, 0, 1.55], [0.95, 3.9, 0.5, 1.1], [-0.9, 4, -0.55, 1.15], [-0.2, 5.4, 0.2, 1.05], [0.3, 3.7, -1, 0.95], [-0.5, 4.3, 0.95, 1]];
  for (const [cx, cy, cz, r] of clumps) {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + rng();
      const y = 1 - (2 * (i + 0.5)) / 13;
      const k = Math.sqrt(1 - y * y);
      const n = new THREE.Vector3(Math.cos(a) * k, y, Math.sin(a) * k);
      const o = new THREE.Vector3(cx, cy, cz).addScaledVector(n, r * (0.55 + rng() * 0.4));
      // 葉片大致朝外，再隨機歪斜
      const face = n.clone().add(new THREE.Vector3(rng() - 0.5, rng() - 0.3, rng() - 0.5).multiplyScalar(1.3)).normalize();
      const u = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(face).normalize();
      const v = face.clone().cross(u);
      const s = r * (0.62 + rng() * 0.3);
      const out = o.clone().sub(new THREE.Vector3(0, 3.7, 0)).normalize(); // 以整個樹冠為準打光，明暗才成團
      const deep = Math.min(1, o.clone().sub(new THREE.Vector3(0, 4.3, 0)).length() / 2.1);
      c.setHSL(0.23 + rng() * 0.05, 0.14 + rng() * 0.1, 0.5).multiplyScalar(0.55 + 0.6 * deep * (0.75 + 0.25 * n.y));
      const at = pos.length / 3;
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const w = o.clone().addScaledVector(u, p * s).addScaledVector(v, q * s);
        pos.push(w.x, w.y, w.z);
        nor.push(out.x, out.y, out.z);
        uv.push((p + 1) / 2, (q + 1) / 2);
        col.push(c.r, c.g, c.b);
      }
      idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export function foliage() {
  const rng = makeRng(29);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d', SOFT);
  for (let i = 0; i < 300; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 104;
    const tone = 0.55 + (i / 300) * 0.55; // 後畫的在外層，比較亮
    g.save();
    g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
    g.rotate(rng() * 7);
    g.fillStyle = `rgb(${(118 + rng() * 34) * tone | 0},${(146 + rng() * 34) * tone | 0},${(82 + rng() * 26) * tone | 0})`;
    g.beginPath();
    g.ellipse(0, 0, 10 + rng() * 6, 4.5 + rng() * 2.5, 0, 0, 7);
    g.fill();
    g.restore();
  }
  // 透明處填上葉色，縮小貼圖時邊緣才不會發黑
  const im = g.getImageData(0, 0, 256, 256);
  for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] < 8) im.data.set([92, 112, 66, 0], i);
  const t = new THREE.DataTexture(new Uint8Array(im.data), 256, 256);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, alphaTest: 0.34, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => { // 兩面都用朝外的法線，背面才不會變黑
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  return mat;
}
