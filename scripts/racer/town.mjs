import { metres } from '../../games/taiwan-racer/tracks/projection.js';

/** 賽道旁的真實街道與樓房：從 OpenStreetMap 取出、簡化，再換成賽道的公尺座標。 */
const WIDTH = { motorway: 12, trunk: 10, primary: 12, secondary: 12, tertiary: 9, residential: 6.4, unclassified: 6, service: 4.6 };

function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0];
  const [bx, by] = pts.at(-1);
  const l = Math.hypot(bx - ax, by - ay) || 1e-9;
  let far = 0;
  let at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = l < 1e-6 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs((pts[i][0] - ax) * (by - ay) - (pts[i][1] - ay) * (bx - ax)) / l;
    if (d > far) { far = d; at = i; }
  }
  if (far <= eps) return [pts[0], pts.at(-1)];
  return [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)];
}

const area = (p) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0) / 2;

/** 查最近的賽道點：放進格子，幾千棟樓也很快 */
function finder(pts, cell = 40) {
  const grid = new Map();
  pts.forEach((p, i) => {
    const k = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  });
  return (x, y, reach, ok = () => true) => {
    let best = Infinity;
    let at = -1;
    const r = Math.ceil(reach / cell);
    const ci = Math.floor(x / cell);
    const cj = Math.floor(y / cell);
    for (let i = ci - r; i <= ci + r; i++) {
      for (let j = cj - r; j <= cj + r; j++) {
        for (const q of grid.get(`${i},${j}`) || []) {
          if (!ok(pts[q])) continue;
          const d = Math.hypot(pts[q].x - x, pts[q].y - y);
          if (d < best) { best = d; at = q; }
        }
      }
    }
    return [best, at];
  };
}

