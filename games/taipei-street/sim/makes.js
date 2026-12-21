import { RIDES } from '../config.js';

/**
 * 廠牌與車款。只用文字標示名稱，不使用任何商標圖案；外形是依車型分類的通用造型。
 * body 決定外形與駕駛艙，其餘欄位覆寫 config.RIDES 的同名數值；rate 是街上出現的比例。
 * gears 是檔位數（0 為電動車直驅），drive 是驅動輪：F 前驅、R 後驅、A 四驅。
 */
const car = (id, brand, name, body, rate, o) => ({ id, kind: 'car', brand, name, body, rate, ...o });
const bike = (id, brand, name, rate, o) => ({ id, kind: 'scooter', brand, name, body: 'scooter', rate, ...o });

export const MAKES = [
  car('altis', 'TOYOTA', 'Corolla Altis', 'sedan', 16, { len: 4.6, vmax: 50, acc: 4.6, grip: 8.6, gears: 6, drive: 'F' }),
  car('rav4', 'TOYOTA', 'RAV4', 'suv', 12, { len: 4.6, wid: 1.86, vmax: 50, acc: 4.7, grip: 8.2, gears: 6, drive: 'A' }),
  car('crv', 'HONDA', 'CR-V', 'suv', 10, { len: 4.62, wid: 1.86, vmax: 51, acc: 4.8, grip: 8.2, gears: 6, drive: 'F' }),
  car('fit', 'HONDA', 'Fit', 'hatch', 9, { len: 4.0, wid: 1.72, vmax: 46, acc: 4.4, grip: 8.5, gears: 5, drive: 'F' }),
  car('swift', 'SUZUKI', 'Swift', 'hatch', 7, { len: 3.86, wid: 1.72, vmax: 48, acc: 4.6, grip: 8.8, gears: 5, drive: 'F' }),
  car('kicks', 'NISSAN', 'Kicks', 'suv', 6, { len: 4.3, wid: 1.78, vmax: 46, acc: 4.3, grip: 8.2, gears: 5, drive: 'F' }),
  car('focus', 'FORD', 'Focus', 'hatch', 6, { len: 4.38, wid: 1.82, vmax: 55, acc: 5.4, grip: 9.1, gears: 6, drive: 'F' }),
  car('mazda3', 'MAZDA', 'Mazda3', 'hatch', 6, { len: 4.42, wid: 1.8, vmax: 54, acc: 5.1, grip: 9, gears: 6, drive: 'F', colors: ['#8f1420', '#8f1420', '#3a3f4a', '#e9eaec'] }),
  car('golf', 'VOLKSWAGEN', 'Golf', 'hatch', 5, { len: 4.28, wid: 1.79, vmax: 56, acc: 5.6, grip: 9.2, gears: 7, drive: 'F' }),
  car('bmw3', 'BMW', '330i', 'sedan', 5, { len: 4.7, wid: 1.83, vmax: 66, acc: 7, brake: 10.5, grip: 9.9, gears: 8, drive: 'R', plush: true }),
  car('cclass', 'Mercedes-Benz', 'C 300', 'sedan', 5, { len: 4.72, wid: 1.82, vmax: 66, acc: 6.9, brake: 10.4, grip: 9.7, gears: 8, drive: 'R', plush: true }),
  car('nx', 'LEXUS', 'NX', 'suv', 4, { len: 4.66, wid: 1.87, vmax: 54, acc: 5.6, grip: 8.7, gears: 7, drive: 'A', plush: true }),
  car('model3', 'TESLA', 'Model 3', 'ev', 6, { len: 4.7, wid: 1.85, vmax: 58, acc: 8.4, brake: 10.4, grip: 9.8, gears: 0, drive: 'A', colors: ['#e9eaec', '#e9eaec', '#23262b', '#7d8790', '#25477c'] }),
  car('n911', 'PORSCHE', '911 Carrera', 'sport', 1.4, { len: 4.52, wid: 1.85, vmax: 80, acc: 9.6, brake: 12, grip: 11.6, gears: 8, drive: 'R', colors: ['#d8dadd', '#e0b21c', '#b3151d', '#1f2328'] }),
  car('huracan', 'LAMBORGHINI', 'Huracán', 'sport', 0.7, { len: 4.52, wid: 1.92, vmax: 88, acc: 11, brake: 12.6, grip: 12.4, gears: 7, drive: 'A', colors: ['#46b51e', '#e0701a', '#e2c51f'] }),
  car('gr86', 'TOYOTA', 'GR86', 'sport', 1.6, { len: 4.27, wid: 1.78, vmax: 62, acc: 6.6, brake: 10.8, grip: 9.9, gears: 6, drive: 'R', colors: ['#b3151d', '#e9eaec', '#1d4f9c'] }),

  { id: 'wish', kind: 'taxi', brand: 'TOYOTA', name: 'Corolla Altis 計程車', body: 'sedan', rate: 1, len: 4.6, vmax: 48, acc: 4.7, grip: 8.6, gears: 6, drive: 'F' },
  { id: 'delica', kind: 'van', brand: 'MITSUBISHI', name: '得利卡', body: 'van', rate: 1, vmax: 38, acc: 3.6, grip: 7.2, gears: 5, drive: 'R' },
  { id: 'patrol', kind: 'police', brand: 'TOYOTA', name: '巡邏車', body: 'sedan', rate: 1, vmax: 50, acc: 6.4, brake: 10.5, grip: 9.6, gears: 6, drive: 'F' },
  { id: 'chaser', kind: 'police', brand: 'BMW', name: '追緝車', body: 'sedan', rate: 0, len: 4.7, vmax: 66, acc: 8.6, brake: 11.4, grip: 10.8, gears: 8, drive: 'A' },

  bike('manyking', '光陽 KYMCO', '名流', 10, {}),
  bike('gp', '光陽 KYMCO', 'GP 125', 8, { vmax: 24 }),
  bike('jets', '三陽 SYM', 'JET SL', 8, { vmax: 27, acc: 5.8, grip: 9 }),
  bike('woo', '三陽 SYM', 'WOO', 6, { vmax: 24, acc: 5 }),
  bike('cygnus', '山葉 YAMAHA', '勁戰', 10, { vmax: 28, acc: 5.9, grip: 9.2 }),
  bike('address', 'SUZUKI', 'Address', 3, { vmax: 24 }),
  bike('gogoro', 'Gogoro', 'VIVA MIX', 9, { vmax: 26, acc: 6.4, gears: 0, colors: ['#eceef1', '#f08a24', '#5fc0c8', '#f2cf3a'] })
];

