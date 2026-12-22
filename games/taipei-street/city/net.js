import { buildGraph } from '../../taipei-commute/map/graph.js';
import { mergeSnapshots } from '../../taipei-commute/map/loader.js';

/** 台北快照加上永和、中和，合成同一張路網，過橋就能直接開過去 */
export function joinCity({ roads, scenery, shops, metro = null, real = null }, south) {
  const graph = buildGraph(mergeSnapshots(roads, south.roads));
  const land = Object.fromEntries(['buildings', 'parks', 'water'].map((k) => [k, [...scenery[k], ...south.scenery[k]]]));
  if (real) { // 實景街區整區換成完整的建物資料
    const inside = (b) => {
      const x = (Math.min(...b.filter((_, i) => i % 2 === 1)) + Math.max(...b.filter((_, i) => i % 2 === 1))) / 2;
      const y = (Math.min(...b.filter((_, i) => i && i % 2 === 0)) + Math.max(...b.filter((_, i) => i && i % 2 === 0))) / 2;
      return real.areas.some(({ box }) => x > box[0] && x < box[2] && y > box[1] && y < box[3]);
    };
    land.buildings = land.buildings.filter((b) => !inside(b));
    land.real = real;
  }
  return { graph, scenery: { ...scenery, ...land }, shops: joinShops(shops, south.shops), metro };
}

function joinShops(a, b) {
  if (!a || !b) return a || b;
  const base = a.streets.length;
  const seen = new Set(a.shops.map((s) => `${s[0]}|${s[2]},${s[3]}`));
  const more = b.shops.filter((s) => !seen.has(`${s[0]}|${s[2]},${s[3]}`)).map((s) => [s[0], s[1], s[2], s[3], s[4] < 0 ? -1 : s[4] + base, s[5]]);
  return { ...a, streets: [...a.streets, ...b.streets], shops: [...a.shops, ...more] };
}

const json = async (name, dir = '..') => {
  const res = await fetch(new URL(`${dir}/data/${name}`, import.meta.url));
  if (!res.ok) throw new Error(`地圖資料 ${name} 載入失敗 (${res.status})`);
  return res.json();
};
/** 店家資料載入失敗時改用通用店面，不影響遊戲 */
const optional = (name) => json(name).catch(() => null);

let cached = null;
/** 載入並建立整張地圖，整個頁面只建一次 */
export function loadCity(loadScenery) {
  cached ||= Promise.all([json('taipei-roads.json', '../../taipei-commute'), loadScenery(), optional('shops.json'), json('south-roads.json'), json('south-scenery.json'), optional('south-shops.json'), optional('metro.json'), optional('real.json')])
    .then(([snap, scenery, shops, roads, land, more, metro, real]) => joinCity({ roads: snap, scenery, shops, metro, real }, { roads, scenery: land, shops: more }))
    .catch((err) => {
      cached = null;
      throw err;
    });
  return cached;
}
