import { Track } from './spline.js';

/**
 * 可選賽道。路形資料在 data/<id>.json（來源與產生方式見 sources.js）。
 * par 是標準完賽時間（秒，圈數制則是一圈），用來換算分數，由測試腳本的模擬成績決定。
 * laps 是可選的圈數，第一個是預設值；點對點的路線只有一趟。
 */
export const TRACKS = [
  {
    id: 'beiyi',
    title: '北宜九彎十八拐',
    road: '台 9 線 62.6～67.6 公里・宜蘭頭城',
    shield: '9',
    note: '雙向兩線的真實山路，路寬約 7 公尺。從山上一路髮夾彎衝下蘭陽平原，黃昏山霧、路面微濕。',
    mood: 'dusk',
    laps: [1],
    wet: true,
    par: 150,
    tags: ['山道', '髮夾彎', '甩尾'],
    stars: 4
  },
  {
    id: 'coast',
    title: '東北角濱海公路',
    road: '台 2 線 80～88 公里・南雅・鼻頭・龍洞',
    shield: '2',
    note: '從南雅明隧道出發，沿著太平洋穿過鼻頭隧道和龍洞隧道，經過漁村、紅綠燈和七座橋。',
    mood: 'noon',
    laps: [1],
    wet: false,
    par: 162,
    tags: ['海岸', '高速', '隧道'],
    stars: 2
  },
  {
    id: 'taipei',
    title: '台北信義—市民環線',
    road: '市民高架・建國高架・信義路・基隆路',
    shield: '環',
    note: '照真實單行方向繞一圈 9.3 公里：兩段高架、信義路林蔭大道，再鑽過基隆路地下道，101 就在前方。',
    mood: 'night',
    laps: [1, 3],
    wet: false,
    par: 200,
    tags: ['都市', '夜景', '繞圈'],
    stars: 1
  },
  {
    id: 'wuling',
    title: '武嶺高山公路',
    road: '台 14 甲 25.8～31.3 公里・合歡山',
    shield: '14甲',
    note: '路寬只有約 5.7 公尺，多半沒有分向線。清晨逆光爬上公路最高點 3,275 公尺，雲海就在腳下。',
    mood: 'dawn',
    laps: [1],
    wet: false,
    par: 176,
    tags: ['高山', '爬坡', '雲海'],
    stars: 5
  }
];

export const trackMeta = (id) => TRACKS.find((t) => t.id === id) || TRACKS[0];

const cache = new Map();

/** 載入並建立賽道；載過的會留著，重跑同一條不必再等 */
export async function loadTrack(id) {
  const meta = trackMeta(id);
  if (!cache.has(meta.id)) {
    const job = fetch(new URL(`./data/${meta.id}.json`, import.meta.url)).then(async (res) => {
      if (!res.ok) throw new Error('賽道資料下載失敗，請檢查網路後再試一次。');
      return new Track(await res.json(), meta);
    });
    job.catch(() => cache.delete(meta.id));
    cache.set(meta.id, job);
  }
  return cache.get(meta.id);
}
