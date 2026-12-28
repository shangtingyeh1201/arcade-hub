import { createSheet } from '../_shared/sheet.js';

/** 巷子、車子和等著倒垃圾的鄰居 */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';

/** 車子從上面看：車頭朝上，畫在 w × h 的框裡（中心是原點） */
const PAINT = {
  truck: garbage,
  taxi: (g, w, h) => sedan(g, w, h, '#ffc91f', '#e0a400', true),
  red: (g, w, h) => sedan(g, w, h, '#e2483d', '#b32c26'),
  white: (g, w, h) => sedan(g, w, h, '#f4f5f7', '#c9ced6'),
  green: (g, w, h) => sedan(g, w, h, '#4aa86b', '#2f7d4b'),
  purple: (g, w, h) => sedan(g, w, h, '#8a6fd1', '#654ea8'),
  silver: (g, w, h) => sedan(g, w, h, '#aeb8c4', '#83909f'),
  pink: (g, w, h) => sedan(g, w, h, '#f58fb0', '#cf6488'),
  van: blueTruck,
  scooters,
  bus,
  cargo
};
export const SHORT = ['red', 'taxi', 'white', 'van', 'green', 'scooters', 'purple', 'silver', 'pink'];
export const LONG = ['bus', 'cargo'];

const round = (g, x, y, w, h, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
function wheels(g, w, h, list) {
  for (const y of list) {
    round(g, -w / 2 - 1.5, y * h - 6, 5, 12, 2, '#20242c');
    round(g, w / 2 - 3.5, y * h - 6, 5, 12, 2, '#20242c');
  }
}
/** 車身：左邊亮、右邊暗，看起來圓圓的 */
function body(g, x, y, w, h, r, a, b) {
  const f = g.createLinearGradient(x, 0, x + w, 0);
  f.addColorStop(0, a);
  f.addColorStop(0.55, a);
  f.addColorStop(1, b);
  round(g, x, y, w, h, r, f);
  g.strokeStyle = 'rgba(255,255,255,.45)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.roundRect(x + 2, y + 2, w - 4, h - 4, Array.isArray(r) ? r.map((v) => Math.max(0, v - 2)) : r - 2);
  g.stroke();
}
function glass(g, x, y, w, h, r) {
  const f = g.createLinearGradient(x, y, x + w, y + h);
  f.addColorStop(0, '#54718c');
  f.addColorStop(0.5, '#2c4257');
  f.addColorStop(1, '#1c2d3e');
  round(g, x, y, w, h, r, f);
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.beginPath();
  g.moveTo(x + w * 0.16, y + h);
  g.lineTo(x + w * 0.36, y);
  g.lineTo(x + w * 0.52, y);
  g.lineTo(x + w * 0.32, y + h);
  g.fill();
}
function lamps(g, w, h) {
  for (const s of [-1, 1]) {
    round(g, s * w * 0.32 - 5, -h / 2 + 1, 10, 5, 2, '#fff6c9');
    round(g, s * w * 0.32 - 5, h / 2 - 5, 10, 4, 2, '#e02d2d');
  }
}

function sedan(g, w, h, a, b, taxi) {
  wheels(g, w, h, [-0.29, 0.29]);
  body(g, -w / 2, -h / 2, w, h, [15, 15, 11, 11], a, b);
  lamps(g, w, h);
  // 後照鏡
  round(g, -w / 2 - 3.5, -h * 0.17, 5, 7, 2, b);
  round(g, w / 2 - 1.5, -h * 0.17, 5, 7, 2, b);
  round(g, -w * 0.4, -h * 0.24, w * 0.8, h * 0.57, 10, 'rgba(20,30,42,.55)');
  glass(g, -w * 0.38, -h * 0.23, w * 0.76, h * 0.15, [8, 8, 3, 3]);
  glass(g, -w * 0.36, h * 0.2, w * 0.72, h * 0.11, [3, 3, 8, 8]);
  body(g, -w * 0.35, -h * 0.085, w * 0.7, h * 0.29, 6, a, b);
  if (taxi) {
    round(g, -14, -h * 0.02, 28, 12, 4, '#fffbe6');
    g.fillStyle = '#c23321';
    g.font = `900 8.5px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('TAXI', 0, -h * 0.02 + 6.6);
  }
}

/** 藍色小發財：後面載著菜 */
function blueTruck(g, w, h) {
  wheels(g, w, h, [-0.3, 0.27]);
  body(g, -w / 2, -h / 2, w, h * 0.36, [9, 9, 4, 4], '#2f73c9', '#1f529a');
  lamps(g, w, h);
  glass(g, -w * 0.4, -h * 0.42, w * 0.8, h * 0.13, [6, 6, 3, 3]);
  body(g, -w / 2, -h * 0.12, w, h * 0.62, 4, '#3d82d8', '#2560ab');
  round(g, -w * 0.41, -h * 0.085, w * 0.82, h * 0.55, 3, '#20446f');
  const veg = [['#8ccf5a', -0.24, 0.02], ['#f0592e', 0.02, 0], ['#8ccf5a', 0.26, 0.03], ['#ffb52e', -0.22, 0.19], ['#74bd48', 0.05, 0.18], ['#ffb52e', 0.25, 0.2], ['#f3efe0', -0.2, 0.36], ['#f3efe0', 0.03, 0.37], ['#8ccf5a', 0.25, 0.36]];
  for (const [c, x, y] of veg) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x * w, y * h, w * 0.13, h * 0.075, x, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.18)';
    g.lineWidth = 1;
    g.stroke();
  }
}

/** 三台並排的機車 */
function scooters(g, w, h) {
  ['#e2483d', '#f4f5f7', '#2f9c95'].forEach((c, i) => {
    g.save();
    g.translate(0, (i - 1) * h * 0.325);
    g.rotate(Math.PI / 2 + (i - 1) * 0.05);
    const l = w * 0.94;
    round(g, -3, -l / 2, 6, 11, 3, '#20242c');
    round(g, -3, l / 2 - 11, 6, 11, 3, '#20242c');
    round(g, -10, -l / 2 + 8, 20, 3.4, 1.7, '#3b4350');
    round(g, -7, -l / 2 + 4, 14, 13, 6, c);
    round(g, -4.5, -l / 2 + 16, 9, 9, 3, '#5b6472');
    round(g, -7.5, -2, 15, l * 0.42, 7, c);
    round(g, -6, -1, 12, l * 0.32, 5, '#252a33');
    round(g, -2.5, -l / 2 + 2, 5, 3, 1.5, '#fff6c9');
    g.restore();
  });
}

function bus(g, w, h) {
  wheels(g, w, h, [-0.34, 0.3]);
  body(g, -w / 2, -h / 2, w, h, [9, 9, 6, 6], '#f7f7f2', '#cdd2d4');
  round(g, -w / 2, -h * 0.3, w, h * 0.1, 0, '#26a69a');
  round(g, -w / 2, h * 0.3, w, h * 0.1, 0, '#26a69a');
  lamps(g, w, h);
  glass(g, -w * 0.42, -h * 0.47, w * 0.84, h * 0.085, [6, 6, 2, 2]);
  for (const y of [-0.13, 0.12]) {
    round(g, -w * 0.27, y * h - 9, w * 0.54, 22, 4, '#e2e6e6');
    g.strokeStyle = '#a9b3b5';
    g.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.moveTo(-w * 0.2, y * h + 2 + i * 5);
      g.lineTo(w * 0.2, y * h + 2 + i * 5);
      g.stroke();
    }
  }
}

function cargo(g, w, h) {
  wheels(g, w, h, [-0.35, 0.2, 0.33]);
  body(g, -w * 0.47, -h / 2, w * 0.94, h * 0.26, [8, 8, 3, 3], '#f08a24', '#c5670f');
  lamps(g, w * 0.94, h);
  glass(g, -w * 0.38, -h * 0.45, w * 0.76, h * 0.09, [5, 5, 2, 2]);
  body(g, -w / 2, -h * 0.22, w, h * 0.72, 4, '#f3ead9', '#d3c4a6');
  g.strokeStyle = 'rgba(120,95,55,.4)';
  g.lineWidth = 1.3;
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.moveTo(-w / 2 + 3, -h * 0.22 + (i * h * 0.72) / 6);
    g.lineTo(w / 2 - 3, -h * 0.22 + (i * h * 0.72) / 6);
    g.stroke();
  }
  g.fillStyle = '#c5670f';
  g.font = `900 13px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('搬家', 0, h * 0.145);
}

/** 主角：黃綠色的垃圾車 */
function garbage(g, w, h) {
  wheels(g, w, h, [-0.32, 0.1, 0.29]);
  body(g, -w * 0.47, -h / 2, w * 0.94, h * 0.32, [9, 9, 3, 3], '#ffd429', '#e0a800');
  lamps(g, w * 0.94, h);
  glass(g, -w * 0.39, -h * 0.44, w * 0.78, h * 0.12, [6, 6, 2, 2]);
  round(g, -13, -h * 0.29, 26, 7, 3, '#b9bec7');
  body(g, -w / 2, -h * 0.19, w, h * 0.55, 5, '#3fb56a', '#268547');
  round(g, -w * 0.36, -h * 0.13, w * 0.72, h * 0.3, 5, '#2f9a57');
  // 回收標誌
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    g.save();
    g.translate(0, h * 0.02);
    g.rotate((i * Math.PI * 2) / 3);
    g.beginPath();
    g.arc(0, 0, 9.5, -1.95, -0.75);
    g.stroke();
    g.beginPath();
    g.moveTo(9.8, -2.4);
    g.lineTo(11.6, -9.4);
    g.lineTo(4.2, -7);
    g.fill();
    g.restore();
  }
  // 後面的垃圾斗
  round(g, -w / 2, h * 0.33, w, h * 0.17, [0, 0, 6, 6], '#1f6f3b');
  round(g, -w * 0.39, h * 0.365, w * 0.78, h * 0.095, 4, '#12331d');
  for (const [x, c] of [[-13, '#f3f3f3'], [0, '#ff9dbb'], [13, '#9ed8ff']]) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, h * 0.41, 6, 0, 7);
    g.fill();
  }
}

