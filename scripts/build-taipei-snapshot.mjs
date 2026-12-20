/**
 * 產生台北通勤機車的離線路網快照。
 *
 *   npm run snapshot:taipei              重新下載並更新快照
 *   npm run snapshot:taipei -- --raw DIR 把原始回應存到 DIR，之後可重用、中斷可續傳
 *
 * 要擴充區域：在 games/taipei-commute/config.js 的 SNAPSHOT_REGIONS 加一筆範圍後重跑。
 * 端點可用 .env 的 OVERPASS_ENDPOINTS 覆寫（逗號分隔），不需要任何 API Key。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { SNAPSHOT_REGIONS, OVERPASS_ENDPOINTS, ROUTES } from '../games/taipei-commute/config.js';
import { roadsQuery, elementsToSnapshot } from '../games/taipei-commute/map/osm.js';
import { toXY, toLonLat } from '../games/taipei-commute/map/projection.js';
import { buildGraph } from '../games/taipei-commute/map/graph.js';
import { routeVia } from '../games/taipei-commute/map/pathfind.js';
import { Grid, bounds, nearestOn, cumulative, simplify } from '../games/taipei-commute/map/geom.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'games/taipei-commute/data');
const rawArg = process.argv.indexOf('--raw');
const rawDir = rawArg > 0 ? path.resolve(process.argv[rawArg + 1]) : null;
if (rawDir) fs.mkdirSync(rawDir, { recursive: true });

function endpoints() {
  let list = process.env.OVERPASS_ENDPOINTS;
  const envFile = path.join(root, '.env');
  if (!list && fs.existsSync(envFile)) {
    list = fs.readFileSync(envFile, 'utf8').match(/^OVERPASS_ENDPOINTS=(.+)$/m)?.[1];
  }
  return list ? list.split(',').map((s) => s.trim()).filter(Boolean) : OVERPASS_ENDPOINTS;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(name, query) {
  const file = rawDir && path.join(rawDir, `${name}.json`);
  if (file && fs.existsSync(file)) {
    console.log(`· ${name}：使用既有原始檔`);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  const hosts = endpoints();
  let wait = 5000;
  for (let i = 0; i < 12; i++) {
    const host = hosts[i % hosts.length];
    const t = Date.now();
    try {
      const res = await fetch(host, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'arcade-hub-snapshot' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(150000)
      });
      const text = await res.text();
      if (res.ok && text.trimStart().startsWith('{')) {
        const json = JSON.parse(text);
        if (!json.remark) {
          console.log(`· ${name}：${json.elements.length} 個元素，${((Date.now() - t) / 1000).toFixed(0)} 秒`);
          if (file) fs.writeFileSync(file, text);
          return json;
        }
        console.log(`· ${name}：${json.remark}`);
      } else console.log(`· ${name}：${new URL(host).hostname} 回應 ${res.status}`);
    } catch (err) {
      console.log(`· ${name}：${err.message}`);
    }
    if (i % hosts.length === hosts.length - 1) {
      await sleep(wait);
      wait = Math.min(wait * 2, 60000);
    }
  }
  throw new Error(`${name} 下載失敗，既有快照未變更`);
}

// ==================== 1. 道路 ====================
const elements = [];
let timestamp = '';
for (const [i, region] of SNAPSHOT_REGIONS.entries()) {
  const res = await overpass(`roads-${i}`, roadsQuery(region));
  elements.push(...res.elements);
  timestamp = res.osm3s?.timestamp_osm_base || timestamp;
}
const meta = {
  source: '© OpenStreetMap contributors',
  license: 'ODbL 1.0 https://opendatacommons.org/licenses/odbl/',
  osmTimestamp: timestamp,
  regions: SNAPSHOT_REGIONS
};
const full = elementsToSnapshot(elements, meta);

// ==================== 2. 三條路線與走廊 ====================
const graph = buildGraph(full);
const corridor = new Grid(60);
const lines = [];
for (const r of ROUTES) {
  const route = routeVia(graph, r.via);
  if (!route) throw new Error(`路線「${r.title}」在新資料上找不到路徑，請檢查 config.js 的途經點`);
  console.log(`· ${r.title}：${(route.len / 1000).toFixed(2)} 公里`);
  lines.push(route.pts);
  for (let i = 1; i < route.pts.length; i++) {
    corridor.insert([route.pts[i - 1], route.pts[i]], ...bounds([route.pts[i - 1], route.pts[i]]));
  }
}
const near = (x, y, d) => {
  for (const seg of corridor.query(x, y, d)) if (nearestOn(seg, cumulative(seg), x, y).d <= d) return true;
  return false;
};

const ARTERIAL = /^(motorway|trunk|primary|secondary|tertiary)/;
const features = full.features.filter(
  (f) => ARTERIAL.test(f.properties.highway) || f.geometry.coordinates.some((c) => near(...toXY(...c), 400))
);
const nodeIds = new Set(features.flatMap((f) => f.properties.n));
const wayIds = new Set(features.map((f) => f.id));
const roads = {
  ...full,
  features,
  signals: full.signals.filter((s) => nodeIds.has(s[0])),
  crossings: full.crossings.filter((s) => nodeIds.has(s[0]) && near(...toXY(s[1], s[2]), 400)),
  busStops: full.busStops.filter((s) => near(...toXY(s[1], s[2]), 400)),
  restrictions: full.restrictions.filter((r) => wayIds.has(r[1]) && wayIds.has(r[3]))
};

// ==================== 3. 建物、公園與河面 ====================
const around = lines
  .map((l) => simplify(l, 25).map(([x, y]) => toLonLat(x, y)).map(([lo, la]) => `${la.toFixed(5)},${lo.toFixed(5)}`).join(','));
const scenery = [];
for (const [i, a] of around.entries()) {
  scenery.push(...(await overpass(`buildings-${i}`, `[out:json][timeout:120];way["building"](around:110,${a});out tags geom qt;`)).elements);
}
for (const [i, b] of SNAPSHOT_REGIONS.entries()) {
  const box = b.join(',');
  scenery.push(...(await overpass(`areas-${i}`,
    `[out:json][timeout:120];(way["leisure"="park"](${box});way["natural"="water"](${box}););out tags geom qt;relation["natural"="water"](${box});out geom qt;`)).elements);
}

const ring = (geom, eps) => {
  const pts = simplify(geom.map((g) => toXY(g.lon, g.lat)), eps);
  return pts.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
};
/** 把 multipolygon 的外環線段接成封閉環 */
function stitch(members) {
  const parts = members.filter((m) => m.role !== 'inner' && m.geometry?.length > 1).map((m) => [...m.geometry]);
  const same = (a, b) => a.lat === b.lat && a.lon === b.lon;
  const rings = [];
  while (parts.length) {
    const cur = parts.pop();
    let grown = true;
    while (grown && !same(cur[0], cur[cur.length - 1])) {
      grown = false;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const end = cur[cur.length - 1];
        if (same(p[0], end)) cur.push(...p.slice(1));
        else if (same(p[p.length - 1], end)) cur.push(...p.reverse().slice(1));
        else continue;
        parts.splice(i, 1);
        grown = true;
        break;
      }
    }
    if (cur.length > 3) rings.push(cur);
  }
  return rings;
}
/** 裁到快照範圍附近，避免整條淡水河都放進來 */
const all = SNAPSHOT_REGIONS.flatMap(([s, w, n, e]) => [toXY(w, s), toXY(e, n)]);
const [X0, Y0, X1, Y1] = bounds(all, 400);
function clipBox(pts) {
  const sides = [[0, X0, 1], [0, X1, -1], [1, Y0, 1], [1, Y1, -1]];
  for (const [axis, v, sign] of sides) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const da = (a[axis] - v) * sign;
      const db = (b[axis] - v) * sign;
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        out.push([Math.round((a[0] + (b[0] - a[0]) * t) * 10) / 10, Math.round((a[1] + (b[1] - a[1]) * t) * 10) / 10]);
      }
    }
    pts = out;
    if (!pts.length) break;
  }
  return pts;
}

