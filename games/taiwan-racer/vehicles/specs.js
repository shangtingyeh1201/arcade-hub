import { G, GRIP_BOOST, clamp } from '../config.js';

/**
 * 四款車與改裝零件的數值。車庫、物理與能力條都從 buildSpec() 取得結果，
 * 所以畫面上看到的配備一定就是實際在跑的配備。
 */
export const CARS = [
  {
    id: 'gt', name: '嵐 GT', kind: '街頭均衡跑車', note: '前置後驅，好開又穩，新手首選。',
    mass: 1480, vmax: 290, t100: 3.5, grip: 1.16, aero: 0.00045, agility: 1, drift: 1, keep: 0.5, tank: 1,
    base: 2.68, track: 1.62, len: 4.56, wid: 1.93, hgt: 1.3, front: 0.52, gears: 7, redline: 7600, cyl: 8, wheel: 0.345
  },
  {
    id: 'hyper', name: '玄武 V12', kind: '中置引擎旗艦超跑', note: '直線最快的一台，轉向比較鈍，要早點煞車。',
    mass: 1420, vmax: 340, t100: 3.1, grip: 1.15, aero: 0.0005, agility: 0.88, drift: 0.85, keep: 0.35, tank: 1.05,
    base: 2.72, track: 1.7, len: 4.68, wid: 2.04, hgt: 1.15, front: 0.43, gears: 7, redline: 8800, cyl: 12, wheel: 0.355
  },
  {
    id: 'jdm', name: '疾風 R', kind: '日系寬體甩尾跑車', note: '甩起來最穩，集氮氣最快，山道的好朋友。',
    mass: 1330, vmax: 278, t100: 3.6, grip: 1.15, aero: 0.00044, agility: 1.12, drift: 1.35, keep: 0.85, tank: 1,
    base: 2.6, track: 1.64, len: 4.42, wid: 1.95, hgt: 1.29, front: 0.51, gears: 6, redline: 8200, cyl: 6, wheel: 0.34
  },
  {
    id: 'proto', name: '白羽 LM', kind: '輕量碳纖賽道機器', note: '加速和過彎都最強，但氮氣桶很小。',
    mass: 930, vmax: 305, t100: 3.3, grip: 1.2, aero: 0.00062, agility: 1.05, drift: 0.7, keep: 0.25, tank: 0.68,
    base: 2.86, track: 1.66, len: 4.7, wid: 1.98, hgt: 1.07, front: 0.46, gears: 6, redline: 9000, cyl: 8, wheel: 0.35
  }
];

export const TYRES = [
  { id: 'street', name: '街道均衡胎', note: '乾濕都行，壽命長', dry: 1, wet: 0.84, rear: 1, charge: 1 },
  { id: 'semi', name: '半熱熔競速胎', note: '乾地抓地最好，怕水', dry: 1.1, wet: 0.72, rear: 1, charge: 0.9 },
  { id: 'drift', name: '甩尾耐磨胎', note: '車尾容易滑，集氣快', dry: 0.98, wet: 0.82, rear: 0.9, charge: 1.35 },
  { id: 'rain', name: '全天候雨胎', note: '濕地最穩，乾地略慢', dry: 0.94, wet: 0.99, rear: 1, charge: 1 }
];

export const RIMS = [
  { id: 'five', name: '五幅深凹框', note: '經典大唇邊', accel: 1, turn: 1, top: 1 },
  { id: 'mesh', name: '多幅鍛造框', note: '反應更快一點', accel: 1.03, turn: 1.06, top: 1 },
  { id: 'gold', name: '競技金框', note: '最輕，起步更快', accel: 1.06, turn: 1.02, top: 0.98 },
  { id: 'aero', name: '碳纖氣動封閉框', note: '風阻小，極速更高', accel: 1, turn: 0.96, top: 1.05 }
];

export const NITROS = [
  { id: 'single', name: '單管藍焰', note: '穩定、噴得久', pipes: 1, thrust: 1, last: 1.3, bursts: 1, colors: ['#e8f6ff', '#4aa8ff', '#1c3cff'] },
  { id: 'twin', name: '雙出橘金焰', note: '推力最猛，很快用完', pipes: 2, thrust: 1.35, last: 0.85, bursts: 1, colors: ['#fff6d8', '#ffae2e', '#ff4a12'] },
  { id: 'quad', name: '四出紫藍電漿', note: '可以連續短噴兩段', pipes: 4, thrust: 1.2, last: 1, bursts: 2, colors: ['#fdeaff', '#b465ff', '#3a5cff'] }
];

