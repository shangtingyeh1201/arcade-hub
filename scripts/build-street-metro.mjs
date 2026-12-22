/**
 * 產生台北街頭的捷運資料：高架軌道中心線與車站（軌道 © OpenStreetMap contributors, ODbL）。
 *
 *   npm run snapshot:metro                下載軌道並更新 games/taipei-street/data/metro.json
 *   npm run snapshot:metro -- --raw DIR   把原始回應存到 DIR/metro.json，已存在時直接重用
 *
 * 車站位置在下方表格維護，產生時吸附到最近的軌道上，屬近似值。不需要 API Key。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { OVERPASS_ENDPOINTS } from '../games/taipei-commute/config.js';
import { toXY } from '../games/taipei-commute/map/projection.js';
import { along, cumulative, simplify } from '../games/taipei-commute/map/geom.js';
import { SOUTH } from '../games/taipei-street/config.js';

const NORTH = [[25.028, 121.505, 25.085, 121.585], [25.056, 121.492, 25.07, 121.5055]];
const EDGE = 380; // 地圖外再留一段，列車才不會在看得見的地方消失
const STEP = 10;
const RAIL = 12; // 高架軌面高度
const SLOPE = 0.055;

/** 路線：OSM 名稱、顏色、每列車節數與車長、是否有高架段 */
const LINES = [
  { id: 'BR', name: '文湖線', osm: /文湖線/, color: '#c48c31', cars: 4, len: 13.6 },
  { id: 'R', name: '淡水信義線', osm: /淡水信義線/, color: '#e3002c', cars: 6, len: 23.2 },
  { id: 'G', name: '松山新店線', osm: /松山新店線/, color: '#008659' },
  { id: 'O', name: '中和新蘆線', osm: /中和新蘆線/, color: '#f8b61c' },
  { id: 'BL', name: '板南線', osm: /板南線/, color: '#0070bd' },
  { id: 'Y', name: '環狀線', osm: /環狀線/, color: '#fedb00', cars: 4, len: 17 }
];

/** 站名、編號、緯度、經度 */
const STATIONS = [
  ['科技大樓', 'BR08', 25.02613, 121.5435], ['大安', 'BR09 R05', 25.0331, 121.5436], ['忠孝復興', 'BR10 BL15', 25.04163, 121.54377], ['南京復興', 'BR11 G16', 25.05228, 121.54406],
  ['中山國中', 'BR12', 25.06083, 121.54421], ['松山機場', 'BR13', 25.06306, 121.5517], ['大直', 'BR14', 25.07947, 121.54683], ['劍南路', 'BR15', 25.08483, 121.5556],
  ['西湖', 'BR16', 25.0822, 121.5672], ['港墘', 'BR17', 25.08006, 121.5751], ['文德', 'BR18', 25.0785, 121.5849],
  ['象山', 'R02', 25.0327, 121.5698], ['台北101/世貿', 'R03', 25.033, 121.5636], ['信義安和', 'R04', 25.0333, 121.5529], ['大安森林公園', 'R06', 25.0335, 121.5347],
  ['東門', 'R07 O06', 25.0338, 121.5288], ['中正紀念堂', 'R08 G10', 25.0327, 121.5183], ['台大醫院', 'R09', 25.0416, 121.516], ['台北車站', 'R10 BL12', 25.0463, 121.5175],
  ['中山', 'R11 G14', 25.0527, 121.5204], ['雙連', 'R12', 25.0577, 121.5206], ['民權西路', 'R13 O11', 25.0625, 121.5193], ['圓山', 'R14', 25.0713, 121.5201], ['劍潭', 'R15', 25.0847, 121.525],
  ['西門', 'BL11 G12', 25.0421, 121.5083], ['善導寺', 'BL13', 25.0448, 121.5233], ['忠孝新生', 'BL14 O07', 25.0423, 121.5329], ['忠孝敦化', 'BL16', 25.0415, 121.5512],
  ['國父紀念館', 'BL17', 25.0413, 121.5578], ['市政府', 'BL18', 25.0411, 121.5657], ['永春', 'BL19', 25.0408, 121.5762],
  ['松山', 'G19', 25.05, 121.5778], ['南京三民', 'G18', 25.0515, 121.564], ['台北小巨蛋', 'G17', 25.0518, 121.5516], ['松江南京', 'G15 O08', 25.052, 121.533], ['北門', 'G13', 25.0495, 121.5102],
  ['小南門', 'G11', 25.0356, 121.5109], ['古亭', 'G09 O05', 25.0263, 121.5229], ['台電大樓', 'G08', 25.0207, 121.5282], ['公館', 'G07', 25.0147, 121.5342], ['萬隆', 'G06', 25.0019, 121.5392], ['景美', 'G05', 24.9929, 121.5409],
  ['南勢角', 'O01', 24.9899, 121.5092], ['景安', 'O02 Y11', 24.9938, 121.5051], ['永安市場', 'O03', 25.0029, 121.5111], ['頂溪', 'O04', 25.0138, 121.5155],
  ['行天宮', 'O09', 25.0595, 121.5332], ['中山國小', 'O10', 25.0627, 121.5264], ['大橋頭', 'O12', 25.0633, 121.5127], ['台北橋', 'O13', 25.0631, 121.5006],
  ['十四張', 'Y08', 24.98435, 121.5273], ['秀朗橋', 'Y09', 24.9903, 121.5249], ['景平', 'Y10', 24.9918, 121.5168], ['中和', 'Y12', 25.0019, 121.4966], ['橋和', 'Y13', 25.0043, 121.4904], ['中原', 'Y14', 25.0083, 121.4843]
];

