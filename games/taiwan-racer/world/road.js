import * as THREE from '../../../vendor/three.module.min.js';
import { clamp } from '../config.js';
import { SHOULDER } from '../tracks/spline.js';
import { sweep, merge } from './sweep.js';

/** 路面、護欄與路邊邊坡的網格 */
/** 第 i 個取樣點、離中線 d、高出路面 h 的世界座標 */
export function spot(track, i, d, h, out) {
  const j = track.closed ? i % track.n : Math.min(i, track.n - 1);
  const e = track.half[j] + SHOULDER;
  out[0] = track.x[j] - track.tz[j] * d;
  out[1] = track.y[j] - clamp(d, -e, e) * track.bank[j] + h;
  out[2] = track.z[j] + track.tx[j] * d;
  out[3] = i * track.step;
  return j;
}

export const range = (track) => ({ from: 0, to: track.closed ? track.n : track.n - 1, wrap: track.closed });

/** 標線代碼：分向線與邊線 */
export const CENTRE = { none: 0, yellow: 1, dash: 2, hatch: 3, lanes: 4 };
export const EDGE = { none: 0, white: 1, red: 2, yellow: 3 };

/** 依現場資料算出每個取樣點的標線 */
export function lineCodes(track) {
  const n = track.n;
  const m = track.marks;
  const codes = { centre: new Float32Array(n), left: new Float32Array(n).fill(EDGE.white), right: new Float32Array(n).fill(EDGE.white), lanes: new Float32Array(n).fill(2) };
  const each = (from, to, f) => {
    for (let i = Math.max(0, Math.ceil(from / track.step)); i < n && i * track.step <= to; i++) f(i);
  };
  codes.centre.fill(CENTRE.yellow);
  for (const [a, b, type] of m.centre || []) each(a, b, (i) => { codes.centre[i] = CENTRE[type]; });
  for (const [a, b, count] of m.lanes || []) each(a, b, (i) => { codes.lanes[i] = count; });
  for (const [a, b, l, r] of m.edge || []) each(a, b, (i) => { codes.left[i] = EDGE[l]; codes.right[i] = EDGE[r]; });
  // 路口：行人穿越道附近與側邊路口的邊線都要斷開
  for (const [s, lo] of m.zebra || []) if (lo === undefined) each(s - 3.4, s + 3.4, (i) => { codes.centre[i] = 0; codes.left[i] = 0; codes.right[i] = 0; });
  for (const [side, a, b] of m.gap || []) each(a + 1, b - 1, (i) => { codes[side > 0 ? 'right' : 'left'][i] = 0; if (track.closed) codes.centre[i] = 0; });
  return codes;
}

/** 把多出來的 8 個數值拆成兩組四維屬性 */
function splitMarks(list) {
  for (const g of list) {
    const { array, count } = g.attributes.extra;
    const road = new Float32Array(count * 4);
    const mark = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) for (let q = 0; q < 4; q++) {
      road[i * 4 + q] = array[i * 8 + q];
      mark[i * 4 + q] = array[i * 8 + 4 + q];
    }
    g.deleteAttribute('extra');
    g.setAttribute('road', new THREE.BufferAttribute(road, 4));
    g.setAttribute('mark', new THREE.BufferAttribute(mark, 4));
  }
  return list;
}

/**
 * 賽道路面；ditch(i) 是水溝在哪一側：0 沒有、1 右、2 左、3 兩側
 * @param {any} track
 * @param {any} codes
 * @param {(i: number) => number} [ditch]
 */
export function roadGeometry(track, codes, ditch = () => 0) {
  return splitMarks(sweep({
    ...range(track), cols: 7, extra: 8, chunk: 180,
    point(i, c, out) {
      const j = track.closed ? i % track.n : Math.min(i, track.n - 1);
      const h = track.half[j];
      const q = Math.abs(c - 3);
      const d = [0, h * 0.5, h, h + SHOULDER + 0.46][q] * (c < 3 ? -1 : 1);
      spot(track, i, d, [0.03, 0.022, 0.012, 0][q], out);
      out[4] = d;
      out[5] = d;
      out[6] = h;
      out[7] = track.mid[j];
      out[8] = codes.lanes[j];
      out[9] = codes.centre[j];
      out[10] = codes.left[j];
      out[11] = codes.right[j];
      out[12] = ditch(j);
    }
  }));
}

