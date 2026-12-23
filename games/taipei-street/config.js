/** 台北街頭 — 城市尺度、任務與執法常數。不可依賴 DOM，測試腳本也會使用 */

export const CHUNK = 160;
export const DECK = 7; // 高架橋面高度 (m)
export const GRADE = 0.075;

/** 人行道寬度：依道路等級 */
export const walkW = (rank) => (rank >= 3 ? 4.4 : rank === 2 ? 3.6 : 0.8);
export const ARCADE = 2.7; // 騎樓深度

export const STARTS = [
  { id: 'xinyi', title: '信義計畫區', note: '抬頭就是台北 101', lat: 25.0372, lon: 121.5642 },
  { id: 'east', title: '東區忠孝復興', note: '人多、計程車多', lat: 25.0416, lon: 121.5462 },
  { id: 'station', title: '台北車站', note: '公車與機車大軍', lat: 25.0461, lon: 121.5180 },
  { id: 'dadaocheng', title: '大稻埕', note: '老街與窄巷', lat: 25.0585, lon: 121.5118 },
  { id: 'yonghe', title: '永和頂溪', note: '樂華夜市與中正橋旁', lat: 25.0125, lon: 121.5152 },
  { id: 'zhonghe', title: '中和南勢角', note: '興南夜市、彎彎的巷子', lat: 24.9902, lon: 121.5090 }
];

/** 永和、中和延伸地圖的範圍 [南, 西, 北, 東]；修改後重跑 npm run snapshot:south */
export const SOUTH = [24.984, 121.476, 25.0285, 121.545];

export const MODES = [
  { id: 'day', title: '上班日', note: '10 分鐘從早上跑到深夜，收入計入排行榜' },
  { id: 'free', title: '自由逛', note: '不限時間、不計分' }
];
export const WEATHERS = [
  { id: 'sunny', title: '晴天' },
  { id: 'cloudy', title: '多雲' },
  { id: 'rain', title: '下雨' }
];

/** 畫質：手機固定用標準 */
export const QUALITIES = [
  { id: 'high', title: '高畫質', note: '立體陰影與相機色調' },
  { id: 'std', title: '標準', note: '較省電、較順' }
];

export const DAY = { start: 8 * 60, end: 22 * 60, seconds: 600 };

export const LANDMARK_101 = { lat: 25.0337, lon: 121.5645 };

/** 可駕駛的車輛。seat 是眼睛位置 [前, 左, 高] */
export const RIDES = {
  scooter: { name: '機車', len: 1.85, wid: 0.7, vmax: 25, acc: 5.2, brake: 9, grip: 8.5, turn: 2.1, base: 1.3, steer: 0.62, seat: [-0.15, 0, 1.5] },
  car: { name: '轎車', len: 4.4, wid: 1.8, vmax: 38, acc: 5.4, brake: 9.5, grip: 7.6, turn: 1.6, base: 2.7, steer: 0.6, seat: [0.1, 0.38, 1.22] },
  taxi: { name: '計程車', len: 4.5, wid: 1.8, vmax: 36, acc: 5.2, brake: 9.5, grip: 7.6, turn: 1.6, base: 2.7, steer: 0.6, seat: [0.1, 0.38, 1.22] },
  van: { name: '小貨車', len: 4.9, wid: 1.9, vmax: 28, acc: 3.6, brake: 8, grip: 6.4, turn: 1.4, base: 2.9, steer: 0.56, seat: [1.15, 0.4, 1.6] },
  police: { name: '警車', len: 4.5, wid: 1.8, vmax: 33, acc: 5.6, brake: 10, grip: 8.5, turn: 1.8, base: 2.7, steer: 0.62, seat: [0.1, 0.38, 1.22] }
};

/** 違規：關注度與罰款 */
export const OFFENSES = {
  red: { label: '闖紅燈', heat: 12, fine: 300 },
  wrongWay: { label: '逆向行駛', heat: 9, fine: 200 },
  speeding: { label: '超速', heat: 8, fine: 200 },
  viaduct: { label: '機車騎上高架', heat: 14, fine: 300 },
  hitCar: { label: '擦撞車輛', heat: 12, fine: 250 },
  hitPed: { label: '撞到路人', heat: 34, fine: 900 },
  killPed: { label: '撞死路人', heat: 80, fine: 3000 },
  assault: { label: '動手打人', heat: 13, fine: 300 },
  tossPed: { label: '丟東西砸人', heat: 8, fine: 200 },
  tossCar: { label: '丟東西砸車', heat: 7, fine: 200 },
  sidewalk: { label: '行駛人行道', heat: 6, fine: 150 }
};
export const STARS = [18, 42, 70, 105, 150];

export const JOBS = {
  commute: { title: '趕上班打卡', icon: '卡', color: '#2f7bff', min: 900, max: 2200, base: 600, rate: 0.55, pace: 7.4, slack: 45, brief: '上班族快遲到了，替他把識別證送到公司' },
  food: { title: '外送便當', icon: '食', color: '#ff7a1a', min: 450, max: 1300, base: 350, rate: 0.6, pace: 6.2, slack: 40, brief: '餐點剛做好，趁熱送達' },
  fare: { title: '載客', icon: '客', color: '#ffc21a', min: 700, max: 2000, base: 500, rate: 0.6, pace: 7, slack: 50, car: true, brief: '開四輪車載客人到目的地，別撞車' },
  walk: { title: '跑腿送信', icon: '信', color: '#19b37a', min: 140, max: 320, base: 280, rate: 1.1, pace: 3.4, slack: 25, foot: true, brief: '附近的信件，走路也來得及' }
};
