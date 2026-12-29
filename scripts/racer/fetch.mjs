import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { metres } from '../../games/taiwan-racer/tracks/projection.js';

/** 下載道路與高度資料，並在道路網上找出指定的路段。 */
const HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

function endpoints(root) {
  let list = process.env.OVERPASS_ENDPOINTS;
  const env = path.join(root, '.env');
  if (!list && fs.existsSync(env)) list = fs.readFileSync(env, 'utf8').match(/^OVERPASS_ENDPOINTS=(.+)$/m)?.[1];
  return list ? list.split(',').map((s) => s.trim()).filter(Boolean) : HOSTS;
}

export async function overpass(name, query, { root, rawDir }) {
  const file = rawDir && path.join(rawDir, `${name}.json`);
  if (file && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const hosts = endpoints(root);
  for (let i = 0; i < 6; i++) {
    const host = hosts[i % hosts.length];
    try {
      const res = await fetch(host, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'arcade-hub-snapshot' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(90000)
      });
      const text = await res.text();
      if (res.ok && text.trimStart().startsWith('{')) {
        const json = JSON.parse(text);
        if (!json.remark) {
          if (file) fs.writeFileSync(file, text);
          return json;
        }
      }
      console.log(`· ${name}：${new URL(host).hostname} 回應 ${res.status}`);
    } catch (err) {
      console.log(`· ${name}：${err.message}`);
    }
    await sleep(4000 * (i + 1));
  }
  throw new Error('道路資料下載失敗，既有賽道未變更');
}

// ==================== 高度圖磚（Terrarium PNG） ====================
const tiles = new Map();

function decode(b) {
  let o = 8;
  let w = 0;
  let h = 0;
  let ch = 3;
  const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o);
    const type = b.toString('latin1', o + 4, o + 8);
    const d = b.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') {
      w = d.readUInt32BE(0);
      h = d.readUInt32BE(4);
      ch = d[9] === 6 ? 4 : 3;
    } else if (type === 'IDAT') idat.push(d);
    o += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const row = w * ch;
  const px = Buffer.alloc(h * row);
  for (let j = 0; j < h; j++) {
    const f = raw[j * (row + 1)];
    for (let i = 0; i < row; i++) {
      const v = raw[j * (row + 1) + 1 + i];
      const a = i >= ch ? px[j * row + i - ch] : 0;
      const u = j ? px[(j - 1) * row + i] : 0;
      const c = j && i >= ch ? px[(j - 1) * row + i - ch] : 0;
      let p = 0;
      if (f === 1) p = a;
      else if (f === 2) p = u;
      else if (f === 3) p = (a + u) >> 1;
      else if (f === 4) {
        const e = a + u - c;
        const pa = Math.abs(e - a);
        const pb = Math.abs(e - u);
        const pc = Math.abs(e - c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
      }
      px[j * row + i] = v + p;
    }
  }
  return (i, j) => {
    const k = j * row + i * ch;
    return px[k] * 256 + px[k + 1] + px[k + 2] / 256 - 32768;
  };
}

function tile(z, x, y, rawDir) {
  const key = `${z}_${x}_${y}`;
  if (!tiles.has(key)) {
    tiles.set(key, (async () => {
      const file = rawDir && path.join(rawDir, z === 14 ? `dem_${x}_${y}.png` : `dem${z}_${x}_${y}.png`);
      if (file && fs.existsSync(file)) return decode(fs.readFileSync(file));
      for (let i = 0; ; i++) {
        try {
          const res = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, { signal: AbortSignal.timeout(30000) });
          if (!res.ok) throw new Error(`高度圖磚回應 ${res.status}`);
          const b = Buffer.from(await res.arrayBuffer());
          if (file) fs.writeFileSync(file, b);
          return decode(b);
        } catch (err) {
          if (i >= 3) throw err;
          await sleep(1500 * (i + 1));
        }
      }
    })());
  }
  return tiles.get(key);
}

