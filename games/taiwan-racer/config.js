/** 台灣疾速：環島競飆 — 全域設定。不依賴 DOM，測試腳本也會讀。 */
export const GAME_ID = 'taiwan-racer';
export const SAVE_KEY = 'arcade_hub_taiwan_racer_v1';

export const G = 9.81;
/** 遊戲內的抓地力倍率：真實車輛過髮夾彎只有時速五十，放大後節奏才像競速 */
export const GRIP_BOOST = 1.5;
/** 物理固定每秒計算 120 次 */
export const TICK = 1 / 120;
export const RIVALS = 5;

/**
 * 難度：grip 是 AI 願意用到的抓地力比例，power 是油門上限，slip 是每秒失誤的機率，
 * react 是起步反應（秒），mult 是分數倍率
 */
export const LEVELS = [
  { id: 'easy', title: '新手', note: '對手留很多餘地', grip: 0.61, power: 0.72, slip: 0.06, react: [0.4, 1], mult: 1 },
  { id: 'mid', title: '進階', note: '會搶內線、會超車', grip: 0.83, power: 0.92, slip: 0.022, react: [0.18, 0.5], mult: 1.15 },
  { id: 'hard', title: '高手', note: '貼著極限跑', grip: 0.95, power: 1, slip: 0.008, react: [0.05, 0.28], mult: 1.3 }
];

/** 動態配速最多加減這個比例 */
export const RUBBER = 0.06;

export const RANK_BONUS = [1500, 1000, 600, 300, 100, 0];
export const STYLE_CAP = 500;

export const CAMERAS = [
  { id: 'chase', title: '追尾' },
  { id: 'cockpit', title: '駕駛艙' },
  { id: 'hood', title: '引擎蓋' }
];

export const QUALITIES = [
  { id: 'auto', title: '自動' },
  { id: 'high', title: '高' },
  { id: 'low', title: '省電' }
];

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** 固定種子的亂數：同一條賽道每次長得一樣，測試也能重現 */
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatTime(sec) {
  if (!Number.isFinite(sec)) return '--:--.---';
  const ms = Math.max(0, Math.round(sec * 1000));
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}
