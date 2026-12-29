/**
 * 產生《台灣疾速：環島競飆》的賽道資料（games/taiwan-racer/tracks/data/*.json）。
 *
 *   npm run snapshot:racer                   重新下載並更新全部賽道
 *   npm run snapshot:racer -- --only beiyi   只更新一條
 *   npm run snapshot:racer -- --raw DIR      把下載的原始資料存到 DIR，之後可重用
 *
 * 路形與路寬：正射影像實測（scripts/racer/survey/）或 OpenStreetMap（Overpass API）；
 * 街道與樓房：OpenStreetMap；高度：AWS Terrain Tiles。都不需要金鑰。
 * 新增賽道的方法寫在 games/taiwan-racer/tracks/sources.js。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRACK_SOURCES } from '../games/taiwan-racer/tracks/sources.js';
import { makeProjection } from '../games/taiwan-racer/tracks/projection.js';
import { overpass, elevation, roadGraph, legPath, drivePath } from './racer/fetch.mjs';
import { resample, relax, soften, minRadius, fitHeights, gridHeights } from './racer/shape.mjs';
import { MARKS, placeMarks } from './racer/marks.mjs';
import { townNear } from './racer/town.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'games/taiwan-racer/tracks/data');
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : null;
};
const rawDir = arg('--raw') && path.resolve(arg('--raw'));
if (rawDir) fs.mkdirSync(rawDir, { recursive: true });
const only = arg('--only');
const STEP = 3;

/** 由 [位置, 值…] 的表內插 */
function table(keys, u, col = 1) {
  let k = keys.findIndex((q) => q[0] > u);
  if (k < 0) return keys.at(-1)[col];
  if (k === 0) k = 1;
  const [a, b] = [keys[k - 1], keys[k]];
  return a[col] + ((b[col] - a[col]) * (u - a[0])) / (b[0] - a[0] || 1);
}

/** 真實道路的經緯度折線，帶著路寬與分向線位置 */
async function centreLine(src) {
  if (src.survey) {
    const data = JSON.parse(fs.readFileSync(path.join(root, `scripts/racer/survey/${src.id}.json`), 'utf8'));
    return data.line.map(([lon, lat, half, cen], i) => ({ lon, lat, half, cen, u: i * data.step }));
  }
  const raw = await overpass(src.id, `[out:json][timeout:60];way[${src.match}](${src.bbox.join(',')});out tags geom;`, { root, rawDir });
  if (src.via) return drivePath(raw.elements, src.via);
  const line = [];
  for (const leg of src.legs) {
    const ways = raw.elements.filter((w) => !leg.name || new RegExp(leg.name).test(w.tags?.name || ''));
    line.push(...legPath(roadGraph(ways, !!leg.name), leg.from, leg.to));
  }
  return line;
}

