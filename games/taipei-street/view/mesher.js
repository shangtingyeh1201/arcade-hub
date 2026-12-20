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

  /** 加入任何 three.js 幾何 */
  add(geo, color, matrix = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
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
