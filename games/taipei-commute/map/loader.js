import { OVERPASS_ENDPOINTS, OVERPASS_TIMEOUT_MS, SNAPSHOT_REGIONS } from '../config.js';
import { roadsQuery, elementsToSnapshot } from './osm.js';
import { buildGraph } from './graph.js';

/**
 * 路網載入。一律先用內建快照開局，Overpass 只用在「更新路網」與快照外的自選區域。
 * 逾時、限流、CORS 或離線時丟出帶有中文說明的錯誤，呼叫端繼續用快照即可。
 */
const DB = 'taipei-commute';
const STORE = 'areas';
const MAX_AGE = 7 * 24 * 3600e3;

const localJson = async (name) => {
  const res = await fetch(new URL(`../data/${name}`, import.meta.url));
  if (!res.ok) throw new Error(`內建資料 ${name} 載入失敗 (${res.status})`);
  return res.json();
};

let base = null;
/** 內建快照（道路 + 圖），整個頁面只建一次 */
export function loadSnapshot() {
  base ||= localJson('taipei-roads.json')
    .then((snap) => ({ snap, graph: buildGraph(snap), live: false }))
    .catch((err) => {
      base = null;
      throw err;
    });
  return base;
}

let scenery = null;
export function loadScenery() {
  scenery ||= localJson('taipei-scenery.json').catch((err) => {
    scenery = null;
    throw err;
  });
  return scenery;
}

// ==================== IndexedDB 快取（不可用時直接略過） ====================
const idb = (mode, run) => new Promise((resolve) => {
  try {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => resolve(null);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => {
        open.result.close();
        resolve(req.result ?? null);
      };
      tx.onerror = tx.onabort = () => resolve(null);
    };
  } catch {
    resolve(null);
  }
});

const WHY = (status) => (status === 429 ? '伺服器限流' : status >= 500 ? '伺服器忙線' : `伺服器回應 ${status}`);

/** 下載一個範圍 [南, 西, 北, 東]。總時間不超過 timeout */
export async function fetchArea(bbox, { signal, timeout = OVERPASS_TIMEOUT_MS } = {}) {
  const key = bbox.map((v) => v.toFixed(3)).join(',');
  const hit = await idb('readonly', (s) => s.get(key));
  if (hit && Date.now() - hit.at < MAX_AGE) return hit.snap;

  const stop = new AbortController();
  const abort = () => stop.abort();
  const timer = setTimeout(abort, timeout);
  signal?.addEventListener('abort', abort);
  let reason = '連線失敗';
  try {
    for (const url of OVERPASS_ENDPOINTS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          body: new URLSearchParams({ data: roadsQuery(bbox, Math.ceil(timeout / 1000)) }),
          signal: stop.signal
        });
        if (!res.ok) {
          reason = WHY(res.status);
          continue;
        }
        const json = JSON.parse(await res.text());
        if (json.remark || !json.elements?.length) {
          reason = '這個範圍沒有取得道路資料';
          continue;
        }
        const snap = elementsToSnapshot(json.elements, { osmTimestamp: json.osm3s?.timestamp_osm_base, regions: [bbox] });
        await idb('readwrite', (s) => s.put({ at: Date.now(), snap }, key));
        return snap;
      } catch (err) {
        if (stop.signal.aborted) {
          reason = signal?.aborted ? '已取消' : '連線逾時';
          break;
        }
        reason = err instanceof SyntaxError ? '伺服器回應異常' : '連線失敗';
      }
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
  throw new Error(reason);
}

/** 以即時資料覆蓋快照中同編號的道路，並補上新的道路 */
export function mergeSnapshots(a, b) {
  const by = (list, key) => new Map(list.map((x) => [key(x), x]));
  const join = (k, key) => [...new Map([...by(a[k], key), ...by(b[k], key)]).values()];
  const id = (x) => x[0];
  return {
    type: 'FeatureCollection',
    meta: { ...a.meta, osmTimestamp: b.meta.osmTimestamp || a.meta.osmTimestamp },
    features: join('features', (f) => f.id),
    signals: join('signals', id),
    busStops: join('busStops', id),
    crossings: join('crossings', id),
    restrictions: join('restrictions', (r) => r.join('|'))
  };
}

export const inSnapshot = (lon, lat) => SNAPSHOT_REGIONS.some(([s, w, n, e]) => lat >= s && lat <= n && lon >= w && lon <= e);
