import * as THREE from '../../../vendor/three.module.min.js';

const cache = new Map();
/** 顏色字串 → 線性 RGB */
export const rgb = (c) => {
  if (typeof c !== 'string') return c;
  let v = cache.get(c);
  if (!v) cache.set(c, (v = new THREE.Color(c).toArray()));
  return v;
};
export const tint = (c, k) => rgb(c).map((v) => v * k);

/** 逐面組裝幾何，最後合併成單一 BufferGeometry。座標為 three.js 慣例（y 向上） */
export class Mesher {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.idx = [];
  }

  get empty() { return !this.idx.length; }

  vert(p, n, u, v, c) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.col.push(c[0], c[1], c[2]);
    return this.pos.length / 3 - 1;
  }

  /** 從正面看為逆時針的四邊形；uv 是 [u0, v0, u1, v1]，對應左下到右上 */
  quad(a, b, c, d, color, uv = [0, 0, 1, 1], normal = null) {
    const n = normal || normalOf(a, b, c, d);
    const k = rgb(color);
    const i = this.vert(a, n, uv[0], uv[1], k);
    this.vert(b, n, uv[2], uv[1], k);
    this.vert(c, n, uv[2], uv[3], k);
    this.vert(d, n, uv[0], uv[3], k);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  tri(a, b, c, color, normal = null) {
    const n = normal || normalOf(a, b, c, c);
    const k = rgb(color);
    const i = this.vert(a, n, 0, 0, k);
    this.vert(b, n, 0, 0, k);
    this.vert(c, n, 0, 0, k);
    this.idx.push(i, i + 1, i + 2);
  }

  box(cx, cy, cz, sx, sy, sz, color, rot = 0) {
    const x = sx / 2;
    const y = sy / 2;
    const z = sz / 2;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const p = (i, j, k) => [cx + i * x * c + k * z * s, cy + j * y, cz - i * x * s + k * z * c];
    this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), color);
    this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), color);
    this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), color);
    this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), color);
    this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), color);
    this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), color);
  }

  /** 側面輪廓（x, y，逆時針）往左右拉伸；half(y) 是該高度的半寬 */
  prism(profile, half, color) {
    const n = profile.length;
    const at = (q, s) => [q[0], q[1], s * half(q[1])];
    for (let i = 0; i < n; i++) {
      const a = profile[i];
      const b = profile[(i + 1) % n];
      this.quad(at(a, 1), at(a, -1), at(b, -1), at(b, 1), color);
    }
    const flat = profile.map((q) => new THREE.Vector2(q[0], q[1]));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) {
      this.tri(at(profile[a], 1), at(profile[b], 1), at(profile[c], 1), color);
      this.tri(at(profile[a], -1), at(profile[c], -1), at(profile[b], -1), color);
    }
  }

  /** 加入任何 three.js 幾何；crease > 0 時把夾角小於它的相鄰面法線平均，讓曲面打光連續 */
  add(geo, color, matrix = null, crease = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (crease) creased(g, crease);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const k = rgb(color);
    for (let i = 0; i < p.count; i++) this.idx.push(this.vert([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], 0, 0, k));
    g.dispose();
    geo.dispose();
  }

  /** 輪子：軸心朝左右 */
  wheel(x, y, z, r, w) {
    const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z);
    this.add(new THREE.CylinderGeometry(r, r, w, 16), '#16181b', m);
    this.add(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 12), '#9aa0a6', m);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return g;
  }
}

/** Newell 法：四邊形退化成三角形時也成立 */
function normalOf(...pts) {
  const n = [0, 0, 0];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  const L = Math.hypot(...n) || 1;
  return n.map((v) => v / L);
}

/** 依位置合併頂點後，只平均夾角小於 angle 的面法線（硬邊保持銳利） */
function creased(g, angle) {
  const p = g.attributes.position.array;
  const n = p.length / 3;
  const face = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    const ax = p[i * 3 + 3] - p[i * 3]; const ay = p[i * 3 + 4] - p[i * 3 + 1]; const az = p[i * 3 + 5] - p[i * 3 + 2];
    const bx = p[i * 3 + 6] - p[i * 3]; const by = p[i * 3 + 7] - p[i * 3 + 1]; const bz = p[i * 3 + 8] - p[i * 3 + 2];
    let x = ay * bz - az * by;
    let y = az * bx - ax * bz;
    let z = ax * by - ay * bx;
    const L = Math.hypot(x, y, z);
    if (L < 1e-12) continue;
    x /= L; y /= L; z /= L;
    for (let k = 0; k < 3; k++) face.set([x, y, z], (i + k) * 3);
  }
  const groups = new Map();
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(p[i * 3] * 1e4)},${Math.round(p[i * 3 + 1] * 1e4)},${Math.round(p[i * 3 + 2] * 1e4)}`;
    let list = groups.get(key);
    if (!list) groups.set(key, (list = []));
    list.push(i);
  }
  const cos = Math.cos(angle);
  const out = new Float32Array(n * 3);
  for (const list of groups.values()) {
    for (const i of list) {
      const fx = face[i * 3]; const fy = face[i * 3 + 1]; const fz = face[i * 3 + 2];
      let x = 0; let y = 0; let z = 0;
      for (const j of list) {
        const gx = face[j * 3]; const gy = face[j * 3 + 1]; const gz = face[j * 3 + 2];
        if (fx * gx + fy * gy + fz * gz < cos) continue;
        x += gx; y += gy; z += gz;
      }
      const L = Math.hypot(x, y, z) || 1;
      out.set([x / L, y / L, z / L], i * 3);
    }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}
