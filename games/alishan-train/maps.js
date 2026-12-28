/**
 * 阿里山小火車的路線圖。
 * 每一關是一棵樹：火車從隧道 S 出來，遇到轉轍器（J）二選一，最後開進車站（數字）。
 * 每個點是 [x, y, 行進方向（度，-90 是往上）]，兩點之間自動連成順的彎道。
 */
export const MAPS = [
  {
    start: [180, 636, -90],
    first: 'a',
    turns: { a: [180, 505, -90, 0, 'b'], b: [238, 345, -90, 1, 2] },
    ends: [[74, 330], [168, 158], [298, 186]]
  },
  {
    start: [92, 636, -90],
    first: 'a',
    turns: { a: [92, 515, -90, 0, 'b'], b: [204, 420, -72, 'c', 3], c: [164, 285, -90, 1, 2] },
    ends: [[46, 350], [92, 142], [206, 126], [306, 270]]
  },
  {
    start: [270, 636, -90],
    first: 'a',
    turns: { a: [270, 530, -90, 'b', 4], b: [172, 440, -110, 'c', 'd'], c: [86, 330, -90, 0, 1], d: [232, 310, -80, 2, 3] },
    ends: [[42, 192], [128, 152], [214, 128], [308, 184], [318, 382]]
  },
  {
    start: [180, 636, -90],
    first: 'a',
    turns: { a: [180, 545, -90, 'b', 'c'], b: [96, 440, -90, 0, 'd'], c: [264, 440, -90, 'e', 5], d: [120, 296, -90, 1, 2], e: [240, 296, -90, 3, 4] },
    ends: [[40, 322], [62, 164], [146, 126], [226, 164], [308, 126], [320, 322]]
  },
  {
    start: [180, 636, -90],
    first: 'a',
    turns: { a: [180, 552, -90, 'b', 'c'], b: [88, 470, -90, 0, 'd'], c: [272, 470, -90, 'e', 6], d: [118, 358, -90, 1, 'f'], f: [148, 244, -90, 2, 3], e: [252, 330, -90, 4, 5] },
    ends: [[36, 372], [48, 214], [104, 120], [180, 128], [252, 176], [322, 122], [324, 372]]
  },
  {
    start: [180, 636, -90],
    first: 'a',
    turns: { a: [180, 556, -90, 'b', 'c'], b: [98, 456, -90, 'd', 'e'], c: [262, 456, -90, 'f', 'g'], d: [54, 346, -90, 0, 1], e: [140, 346, -90, 2, 3], f: [222, 346, -90, 4, 5], g: [304, 346, -90, 6, 7] },
    ends: [[30, 218], [78, 122], [120, 218], [165, 122], [208, 218], [250, 122], [292, 218], [334, 122]]
  }
];

/** 每一關：用哪張圖、幾班車、速度、幾秒一班、地名和海拔 */
export const STAGES = [
  { map: 0, trains: 8, speed: 62, gap: 3.3, name: '竹崎', high: 127, look: 0 },
  { map: 1, trains: 10, speed: 66, gap: 3, name: '樟腦寮', high: 543, look: 0 },
  { map: 2, trains: 12, speed: 70, gap: 2.75, name: '交力坪', high: 997, look: 1 },
  { map: 3, trains: 14, speed: 73, gap: 2.55, name: '奮起湖', high: 1403, look: 1 },
  { map: 4, trains: 16, speed: 76, gap: 2.4, name: '十字路', high: 1534, look: 2 },
  { map: 5, trains: 18, speed: 78, gap: 2.3, name: '阿里山', high: 2216, look: 2 },
  { map: 5, trains: 20, speed: 84, gap: 2.1, name: '祝山', high: 2451, look: 3 }
];

const RAD = Math.PI / 180;

/** 把路線圖變成一段一段的軌道，每段每 2 點距離記一個位置和角度 */
export function layout(map) {
  const nodes = { s: { x: map.start[0], y: map.start[1], a: map.start[2] * RAD, out: [map.first] } };
  for (const [id, t] of Object.entries(map.turns)) nodes[id] = { x: t[0], y: t[1], a: t[2] * RAD, out: [t[3], t[4]], turn: true };
  map.ends.forEach(([x, y], i) => {
    nodes[i] = { x, y, a: -90 * RAD, end: i };
  });
  const legs = [];
  for (const [id, n] of Object.entries(nodes)) {
    n.legs = (n.out || []).map((to) => {
      const m = nodes[to];
      const d = Math.hypot(m.x - n.x, m.y - n.y);
      const h = d * 0.44;
      const p = [n.x, n.y, n.x + Math.cos(n.a) * h, n.y + Math.sin(n.a) * h, m.x - Math.cos(m.a) * h, m.y - Math.sin(m.a) * h, m.x, m.y];
      const at = (t) => {
        const u = 1 - t;
        const [a, b, c, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        return [a * p[0] + b * p[2] + c * p[4] + e * p[6], a * p[1] + b * p[3] + c * p[5] + e * p[7]];
      };
      const pts = [];
      let last = at(0);
      let run = 0;
      let next = 0;
      for (let i = 1; i <= 400; i++) {
        const q = at(i / 400);
        const step = Math.hypot(q[0] - last[0], q[1] - last[1]);
        while (next <= run + step) {
          const k = step ? (next - run) / step : 0;
          pts.push({ x: last[0] + (q[0] - last[0]) * k, y: last[1] + (q[1] - last[1]) * k, a: Math.atan2(q[1] - last[1], q[0] - last[0]) });
          next += 2;
        }
        run += step;
        last = q;
      }
      const leg = { from: id, to: String(to), pts, len: run, no: legs.length };
      legs.push(leg);
      return leg;
    });
  }
  return { nodes, legs, turns: Object.keys(map.turns), ends: map.ends.length };
}
