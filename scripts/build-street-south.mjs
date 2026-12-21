/**
 * 產生台北街頭的永和、中和延伸地圖（© OpenStreetMap contributors, ODbL）。
 *
 *   npm run snapshot:south                下載並更新 games/taipei-street/data/south-*.json
 *   npm run snapshot:south -- --raw DIR   把原始回應存到 DIR，已存在時直接重用
 *
 * 只給台北街頭使用，通勤機車的快照不受影響。範圍在 games/taipei-street/config.js 的 SOUTH；
 * 店家請另外執行 npm run snapshot:shops -- --south。不需要 API Key。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { OVERPASS_ENDPOINTS } from '../games/taipei-commute/config.js';
import { roadsQuery, elementsToSnapshot } from '../games/taipei-commute/map/osm.js';
import { toXY } from '../games/taipei-commute/map/projection.js';
import { bounds, simplify } from '../games/taipei-commute/map/geom.js';
import { SOUTH } from '../games/taipei-street/config.js';

const env = new URL('../.env', import.meta.url);
const at = process.argv.indexOf('--raw');
const raw = at > 0 ? path.resolve(process.argv[at + 1]) : null;
if (raw) fs.mkdirSync(raw, { recursive: true });
const own = process.env.OVERPASS_ENDPOINTS || (fs.existsSync(env) && fs.readFileSync(env, 'utf8').match(/^OVERPASS_ENDPOINTS=(.+)$/m)?.[1]);
const hosts = own ? own.split(',').map((s) => s.trim()).filter(Boolean) : OVERPASS_ENDPOINTS;
const box = SOUTH.join(',');

async function overpass(name, query) {
  const file = raw && path.join(raw, `${name}.json`);
  if (file && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let i = 0; i < 6; i++) {
    const host = hosts[i % hosts.length];
    try {
      const res = await fetch(host, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'arcade-hub-snapshot' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(120000)
      });
      const text = await res.text();
      const json = res.ok && text.trimStart().startsWith('{') ? JSON.parse(text) : null;
      if (json && !json.remark) {
        if (file) fs.writeFileSync(file, text);
        return json;
      }
      console.log(`· ${name}：${new URL(host).hostname} ${json?.remark || res.status}`);
    } catch (err) {
      console.log(`· ${name}：${err.message}`);
    }
    await new Promise((r) => { setTimeout(r, 6000); });
  }
  throw new Error(`${name} 下載失敗，既有快照未變更`);
}

const roads = await overpass('roads', roadsQuery(SOUTH));
const areas = await overpass('areas', `[out:json][timeout:120];(way["leisure"="park"](${box});way["natural"="water"](${box}););out tags geom qt;relation["natural"="water"](${box});out geom qt;`);
const houses = await overpass('buildings', `[out:json][timeout:120];way["building"](${box});out tags geom qt;`);

const meta = { source: '© OpenStreetMap contributors', license: 'ODbL 1.0 https://opendatacommons.org/licenses/odbl/', osmTimestamp: roads.osm3s?.timestamp_osm_base || '', regions: [SOUTH] };
const snap = elementsToSnapshot(roads.elements, meta);
if (snap.features.length < 1500) throw new Error(`只有 ${snap.features.length} 條道路，資料異常，既有快照未變更`);

const ring = (geom, eps) => simplify(geom.map((g) => toXY(g.lon, g.lat)), eps).map((p) => p.map((v) => Math.round(v * 10) / 10));
/** 把 multipolygon 的外環線段接成封閉環 */
function stitch(members) {
  const parts = members.filter((m) => m.role !== 'inner' && m.geometry?.length > 1).map((m) => [...m.geometry]);
  const same = (a, b) => a.lat === b.lat && a.lon === b.lon;
  const out = [];
  while (parts.length) {
    const cur = parts.pop();
    for (let i = 0; i < parts.length && !same(cur[0], cur.at(-1)); i++) {
      const p = parts[i];
      if (same(p[0], cur.at(-1))) cur.push(...p.slice(1));
      else if (same(p.at(-1), cur.at(-1))) cur.push(...p.reverse().slice(1));
      else continue;
      parts.splice(i, 1);
      i = -1;
    }
    if (cur.length > 3) out.push(cur);
  }
  return out;
}
const [S, W, N, E] = SOUTH;
const [X0, Y0, X1, Y1] = bounds([toXY(W, S), toXY(E, N)], 400);
/** 裁到地圖範圍，避免整條河都放進來 */
function clip(pts) {
  for (const [axis, v, sign] of [[0, X0, 1], [0, X1, -1], [1, Y0, 1], [1, Y1, -1]]) {
    pts = pts.flatMap((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const da = (a[axis] - v) * sign;
      const db = (b[axis] - v) * sign;
      const t = da / (da - db);
      return [...(da >= 0 ? [a] : []), ...(da >= 0 !== db >= 0 ? [a.map((q, k) => Math.round((q + (b[k] - q) * t) * 10) / 10)] : [])];
    });
  }
  return pts;
}

const buildings = [];
for (const e of houses.elements) {
  const pts = ring(e.geometry, 0.6).slice(0, -1);
  if (pts.length > 2) buildings.push([Math.round(parseFloat(e.tags.height) || (parseFloat(e.tags['building:levels']) || 0) * 3.2), ...pts.flat()]);
}
const parks = [];
const water = [];
for (const e of areas.elements) {
  const wet = e.tags?.natural === 'water';
  for (const g of e.type === 'relation' ? stitch(e.members) : [e.geometry]) {
    const pts = clip(ring(g, wet ? 4 : 2));
    if (pts.length > 3) (wet ? water : parks).push(pts.flat());
  }
}

const write = (name, data) => {
  const text = JSON.stringify(data);
  fs.writeFileSync(new URL(`../games/taipei-street/data/${name}`, import.meta.url), text);
  console.log(`✅ ${name}：${(text.length / 1024).toFixed(0)} KB，壓縮後 ${(zlib.gzipSync(text).length / 1024).toFixed(0)} KB`);
};
write('south-roads.json', snap);
write('south-scenery.json', { meta, units: 'meters from taipei-commute config.ORIGIN', buildings, parks, water });
console.log(`   道路 ${snap.features.length}、號誌 ${snap.signals.length}、站牌 ${snap.busStops.length}、建物 ${buildings.length}、公園 ${parks.length}、水域 ${water.length}`);
