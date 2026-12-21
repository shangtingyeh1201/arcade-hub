/**
 * 產生台北街頭的真實店家快照（© OpenStreetMap contributors, ODbL）。
 *
 *   npm run snapshot:shops                下載並更新 games/taipei-street/data/shops.json
 *   npm run snapshot:shops -- --raw FILE  把原始回應存到 FILE，已存在時直接重用
 *   npm run snapshot:shops -- --south     改抓永和、中和，寫到 south-shops.json
 *
 * 範圍與通勤機車的 SNAPSHOT_REGIONS 相同；端點可用 .env 的 OVERPASS_ENDPOINTS 覆寫，不需要 API Key。
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { SNAPSHOT_REGIONS, OVERPASS_ENDPOINTS } from '../games/taipei-commute/config.js';
import { toXY } from '../games/taipei-commute/map/projection.js';
import { CATEGORIES } from '../games/taipei-street/city/shops.js';
import { SOUTH } from '../games/taipei-street/config.js';

const south = process.argv.includes('--south');
const regions = south ? [SOUTH] : SNAPSHOT_REGIONS;
const file = south ? 'south-shops.json' : 'shops.json';
const out = new URL(`../games/taipei-street/data/${file}`, import.meta.url);
const env = new URL('../.env', import.meta.url);
const at = process.argv.indexOf('--raw');
const raw = at > 0 ? process.argv[at + 1] : null;
const own = process.env.OVERPASS_ENDPOINTS || (fs.existsSync(env) && fs.readFileSync(env, 'utf8').match(/^OVERPASS_ENDPOINTS=(.+)$/m)?.[1]);
const hosts = own ? own.split(',').map((s) => s.trim()).filter(Boolean) : OVERPASS_ENDPOINTS;

const AMENITY = 'restaurant|cafe|fast_food|food_court|ice_cream|bar|pub|bank|post_office|pharmacy|clinic|dentist|doctors|veterinary|cinema|theatre|karaoke_box|prep_school|language_school|internet_cafe';
const query = `[out:json][timeout:90];(${regions.map((b) => {
  const box = b.join(',');
  return `nwr["shop"]["name"](${box});nwr["amenity"~"^(${AMENITY})$"]["name"](${box});nwr["tourism"~"^(hotel|hostel)$"]["name"](${box});nwr["office"="estate_agent"]["name"](${box});nwr["leisure"~"^(fitness_centre|amusement_arcade)$"]["name"](${box});`;
}).join('')});out center tags qt;`;

async function download() {
  if (raw && fs.existsSync(raw)) return JSON.parse(fs.readFileSync(raw, 'utf8'));
  for (let i = 0; i < 4; i++) {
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
        if (raw) fs.writeFileSync(raw, text);
        return json;
      }
      console.log(`· ${new URL(host).hostname}：${json?.remark || res.status}`);
    } catch (err) {
      console.log(`· ${new URL(host).hostname}：${err.message}`);
    }
  }
  throw new Error('店家資料下載失敗，既有快照未變更');
}

const TYPE = new Map(CATEGORIES.flatMap((c, i) => c.osm.map((k) => [k, i])));
const OTHER = CATEGORIES.findIndex((c) => c.id === 'other');
const cjk = /[\u3400-\u9fff]/;
const ALIAS = { '7-Eleven': '7-ELEVEN', '統一超商': '7-ELEVEN', '全家': '全家便利商店', '全聯': '全聯福利中心', '路易莎': '路易莎咖啡' };

/** 招牌上的店名：連鎖店用品牌名，去掉分店名稱與括號註記 */
function title(t) {
  let n = t['brand:zh'] || (cjk.test(t.brand || '') && !/[\u3040-\u30ff]/.test(t.brand) ? t.brand : '') || (cjk.test(t.name) ? t.name : t['name:zh'] || t.name);
  n = n.split(/[;；|｜]/)[0].replace(/\s*[(（【［[].*$/, '').replace(/(國際)?商業(儲蓄)?銀行/, '銀行').trim();
  n = n.replace(/[\s-]+\S*(店|門市|分行|分店|分公司|館)$/, '').replace(/(股份)?有限公司$/, '').trim();
  if (cjk.test(n) && [...n].length > 9) n = n.replace(/\s+[\x20-\x7e\u00c0-\u024f]+$/, '').replace(/^[\x20-\x7e\u00c0-\u024f]+\s+(?=[\u3400-\u9fff])/, '').trim();
  if (/^7-?eleven/i.test(n)) return '7-ELEVEN';
  return ALIAS[n] || n;
}

const { elements, osm3s } = await download();
const streets = [];
const streetId = new Map();
const kept = [];
const near = new Map();
let skipped = 0;
for (const e of elements) {
  const t = e.tags;
  const p = e.center || e;
  const type = t.shop ? `shop:${t.shop}` : t.amenity || t.tourism || t.office || t.leisure;
  const cat = TYPE.get(type) ?? (t.shop ? OTHER : -1);
  const name = title(t);
  const floor = parseInt(String(t.level ?? '').split(/[;-]/)[0] || (/B|地下/i.test(t['addr:floor'] || '') ? '-1' : parseInt(t['addr:floor'], 10) - 1 || 0), 10);
  const gone = /歇業|停業|已關|搬遷|closed/i.test(t.name) || t.disused || t['disused:shop'] || t.shop === 'vacant' || t.shop === 'erotic' || t.opening_hours === 'closed';
  // 地下街與三樓以上在街上看不到招牌
  if (cat < 0 || gone || !name || [...name].length > 16 || /B\d/.test(t.level || '') || String(t.level || '').startsWith('-') || floor < 0 || floor > 2) {
    skipped++;
    continue;
  }
  const [x, y] = toXY(p.lon, p.lat).map((v) => Math.round(v * 10) / 10);
  const k = `${name}|${Math.round(x / 40)},${Math.round(y / 40)}`; // 同一家店常同時有點與面
  if (near.get(k)?.some((o) => Math.hypot(o[0] - x, o[1] - y) < 18)) {
    skipped++;
    continue;
  }
  near.set(k, [...(near.get(k) || []), [x, y]]);
  const st = (t['addr:street'] || '').replace(/\d+[巷弄].*$/, (m) => m.replace(/弄.*/, '弄'));
  if (st && !streetId.has(st)) streetId.set(st, streets.push(st) - 1);
  kept.push([name, cat, x, y, st ? streetId.get(st) : -1, floor > 0 ? 1 : 0]);
}
kept.sort((a, b) => a[2] - b[2] || a[3] - b[3]);
const data = {
  meta: { source: '© OpenStreetMap contributors', license: 'ODbL 1.0 https://opendatacommons.org/licenses/odbl/', osmTimestamp: osm3s?.timestamp_osm_base || '' },
  units: 'meters from taipei-commute config.ORIGIN；[店名, 類型, x, y, 路名索引, 是否在二樓以上]',
  streets,
  shops: kept
};
if (kept.length < 1000) throw new Error(`只整理出 ${kept.length} 家店，資料異常，既有快照未變更`);
const text = JSON.stringify(data);
fs.mkdirSync(new URL('.', out), { recursive: true });
fs.writeFileSync(out, text);
console.log(`✅ ${file}：${kept.length} 家（略過 ${skipped}），${(text.length / 1024).toFixed(0)} KB 字元，壓縮後 ${(zlib.gzipSync(text).length / 1024).toFixed(0)} KB`);