/** 車子先畫好存起來；kind 是車種，up 直的橫的，side 橫的時候車頭朝哪邊 */
export function createCars(scale, cell) {
  const cache = new Map();
  return function sprite(kind, len, up, side) {
    const key = `${kind}|${len}|${up}|${side}`;
    let s = cache.get(key);
    if (s) return s;
    const w = cell - 9;
    const h = cell * len - 9;
    const bw = (up ? w : h) + 16;
    const bh = (up ? h : w) + 16;
    const c = createSheet(bw, bh, scale, (g) => {
      g.translate(bw / 2, bh / 2);
      // 影子
      g.fillStyle = 'rgba(12,16,24,.35)';
      g.beginPath();
      g.roundRect(-(up ? w : h) / 2 + 3, -(up ? h : w) / 2 + 4, up ? w : h, up ? h : w, 12);
      g.fill();
      if (!up) g.rotate(side > 0 ? Math.PI / 2 : -Math.PI / 2);
      else if (side < 0 && kind !== 'truck') g.rotate(Math.PI);
      PAINT[kind](g, w, h);
    });
    s = { c, w: bw, h: bh };
    cache.set(key, s);
    return s;
  };
}

/** 傍晚的巷子：柏油路、停車格、兩邊的公寓和盆栽 */
export function drawAlley(g, W, H, x, y, cell) {
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(23);
  const n = cell * 6;
  // 天色和對面公寓
  const sky = g.createLinearGradient(0, 0, 0, y);
  sky.addColorStop(0, '#ffb36b');
  sky.addColorStop(1, '#ffd9a0');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, y);
  let bx = -6;
  const tone = ['#c98b6b', '#a8b3ad', '#d8c09a', '#b7a1a8', '#c4a27a'];
  for (let i = 0; bx < W; i++) {
    const bw = 62 + rnd() * 30;
    const bh = 76 + rnd() * 26;
    const by = 98 - bh;
    g.fillStyle = tone[i % 5];
    g.fillRect(bx, by, bw, bh + 6);
    g.fillStyle = 'rgba(0,0,0,.12)';
    g.fillRect(bx + bw - 5, by, 5, bh + 6);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const wx = bx + 7 + c * ((bw - 12) / 3);
        const wy = by + 9 + r * 22;
        if (wy > 84) continue;
        g.fillStyle = rnd() > 0.45 ? '#ffe9a6' : '#5a6b78';
        g.fillRect(wx, wy, (bw - 12) / 3 - 6, 13);
        g.strokeStyle = 'rgba(70,60,50,.6)';
        g.lineWidth = 1;
        for (let k = 1; k < 4; k++) {
          g.beginPath();
          g.moveTo(wx + (k * ((bw - 12) / 3 - 6)) / 4, wy);
          g.lineTo(wx + (k * ((bw - 12) / 3 - 6)) / 4, wy + 13);
          g.stroke();
        }
      }
    }
    bx += bw;
  }
  // 人行道
  g.fillStyle = '#b9b0a4';
  g.fillRect(0, 98, W, y - 98);
  g.strokeStyle = 'rgba(90,80,70,.35)';
  g.lineWidth = 1;
  for (let k = 0; k < W; k += 22) {
    g.beginPath();
    g.moveTo(k, 98);
    g.lineTo(k - 9, y);
    g.stroke();
  }
  // 地面
  g.fillStyle = '#8c8479';
  g.fillRect(0, y - 14, W, H - y + 14);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.08)';
    g.fillRect(rnd() * W, y - 10 + rnd() * (H - y), 2, 2);
  }
  g.fillStyle = '#4b505a';
  g.beginPath();
  g.roundRect(x - 9, y - 9, n + 18, n + 18, 10);
  g.fill();
  const road = g.createLinearGradient(0, y, 0, y + n);
  road.addColorStop(0, '#6a707c');
  road.addColorStop(1, '#5a606c');
  g.fillStyle = road;
  g.fillRect(x, y, n, n);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.1)';
    g.fillRect(x + rnd() * n, y + rnd() * n, 1.6, 1.6);
  }
  g.strokeStyle = 'rgba(255,255,255,.2)';
  g.lineWidth = 1.4;
  g.setLineDash([7, 6]);
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.moveTo(x + i * cell, y);
    g.lineTo(x + i * cell, y + n);
    g.moveTo(x, y + i * cell);
    g.lineTo(x + n, y + i * cell);
    g.stroke();
  }
  g.setLineDash([]);
}