const seen = new Set();
const buildings = [];
const parks = [];
const water = [];
for (const e of scenery) {
  const key = e.type + e.id;
  if (seen.has(key)) continue;
  seen.add(key);
  const t = e.tags || {};
  if (t.building) {
    const pts = ring(e.geometry, 0.6).slice(0, -1);
    if (pts.length < 3) continue;
    const h = parseFloat(t.height) || (parseFloat(t['building:levels']) || 0) * 3.2;
    buildings.push([Math.round(h), ...pts.flat()]);
  } else {
    const isWater = t.natural === 'water';
    for (const g of e.type === 'relation' ? stitch(e.members) : [e.geometry]) {
      const pts = clipBox(ring(g, isWater ? 4 : 2));
      if (pts.length > 3) (isWater ? water : parks).push(pts.flat());
    }
  }
}

// ==================== 4. 寫檔（全部成功後才覆寫） ====================
const write = (name, data) => {
  const text = JSON.stringify(data);
  fs.writeFileSync(path.join(outDir, name), text);
  console.log(`✅ ${name}：${(text.length / 1024).toFixed(0)} KB，壓縮後 ${(zlib.gzipSync(text).length / 1024).toFixed(0)} KB`);
};
fs.mkdirSync(outDir, { recursive: true });
write('taipei-roads.json', roads);
write('taipei-scenery.json', { meta, units: 'meters from config.ORIGIN', buildings, parks, water });
console.log(`   道路 ${features.length}、號誌 ${roads.signals.length}、站牌 ${roads.busStops.length}、斑馬線 ${roads.crossings.length}、禁轉 ${roads.restrictions.length}、建物 ${buildings.length}`);
