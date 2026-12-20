/**
 * 台北通勤機車 — 路線、難度、計分與路網常數
 * 這個檔案同時給遊戲與 scripts/build-taipei-snapshot.mjs 使用，不可依賴 DOM。
 */

/** 局部等距投影原點（經度、緯度） */
export const ORIGIN = { lon: 121.545, lat: 25.0565 };

/** 快照抓取範圍 [南, 西, 北, 東]。要擴充區域時在這裡加一筆，再重跑快照腳本 */
export const SNAPSHOT_REGIONS = [
  [25.028, 121.505, 25.085, 121.585],
  [25.056, 121.492, 25.07, 121.5055]
];

/** 自選路線可點選的大台北範圍；超出快照的部分會即時向 Overpass 下載 */
export const PICKER_BOUNDS = [24.975, 121.46, 25.125, 121.63];

/** 公開 Overpass 端點，皆不需要 API Key */
export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
];
export const OVERPASS_TIMEOUT_MS = 20000;

export const LANE_W = 3.2;
export const SHOULDER_W = 1.5;

/** 道路等級：預設單向車道數、自由流速度 (m/s)、地圖層級 */
export const ROAD_CLASS = {
  motorway: { lanes: 3, speed: 22, rank: 6 },
  trunk: { lanes: 3, speed: 16, rank: 5 },
  primary: { lanes: 3, speed: 14, rank: 4 },
  secondary: { lanes: 2, speed: 13, rank: 3 },
  tertiary: { lanes: 2, speed: 11, rank: 2 },
  unclassified: { lanes: 1, speed: 7, rank: 1 },
  residential: { lanes: 1, speed: 7, rank: 1 },
  living_street: { lanes: 1, speed: 4.5, rank: 0 }
};

/**
 * 途經點 via 用來把關卡鎖在真實通勤走廊上：
 * name 限定路名、head 是行進方位角（度，北 0 東 90）。
 */
// bus/taxi/scooter/parked 是該路線的車種比例倍率，pace 是號誌密度造成的時限補償
export const ROUTES = [
  {
    id: 'station-cityhall',
    title: '台北車站 → 市政府',
    from: '台北車站',
    to: '市政府',
    tag: '公車陣',
    note: '忠孝東路一路到底，紅綠燈最密，公車最多。',
    color: '#2f6bff',
    bus: 1.7, taxi: 1, scooter: 1, parked: 1, pace: 1,
    via: [
      { lat: 25.0461, lon: 121.5174, name: '忠孝西路一段', head: 95 },
      { lat: 25.0415, lon: 121.545, name: '忠孝東路四段', head: 92 },
      { lat: 25.041, lon: 121.556, name: '忠孝東路四段', head: 92 },
      { lat: 25.0378, lon: 121.5642, name: '市府路', head: 180 }
    ]
  },
  {
    id: 'bridge-neihu',
    title: '台北大橋 → 內湖科學園區',
    from: '台北大橋',
    to: '內湖科學園區',
    tag: '機車瀑布',
    note: '從橋上衝進民權幹道，再過民權大橋進內科。',
    color: '#e8382f',
    bus: 0.8, taxi: 0.8, scooter: 2.2, parked: 0.7, pace: 1.05,
    via: [
      { lat: 25.063, lon: 121.5, name: '重新路一段', head: 75 },
      { lat: 25.0627, lon: 121.525, name: '民權東路一段', head: 90 },
      { lat: 25.062, lon: 121.545, name: '民權東路三段', head: 90 },
      { lat: 25.0625, lon: 121.56, name: '民權東路五段', head: 85 },
      { lat: 25.0655, lon: 121.569, name: '民權大橋', head: 70 },
      { lat: 25.0725, lon: 121.5804, name: '瑞光路', head: 320 },
      { lat: 25.0795, lon: 121.5755, name: '內湖路一段', head: 110 }
    ]
  },
  {
    id: 'fuxing-station',
    title: '忠孝復興 → 台北車站',
    from: '忠孝復興',
    to: '台北車站',
    tag: '臨停地獄',
    note: '東區計程車與違停最多，最後要鑽進站前小路。',
    color: '#f2a100',
    bus: 0.9, taxi: 2, scooter: 1, parked: 2, pace: 1.3,
    via: [
      { lat: 25.0416, lon: 121.5455, name: '忠孝東路四段', head: 272 },
      { lat: 25.0448, lon: 121.5225, name: '忠孝東路一段', head: 290 },
      { lat: 25.0455, lon: 121.516, name: '南陽街', head: 0 }
    ]
  }
];

/** time 是打卡時限倍率，density 是車流倍率，score 是分數倍率 */
export const DIFFICULTIES = [
  { id: 'easy', title: '悠閒', time: 1.3, density: 0.7, events: 0.6, score: 0.8 },
  { id: 'normal', title: '標準', time: 1, density: 1, events: 1, score: 1 },
  { id: 'hell', title: '地獄尖峰', time: 0.86, density: 1.4, events: 1.5, score: 1.3 }
];

export const LENGTHS = [
  { id: 'sprint', title: '衝刺段', meters: 3000, startMin: 8 * 60 + 45, score: 0.7 },
  { id: 'full', title: '全程', meters: Infinity, startMin: 8 * 60 + 30, score: 1 }
];

export const DEADLINE_MIN = 9 * 60;
export const GIVEUP_MIN = 9 * 60 + 30;
/** 標準難度的目標均速 (m/s)，決定遊戲時鐘要加速幾倍 */
export const TARGET_SPEED = 25 / 3.6;

export const SCORE = {
  onTime: 4000, latePerMin: 400,
  safety: 3000, crash: 500, maxCrash: 5,
  law: 2000,
  smooth: 1000,
  fines: {
    red: { label: '闖紅燈', points: 600 },
    wrongWay: { label: '逆向行駛', points: 400 },
    leftTurn: { label: '違規直接左轉', points: 400 },
    pedestrian: { label: '未禮讓行人', points: 600 }
  }
};

export const WEATHERS = [
  { id: 'sunny', title: '晴天' },
  { id: 'rain', title: '陣雨' },
  { id: 'auto', title: '看天吃飯' }
];