/** 出口：打開的那一段路和箭頭 */
export function drawExit(g, x, y, cell, beat) {
  const f = g.createLinearGradient(0, 0, 0, y);
  f.addColorStop(0, '#a58a7a');
  f.addColorStop(1, '#6a707c');
  g.fillStyle = f;
  g.fillRect(x - 3, 0, cell + 6, y + 1);
  g.fillStyle = '#ffd429';
  g.fillRect(x - 3, 0, 3, y);
  g.fillRect(x + cell, 0, 3, y);
  g.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * beat})`;
  const cx = x + cell / 2;
  for (const k of [0, 1]) {
    const ay = y - 8 - k * 14 - beat * 3;
    g.beginPath();
    g.moveTo(cx, ay - 9);
    g.lineTo(cx + 12, ay + 2);
    g.lineTo(cx + 5, ay + 2);
    g.lineTo(cx + 5, ay + 6);
    g.lineTo(cx - 5, ay + 6);
    g.lineTo(cx - 5, ay + 2);
    g.lineTo(cx - 12, ay + 2);
    g.fill();
  }
}

/** 拿著垃圾袋的鄰居：who 0 捲髮阿姨、1 拖鞋阿伯、2 小妹妹、3 上班族、4 阿嬤 */
export function drawNeighbor(g, who, x, y, t, happy, bag) {
  const hop = happy ? Math.abs(Math.sin(t * 9 + who)) * 5 : Math.sin(t * 2 + who) * 0.7;
  const small = who === 2 ? 0.8 : 1;
  g.save();
  g.translate(x, y - hop);
  g.scale(small, small);
  g.lineCap = 'round';
  const skin = ['#ffd2a8', '#e9b384', '#ffdcb8', '#f5c69a', '#edbf95'][who];
  const top = ['#e85d8a', '#ffffff', '#ffd23f', '#7fb2e5', '#9b7fc4'][who];
  const low = ['#5a4a7a', '#5b7a4f', '#e85d5d', '#39465c', '#6b4c4c'][who];
  // 腳
  g.strokeStyle = skin;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-4, -10);
  g.lineTo(-4, -1);
  g.moveTo(4, -10);
  g.lineTo(4, -1);
  g.stroke();
  g.strokeStyle = who === 1 ? '#3b82c4' : '#3a3030';
  g.beginPath();
  g.moveTo(-6, 0);
  g.lineTo(-2.5, 0);
  g.moveTo(2.5, 0);
  g.lineTo(6, 0);
  g.stroke();
  round(g, -7.5, -18, 15, 11, 3, low);
  round(g, -8.5, -33, 17, 18, 6, top);
  // 手和垃圾袋
  g.strokeStyle = skin;
  g.lineWidth = 3.6;
  g.beginPath();
  g.moveTo(8, -28);
  g.lineTo(happy ? 15 : 12, happy ? -39 : -18);
  g.moveTo(-8, -28);
  g.lineTo(happy ? -14 : -11, happy ? -38 : -18);
  g.stroke();
  if (bag) drawBag(g, 13, happy ? -40 : -9, who);
  // 頭
  g.fillStyle = skin;
  g.beginPath();
  g.arc(0, -41, 9, 0, 7);
  g.fill();
  g.fillStyle = ['#7a3f26', '#8d8880', '#33231a', '#2a221c', '#dcd8d2'][who];
  if (who === 0) for (const [a, b] of [[-8, -43], [-6, -49], [0, -51], [6, -49], [8, -43]]) {
    g.beginPath();
    g.arc(a, b, 4.6, 0, 7);
    g.fill();
  } else if (who === 1) {
    g.beginPath();
    g.arc(-8.5, -41, 3, 0, 7);
    g.arc(8.5, -41, 3, 0, 7);
    g.fill();
  } else {
    g.beginPath();
    g.arc(0, -43, 9.6, Math.PI, 0);
    g.fill();
    if (who === 2) for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(s * 10, -42, 4, 0, 7);
      g.fill();
    }
    if (who === 4) {
      g.beginPath();
      g.arc(0, -53, 4.4, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = '#3a2415';
  g.strokeStyle = '#3a2415';
  g.lineWidth = 1.5;
  for (const s of [-1, 1]) {
    g.beginPath();
    if (happy) {
      g.arc(s * 3.4, -40, 1.9, Math.PI, 0);
      g.stroke();
    } else {
      g.arc(s * 3.4, -41, 1.2, 0, 7);
      g.fill();
    }
  }
  g.beginPath();
  g.arc(0, -38, happy ? 2.8 : 2, 0.2, Math.PI - 0.2);
  g.stroke();
  g.restore();
}

export function drawBag(g, x, y, who) {
  g.fillStyle = ['#7fc7ff', '#f3f3f3', '#ffb3cf', '#9be0a5', '#ffd98a'][who % 5];
  g.strokeStyle = 'rgba(40,50,60,.45)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x - 2, y - 7);
  g.quadraticCurveTo(x - 10, y + 2, x - 6.5, y + 8);
  g.quadraticCurveTo(x, y + 11, x + 6.5, y + 8);
  g.quadraticCurveTo(x + 10, y + 2, x + 2, y - 7);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(x - 4, y - 11);
  g.lineTo(x, y - 6.5);
  g.lineTo(x + 4, y - 11);
  g.stroke();
}