const env = new URL('../.env', import.meta.url);
const at = process.argv.indexOf('--raw');
const raw = at > 0 ? path.resolve(process.argv[at + 1]) : null;
const own = process.env.OVERPASS_ENDPOINTS || (fs.existsSync(env) && fs.readFileSync(env, 'utf8').match(/^OVERPASS_ENDPOINTS=(.+)$/m)?.[1]);
const hosts = own ? own.split(',').map((s) => s.trim()).filter(Boolean) : OVERPASS_ENDPOINTS;

async function download() {
  const file = raw && path.join(raw, 'metro.json');
  if (file && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const query = '[out:json][timeout:60];way["railway"="subway"](24.98,121.47,25.09,121.59);out tags geom qt;';
  for (let i = 0; i < 5; i++) {
    const host = hosts[i % hosts.length];
    try {
      const res = await fetch(host, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'arcade-hub-snapshot' }, body: 'data=' + encodeURIComponent(query), signal: AbortSignal.timeout(60000) });
      const text = await res.text();
      if (res.ok && text.trimStart().startsWith('{')) {
        if (file) {
          fs.mkdirSync(raw, { recursive: true });
          fs.writeFileSync(file, text);
        }
        return JSON.parse(text);
      }
      console.log(`· ${new URL(host).hostname} ${res.status}`);
    } catch (err) {
      console.log(`· ${err.message}`);
    }
    await new Promise((r) => { setTimeout(r, 5000 * 2 ** i); });
  }
  throw new Error('軌道下載失敗，既有資料未變更');
}

const boxes = [...NORTH, SOUTH].map(([s, w, n, e]) => [...toXY(w, s), ...toXY(e, n)]);
const inside = ([x, y], pad) => boxes.some((b) => x > b[0] - pad && x < b[2] + pad && y > b[1] - pad && y < b[3] + pad);
const round = (v, k = 10) => Math.round(v * k) / k;
const osm = await download();

/** 一條路線的所有軌道；depth 為 0 是地下 */
const tracks = (line) => osm.elements
  .filter((w) => line.osm.test(w.tags.name || '') && !w.tags.service)
  .map((w) => ({ up: Boolean(w.tags.bridge), under: Boolean(w.tags.tunnel), ends: [w.geometry[0], w.geometry.at(-1)].map((g) => `${g.lat},${g.lon}`), pts: w.geometry.map((g) => toXY(g.lon, g.lat)) }));

/** 把首尾相接的線段串成長軌道，每 STEP 公尺取樣 */
function chains(ways) {
  const left = [...ways].map((w) => ({ ...w, tag: w.pts.map(() => (w.under ? 0 : w.up ? 2 : 1)) }));
  const out = [];
  while (left.length) {
    const cur = left.pop();
    for (let i = 0; i < left.length; i++) {
      const w = left[i];
      const flip = () => ({ ...w, ends: [...w.ends].reverse(), pts: [...w.pts].reverse(), tag: [...w.tag].reverse() });
      const next = w.ends[0] === cur.ends[1] ? w : w.ends[1] === cur.ends[1] ? flip() : null;
      const prev = next ? null : w.ends[1] === cur.ends[0] ? w : w.ends[0] === cur.ends[0] ? flip() : null;
      if (!next && !prev) continue;
      const [a, b] = next ? [cur, next] : [prev, cur];
      Object.assign(cur, { pts: [...a.pts, ...b.pts.slice(1)], tag: [...a.tag, ...b.tag.slice(1)], ends: [a.ends[0], b.ends[1]] });
      left.splice(i, 1);
      i = -1;
    }
    const cum = cumulative(cur.pts);
    const list = [];
    for (let s = 0, k = 0; s <= cum.at(-1); s += STEP) {
      while (k < cum.length - 2 && cum[k + 1] < s) k++;
      list.push({ ...along(cur.pts, cum, s), tag: Math.max(cur.tag[k], cur.tag[k + 1]) });
    }
    if (list.length > 6) out.push(list);
  }
  return out.sort((a, b) => b.length - a.length);
}

