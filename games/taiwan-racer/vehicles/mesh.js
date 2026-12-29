import * as THREE from '../../../vendor/three.module.min.js';

/**
 * 車身曲面工具：以控制點放樣出平滑曲面，再用「帶正負號的距離」切出車窗、燈、進氣口與輪拱。
 * 只處理右半邊，最後鏡射，所以左右一定對稱。
 * 座標：x 向右、y 向上、f 向前（輸出時轉成 z = -f）。
 */
const F = 10; // 每個頂點：x y f  nx ny nf  U V  u v

/**
 * 夾緊端點的均勻三次 B 樣條權重：回傳 [起始控制點, 四個權重]
 * @returns {[number, number[]]}
 */
function basis(t, n) {
  // n 個控制點；頭尾各多補兩個相同的點，曲線才會通過端點
  const m = n + 4;
  const x = t * (m - 3);
  const i = Math.min(m - 4, Math.floor(x));
  const f = x - i;
  const g = 1 - f;
  const w = [(g * g * g) / 6, (3 * f * f * f - 6 * f * f + 4) / 6, (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6, (f * f * f) / 6];
  return [i - 2, w];
}

const pick = (i, n) => Math.max(0, Math.min(n - 1, i));

/**
 * rows：由前到後的截面，每個截面是 [x, y, f] 的陣列（由下緣到車頂中線）。
 * nu、nv：前後與上下的取樣數。
 * @param {number[][][]} rows
 * @param {number} nu
 * @param {number} nv
 * @param {any} [options]
 */
export function loft(rows, nu, nv, { mirrorTop = true, ease = null } = {}) {
  const R = rows.length;
  const C = rows[0].length;
  const at = (tu, tv) => {
    const [iu, wu] = basis(tu, R);
    let i0;
    let wv;
    if (mirrorTop) {
      // 頂端是中線：用對側的鏡射點當下一個控制點，跨過中線才平滑
      const m = C + 3;
      const x = tv * (m - 3);
      const i = Math.min(m - 4, Math.floor(x));
      const f = x - i;
      const g = 1 - f;
      wv = [(g * g * g) / 6, (3 * f * f * f - 6 * f * f + 4) / 6, (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6, (f * f * f) / 6];
      i0 = i - 2;
    } else [i0, wv] = basis(tv, C);
    let x = 0;
    let y = 0;
    let f = 0;
    for (let a = 0; a < 4; a++) {
      const row = rows[pick(iu + a, R)];
      for (let b = 0; b < 4; b++) {
        const w = wu[a] * wv[b];
        const j = i0 + b;
        const p = j >= C && mirrorTop ? row[2 * (C - 1) - j] : row[pick(j, C)];
        x += (j >= C && mirrorTop ? -p[0] : p[0]) * w;
        y += p[1] * w;
        f += p[2] * w;
      }
    }
    return [x, y, f];
  };
  const verts = [];
  /** @type {any[][]} */
  const pos = [];
  const tus = [];
  for (let i = 0; i <= nu; i++) {
    const t = i / nu;
    tus.push(ease ? ease(t) : t);
    pos.push([]);
    for (let j = 0; j <= nv; j++) {
      const p = at(tus[i], j / nv);
      if (mirrorTop && j === nv) p[0] = 0;
      pos[i].push(p);
    }
  }
  // 展開用的弧長：U 沿車長、V 由中線往下
  const along = [0];
  const mid = Math.round(nv * 0.72);
  for (let i = 1; i <= nu; i++) {
    const a = pos[i - 1][mid];
    const b = pos[i][mid];
    along.push(along[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
  }
  for (let i = 0; i <= nu; i++) {
    const arc = [];
    let s = 0;
    for (let j = nv; j >= 0; j--) {
      if (j < nv) {
        const a = pos[i][j + 1];
        const b = pos[i][j];
        s += Math.hypot(a[0] - b[0], a[1] - b[1]);
      }
      arc[j] = s;
    }
    for (let j = 0; j <= nv; j++) {
      const e = 0.0015;
      const tu = tus[i];
      const tv = j / nv;
      const u0 = Math.max(0, tu - e);
      const u1 = Math.min(1, tu + e);
      const v0 = Math.max(0, tv - e);
      const v1 = Math.min(1, tv + e);
      // 端點收成一條線時法線會退化，往內一點取
      const inU = Math.min(0.996, Math.max(0.004, tu));
      const a = at(u0, tv);
      const b = at(u1, tv);
      const c = at(inU, v0);
      const d = at(inU, v1);
      const du = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const dv = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      let nx = du[1] * dv[2] - du[2] * dv[1];
      let ny = du[2] * dv[0] - du[0] * dv[2];
      let nf = du[0] * dv[1] - du[1] * dv[0];
      if (mirrorTop && j === nv) nx = 0;
      const l = Math.hypot(nx, ny, nf) || 1;
      nx /= l;
      ny /= l;
      nf /= l;
      verts.push([...pos[i][j], nx, ny, nf, along[i], arc[j], tu, tv]);
    }
  }
  const tris = [];
  const id = (i, j) => i * (nv + 1) + j;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const [a, b, c, d] = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
      tris.push([a, c, b], [a, d, c]);
    }
  }
  // 統一朝外：法線與面的方向不一致時翻面
  for (const t of tris) {
    const [a, b, c] = t.map((k) => verts[k]);
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uf = b[2] - a[2];
    const wx = c[0] - a[0];
    const wy = c[1] - a[1];
    const wf = c[2] - a[2];
    const n = (uy * wf - uf * wy) * a[3] + (uf * wx - ux * wf) * a[4] + (ux * wy - uy * wx) * a[5];
    if (n > 0) [t[1], t[2]] = [t[2], t[1]];
  }
  return { verts, tris, length: along[nu] };
}

const mixVert = (a, b, t) => {
  const o = new Array(F);
  for (let k = 0; k < F; k++) o[k] = a[k] + (b[k] - a[k]) * t;
  const l = Math.hypot(o[3], o[4], o[5]) || 1;
  o[3] /= l;
  o[4] /= l;
  o[5] /= l;
  return o;
};

/**
 * 沿 fn = 0 把曲面切成裡外兩塊；fn(點) 小於零是裡面。
 * 回傳 { inside, outside, cuts }，cuts 是切口的線段，可拿來做邊牆。
 */
export function split(skin, fn) {
  const { verts, tris } = skin;
  const val = verts.map((v) => fn(v[0], v[1], v[2], v[8], v[9]));
  const made = { inside: { verts: [], tris: [], map: new Map() }, outside: { verts: [], tris: [], map: new Map() } };
  const cuts = [];
  const cache = new Map();
  const put = (side, key, v) => {
    const s = made[side];
    let k = s.map.get(key);
    if (k === undefined) {
      k = s.verts.length;
      s.verts.push(v);
      s.map.set(key, k);
    }
    return k;
  };
  const edge = (a, b) => {
    const key = a < b ? a * 1e6 + b : b * 1e6 + a;
    if (!cache.has(key)) {
      // 函數不是線性的：用試位法多逼近幾次，切口才圓滑
      let lo = 0;
      let hi = 1;
      let fl = val[a];
      let fh = val[b];
      let t = fl / (fl - fh);
      let v = mixVert(verts[a], verts[b], t);
      for (let k = 0; k < 4; k++) {
        const f = fn(v[0], v[1], v[2], v[8], v[9]);
        if (Math.abs(f) < 1e-4) break;
        if (f < 0 === fl < 0) {
          lo = t;
          fl = f;
        } else {
          hi = t;
          fh = f;
        }
        t = lo + ((hi - lo) * fl) / (fl - fh);
        v = mixVert(verts[a], verts[b], t);
      }
      cache.set(key, v);
    }
    return [`e${key}`, cache.get(key)];
  };
  for (const tri of tris) {
    const neg = tri.filter((i) => val[i] < 0).length;
    if (neg === 3 || neg === 0) {
      const side = neg ? 'inside' : 'outside';
      made[side].tris.push(tri.map((i) => put(side, i, verts[i])));
      continue;
    }
    // 轉到只有第一個頂點在另一邊
    const lone = neg === 1;
    let r = 0;
    while (val[tri[r]] < 0 !== lone) r++;
    const [a, b, c] = [tri[r], tri[(r + 1) % 3], tri[(r + 2) % 3]];
    const [kp, p] = edge(a, b);
    const [kq, q] = edge(a, c);
    const one = lone ? 'inside' : 'outside';
    const two = lone ? 'outside' : 'inside';
    made[one].tris.push([put(one, a, verts[a]), put(one, kp, p), put(one, kq, q)]);
    const [ib, ic, ip, iq] = [put(two, b, verts[b]), put(two, c, verts[c]), put(two, kp, p), put(two, kq, q)];
    made[two].tris.push([ip, ib, ic], [ip, ic, iq]);
    cuts.push([p, q]);
  }
  const done = (s) => ({ verts: s.verts, tris: s.tris, length: skin.length });
  return { inside: done(made.inside), outside: done(made.outside), cuts };
}

/** 收集三角形，最後輸出 BufferGeometry。每個材質一個 */
export class Bucket {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.t = [];
  }

  get empty() {
    return this.p.length === 0;
  }

  vert(x, y, f, nx, ny, nf, col, U = 0, V = 0) {
    this.p.push(x, y, -f);
    this.n.push(nx, ny, -nf);
    this.c.push(col[0], col[1], col[2]);
    this.t.push(U, V);
  }

  /** 加入右半邊曲面並鏡射；uv 展開成整台車連續的貼圖座標 */
  skin(skin, color = '#ffffff', { uv = null, shift = 0 } = {}) {
    const col = rgb(color);
    const { verts, tris } = skin;
    for (const side of [1, -1]) {
      for (const t of tris) {
        const order = side > 0 ? t : [t[0], t[2], t[1]];
        for (const i of order) {
          const v = verts[i];
          const [U, V] = uv ? uv(v, side) : [v[6], v[7]];
          this.vert((v[0] + v[3] * shift) * side, v[1] + v[4] * shift, v[2] + v[5] * shift, v[3] * side, v[4], v[5], col, U, V);
        }
      }
    }
    return this;
  }

  /** 切口往內做出一圈牆；to(頂點) 回傳內側的位置 */
  walls(cuts, to, color) {
    const col = rgb(color);
    for (const side of [1, -1]) {
      for (const [a, b] of cuts) {
        const c = to(a);
        const d = to(b);
        this.quad([a[0] * side, a[1], a[2]], [b[0] * side, b[1], b[2]], [d[0] * side, d[1], d[2]], [c[0] * side, c[1], c[2]], col, true);
      }
    }
    return this;
  }

  tri(a, b, c, col) {
    const n = normal(a, b, c);
    for (const p of [a, b, c]) this.vert(p[0], p[1], p[2], n[0], n[1], n[2], col);
  }

  quad(a, b, c, d, color, both = false) {
    const col = Array.isArray(color) ? color : rgb(color);
    this.tri(a, b, c, col);
    this.tri(a, c, d, col);
    if (both) {
      this.tri(a, c, b, col);
      this.tri(a, d, c, col);
    }
    return this;
  }

  /** 加入 three.js 幾何（座標已是車身座標：z 向後）；mirror 會再加一份左邊的 */
  geo(g, color, matrix = null, mirror = false) {
    const src = g.index ? g.toNonIndexed() : g;
    if (matrix) src.applyMatrix4(matrix);
    const p = src.attributes.position;
    const n = src.attributes.normal;
    const t = src.attributes.uv;
    const col = rgb(color);
    for (const side of mirror ? [1, -1] : [1]) {
      for (let i = 0; i < p.count; i += 3) {
        for (const k of side > 0 ? [0, 1, 2] : [0, 2, 1]) {
          const q = i + k;
          this.p.push(p.getX(q) * side, p.getY(q), p.getZ(q));
          this.n.push(n.getX(q) * side, n.getY(q), n.getZ(q));
          this.c.push(col[0], col[1], col[2]);
          this.t.push(t ? t.getX(q) : 0, t ? t.getY(q) : 0);
        }
      }
    }
    return this;
  }

  /** 倒角方塊，中心與尺寸以 x、y、f 表示 */
  box(x, y, f, w, h, l, color, { mirror = false, rx = 0, ry = 0, rz = 0, bevel = 0.006, taper = 1 } = {}) {
    const g = bevelBox(w, h, l, Math.min(bevel, w / 3, h / 3, l / 3), taper);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, -f);
    return this.geo(g, color, m, mirror);
  }

  build({ colors = true, uv = true } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    return g;
  }
}