const BY_ID = new Map(MAKES.map((m) => [m.id, m]));
const POOL = {};
for (const m of MAKES) if (m.rate > 0) (POOL[m.kind] ||= []).push(m);
const SPEC = new Map();
/** 各車型的眼睛位置 [前, 左, 高] */
const SEAT = { sport: [-0.05, 0.38, 1.03], suv: [0.12, 0.38, 1.46], hatch: [0.05, 0.37, 1.28], ev: [0.12, 0.38, 1.2] };
for (const m of MAKES) SPEC.set(m.id, { ...RIDES[m.kind], ...(SEAT[m.body] && { seat: SEAT[m.body] }), ...m, title: `${m.brand} ${m.name}` });
for (const [kind, k] of Object.entries(RIDES)) SPEC.set(kind, { gears: kind === 'scooter' ? 1 : 5, drive: 'F', body: kind === 'car' ? 'sedan' : kind, title: k.name, ...k });

/** 依出現比例挑一款；r 介於 0～1。沒有分款的車種（公車）回傳 null */
export function pickMake(kind, r) {
  const list = POOL[kind];
  if (!list) return null;
  let t = r * list.reduce((a, m) => a + m.rate, 0);
  return (list.find((m) => (t -= m.rate) <= 0) || list[0]).id;
}

/** 車輛的完整規格：廠牌數值優先，其次是車種預設 */
export const spec = (v) => SPEC.get(v.make) || SPEC.get(v.kind) || SPEC.get('car');

/** 儀表板與畫面右下角共用的檔位文字 */
export const gearLabel = (c) => (c.v < -0.3 ? 'R' : !spec(c).gears ? 'D' : Math.abs(c.v) < 0.3 && !c.gas ? 'N' : String(c.gear || 1));

/** 把車款套到車上：尺寸與可選的原廠車色；r 用來挑顏色 */
export function outfit(v, make, r = 0) {
  if (!make) return v;
  const m = BY_ID.get(make);
  const k = SPEC.get(make);
  v.make = make;
  v.len = k.len;
  v.wid = k.wid;
  if (m.colors) v.color = m.colors[Math.floor(r * m.colors.length) % m.colors.length];
  return v;
}

/** 目前檔位與轉速（0～1）。電動車只有一檔 */
export function gearbox(k, v, gear = 1) {
  const n = k.gears;
  if (!n) return { gear: 1, rpm: Math.min(1, v / k.vmax) };
  const top = (g) => k.vmax * 1.04 * (g / n) ** 1.22 + (g === 1 ? 1.5 : 0);
  let g = Math.min(n, Math.max(1, gear));
  while (g < n && v > top(g) * 0.97) g++;
  while (g > 1 && v < top(g - 1) * 0.72) g--;
  return { gear: g, rpm: Math.min(1, Math.max(0.12, v / top(g))) };
}
