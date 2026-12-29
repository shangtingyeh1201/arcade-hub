import { SAVE_KEY, LEVELS, QUALITIES, CAMERAS } from './config.js';
import { cleanSetup, DEFAULT_SETUP } from './vehicles/specs.js';
import { TRACKS, trackMeta } from './tracks/index.js';

/** 改裝、偏好與各賽道最佳時間，存在這台裝置的 localStorage */
const ROADS = 2; // 路形版本：道路改成真實尺寸後，舊路形的紀錄不能拿來比

/** 同一條賽道不同圈數分開記錄 */
export const bestKey = (id, laps) => (laps > 1 ? `${id}x${laps}` : id);

/** 這次要跑幾圈 */
export function lapsFor(save) {
  const { laps } = trackMeta(save.track);
  return laps.includes(save.laps) ? save.laps : laps[0];
}

const known = (list, id, back) => (list.some((x) => x.id === id) ? id : back);

export function cleanSave(raw = {}) {
  const best = {};
  for (const key of TRACKS.flatMap((t) => t.laps.map((n) => bestKey(t.id, n)))) {
    const b = raw.roads === ROADS && raw.best?.[key];
    if (b && Number.isFinite(b.time) && b.time > 0) best[key] = { time: b.time, car: String(b.car || ''), lap: Number.isFinite(b.lap) ? b.lap : null };
  }
  return {
    roads: ROADS,
    setup: cleanSetup({ ...DEFAULT_SETUP, ...raw.setup }),
    track: known(TRACKS, raw.track, TRACKS[0].id),
    level: known(LEVELS, raw.level, 'easy'),
    laps: Number.isInteger(raw.laps) ? raw.laps : 1,
    wet: typeof raw.wet === 'boolean' ? raw.wet : null, // null 表示照賽道原本的路況
    rubber: raw.rubber !== false,
    quality: known(QUALITIES, raw.quality, 'auto'),
    camera: known(CAMERAS, raw.camera, 'chase'),
    best
  };
}

export function readSave() {
  try {
    return cleanSave(JSON.parse(localStorage.getItem(SAVE_KEY)) || {});
  } catch {
    return cleanSave();
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch { /* 無痕模式或空間不足時不儲存 */ }
}

/** 記下最佳時間，回傳是否破紀錄 */
export function noteBest(data, key, result) {
  const old = data.best[key];
  const lap = result.bestLap && (!old?.lap || result.bestLap < old.lap) ? result.bestLap : old?.lap ?? null;
  const record = !old || result.time < old.time;
  data.best[key] = { time: record ? result.time : old.time, car: record ? result.car : old.car, lap };
  return record;
}