function split(line, step) {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** 高架道路的高度：主線依層數，匝道由兩端平順接起來 */
function decks(ways, proj, pts, find) {
  const node = new Map();
  const key = (p) => `${p.lon.toFixed(7)},${p.lat.toFixed(7)}`;
  const level = (w) => (w.tags.bridge ? Math.max(1, +(w.tags.layer || 1)) : 0);
  for (const w of ways) {
    const link = /_link$/.test(w.tags.highway);
    const up = level(w);
    w.geometry.forEach((g, i) => {
      const k = key(g);
      if (!node.has(k)) node.set(k, { p: proj.toXY(g.lon, g.lat), near: [], fix: null, up: 0, ground: false });
      const n = node.get(k);
      n.up = Math.max(n.up, up);
      if (!link && !up) n.ground = true;
      if (!link && up) n.main = Math.max(n.main || 0, up);
      if (i) {
        const o = node.get(key(w.geometry[i - 1]));
        const d = metres([w.geometry[i - 1].lon, w.geometry[i - 1].lat], [g.lon, g.lat]) + 0.1;
        n.near.push([o, d]);
        o.near.push([n, d]);
      }
    });
  }
  for (const n of node.values()) {
    const [d, i] = find(n.p[0], n.p[1], 30, (p) => (n.up ? p.h > 4 : p.h < 1.5 && p.h > -1));
    if (n.ground) n.fix = 0;
    else if (d < 3) n.fix = pts[i].h;
    else if (n.main) n.fix = d < 22 && n.main < 2 ? pts[i].h : n.main > 1 ? 15.2 : 8.8;
    n.h = n.fix ?? (n.up ? 8 : 0);
    n.soft = n.main && n.fix !== null && d >= 3;
  }
  for (let it = 0; it < 500; it++) {
    for (const n of node.values()) {
      if (n.fix !== null && !n.soft) continue;
      let s = 0;
      let t = 0;
      for (const [o, d] of n.near) { s += o.h / d; t += 1 / d; }
      if (t) n.h = n.soft ? n.h * 0.4 + (s / t) * 0.45 + n.fix * 0.15 : s / t;
    }
  }
  return (g) => node.get(key(g)).h;
}

/**
 * @param {any[]} raw OpenStreetMap 元素
 * @param {any} proj 投影
 * @param {any[]} pts 賽道點（x, y, h, half）
 * @param {boolean} flat 平地（市區）
 */
export function townNear(raw, proj, pts, flat) {
  const find = finder(pts);
  const dm = (v) => Math.round(v * 10);
  // ---------- 街道 ----------
  const ways = raw.filter((e) => e.type === 'way' && e.geometry && e.tags?.highway && WIDTH[e.tags.highway.replace('_link', '')]);
  const height = flat ? decks(ways, proj, pts, find) : null;
  const streets = [];
  for (const w of ways) {
    if (w.tags.tunnel || +(w.tags.layer || 0) < 0) continue;
    const up = !!w.tags.bridge;
    const link = /_link$/.test(w.tags.highway);
    const lanes = +w.tags.lanes || 0;
    const oneway = w.tags.oneway === 'yes';
    const wide = lanes ? lanes * 3.15 + (up ? 1.6 : 0.6) : link ? 6 : oneway ? Math.min(7, WIDTH[w.tags.highway]) : WIDTH[w.tags.highway.replace('_link', '')];
    const pt = w.geometry.map((g) => [...proj.toXY(g.lon, g.lat), height ? height(g) : 0]);
    const line = [];
    for (let i = 0; i < pt.length; i++) {
      if (!i) { line.push(pt[0]); continue; }
      const n = Math.max(1, Math.ceil(Math.hypot(pt[i][0] - pt[i - 1][0], pt[i][1] - pt[i - 1][1]) / (flat ? 12 : 5)));
      for (let k = 1; k <= n; k++) line.push([0, 1, 2].map((q) => pt[i - 1][q] + ((pt[i][q] - pt[i - 1][q]) * k) / n));
    }
    const raised = flat && line.some((p) => p[2] > 1.5);
    const reach = flat ? (raised ? 420 : 170) : 46;
    let run = [];
    const flush = () => {
      if (run.length > 1) streets.push({ w: dm(wide / 2), n: lanes || (oneway ? 1 : 2), one: oneway ? 1 : 0, up: raised ? 1 : 0, p: run.flatMap((p, i) => [dm(p[0]) - (i ? dm(run[i - 1][0]) : 0), dm(p[1]) - (i ? dm(run[i - 1][1]) : 0), ...(raised ? [dm(p[2])] : [])]) });
      run = [];
    };
    for (const p of line) {
      const [d, i] = find(p[0], p[1], reach + 20);
      // 和賽道重疊的部分不畫；只有高度也接近才算重疊
      const [e, j] = raised ? find(p[0], p[1], 30, (q) => Math.abs(q.h - p[2]) < 3.4) : [d, i];
      const cover = j >= 0 && e < pts[j].half + (raised ? wide / 2 - 0.6 : flat ? 1.5 : 0.4);
      if (d > reach || cover) flush();
      else run.push(p);
    }
    flush();
  }

  // ---------- 樓房 ----------
  const rings = [];
  for (const e of raw) {
    if (!e.tags?.building) continue;
    if (e.geometry) rings.push([e.geometry, e.tags]);
    else for (const m of e.members || []) if (m.role === 'outer' && m.geometry) rings.push([m.geometry, e.tags]);
  }
  const buildings = [];
  for (const [geo, tags] of rings) {
    if (geo.length < 4 || geo[0].lat !== geo.at(-1).lat || geo[0].lon !== geo.at(-1).lon) continue;
    const full = geo.slice(0, -1).map((g) => proj.toXY(g.lon, g.lat));
    const cut = Math.floor(full.length / 2);
    let ring = [...simplify(full.slice(0, cut + 1), 0.7).slice(0, -1), ...simplify([...full.slice(cut), full[0]], 0.7).slice(0, -1)];
    if (ring.length < 3) continue;
    let a = area(ring);
    if (a < 0) { ring = ring.reverse(); a = -a; }
    if (a < 24) continue;
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
    const cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    let near = Infinity;
    let low = Infinity;
    for (const p of split([...ring, ring[0]], 5)) {
      const [d, i] = find(p[0], p[1], 300);
      if (i < 0) continue;
      const room = d - pts[i].half - 1.2;
      near = Math.min(near, room);
      // 高架橋下的房子不能高過橋面；平面道路上的不能壓到路
      const [e, j] = find(p[0], p[1], 24, (q) => q.h > -1);
      if (j >= 0 && e < pts[j].half + 1.8) low = Math.min(low, pts[j].h > 5 && flat ? pts[j].h - 3.2 : 0);
    }
    if (near > (a > 130 ? 260 : 110) || low < 2.8) continue;
    const seed = Math.abs(Math.sin(cx * 12.9898 + cy * 78.233) * 43758.5453) % 1;
    const floors = +tags['building:levels'] || (flat ? (a > 900 ? 8 + seed * 7 : a > 300 ? 6 + seed * 6 : 4 + seed * 2.6) : a > 400 ? 2 : 1 + Math.round(seed * 1.7));
    const h = Math.min(low, parseFloat(tags.height) || floors * 3.3 + 1.2);
    buildings.push([dm(h), ...ring.flatMap((p, i) => [dm(p[0]) - (i ? dm(ring[i - 1][0]) : 0), dm(p[1]) - (i ? dm(ring[i - 1][1]) : 0)])]);
  }
  return { streets, buildings };
}
