/** 蚊子大作戰的數字：地圖、蚊子、道具和每一波來什麼 */
export const CELL = 40;
export const COLS = 9;
export const ROWS = 11;
export const TOP = 52;

/** 路線用轉角的格子表示 [欄, 列]；block 是家具，不能放東西；cash 是一開始的零用錢 */
export const MAPS = [
  {
    name: '阿公的臥室',
    tag: '簡單',
    times: 1,
    cash: 150,
    look: 0,
    text: '路很長，慢慢布置',
    paths: [[[1, 0], [1, 2], [7, 2], [7, 4], [1, 4], [1, 6], [7, 6], [7, 8], [4, 8], [4, 10]]],
    block: [[8, 0, 'closet'], [3, 0, 'plant'], [0, 9, 'box'], [8, 10, 'cat']]
  },
  {
    name: '客廳',
    tag: '普通',
    times: 1.5,
    cash: 180,
    look: 1,
    text: '路比較短，要挑好位置',
    paths: [[[7, 0], [7, 3], [1, 3], [1, 8], [4, 8], [4, 5], [7, 5], [7, 10]]],
    block: [[0, 0, 'plant'], [1, 0, 'closet'], [4, 1, 'box'], [3, 10, 'cat'], [0, 10, 'melon']]
  },
  {
    name: '三合院',
    tag: '困難',
    times: 2,
    cash: 260,
    look: 2,
    text: '兩邊都有蚊子飛進來',
    paths: [
      [[1, 0], [1, 3], [3, 3], [3, 6], [1, 6], [1, 8], [4, 8], [4, 10]],
      [[7, 0], [7, 3], [5, 3], [5, 6], [7, 6], [7, 8], [4, 8], [4, 10]]
    ],
    block: [[4, 0, 'plant'], [0, 10, 'melon'], [8, 10, 'cat'], [4, 5, 'box']]
  }
];

/** 血、速度、打掉給多少錢、被叮幾包、大小、護甲 */
export const BUGS = {
  small: { name: '家蚊', hp: 30, v: 42, cash: 4, bite: 1, size: 1 },
  quick: { name: '小黑蚊', hp: 19, v: 78, cash: 2, bite: 1, size: 0.72 },
  fat: { name: '吸飽的蚊子', hp: 112, v: 31, cash: 9, bite: 1, size: 1.35 },
  moth: { name: '飛蛾', hp: 74, v: 50, cash: 6, bite: 1, size: 1.3, calm: true },
  roach: { name: '蟑螂', hp: 135, v: 37, cash: 12, bite: 2, size: 1.35, armor: 7 },
  king: { name: '蚊王', hp: 1150, v: 21, cash: 90, bite: 5, size: 2.3, armor: 3 }
};

/** 道具：價錢、範圍、一次打多少、幾秒打一次 */
export const TOOLS = {
  coil: { name: '蚊香', text: '煙會讓蚊子變慢', cost: 40, range: 66, dps: 5, slow: 0.34 },
  racket: { name: '電蚊拍', text: '靠近的一拍一隻', cost: 55, range: 60, dmg: 20, every: 0.9 },
  frog: { name: '青蛙', text: '舌頭很長，專打硬的', cost: 80, range: 116, dmg: 46, every: 1.5 },
  lamp: { name: '捕蚊燈', text: '一次電好幾隻', cost: 110, range: 84, dmg: 15, every: 1.05, chain: 4 },
  fan: { name: '電風扇', text: '把蚊子吹回去', cost: 90, range: 88, dmg: 7, every: 2.6, push: 34 }
};
export const TOOL_IDS = Object.keys(TOOLS);

/** 升到第 lv 級要多少錢（lv 是 2 或 3） */
export const upCost = (id, lv) => Math.round((TOOLS[id].cost * (lv === 2 ? 0.9 : 1.6)) / 5) * 5;

/** 升級後的能力 */
export function statOf(id, lv) {
  const t = TOOLS[id];
  const k = [1, 1.75, 3.1][lv - 1];
  return {
    range: t.range * [1, 1.1, 1.22][lv - 1],
    dmg: (t.dmg || 0) * k,
    dps: (t.dps || 0) * k,
    every: (t.every || 0) * [1, 0.94, 0.86][lv - 1],
    slow: t.slow ? t.slow + (lv - 1) * 0.08 : 0,
    chain: t.chain ? t.chain + (lv - 1) * 2 : 0,
    push: t.push ? t.push + (lv - 1) * 12 : 0
  };
}

/** 第 n 波：[種類, 幾隻, 隔幾秒一隻, 晚幾秒開始] */
export function waveOf(n) {
  const k = 1 + (n - 1) * 0.07;
  const c = (x) => Math.round(x * k);
  if (n % 10 === 0) return [['king', Math.ceil(n / 20), 6, 0], ['small', c(10), 0.8, 2], ['quick', c(8), 0.4, 9]];
  if (n === 1) return [['small', 8, 1.15, 0]];
  if (n === 2) return [['small', 12, 0.95, 0]];
  if (n === 3) return [['small', 7, 0.95, 0], ['quick', 7, 0.55, 5]];
  const plans = [
    [['fat', c(4), 1.9, 0], ['small', c(9), 0.8, 2]],
    [['quick', c(18), 0.38, 0], ['quick', c(8), 0.3, 9]],
    [['roach', c(3), 2.6, 0], ['small', c(9), 0.75, 1]],
    [['moth', c(8), 1.05, 0], ['quick', c(9), 0.45, 4]],
    [['fat', c(6), 1.3, 0], ['moth', c(5), 1.1, 3]],
    [['roach', c(5), 1.6, 0], ['quick', c(12), 0.4, 3]],
    [['small', c(18), 0.42, 0], ['fat', c(4), 1.6, 4]]
  ];
  return plans[(n - 4) % 7];
}

/** 越後面越耐打 */
export const toughness = (n) => 1.185 ** (n - 1);