async function build(src) {
  const kinds = 'motorway|trunk|primary|secondary|tertiary|residential|unclassified|service';
  const box4 = src.bbox.join(',');
  const [line, town] = await Promise.all([
    centreLine(src),
    overpass(`${src.id}_town`, `[out:json][timeout:80];(way["highway"~"^(${kinds})(_link)?$"](${box4});way["building"](${box4});relation["building"](${box4}););out tags geom;`, { root, rawDir })
  ]);
  const lon = line.reduce((a, p) => a + p.lon, 0) / line.length;
  const lat = line.reduce((a, p) => a + p.lat, 0) / line.length;
  const origin = { lon: +lon.toFixed(5), lat: +lat.toFixed(5) };
  const proj = makeProjection(origin, 1);

  // 1. 投影成公尺；u 記住每一點在量測路線上的位置
  let run = 0;
  let pts = line.map((p, i) => {
    const [x, y] = proj.toXY(p.lon, p.lat);
    if (i) {
      const [a, b] = proj.toXY(line[i - 1].lon, line[i - 1].lat);
      run += Math.hypot(x - a, y - b);
    }
    return { x, y, half: p.half ?? (src.width || 7) / 2, cen: p.cen ?? 0, u: p.u ?? run, tunnel: p.tunnel ? 1 : 0, bridge: p.bridge ? 1 : 0 };
  });
  const total = pts.at(-1).u;
  if (src.closed) {
    // 頭尾是同一點：拿掉重複的，再等距取樣到接縫
    pts = resample(pts, STEP, false);
    const gap = Math.hypot(pts[0].x - pts.at(-1).x, pts[0].y - pts.at(-1).y);
    if (gap < STEP * 0.6) pts.pop();
  } else pts = resample(pts, STEP, false);
  if (src.trim) pts = pts.filter((p) => p.u >= src.trim[0] && p.u <= src.trim[1]);
  pts.forEach((p) => { p.ox = p.x; p.oy = p.y; });

  // 2. 路寬表：左右緣換成中心與半寬
  if (src.widths) {
    pts.forEach((p) => { p.half = (table(src.widths, p.u, 2) - table(src.widths, p.u, 1)) / 2; p.side = (table(src.widths, p.u, 2) + table(src.widths, p.u, 1)) / 2; });
    const n = pts.length;
    const moved = pts.map((p, i) => {
      const a = pts[(i - 2 + n) % n];
      const b = pts[(i + 2) % n];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { x: p.x + ((b.y - a.y) / l) * p.side, y: p.y - ((b.x - a.x) / l) * p.side };
    });
    pts.forEach((p, i) => { Object.assign(p, moved[i], { ox: moved[i].x, oy: moved[i].y }); });
  }
  const before = minRadius(pts, STEP, src.closed);
  // 地圖把市區路口畫成直角：照車子轉彎的弧度修圓，其餘不動
  if (src.minR) {
    pts = relax(pts, { step: STEP, minR: src.minR, gap: 0, closed: src.closed });
    const [sx, sy] = [soften(pts, 'x', 1.1, src.closed), soften(pts, 'y', 1.1, src.closed)];
    pts.forEach((p, i) => { p.x = sx[i]; p.y = sy[i]; });
  }
  pts.forEach((p, i) => { p.s = i * STEP; });

  // 3. 量測位置 → 賽道距離
  const toS = (u) => {
    const v = Math.min(u, total);
    let best = 0;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      if (a.u <= v && b.u >= v) return a.s + ((v - a.u) / (b.u - a.u || 1)) * STEP;
      if (b.u <= v && b.u >= pts[best].u) best = i;
    }
    return v <= pts[0].u ? 0 : pts[best].s;
  };
  const marks = MARKS[src.id];
  const sections = [];
  if (marks?.sections) for (const [type, a, b, name] of marks.sections) sections.push({ type, from: +toS(a).toFixed(1), to: +(b >= total - 2 ? pts.length * STEP : toS(b)).toFixed(1), name });
  else {
    for (const type of ['tunnel', 'bridge']) {
      let from = -1;
      for (let i = 0; i <= pts.length; i++) {
        const on = i < pts.length && pts[i][type] > 0.5;
        if (on && from < 0) from = i;
        if (!on && from >= 0) {
          if ((i - from) * STEP >= 15) sections.push({ type, from: from * STEP, to: i * STEP, name: '' });
          from = -1;
        }
      }
    }
  }

  // 4. 路面高度
  const height = async (x, y) => elevation(...proj.toLonLat(x, y), 14, rawDir);
  if (src.profile) {
    pts.forEach((p) => { p.raw = table(src.profile, p.u); });
    const h = soften(pts, 'raw', 26 / STEP, src.closed);
    pts.forEach((p, i) => { p.h = h[i]; });
  } else {
    const inside = (s, types, pad) => sections.some((q) => types.includes(q.type) && s > q.from - pad && s < q.to + pad);
    await Promise.all(pts.map(async (p) => {
      p.raw = Math.max(3.5, await height(p.ox, p.oy));
      // 隧道與橋附近的高度是山頂或谷底，不是路面，改由兩端內插
      p.weight = inside(p.s, ['tunnel', 'gallery'], 40) || inside(p.s, ['bridge'], 20) ? 0 : 1;
    }));
    fitHeights(pts, STEP, src.maxGrade, src.closed, 60);
  }

  // 5. 兩側地形與遠山
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const near = src.flat ? null : await gridHeights(box, 460, 25, height);
  const cx = (box[0] + box[2]) / 2;
  const cy = (box[1] + box[3]) / 2;
  const far = await gridHeights([cx, cy, cx, cy], 18000, 400, (x, y) => elevation(...proj.toLonLat(x, y), 11, rawDir));

  // 6. 街道、樓房與現場標記
  const around = townNear(town.elements, proj, pts, !!src.flat);
  const len = pts.length * STEP - (src.closed ? 0 : STEP);
  const cm = (key) => pts.map((p) => Math.round(p[key] * 100));
  const out = {
    type: 'FeatureCollection',
    meta: {
      source: `道路、街道與樓房 © OpenStreetMap contributors；${src.survey ? '路形與路寬由國土測繪中心正射影像量測；' : src.widths ? '路寬由國土測繪中心正射影像量測；' : ''}高度 AWS Terrain Tiles（Mapzen, SRTM 等）`,
      license: 'ODbL 1.0 https://opendatacommons.org/licenses/odbl/',
      osmTimestamp: town.osm3s?.timestamp_osm_base || ''
    },
    features: [{
      type: 'Feature',
      properties: { id: src.id, closed: !!src.closed, origin, scale: 1, length: len, half: cm('half'), centre: cm('cen'), sections, marks: placeMarks(marks, toS) },
      geometry: {
        type: 'LineString',
        coordinates: pts.map((p) => [...proj.toLonLat(p.x, p.y).map((v) => +v.toFixed(7)), +p.h.toFixed(2)])
      }
    }],
    terrain: { near, far },
    town: around
  };
  if (JSON.stringify(out).includes('null,null')) throw new Error(`${src.id} 有缺少的數值`);
  const file = path.join(outDir, `${src.id}.json`);
  fs.writeFileSync(file, JSON.stringify(out));
  const hs = pts.map((p) => p.h);
  let grade = 0;
  for (let i = 1; i < pts.length; i++) grade = Math.max(grade, Math.abs(hs[i] - hs[i - 1]) / STEP);
  const moved = Math.max(...pts.map((p) => Math.hypot(p.x - p.ox, p.y - p.oy)));
  const ws = pts.map((p) => p.half * 2).sort((a, b) => a - b);
  console.log(
    `✅ ${src.id}：${(len / 1000).toFixed(2)} 公里，路寬 ${ws[0].toFixed(1)}～${ws.at(-1).toFixed(1)}（中位 ${ws[ws.length >> 1].toFixed(1)}）公尺，海拔 ${Math.min(...hs).toFixed(0)}～${Math.max(...hs).toFixed(0)}（起 ${hs[0].toFixed(0)}、終 ${hs.at(-1).toFixed(0)}），` +
    `最大坡 ${(grade * 100).toFixed(1)}%，最小半徑 ${before.toFixed(0)}→${minRadius(pts, STEP, src.closed).toFixed(0)}，最多移動 ${moved.toFixed(1)} 公尺，` +
    `隧道／橋 ${sections.length} 段，街道 ${around.streets.length} 段，樓房 ${around.buildings.length} 棟，${(fs.statSync(file).size / 1024).toFixed(0)} KB`
  );
}

fs.mkdirSync(outDir, { recursive: true });
const jobs = TRACK_SOURCES.filter((s) => !only || s.id === only);
if (!jobs.length) throw new Error(`找不到賽道：${only}`);
const results = await Promise.allSettled(jobs.map(build));
for (const [i, r] of results.entries()) if (r.status === 'rejected') console.error(`❌ ${jobs[i].id}：${r.reason.stack}`);
if (results.some((r) => r.status === 'rejected')) process.exit(1);