/** 上下行併成中心線：找對向軌道取中點，gap 是兩軌間距 */
function centre(list) {
  const done = [];
  const runs = [];
  for (const c of list) {
    const others = list.filter((o) => o !== c).flat();
    let run = [];
    const flush = () => {
      if (run.length > 12) runs.push(run);
      run = [];
    };
    for (const p of c) {
      if (done.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 24)) {
        flush();
        continue;
      }
      let best = null;
      for (const q of others) {
        const f = (q.x - p.x) * p.hx + (q.y - p.y) * p.hy;
        const l = (q.x - p.x) * p.hy - (q.y - p.y) * p.hx;
        if (Math.abs(f) > STEP || Math.abs(l) > 22 || Math.abs(l) < 1.5 || Math.abs(q.hx * p.hx + q.hy * p.hy) < 0.9) continue;
        if (!best || Math.abs(l) < Math.abs(best)) best = l;
      }
      run.push({ x: p.x + (p.hy * (best || 0)) / 2, y: p.y - (p.hx * (best || 0)) / 2, gap: Math.abs(best || 0), tag: p.tag });
    }
    flush();
    done.push(...runs.flat());
  }
  return runs;
}

/** 移動平均，去掉取樣造成的鋸齒 */
const smooth = (run, key, r) => run.map((_, i) => {
  const k = Math.min(r, i, run.length - 1 - i);
  let sum = 0;
  for (let j = i - k; j <= i + k; j++) sum += run[j][key];
  return sum / (k * 2 + 1);
});

/** 大地圖用的路線走向（含地下段） */
const paths = [];
const lines = [];
const all = new Map();
for (const line of LINES) {
  const runs = centre(chains(tracks(line)));
  all.set(line.id, runs.flat());
  const out = [];
  for (const run of runs) {
    let leg = [];
    const end = () => {
      if (leg.length > 8) paths.push({ id: line.id, pts: simplify(leg, 8).flat().map((v) => Math.round(v)) });
      leg = [];
    };
    for (const p of run) {
      if (inside([p.x, p.y], 200)) leg.push([p.x, p.y]);
      else end();
    }
    end();
    const [x, y, gap] = [smooth(run, 'x', 2), smooth(run, 'y', 2), smooth(run, 'gap', 4)];
    // 從最近的地下段往外爬坡
    const low = run.map((p) => p.tag === 0);
    const d = run.map((_, i) => (low[i] ? 0 : Infinity));
    for (let i = 1; i < d.length; i++) d[i] = Math.min(d[i], d[i - 1] + STEP);
    for (let i = d.length - 2; i >= 0; i--) d[i] = Math.min(d[i], d[i + 1] + STEP);
    let cur = [];
    const flush = () => {
      if (cur.length > 14) out.push(cur.flat());
      cur = [];
    };
    run.forEach((_, i) => {
      if (low[i] || !inside([x[i], y[i]], EDGE)) flush();
      else cur.push([round(x[i]), round(y[i]), round(Math.min(RAIL, d[i] * SLOPE), 100), round(Math.max(3.6, gap[i]), 10)]);
    });
    flush();
  }
  lines.push({ id: line.id, name: line.name, color: line.color, ...(line.cars ? { cars: line.cars, len: line.len } : {}), runs: out });
}

const stations = STATIONS.map(([name, code, lat, lon]) => {
  const p = toXY(lon, lat);
  const codes = code.split(' ');
  let best = null;
  for (const c of codes) {
    const line = c.replace(/\d+/, '');
    for (const q of all.get(line)) {
      const d = Math.hypot(q.x - p[0], q.y - p[1]);
      const up = q.tag === 2;
      const score = d + (up ? 0 : 40); // 轉乘站以高架站體為主
      if (!best || score < best.score) best = { score, d, q, up };
    }
  }
  if (!best || best.d > 130) throw new Error(`${name} 離軌道 ${best?.d.toFixed(0)} 公尺，請檢查座標`);
  return { name, codes, x: round(best.q.x), y: round(best.q.y), up: best.up, off: Math.round(best.d) };
});
for (const s of stations) if (s.off > 60) console.log(`· ${s.name} 往軌道移動 ${s.off} 公尺`);

const text = JSON.stringify({
  meta: { source: '© OpenStreetMap contributors', license: 'ODbL 1.0 https://opendatacommons.org/licenses/odbl/', note: '車站位置為近似值' },
  units: 'meters from taipei-commute config.ORIGIN; runs = [x, y, rail height, track gap] * n',
  step: STEP,
  lines,
  paths,
  stations: stations.map(({ off, ...s }) => s)
});
fs.writeFileSync(new URL('../games/taipei-street/data/metro.json', import.meta.url), text);
console.log(`✅ metro.json：${(text.length / 1024).toFixed(0)} KB，壓縮後 ${(zlib.gzipSync(text).length / 1024).toFixed(0)} KB`);
for (const l of lines) console.log(`   ${l.name}：高架 ${l.runs.length} 段，${l.runs.map((r) => `${((r.length / 4) * STEP / 1000).toFixed(1)}km z${Math.min(...r.filter((_, i) => i % 4 === 2))}-${Math.max(...r.filter((_, i) => i % 4 === 2))} gap${Math.min(...r.filter((_, i) => i % 4 === 3))}-${Math.max(...r.filter((_, i) => i % 4 === 3))}`).join('、')}`);
console.log(`   車站 ${stations.length} 座，高架 ${stations.filter((s) => s.up).map((s) => s.name).join('、')}`);