/** 雙線性內插的海拔（公尺） */
export async function elevation(lon, lat, z, rawDir) {
  const n = 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  const fx = ((lon + 180) / 360) * n * 256 - 0.5;
  const fy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * 256 - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const at = async (x, y) => (await tile(z, x >> 8, y >> 8, rawDir))(x & 255, y & 255);
  const [a, b, c, d] = await Promise.all([at(x0, y0), at(x0 + 1, y0), at(x0, y0 + 1), at(x0 + 1, y0 + 1)]);
  const u = fx - x0;
  const v = fy - y0;
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

// ==================== 道路網 ====================
export function roadGraph(ways, named = false) {
  const g = new Map();
  const node = (p) => {
    const k = `${p.lon},${p.lat}`;
    if (!g.has(k)) g.set(k, { p: [p.lon, p.lat], out: [] });
    return k;
  };
  for (const w of ways) {
    for (let i = 1; i < w.geometry.length; i++) {
      const a = node(w.geometry[i - 1]);
      const b = node(w.geometry[i]);
      const d = metres(g.get(a).p, g.get(b).p);
      g.get(a).out.push([b, d, w.tags]);
      g.get(b).out.push([a, d, w.tags]);
    }
  }
  // 同名道路偶爾被短匝道或路口切斷：很近的斷點用較高的代價接起來
  // 限定路名的路段再多接一種：來回車道是分開畫的，允許在兩線之間切換
  for (const [k, n] of g) {
    const reach = n.out.length === 1 ? 130 : named ? 40 : 0;
    if (!reach) continue;
    for (const [j, m] of g) {
      const d = k === j ? 1e9 : metres(n.p, m.p);
      if (d < reach) {
        n.out.push([j, d * 4 + 5, {}]);
        m.out.push([k, d * 4 + 5, {}]);
      }
    }
  }
  return g;
}

export function legPath(g, from, to) {
  const near = (q) => {
    let best = null;
    let bd = Infinity;
    for (const [k, n] of g) {
      const d = metres(n.p, q);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  };
  const s = near(from);
  const t = near(to);
  const dist = new Map([[s, 0]]);
  const prev = new Map();
  const open = new Set([s]);
  while (open.size) {
    let k = null;
    for (const o of open) if (k === null || dist.get(o) < dist.get(k)) k = o;
    if (k === t) break;
    open.delete(k);
    for (const [j, w, tags] of g.get(k).out) {
      const d = dist.get(k) + w;
      if (d < (dist.get(j) ?? Infinity)) {
        dist.set(j, d);
        prev.set(j, [k, tags]);
        open.add(j);
      }
    }
  }
  if (!dist.has(t)) throw new Error(`${from} 到 ${to} 之間接不起來，請檢查 sources.js 的路段`);
  const out = [];
  for (let k = t; k; k = prev.get(k)?.[0]) {
    const tags = prev.get(k)?.[1] || {};
    out.unshift({ lon: g.get(k).p[0], lat: g.get(k).p[1], tunnel: !!tags.tunnel, bridge: !!tags.bridge });
  }
  return out;
}

/** 照單行道的方向，依序經過各個路口走一圈；via 是 [路名, [經度, 緯度], 行進方向] */
export function drivePath(elements, via) {
  const ways = elements.filter((e) => e.type === 'way' && e.geometry && /^(motorway|trunk|primary|secondary|tertiary)/.test(e.tags?.highway || ''));
  const g = new Map();
  const node = (p) => {
    const k = `${p.lon.toFixed(7)},${p.lat.toFixed(7)}`;
    if (!g.has(k)) g.set(k, { p: [p.lon, p.lat], out: [] });
    return k;
  };
  for (const w of ways) {
    const o = w.tags.oneway;
    for (let i = 1; i < w.geometry.length; i++) {
      const a = node(w.geometry[i - 1]);
      const b = node(w.geometry[i]);
      const d = metres(g.get(a).p, g.get(b).p);
      if (o !== '-1') g.get(a).out.push([b, d]);
      if (o !== 'yes') g.get(b).out.push([a, d]);
    }
  }
  const spot = ([name, at, dir]) => {
    let best = null;
    let bd = Infinity;
    for (const w of ways) {
      if (!new RegExp(name).test(w.tags.name || '') || w.tags.oneway === 'no' || !w.tags.oneway) continue;
      for (let i = 1; i < w.geometry.length; i++) {
        let [a, b] = [w.geometry[i - 1], w.geometry[i]];
        if (w.tags.oneway === '-1') [a, b] = [b, a];
        if (!{ w: b.lon < a.lon, e: b.lon > a.lon, s: b.lat < a.lat, n: b.lat > a.lat }[dir]) continue;
        const d = metres([b.lon, b.lat], at);
        if (d < bd) { bd = d; best = node(b); }
      }
    }
    return best;
  };
  const stops = via.map(spot);
  const out = [stops[0]];
  for (let i = 1; i < stops.length; i++) {
    const dist = new Map([[stops[i - 1], 0]]);
    const prev = new Map();
    const open = new Set([stops[i - 1]]);
    while (open.size) {
      let k = null;
      for (const o of open) if (k === null || dist.get(o) < dist.get(k)) k = o;
      if (k === stops[i]) break;
      open.delete(k);
      for (const [j, w] of g.get(k).out) {
        const d = dist.get(k) + w;
        if (d < (dist.get(j) ?? Infinity)) { dist.set(j, d); prev.set(j, k); open.add(j); }
      }
    }
    if (!dist.has(stops[i])) throw new Error(`第 ${i} 個路口接不起來，請檢查 via`);
    const leg = [];
    for (let k = stops[i]; k !== stops[i - 1]; k = prev.get(k)) leg.unshift(k);
    out.push(...leg);
  }
  return out.map((k) => ({ lon: g.get(k).p[0], lat: g.get(k).p[1] }));
}