/**
 * 旁邊的街道：用和賽道同一種路面。pts 是 [x, y, z]，w 是半寬；lift(x, z) 直接給高度，用來貼合山坡；
 * fit(i, out) 可以把伸進賽道的點往外移。
 * @param {number[][]} pts
 * @param {any} look
 */
export function streetGeometry(pts, { w, lanes, centre, left, right, drop = 0, lift = null, fit = null }) {
  const n = pts.length;
  const cols = lift ? 7 : 3;
  let run = 0;
  return splitMarks(sweep({
    from: 0, to: n - 1, cols, extra: 8, chunk: 4000,
    point(i, c, out) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      const p = pts[i];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const [nx, nz] = [-(b[2] - a[2]) / l, (b[0] - a[0]) / l];
      let d = ((c * 2) / (cols - 1) - 1) * w;
      if (c === 0) run = i ? run + Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]) : 0;
      out[0] = p[0] + nx * d;
      out[2] = p[2] + nz * d;
      if (fit) {
        fit(i, out);
        d = (out[0] - p[0]) * nx + (out[2] - p[2]) * nz;
      }
      out[1] = lift ? lift(out[0], out[2]) : p[1] - drop;
      out[3] = run;
      out[4] = d;
      out[5] = d;
      out[6] = w - 0.25;
      out[7] = 0;
      out[8] = lanes;
      out[9] = centre;
      out[10] = left;
      out[11] = right;
      out[12] = 0;
    }
  }));
}

/** 護欄剖面：[離護欄線距離, 高度]，由路側底部繞到外側底部 */
export const PROFILES = {
  // 山路靠山側的混凝土矮擋牆
  wall: [[0, 0], [0.03, 0.72], [0.07, 0.78], [0.3, 0.78], [0.34, 0.72], [0.36, -0.3]],
  curb: [[0, 0], [0.04, 0.36], [0.08, 0.4], [0.3, 0.4], [0.34, 0.3], [0.36, -0.3]],
  bridge: [[0, 0], [0.04, 0.1], [0.1, 0.72], [0.14, 0.77], [0.34, 0.77], [0.4, 0.7], [0.42, -0.5]],
  // 高架道路的胸牆與中央分隔
  parapet: [[0, 0], [0.04, 0.1], [0.1, 0.86], [0.14, 0.9], [0.34, 0.9], [0.4, 0.84], [0.42, -0.4]],
  median: [[0, 0], [0.05, 0.06], [0.16, 0.24], [0.2, 0.62], [0.44, 0.62], [0.5, 0.2], [0.52, -0.4]]
};

/**
 * 沿護欄線掃出一段。shape(i) 回傳剖面，extra(i, c) 回傳附加的兩個數值（警示色、受光）。
 * @param {any} track
 * @param {any} o
 */
export function railSweep(track, { side, from, to, shape, extra = null, hard = true }) {
  const cols = shape(from).length;
  let arc = 0;
  return sweep({
    from, to, cols, extra: extra ? 2 : 0, hard, flip: side < 0, chunk: 4000,
    point(i, c, out) {
      const j = track.closed ? i % track.n : Math.min(i, track.n - 1);
      const line = shape(j);
      const p = line[c];
      arc = c === 0 ? 0 : arc + Math.hypot(p[0] - line[c - 1][0], p[1] - line[c - 1][1]);
      spot(track, i, side * (track.half[j] + SHOULDER + p[0]), p[1], out);
      out[4] = arc;
      if (extra) [out[5], out[6]] = extra(j, c);
    }
  });
}

/** 波形鋼板（W 型）的剖面；lift 是下緣離地高度 */
export const beamShape = (lift = 0.4) => [[0.05, 0], [0, 0.05], [0, 0.1], [0.06, 0.155], [0, 0.21], [0, 0.26], [0.05, 0.31]].map(([d, h]) => [d + 0.02, h + lift]);

/** 圓管的剖面 */
export function pipeShape(lift, inset, r = 0.045) {
  const n = 6;
  return Array.from({ length: n + 1 }, (_, k) => [inset + r - Math.cos((k / n) * Math.PI * 2) * r, lift + Math.sin((k / n) * Math.PI * 2) * r]);
}

