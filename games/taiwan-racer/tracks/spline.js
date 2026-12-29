import { makeProjection } from './projection.js';
import { clamp } from '../config.js';

/**
 * 賽道中心線。由 GeoJSON 的經緯度與海拔轉成公尺制，再以 Catmull-Rom 內插成每 2 公尺一點。
 *
 * 世界座標與 three.js 相同：x 向東、y 向上、z 向南。
 * 賽道座標：s 是沿賽道的距離，d 是離中心線的距離（右側為正）。
 */
export const DS = 2;
/** 路面邊線到護欄的距離（真實省道的路肩約 1 公尺） */
export const SHOULDER = 1;

const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

function blur(src, sigma, closed) {
  const n = src.length;
  const r = Math.ceil(sigma * 3);
  const w = Array.from({ length: r + 1 }, (_, k) => Math.exp((-k * k) / (2 * sigma * sigma)));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let tot = 0;
    for (let k = -r; k <= r; k++) {
      let j = i + k;
      if (closed) j = (j + n) % n;
      else if (j < 0 || j >= n) continue;
      sum += src[j] * w[Math.abs(k)];
      tot += w[Math.abs(k)];
    }
    out[i] = sum / tot;
  }
  return out;
}

export class Track {
  /** @type {Float32Array} 向東 */ x;
  /** @type {Float32Array} 海拔 */ y;
  /** @type {Float32Array} 向南 */ z;
  /** @type {Float32Array} 切線 */ tx;
  /** @type {Float32Array} 切線 */ tz;
  /** @type {Float32Array} 曲率，右彎為正 */ k;
  /** @type {Float32Array} 中心到路面邊線 */ half;
  /** @type {Float32Array} 分向線離中心的距離 */ mid;
  /** @type {Float32Array} 超高 */ bank;
  /** @type {Float32Array} 坡度 */ grade;

  constructor(json, meta = {}) {
    const feature = json.features[0];
    const p = feature.properties;
    const proj = makeProjection(p.origin, p.scale);
    // 每一點：東、高、南、半寬、分向線離中心的距離
    const pts = feature.geometry.coordinates.map(([lon, lat, h], i) => {
      const [x, y] = proj.toXY(lon, lat);
      return [x, h, -y, p.half[i] / 100, p.centre[i] / 100];
    });
    this.id = p.id;
    this.meta = meta;
    this.closed = p.closed;
    this.origin = p.origin;
    this.scale = p.scale;
    this.proj = proj;
    this.terrain = json.terrain;
    this.sections = p.sections;
    this.marks = p.marks || {};
    this.town = json.town || { streets: [], buildings: [] };
    this.source = pts;

    // ---------- 等距取樣 ----------
    const m = pts.length;
    const get = (i) => {
      if (this.closed) return pts[(i + m) % m];
      if (i < 0) return pts[0].map((v, k) => 2 * v - pts[1][k]);
      if (i >= m) return pts[m - 1].map((v, k) => 2 * v - pts[m - 2][k]);
      return pts[i];
    };
    const fine = [];
    const segs = this.closed ? m : m - 1;
    const SUB = 8;
    for (let i = 0; i < segs; i++) {
      const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
      for (let k = 0; k < SUB; k++) fine.push([0, 1, 2, 3, 4].map((q) => (q < 3 ? catmull(a[q], b[q], c[q], d[q], k / SUB) : b[q] + ((c[q] - b[q]) * k) / SUB)));
    }
    fine.push(this.closed ? fine[0] : pts[m - 1]);
    const cum = new Float64Array(fine.length);
    for (let i = 1; i < fine.length; i++) cum[i] = cum[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][2] - fine[i - 1][2]);
    const total = cum[fine.length - 1];
    const n = this.closed ? Math.round(total / DS) : Math.floor(total / DS) + 1;
    const step = this.closed ? total / n : DS;
    this.n = n;
    this.step = step;
    this.length = this.closed ? total : (n - 1) * step;

    for (const key of ['x', 'y', 'z', 'tx', 'tz', 'k', 'half', 'mid', 'bank', 'grade']) this[key] = new Float32Array(n);
    let q = 1;
    for (let i = 0; i < n; i++) {
      const s = i * step;
      while (q < fine.length - 1 && cum[q] < s) q++;
      const t = (s - cum[q - 1]) / (cum[q] - cum[q - 1] || 1);
      this.x[i] = fine[q - 1][0] + (fine[q][0] - fine[q - 1][0]) * t;
      this.y[i] = fine[q - 1][1] + (fine[q][1] - fine[q - 1][1]) * t;
      this.z[i] = fine[q - 1][2] + (fine[q][2] - fine[q - 1][2]) * t;
      this.half[i] = fine[q - 1][3] + (fine[q][3] - fine[q - 1][3]) * t;
      this.mid[i] = fine[q - 1][4] + (fine[q][4] - fine[q - 1][4]) * t;
    }

