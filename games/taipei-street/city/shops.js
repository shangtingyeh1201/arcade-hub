import { nearestOn } from '../../taipei-commute/map/geom.js';

/**
 * 真實店家（OpenStreetMap）。依座標與路名找到所在路段和街道側邊，再分配給沿街店面。
 * osm 是對應的 OSM 標籤，快照腳本也共用；front 是店面貼圖的索引（見 view/textures.js 的 SHOPS）。
 */
const shop = (s) => s.split(' ').map((k) => `shop:${k}`);
export const CATEGORIES = [
  { id: 'store', front: 1, note: '便利商店', osm: shop('convenience kiosk') },
  { id: 'eat', front: 2, note: '小吃・餐廳', osm: ['restaurant', 'fast_food', 'food_court', ...shop('deli food')] },
  { id: 'cafe', front: 0, note: '咖啡・輕食', osm: ['cafe', ...shop('coffee tea')] },
  { id: 'drink', front: 4, note: '冰品・手搖飲', osm: ['ice_cream', ...shop('beverages')] },
  { id: 'bakery', front: 11, note: '麵包・糕點', osm: shop('bakery pastry confectionery chocolate') },
  { id: 'bank', front: 9, note: '金融・郵政', osm: ['bank', 'post_office'] },
  { id: 'drug', front: 3, note: '藥妝・保健', osm: ['pharmacy', ...shop('chemist cosmetics medical_supply herbalist nutrition_supplements perfumery')] },
  { id: 'clinic', front: 13, note: '診所', osm: ['clinic', 'dentist', 'doctors', 'veterinary'] },
  { id: 'hair', front: 8, note: '美髮・美容', osm: shop('hairdresser beauty massage tattoo') },
  { id: 'estate', front: 9, note: '房屋仲介', osm: ['estate_agent'] },
  { id: 'market', front: 7, note: '超市・生鮮', osm: shop('supermarket greengrocer department_store mall variety_store alcohol butcher seafood general wholesale') },
  { id: 'wear', front: 10, note: '服飾', osm: shop('clothes shoes jewelry bag boutique watches fashion_accessories tailor fabric leather') },
  { id: 'book', front: 12, note: '書籍・文具・禮品', osm: shop('books stationery gift toys florist art copyshop lottery music newsagent games anime') },
  { id: 'optic', front: 6, note: '配鏡・驗光', osm: shop('optician hearing_aids') },
  { id: 'motor', front: 5, note: '車行', osm: shop('motorcycle car bicycle car_repair car_parts tyres motorcycle_repair') },
  { id: 'phone', front: 12, note: '3C・通訊', osm: shop('electronics mobile_phone computer telecommunication hifi camera appliance') },
  { id: 'hotel', front: 13, note: '旅館', osm: ['hotel', 'hostel'] },
  { id: 'wash', front: 15, note: '洗衣', osm: shop('laundry dry_cleaning') },
  { id: 'fun', front: 14, note: '休閒娛樂', osm: ['bar', 'pub', 'cinema', 'theatre', 'karaoke_box', 'internet_cafe', 'fitness_centre', 'amusement_arcade'] },
  { id: 'school', front: 9, note: '補習班', osm: ['prep_school', 'language_school'] },
  { id: 'other', front: 5, note: '', osm: shop('hardware furniture outdoor sports pet antiques doityourself houseware bed curtain lighting paint yes') }
];

const REACH = 40; // 離路緣這麼遠以內才算臨街
const SLIDE = 26; // 店面可以沿街挪動的距離
const UPPER = 2; // 每間店面上方最多再掛幾塊招牌

/** 沿街可以開店的路段 */
export const fronted = (s) => !(s.elev || s.tunnel || s.link || s.banned || s.length < 8);

/** 每家店找到所屬路段與側邊；優先採用地址上的路名 */
export function locate(roads, { streets, shops }) {
  const out = [];
  for (const [name, cat, x, y, st, up] of shops) {
    const street = streets[st];
    let best = null;
    for (const seg of new Set(roads.grid.query(x, y, REACH + 12))) {
      if (!fronted(seg)) continue;
      const n = nearestOn(seg.pts, seg.cum, x, y);
      const d = n.d - seg.hw;
      if (d > REACH) continue;
      const score = Math.max(0, d) - (street && seg.name === street ? 25 : 0);
      if (!best || score < best.score) best = { score, seg, s: n.s, px: n.x, py: n.y, side: (x - n.x) * n.hy - (y - n.y) * n.hx >= 0 ? 1 : -1 };
    }
    if (best) out.push({ name, cat, x, y, up: Boolean(up), ...best });
  }
  return out;
}

/**
 * 把店家分配到店面。slots：[{ s, stack: [], room }]，s 是沿街位置，room 是上方可掛的招牌數。
 * 一樓優先給離得最近的店；滿了就掛在二樓以上。回傳掛不下的數量。
 */
export function assign(slots, list) {
  if (!slots.length) return list.length;
  const pairs = [];
  for (const q of list) {
    for (const slot of slots) {
      const d = Math.abs(slot.s - q.s);
      if (d < SLIDE) pairs.push([d + (q.up ? 100 : 0), q, slot]);
    }
  }
  pairs.sort((a, b) => a[0] - b[0]);
  const done = new Set();
  for (const [, q, slot] of pairs) {
    if (done.has(q) || slot.stack[0] || q.up) continue;
    slot.stack[0] = q;
    done.add(q);
  }
  for (const [, q, slot] of pairs) {
    if (done.has(q) || Math.abs(slot.s - q.s) > SLIDE * 0.6) continue;
    const k = [1, 2].find((i) => i <= Math.min(UPPER, slot.room) && !slot.stack[i]);
    if (!k) continue;
    slot.stack[k] = q;
    done.add(q);
  }
  return list.length - done.size;
}

/** 真實建物：把店家排在面向街道的那面牆 */
export function dress(o, floors) {
  const walls = new Map();
  for (const q of o.shops) {
    let hit = null;
    // 從建物後方朝街道射線，取最靠近街道的那面牆
    const far = 1 + 30 / Math.hypot(q.x - q.px, q.y - q.py);
    const x = q.px + (q.x - q.px) * far;
    const y = q.py + (q.y - q.py) * far;
    o.poly.forEach((a, i) => {
      const b = o.poly[(i + 1) % o.poly.length];
      const [ex, ey, dx, dy] = [b[0] - a[0], b[1] - a[1], q.px - x, q.py - y];
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-9 || Math.hypot(ex, ey) < 3) return;
      const t = ((a[0] - x) * ey - (a[1] - y) * ex) / det;
      const u = ((a[0] - x) * dy - (a[1] - y) * dx) / det;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && (!hit || t > hit.t)) hit = { t, u, i, L: Math.hypot(ex, ey) };
    });
    if (!hit) continue;
    if (!walls.has(hit.i)) walls.set(hit.i, { L: hit.L, list: [] });
    walls.get(hit.i).list.push({ ...q, s: hit.u * hit.L });
  }
  o.signs = [];
  for (const [i, { L, list }] of walls) {
    const n = Math.max(1, Math.round(L / 7));
    const slots = Array.from({ length: n }, (_, k) => ({ i, t0: k / n, t1: (k + 1) / n, s: ((k + 0.5) / n) * L, stack: [], room: floors - 1 }));
    assign(slots, list);
    o.signs.push(...slots.filter((s) => s.stack.some(Boolean)));
  }
}