const OFFSETS = [0.42, 0.9, 1.15, 1.95, 3.4, 5.4, 8, 11.5, 16, 21];

/**
 * 路旁 21 公尺內的地面。兩段路靠太近時，各自只做到中間。
 * @param {any} track
 * @param {any} ground
 * @param {any} [options]
 */
export function vergeGeometry(track, ground, { skip = () => false } = {}) {
  const near = {};
  const reach = [1, -1].map((side) => {
    const out = new Float32Array(track.n);
    for (let j = 0; j < track.n; j++) {
      const e = track.half[j] + SHOULDER;
      let r = OFFSETS[OFFSETS.length - 1];
      for (let q = 1.5; q <= r; q += 0.75) {
        const x = track.x[j] - track.tz[j] * side * (e + q);
        const z = track.z[j] + track.tx[j] * side * (e + q);
        if (ground.roadNear(x, z, 32, near).d < q - 0.7) {
          r = q;
          break;
        }
      }
      out[j] = r;
    }
    return out;
  });
  const parts = [1, -1].map((side, si) => sweep({
    ...range(track), cols: OFFSETS.length, extra: 1, flip: side < 0, chunk: 180,
    point(i, c, out) {
      const j = track.closed ? i % track.n : Math.min(i, track.n - 1);
      const e = track.half[j] + SHOULDER;
      const q = Math.min(OFFSETS[c], Math.max(0.5, reach[si][j]));
      spot(track, i, side * (e + q), 0, out);
      const road = out[1];
      const h = skip(i) ? road - 4 : ground.height(out[0], out[2]);
      out[1] = c === 0 ? Math.min(h, road - 0.02) : h;
      out[4] = q;
      out[5] = c >= 1 && c <= 3 ? clamp((ground.height(track.x[j] - track.tz[j] * side * (e + 1.95), track.z[j] + track.tx[j] * side * (e + 1.95)) - road - 0.8) / 2, 0, 1) : 0;
    }
  }));
  return parts[0].map((g, i) => merge([g, parts[1][i]]));
}

/** 點對點路線的兩端：路面到這裡為止，把路外的地面補滿，才不會露出底下的海 */
export function endCaps(track, ground) {
  const rows = 14;
  const cols = 36;
  return [[0, -1], [track.n - 1, 1]].map(([i, dir]) => {
    const w = track.half[i] + SHOULDER + 24;
    const pos = [];
    const index = [];
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const d = ((c / cols) * 2 - 1) * w;
      const f = dir * (r * 2 - 0.3);
      const x = track.x[i] - track.tz[i] * d + track.tx[i] * f;
      const z = track.z[i] + track.tx[i] * d + track.tz[i] * f;
      pos.push(x, ground.height(x, z) - (r ? 0 : 0.03), z);
      if (r === rows || c === cols) continue;
      const v = r * (cols + 1) + c;
      const [a, b, e, g] = [v, v + 1, v + cols + 1, v + cols + 2];
      if (dir > 0) index.push(a, b, e, b, g, e);
      else index.push(a, e, b, b, e, g);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setAttribute('extra', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1));
    return g;
  });
}

/** 高架橋的橋面底部與箱梁 */
export function deckGeometry(track, from, to) {
  return sweep({
    from: Math.floor(from / track.step), to: Math.ceil(to / track.step), cols: 6, extra: 2, hard: true, flip: true,
    point(i, c, out) {
      const j = track.index(Math.min(i * track.step, track.closed ? i * track.step : track.length));
      const w = track.half[j] + SHOULDER + 0.45;
      const [d, h] = [[-w, -0.45], [-w * 0.55, -0.95], [-w * 0.42, -2.2], [w * 0.42, -2.2], [w * 0.55, -0.95], [w, -0.45]][c];
      spot(track, i, d, h, out);
      out[4] = c * 2.4;
      out[5] = 0;
      out[6] = 0;
    }
  });
}

export function addMeshes(scene, list, mat, { cast = false, receive = true } = {}) {
  return list.map((g) => {
    const m = new THREE.Mesh(g, mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    m.matrixAutoUpdate = false;
    scene.add(m);
    return m;
  });
}