    // ---------- 切線、曲率、坡度、路寬、超高 ----------
    const near = (i) => (this.closed ? (i + n) % n : clamp(i, 0, n - 1));
    const turn = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = near(i - 1);
      const b = near(i + 1);
      const dx = this.x[b] - this.x[a];
      const dz = this.z[b] - this.z[a];
      const l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l;
      this.tz[i] = dz / l;
      this.grade[i] = (this.y[b] - this.y[a]) / l;
    }
    for (let i = 0; i < n; i++) {
      const a = near(i - 1);
      const b = near(i + 1);
      // 向右彎為正
      const cross = this.tx[a] * this.tz[b] - this.tz[a] * this.tx[b];
      const dot = this.tx[a] * this.tx[b] + this.tz[a] * this.tz[b];
      turn[i] = Math.atan2(cross, dot) / ((this.closed || (i > 0 && i < n - 1) ? 2 : 1) * step);
    }
    this.k = blur(turn, 1.3, this.closed);
    const soft = blur(turn, 9, this.closed);
    // 超高：省道彎道內側較低，最多約 7%
    for (let i = 0; i < n; i++) this.bank[i] = clamp(soft[i] * 2.4, -0.07, 0.07);

    // ---------- 起點與終點 ----------
    this.start = this.closed ? 0 : 58;
    this.finish = this.closed ? this.length : this.length - 170;
  }

  /** 超出範圍的 s：封閉賽道繞回來，點對點則夾在兩端 */
  wrap(s) {
    if (this.closed) return ((s % this.length) + this.length) % this.length;
    return clamp(s, 0, this.length);
  }

  /** 從 a 往前到 b 的有號距離 */
  delta(a, b) {
    let d = b - a;
    if (this.closed) {
      const L = this.length;
      d = ((((d + L / 2) % L) + L) % L) - L / 2;
    }
    return d;
  }

  index(s) {
    const i = Math.round(this.wrap(s) / this.step);
    return this.closed ? i % this.n : Math.min(i, this.n - 1);
  }

  /** 內插後的中心線資料 */
  at(s, out = {}) {
    const f = this.wrap(s) / this.step;
    const n = this.n;
    let i = Math.floor(f);
    let j = i + 1;
    if (this.closed) {
      i %= n;
      j = (i + 1) % n;
    } else {
      i = Math.min(i, n - 1);
      j = Math.min(j, n - 1);
    }
    const t = f - Math.floor(f);
    const mix = (a) => a[i] + (a[j] - a[i]) * t;
    out.x = mix(this.x);
    out.y = mix(this.y);
    out.z = mix(this.z);
    const tx = mix(this.tx);
    const tz = mix(this.tz);
    const l = Math.hypot(tx, tz) || 1;
    out.tx = tx / l;
    out.tz = tz / l;
    out.k = mix(this.k);
    out.half = mix(this.half);
    out.mid = mix(this.mid);
    out.bank = mix(this.bank);
    out.grade = mix(this.grade);
    return out;
  }

  /** 賽道座標轉世界座標（含超高造成的高低差） */
  place(s, d, out = {}) {
    const c = this.at(s, out);
    out.x = c.x - c.tz * d;
    out.z = c.z + c.tx * d;
    out.y = c.y - d * c.bank;
    return out;
  }

  /** 世界座標轉賽道座標；hint 是上次的 s，沒有時找整條賽道 */
  locate(x, z, hint = null, out = {}) {
    const n = this.n;
    let best = Infinity;
    let at = 0;
    const test = (i) => {
      const dx = x - this.x[i];
      const dz = z - this.z[i];
      const e = dx * dx + dz * dz;
      if (e < best) {
        best = e;
        at = i;
      }
    };
    if (hint === null) for (let i = 0; i < n; i++) test(i);
    else {
      const mid = this.index(hint);
      for (let k = -9; k <= 9; k++) {
        const i = mid + k;
        if (this.closed) test((i + n) % n);
        else if (i >= 0 && i < n) test(i);
      }
    }
    // 在最近點的切線上微調，結果才連續
    let along = (x - this.x[at]) * this.tx[at] + (z - this.z[at]) * this.tz[at];
    let across = -(x - this.x[at]) * this.tz[at] + (z - this.z[at]) * this.tx[at];
    // 彎道內外側的弧長不同，依曲率修正
    const f = 1 - this.k[at] * across;
    along /= clamp(f, 0.35, 2);
    out.s = this.wrap(at * this.step + along);
    const c = this.at(out.s, SCRATCH);
    across = -(x - c.x) * c.tz + (z - c.z) * c.tx;
    out.d = across;
    out.y = c.y - across * c.bank;
    out.k = c.k;
    out.half = c.half;
    out.bank = c.bank;
    out.grade = c.grade;
    out.tx = c.tx;
    out.tz = c.tz;
    return out;
  }

  /** 這個位置所在的隧道、明隧道（gallery）、橋或地下道引道（trench） */
  sectionAt(s, type) {
    return this.sections.find((q) => q.type === type && s >= q.from && s <= q.to) || null;
  }

  /** 賽道的範圍，四周各加 pad 公尺 */
  bounds(pad = 0) {
    const [x, z] = [Array.from(this.x), Array.from(this.z)];
    return { x0: Math.min(...x) - pad, x1: Math.max(...x) + pad, z0: Math.min(...z) - pad, z1: Math.max(...z) + pad };
  }

  /** 頭上有頂的路段 */
  roofAt(s) {
    return this.sectionAt(s, 'tunnel') || this.sectionAt(s, 'gallery');
  }
}

const SCRATCH = {};