/** 塗裝：每種花樣有幾組配色。只影響外觀 */
export const LIVERIES = [
  { id: 'solid', name: '素色烤漆', colors: ['#d3121b', '#f3f5f7', '#0f1115', '#0b57d0', '#ffc400', '#12a36b'] },
  { id: 'stripe', name: '雙色賽車條紋', colors: ['#123b8f/#ffffff', '#e9ecef/#d3121b', '#15171b/#ffb300', '#0c7c59/#f4f1de', '#f26419/#1d1f24', '#6a1fb8/#e6f14a'] },
  { id: 'wrap', name: '彩虹幾何彩繪', colors: ['rainbow', 'sunset', 'ocean', 'candy', 'forest', 'mono'] }
];

const find = (list, id) => list.find((x) => x.id === id) || list[0];
export const carOf = (id) => find(CARS, id);
export const tyreOf = (id) => find(TYRES, id);
export const rimOf = (id) => find(RIMS, id);
export const nitroOf = (id) => find(NITROS, id);
export const liveryOf = (id) => find(LIVERIES, id);

export const DEFAULT_SETUP = { car: 'gt', tyre: 'street', rim: 'five', nitro: 'single', livery: 'wrap', color: 0 };

/** 把存檔或外部傳入的設定整理成一定有效的組合 */
export function cleanSetup(raw = {}) {
  const livery = liveryOf(raw.livery ?? DEFAULT_SETUP.livery);
  return {
    car: carOf(raw.car).id,
    tyre: tyreOf(raw.tyre).id,
    rim: rimOf(raw.rim).id,
    nitro: nitroOf(raw.nitro).id,
    livery: livery.id,
    color: clamp(Math.floor(Number(raw.color) || 0), 0, livery.colors.length - 1)
  };
}

/** 依零到一百公里的秒數反推引擎功率（每公斤） */
function solvePower(t100, vmax, launch) {
  let lo = 20;
  let hi = 900;
  for (let k = 0; k < 40; k++) {
    const p = (lo + hi) / 2;
    const drag = p / vmax ** 3;
    let u = 0;
    let t = 0;
    while (u < 27.78 && t < 12) {
      u += (Math.min(launch, p / Math.max(u, 1)) - drag * u * u) * 0.01;
      t += 0.01;
    }
    if (t > t100) lo = p;
    else hi = p;
  }
  return (lo + hi) / 2;
}

const powers = new Map();

/** 車款＋零件＋路況 → 物理參數 */
export function buildSpec(setup, { wet = false } = {}) {
  const fit = cleanSetup(setup);
  const car = carOf(fit.car);
  const tyre = tyreOf(fit.tyre);
  const rim = rimOf(fit.rim);
  const nitro = nitroOf(fit.nitro);
  const stick = wet ? tyre.wet : tyre.dry;
  const mu = car.grip * GRIP_BOOST * stick;
  const vStock = car.vmax / 3.6;
  const launch = car.grip * GRIP_BOOST * G * 0.62;
  if (!powers.has(car.id)) powers.set(car.id, solvePower(car.t100, vStock, launch));
  const vmax = vStock * rim.top;
  const power = powers.get(car.id) * rim.accel;
  return {
    setup: fit,
    car,
    wet,
    mass: car.mass,
    base: car.base,
    lf: car.base * (1 - car.front),
    lr: car.base * car.front,
    front: car.front,
    mu,
    rear: tyre.rear,
    aero: car.aero,
    vmax,
    power,
    launch: launch * rim.accel * Math.min(1, stick * 1.05),
    drag: powers.get(car.id) / vStock ** 3 / rim.top ** 3,
    brake: mu * G * 0.92,
    agility: car.agility * rim.turn,
    drift: car.drift,
    keep: car.keep,
    charge: tyre.charge * (0.8 + car.drift * 0.2),
    tank: car.tank,
    nitro: { id: nitro.id, thrust: 5.4 * nitro.thrust, last: 3.3 * nitro.last * car.tank, bursts: nitro.bursts },
    gears: car.gears,
    redline: car.redline
  };
}

/** 車庫的四條能力條，0 到 1 */
export function abilityBars(setup, opts) {
  const k = buildSpec(setup, opts);
  const to100 = 27.78 ** 2 / 2 / k.power;
  return {
    top: clamp((k.vmax * 3.6 - 230) / 140, 0.05, 1),
    accel: clamp(1.32 - to100 * 0.235, 0.05, 1),
    turn: clamp((k.mu / GRIP_BOOST - 0.68) * 1.05 * (0.62 + 0.38 * k.agility) + k.aero * 90 + 0.1, 0.05, 1),
    nitro: clamp(((k.nitro.thrust * k.nitro.last) / 17.8 - 0.35) * 0.62 + (k.nitro.thrust / 5.4 - 1) * 0.35 + (k.charge - 1) * 0.28 + (k.nitro.bursts - 1) * 0.1 + 0.18, 0.05, 1)
  };
}
