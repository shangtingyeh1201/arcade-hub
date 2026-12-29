import { clamp, smooth } from '../config.js';
import { SHOULDER } from '../tracks/spline.js';

/**
 * 地面高度：真實高度圖加上道路開挖與填方。任何位置都能查，路旁的樹、護坡、地形網格都用它，
 * 所以彼此一定貼合。
 */
const CELL = 32;
const DOWN = 0.8; // 填方邊坡
/** 挖方：先是約 3.4 公尺高的擋土牆，再接較緩的山坡 */
const cut = (e) => (e < 0.9 ? 0 : Math.min((e - 0.9) * 3.4, 3.4 + (e - 1.9) * 1.05));

function unpack(grid) {
  if (!grid) return null;
  const bin = atob(grid.data);
  const h = new Float32Array(grid.nx * grid.ny);
  for (let i = 0; i < h.length; i++) h[i] = grid.base + (bin.charCodeAt(i * 2) + bin.charCodeAt(i * 2 + 1) * 256) / 10;
  return { ...grid, h };
}

export class Ground {
  constructor(track) {
    this.track = track;
    this.near = unpack(track.terrain.near);
    this.far = unpack(track.terrain.far);
    this.flat = !this.near;
    // 道路取樣點放進格子，查詢時只看附近的
    this.cells = new Map();
    this.pts = [];
    this.flats = []; // 看台等需要整平的地方
    for (let i = 0; i < track.n; i += 2) {
      const s = i * track.step;
      const p = {
        x: track.x[i], y: track.y[i], z: track.z[i], edge: track.half[i] + SHOULDER, s,
        tunnel: !!track.sectionAt(s, 'tunnel'), bridge: !!track.sectionAt(s, 'bridge')
      };
      this.pts.push(p);
      const key = this.key(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push(p);
    }
  }

  key(i, j) {
    return (i + 2000) * 4000 + j + 2000;
  }

  /** 原始高度圖（雙線性） */
  sample(grid, x, z) {
    const fx = clamp((x - grid.x) / grid.cell, 0, grid.nx - 1.001);
    const fy = clamp((-z - grid.y) / grid.cell, 0, grid.ny - 1.001);
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = fx - i;
    const v = fy - j;
    const at = (a, b) => grid.h[b * grid.nx + a];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  }

  inside(x, z, pad = 0) {
    const g = this.near;
    return !!g && x > g.x + pad && x < g.x + (g.nx - 1) * g.cell - pad && -z > g.y + pad && -z < g.y + (g.ny - 1) * g.cell - pad;
  }

  /** 沒有道路時的自然地面 */
  natural(x, z) {
    if (this.flat) return 0;
    let h = this.sample(this.near, x, z);
    if (h < 1.2) h = h * 1.6 - 2.2; // 海邊快速沒入水面
    // 高度圖一格 25 公尺太平滑，加一點起伏
    const amp = clamp(h * 0.4, 0, 1.6);
    return h + amp * (Math.sin(x * 0.083 + z * 0.041) + Math.sin(z * 0.117 - x * 0.029) * 0.7 + Math.sin((x + z) * 0.21) * 0.35);
  }

  /** 最近的道路取樣點與離路緣的距離 */
  roadNear(x, z, reach = 60, out = {}) {
    let best = Infinity;
    out.p = null;
    const r = Math.ceil(reach / CELL);
    const ci = Math.floor(x / CELL);
    const cj = Math.floor(z / CELL);
    for (let i = ci - r; i <= ci + r; i++) {
      for (let j = cj - r; j <= cj + r; j++) {
        const list = this.cells.get(this.key(i, j));
        if (!list) continue;
        for (const p of list) {
          const d = Math.hypot(p.x - x, p.z - z) - p.edge;
          if (d < best) {
            best = d;
            out.p = p;
          }
        }
      }
    }
    out.d = best;
    return out;
  }

  /** 這個位置下方（低於 y）是不是有賽道經過 */
  under(x, z, y, room = 0) {
    const ci = Math.floor(x / CELL);
    const cj = Math.floor(z / CELL);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const p of this.cells.get(this.key(i, j)) || []) if (p.y < y && Math.hypot(p.x - x, p.z - z) - p.edge < room) return true;
    return false;
  }

  height(x, z) {
    const base = this.natural(x, z);
    let lo = -Infinity;
    let hi = Infinity;
    let open = Infinity; // 離露天道路多遠
    let bored = Infinity; // 離隧道多遠
    let roof = -Infinity;
    const ci = Math.floor(x / CELL);
    const cj = Math.floor(z / CELL);
    for (let i = ci - 2; i <= ci + 2; i++) {
      for (let j = cj - 2; j <= cj + 2; j++) {
        const list = this.cells.get(this.key(i, j));
        if (!list) continue;
        for (const p of list) {
          const off = Math.hypot(p.x - x, p.z - z);
          const e = Math.max(0, off - p.edge);
          if (e > 62) continue;
          if (p.tunnel) {
            bored = Math.min(bored, off);
            if (e < 12) roof = Math.max(roof, p.y + 9.5 - e * 0.35);
            continue;
          }
          open = Math.min(open, off);
          if (p.bridge) {
            hi = Math.min(hi, p.y - 2.4 + e * 1.7);
            continue;
          }
          const far = smooth(30, 62, e) * 60; // 遠一點就不再限制
          hi = Math.min(hi, p.y - 0.02 + cut(e) + far);
          lo = Math.max(lo, p.y - 0.12 - Math.max(0, e - 0.7) * DOWN - far);
        }
      }
    }
    // 隧道上方保留山體，不受洞口外的挖方影響
    if (bored < open) return Math.max(base, roof);
    let h = lo > hi ? (lo + hi) / 2 : clamp(base, lo, hi);
    for (const f of this.flats) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d < f.r + 16) h += (f.y - h) * (1 - smooth(f.r, f.r + 16, d));
    }
    return h;
  }

  /** 遠山的高度；不受平面縮放影響 */
  farHeight(x, z) {
    return this.sample(this.far, x, z);
  }
}
