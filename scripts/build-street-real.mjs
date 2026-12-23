/**
 * 產生台北街頭的實景街區：用 OSM 官方介面取得一小塊範圍內每一棟建物的輪廓與樓層
 * （© OpenStreetMap contributors, ODbL）。
 *
 *   npm run snapshot:real                下載並更新 games/taipei-street/data/real.json
 *   npm run snapshot:real -- --raw DIR   把原始回應存到 DIR/map.json，已存在時直接重用
 *
 * 沒有標樓層的建物依用途與面積推估。地標外牆與名稱在下方表格維護。不需要 API Key。
 */
import fs from 'node:fs';
import path from 'node:path';
import { toXY } from '../games/taipei-commute/map/projection.js';

const AREA = [121.5395, 25.0375, 121.548, 25.046]; // 東區忠孝復興
/** 外牆樣式，對應 view/textures.js 的 facades() */
const [GRILLE, TILE, CURTAIN, OFFICE, BALCONY, RIBBON, GLASS] = [0, 1, 2, 3, 4, 5, 6];
/** 依實景照片指定的地標：樣式、外牆顏色、樓層（OSM 沒有時）、外牆上的名稱 */
const LOOKS = {
  667841121: { kind: GLASS, color: '#7fa79d' },
  667841122: { kind: GLASS, color: '#7fa79d' },
  667841123: { kind: GLASS, color: '#dcefec', title: 'SOGO復興館' },
  139211591: { kind: RIBBON, color: '#ffffff', levels: 12, title: 'SOGO忠孝館' },
  323665762: { kind: RIBBON, color: '#a58c69' },
  323665770: { kind: OFFICE, color: '#f0ece0' },
  1158619510: { kind: OFFICE, color: '#8f5f49' },
  323665767: { kind: RIBBON, color: '#d9d2c2' }
};
const SKIP = new Set([810555296, 195696221, 669473541, 669473537]); // 車站本身另外建模

const i = process.argv.indexOf('--raw');
const file = i > 0 && path.join(path.resolve(process.argv[i + 1]), 'map.json');
let text;
if (file && fs.existsSync(file)) text = fs.readFileSync(file, 'utf8');
else {
  const res = await fetch(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${AREA.join()}`, { headers: { 'User-Agent': 'arcade-hub-snapshot' }, signal: AbortSignal.timeout(90000) });
  if (!res.ok) throw new Error(`下載失敗 (${res.status})，既有資料未變更`);
  text = await res.text();
  if (file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
}
const { elements } = JSON.parse(text);
const nodes = new Map(elements.filter((e) => e.type === 'node').map((n) => [n.id, toXY(n.lon, n.lat)]));
const ways = new Map(elements.filter((e) => e.type === 'way').map((w) => [w.id, w]));
const [x0, y0] = toXY(AREA[0], AREA[1]);
const [x1, y1] = toXY(AREA[2], AREA[3]);
const box = [x0, y0, x1, y1].map(Math.round);

const ring = (w) => {
  const p = w.nodes.map((n) => nodes.get(n));
  return p.length > 3 && p.every(Boolean) ? p.slice(0, -1) : null;
};
const area = (p) => Math.abs(p.reduce((a, q, k) => a + q[0] * p[(k + 1) % p.length][1] - p[(k + 1) % p.length][0] * q[1], 0)) / 2;
const centre = (p) => [0, 1].map((k) => (Math.min(...p.map((q) => q[k])) + Math.max(...p.map((q) => q[k]))) / 2);
const holds = (poly, [x, y]) => {
  let hit = false;
  for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
    const [ax, ay] = poly[a];
    const [bx, by] = poly[b];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};
const num = (v) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : null);
const seed = (id) => ((id * 2654435761) % 4294967296) / 4294967296;

const all = [];
const add = (id, w, t) => {
  const poly = w && ring(w);
  if (!poly || SKIP.has(id) || t.building === 'roof' || num(t.layer) < 0 || t.location === 'underground' || area(poly) < 9) return;
  const c = centre(poly);
  if (c[0] < box[0] || c[0] > box[2] || c[1] < box[1] || c[1] > box[3]) return;
  all.push({ id, t, poly, area: area(poly), part: Boolean(t['building:part']) && t['building:part'] !== 'no' });
};
for (const w of ways.values()) if (w.tags?.building || w.tags?.['building:part']) add(w.id, w, w.tags);
for (const r of elements) {
  if (r.type !== 'relation' || !r.tags?.building || r.tags.type !== 'multipolygon') continue;
  for (const m of r.members) if (m.role === 'outer' && !all.some((o) => o.id === m.ref)) add(m.ref, ways.get(m.ref), r.tags);
}

// 有細部量體（building:part）的建物改用細部；細部只蓋到一部分時保留原本的輪廓
const parts = all.filter((o) => o.part);
const kept = all.filter((o) => {
  if (o.part) return true;
  const own = parts.filter((p) => holds(o.poly, centre(p.poly)));
  return own.reduce((a, p) => a + p.area, 0) < o.area * 0.6;
});

let guessed = 0;
const storeys = (o) => {
  const n = LOOKS[o.id]?.levels ?? num(o.t['building:levels']);
  if (n) return n;
  guessed++;
  const b = o.t.building;
  if (o.area < 40) return 1;
  if (b === 'school' || b === 'university' || b === 'dormitory') return 4;
  if (o.t.name && o.area > 500 && /大樓|大廈|飯店|酒店|百貨/.test(o.t.name)) return 12;
  if (o.area < 90) return 2 + Math.floor(seed(o.id) * 3);
  return 4 + Math.floor(seed(o.id) * 2);
};
const rows = kept.map((o) => {
  const look = LOOKS[o.id] || {};
  const n = storeys(o);
  const h = num(o.t.height) || 0.4 + n * 3.2;
  const base = (num(o.t['building:min_level']) || 0) * 3.2;
  const r = seed(o.id + 5);
  const kind = look.kind ?? (h > 60 ? CURTAIN : n >= 9 ? [OFFICE, RIBBON, BALCONY, TILE][Math.floor(r * 4)] : n < 3 ? TILE : [GRILLE, TILE, BALCONY][Math.floor(r * 3)]);
  return [Math.round(h * 10) / 10, base >= h ? 0 : Math.round(base * 10) / 10, kind, look.color || 0, look.title || 0, ...o.poly.flat().map((v) => Math.round(v * 10) / 10)];
});
const out = { source: '© OpenStreetMap contributors, ODbL', date: new Date().toISOString().slice(0, 10), areas: [{ name: '東區忠孝復興', box }], buildings: rows };
const target = new URL('../games/taipei-street/data/real.json', import.meta.url);
fs.writeFileSync(target, JSON.stringify(out));
console.log(`${rows.length} 棟建物（${guessed} 棟的樓層是推估），${(fs.statSync(target).size / 1024).toFixed(0)} KB`);