function normal(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  // f 軸與 z 相反，所以外積方向也相反
  const n = [-(u[1] * v[2] - u[2] * v[1]), -(u[2] * v[0] - u[0] * v[2]), -(u[0] * v[1] - u[1] * v[0])];
  const l = Math.hypot(...n) || 1;
  return n.map((x) => x / l);
}

const colors = new Map();
export function rgb(hex) {
  if (Array.isArray(hex)) return hex;
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex).toArray());
  return colors.get(hex);
}

/** 八個角都削掉一點的方塊；taper 讓上面比下面窄 */
export function bevelBox(w, h, l, b, taper = 1) {
  const shape = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  shape.moveTo(-x + b, -y);
  shape.lineTo(x - b, -y);
  shape.lineTo(x, -y + b);
  shape.lineTo(x * taper, y - b);
  shape.lineTo(x * taper - b, y);
  shape.lineTo(-x * taper + b, y);
  shape.lineTo(-x * taper, y - b);
  shape.lineTo(-x, -y + b);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, l - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: 0, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -(l / 2 - b));
  return g;
}

// ==================== 帶正負號的距離 ====================
export const smax = (a, b, r) => {
  const h = Math.max(r - Math.abs(a - b), 0) / r;
  return Math.max(a, b) + h * h * r * 0.25;
};
export const smin = (a, b, r) => -smax(-a, -b, r);

/** 點到多邊形的距離；裡面是負的 */
export function polygon(poly, round = 0) {
  return (x, y) => {
    let d = Infinity;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[j];
      const ex = bx - ax;
      const ey = by - ay;
      const px = x - ax;
      const py = y - ay;
      const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey)));
      d = Math.min(d, Math.hypot(px - ex * t, py - ey * t));
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return (inside ? -d : d) - round;
  };
}
export const circle = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
export const capsule = (ax, ay, bx, by, r) => (x, y) => {
  const ex = bx - ax;
  const ey = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
  return Math.hypot(x - ax - ex * t, y - ay - ey * t) - r;
};
