import { CELL, COLS, ROWS, TOP } from './rules.js';

/** 蚊子大作戰的圖：房間、睡覺的阿公、蚊子和各種道具 */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';

const oval = (g, x, y, rx, ry, c, turn = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, 7);
  g.fill();
};
const round = (g, x, y, w, h, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const poly = (g, pts, c) => {
  g.fillStyle = c;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};
export const mid = (c, r) => [c * CELL + CELL / 2, TOP + r * CELL + CELL / 2];

const LOOKS = [
  { floor: ['#5b4a7a', '#54446f'], line: '#483a61', way: '#8f86c4', edge: '#3b3052', out: '#2a2342' },
  { floor: ['#40606e', '#3b5966'], line: '#324c57', way: '#7fb0b8', edge: '#26404a', out: '#1b2e36' },
  { floor: ['#6b5a4a', '#645344'], line: '#52432f', way: '#b39a78', edge: '#41331f', out: '#2b2114' }
];

/** 一整張地圖（不會動的部分） */
export function drawHome(g, W, H, map) {
  const L = LOOKS[map.look];
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(map.look * 37 + 5);
  g.fillStyle = L.out;
  g.fillRect(0, 0, W, H);
  const h = ROWS * CELL;
  if (map.look === 2) {
    // 紅磚地
    for (let y = 0; y < h; y += 20) {
      for (let x = (y / 20) % 2 ? -20 : 0; x < W; x += 40) round(g, x + 0.8, TOP + y + 0.8, 38.4, 18.4, 2, rnd() > 0.5 ? '#8a5544' : '#7e4c3d');
    }
    g.fillStyle = 'rgba(30,24,60,.34)';
    g.fillRect(0, TOP, W, h);
  } else {
    // 木頭地板
    for (let x = 0; x < W; x += 24) {
      g.fillStyle = L.floor[(x / 24) % 2];
      g.fillRect(x, TOP, 24, h);
      g.fillStyle = L.line;
      g.fillRect(x, TOP, 1, h);
      const y = TOP + rnd() * h;
      g.fillRect(x, y, 24, 1);
      g.fillRect(x, TOP + ((y - TOP + h / 2) % h), 24, 1);
    }
  }
  // 可以放東西的格子：淡淡的點
  g.fillStyle = 'rgba(255,255,255,.1)';
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) round(g, c * CELL + 4, TOP + r * CELL + 4, CELL - 8, CELL - 8, 7, 'rgba(255,255,255,.055)');
  // 飛行路線：一條地毯
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const trace = (p) => {
    g.beginPath();
    p.forEach(([c, r], i) => {
      const [x, y] = mid(c, r);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y - 24);
    });
  };
  for (const [w, c] of [[37, L.edge], [32, L.way]]) {
    g.lineWidth = w;
    g.strokeStyle = c;
    for (const p of map.paths) {
      trace(p);
      g.stroke();
    }
  }
  g.lineCap = 'butt';
  g.setLineDash([3, 6]);
  g.lineWidth = 27;
  g.strokeStyle = 'rgba(255,255,255,.075)';
  for (const p of map.paths) {
    trace(p);
    g.stroke();
  }
  g.setLineDash([]);
  // 方向箭頭
  for (const p of map.paths) {
    for (let i = 1; i < p.length; i++) {
      const [x0, y0] = mid(...p[i - 1]);
      const [x1, y1] = mid(...p[i]);
      const a = Math.atan2(y1 - y0, x1 - x0);
      const d = Math.hypot(x1 - x0, y1 - y0);
      for (let k = 60; k < d; k += 80) {
        g.save();
        g.translate(x0 + Math.cos(a) * k, y0 + Math.sin(a) * k);
        g.rotate(a);
        poly(g, [[-5, -7], [6, 0], [-5, 7], [-2, 0]], 'rgba(30,24,60,.3)');
        g.restore();
      }
    }
  }
  // 窗戶：紗窗破了一個洞
  for (const p of map.paths) {
    const x = mid(...p[0])[0];
    round(g, x - 25, TOP - 9, 50, 21, 4, '#d9c7a0');
    round(g, x - 21, TOP - 6, 42, 15, 2, '#22365e');
    oval(g, x + 11, TOP - 0.5, 3.8, 3.8, '#fff3b8');
    g.strokeStyle = 'rgba(255,255,255,.25)';
    g.lineWidth = 0.7;
    g.beginPath();
    for (let i = -20; i < 21; i += 4) {
      g.moveTo(x + i, TOP - 6);
      g.lineTo(x + i, TOP + 9);
    }
    g.stroke();
    oval(g, x - 3, TOP + 2, 9, 6.4, '#0c1430');
  }
  for (const [c, r, what] of map.block) {
    const [x, y] = mid(c, r);
    g.save();
    g.translate(x, y);
    drawThing(g, what);
    g.restore();
  }
  // 下面放道具的櫃子
  round(g, 0, TOP + h, W, H - TOP - h, 0, '#2a1d33');
  round(g, 0, TOP + h, W, 4, 0, '#c99a5b');
  round(g, 0, TOP + h + 4, W, 2, 0, '#8a6233');
}

function drawThing(g, what) {
  oval(g, 1, 13, 16, 5, 'rgba(10,6,20,.3)');
  if (what === 'closet') {
    round(g, -16, -18, 32, 33, 3, '#7d5230');
    round(g, -14, -16, 13, 29, 2, '#a26c40');
    round(g, 1, -16, 13, 29, 2, '#a26c40');
    oval(g, -3.5, 0, 1.5, 1.5, '#ffd873');
    oval(g, 3.5, 0, 1.5, 1.5, '#ffd873');
  } else if (what === 'plant') {
    for (const [a, l] of [[-1.1, 15], [-0.5, 19], [0, 21], [0.5, 19], [1.1, 15]]) oval(g, Math.sin(a) * l * 0.6, 2 - Math.cos(a) * l * 0.62, 4.4, l * 0.52, a ? '#4fae62' : '#6cc97a', a);
    poly(g, [[-9, 2], [9, 2], [6.5, 15], [-6.5, 15]], '#d0714a');
    round(g, -10, 0, 20, 5, 2, '#e88d63');
  } else if (what === 'box') {
    round(g, -15, -10, 30, 24, 2, '#c9975a');
    poly(g, [[-15, -10], [-10, -17], [10, -17], [15, -10]], '#e2b67b');
    round(g, -3, -17, 6, 31, 0, '#f1dcae');
  } else if (what === 'melon') {
    // 切開的西瓜
    g.beginPath();
    g.arc(0, -5, 17, 0, Math.PI);
    g.fillStyle = '#2f8f4a';
    g.fill();
    g.beginPath();
    g.arc(0, -5, 14.4, 0, Math.PI);
    g.fillStyle = '#e9f7d0';
    g.fill();
    g.beginPath();
    g.arc(0, -5, 12.6, 0, Math.PI);
    g.fillStyle = '#ff4f5e';
    g.fill();
    for (const [x, y] of [[-6, -1], [0, 1.5], [6, -1], [-3, 4], [3, 4]]) oval(g, x, y, 1, 1.7, '#2a1512');
  } else {
    // 睡著的貓
    oval(g, 0, 4, 16, 11, '#e8a45a');
    oval(g, -8, -1, 7.5, 6.8, '#f0b26a');
    poly(g, [[-14, -4], [-13, -11], [-8, -7]], '#e8a45a');
    poly(g, [[-7, -7], [-2, -10], [-3, -3]], '#e8a45a');
    g.strokeStyle = '#7a4a1c';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(-12.5, -1);
    g.lineTo(-9.5, 0);
    g.moveTo(-6.5, 0);
    g.lineTo(-3.5, -1);
    g.moveTo(3, -4);
    g.lineTo(4, 3);
    g.moveTo(8, -3);
    g.lineTo(9, 4);
    g.stroke();
    g.strokeStyle = '#e8a45a';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(14, 7);
    g.quadraticCurveTo(6, 16, -6, 12);
    g.stroke();
  }
}

/** 睡覺的阿公，頭上的包就是被叮的次數；bites 0～10 */
export function drawGrandpa(g, x, y, bites, t, ouch) {
  g.save();
  g.translate(x, y);
  const b = Math.sin(t * 1.7);
  round(g, -29, -13, 58, 31, 7, '#6b4326');
  round(g, -26, -11, 52, 27, 5, '#f4efe2');
  oval(g, -14, 1, 11, 11, '#ffffff');
  round(g, -5, -9 - b * 0.7, 30, 24 + b * 0.7, 6, '#4b7fc7');
  g.strokeStyle = 'rgba(255,255,255,.45)';
  g.lineWidth = 2;
  g.beginPath();
  for (const k of [2, 10, 18]) {
    g.moveTo(k, -8);
    g.lineTo(k, 14);
  }
  g.stroke();
  oval(g, -14, 1, 9, 9, '#f0c39a');
  g.fillStyle = '#e8e6e2';
  g.beginPath();
  g.arc(-14, 1, 9.4, 1.9, 4.4);
  g.fill();
  g.strokeStyle = '#4a2f22';
  g.lineWidth = 1.4;
  g.lineCap = 'round';
  g.beginPath();
  if (ouch) {
    g.moveTo(-15, -4);
    g.lineTo(-12, -2.5);
    g.lineTo(-15, -1);
    g.moveTo(-15, 3);
    g.lineTo(-12, 4.5);
    g.lineTo(-15, 6);
  } else {
    g.moveTo(-13, -5);
    g.lineTo(-13, -1.5);
    g.moveTo(-13, 3.5);
    g.lineTo(-13, 7);
  }
  g.stroke();
  oval(g, -8.5, 1, 1.2, ouch ? 2.6 : 1.3 + b * 0.5, '#8d2f2a');
  const spots = [[-18, -5], [-10, -5], [-19, 5], [-11, 7], [-15, -8], [-21, 0], [-16, 1.5], [-8, -3], [-9, 5], [-17, 8]];
  for (let i = 0; i < Math.min(10, bites); i++) {
    oval(g, spots[i][0], spots[i][1], 2.7, 2.7, '#ff5a4a');
    oval(g, spots[i][0], spots[i][1] - 0.6, 1, 1, '#ffb3a7');
  }
  g.restore();
}

/** 蟲子，頭朝右；f 是翅膀的動作 0 或 1 */
export function drawBug(g, id, f) {
  g.lineCap = 'round';
  if (id === 'roach') {
    g.strokeStyle = '#3d1d0c';
    g.lineWidth = 1.4;
    g.beginPath();
    for (const k of [-1, 1]) {
      for (const [x, d] of [[-5, -3], [0, 0], [4, 3]]) {
        g.moveTo(x, k * 4);
        g.lineTo(x + d + (f ? 1.5 : -1.5) * k, k * 9);
      }
      g.moveTo(8, k * 1.5);
      g.quadraticCurveTo(14, k * 3, 17, k * (f ? 7 : 5));
    }
    g.stroke();
    oval(g, -1, 0, 10.5, 6, '#5e2d12');
    oval(g, -2, -1, 9, 4.2, '#8f4a20');
    oval(g, 7, 0, 3.7, 4.4, '#7a3b18');
    g.strokeStyle = '#4a220c';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(4, 0);
    g.lineTo(-11, 0);
    g.stroke();
    oval(g, -3, -2.6, 4, 1.1, 'rgba(255,220,180,.5)');
    return;
  }
  if (id === 'moth') {
    const o = f ? 1 : 0.62;
    for (const k of [-1, 1]) {
      oval(g, 0, k * 6.5 * o, 7, 6.2 * o, '#d9b98a', k * 0.4);
      oval(g, -5, k * 5 * o, 5, 4.4 * o, '#c49c66', -k * 0.4);
      oval(g, 0.5, k * 6.8 * o, 2.4, 2.2 * o, '#7a4d26');
      oval(g, 0.5, k * 6.8 * o, 1, 0.9 * o, '#ffe9b8');
    }
    oval(g, 0, 0, 7.5, 2.7, '#8a6238');
    oval(g, 6.5, 0, 2.5, 2.5, '#6b4726');
    g.strokeStyle = '#6b4726';
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(8, -1);
    g.lineTo(12, -5);
    g.moveTo(8, 1);
    g.lineTo(12, 5);
    g.stroke();
    return;
  }
  const body = { small: ['#3f4660', '#8f9ac2'], quick: ['#1c1f2b', '#565f7e'], fat: ['#4a3040', '#ff4a4a'], king: ['#3a1f56', '#b04be0'] }[id];
  // 腳
  g.strokeStyle = body[0];
  g.lineWidth = 1;
  g.beginPath();
  for (const k of [-1, 1]) {
    for (const [x, d] of [[-2, -7], [1, -1], [3, 5]]) {
      g.moveTo(x, k * 1.5);
      g.quadraticCurveTo(x + d * 0.4, k * 8, x + d, k * 10);
    }
  }
  g.stroke();
  // 翅膀
  for (const k of [-1, 1]) {
    oval(g, -2, k * (f ? 6.5 : 4), 7, f ? 3.2 : 2.2, 'rgba(225,240,255,.72)', k * (f ? 0.55 : 0.2));
    g.strokeStyle = 'rgba(120,140,180,.8)';
    g.lineWidth = 0.6;
    g.stroke();
  }
  const fat = id === 'fat' || id === 'king';
  oval(g, -5, 0, fat ? 8 : 7, fat ? 4.7 : 2.4, body[0]);
  oval(g, -5.5, 0, fat ? 6.5 : 5, fat ? 3.7 : 1.5, body[1]);
  if (id === 'small' || id === 'king') {
    g.strokeStyle = '#f2f4fb';
    g.lineWidth = 1.2;
    g.beginPath();
    for (const x of [-8.5, -5.5, -2.5]) {
      g.moveTo(x, fat ? -3.5 : -1.7);
      g.lineTo(x, fat ? 3.5 : 1.7);
    }
    g.stroke();
  }
  oval(g, 2.5, 0, 3.7, 3.2, body[0]);
  oval(g, 6.5, 0, 3, 3, body[0]);
  oval(g, 7.3, -1.5, 1.2, 1.2, '#ff6b5a');
  oval(g, 7.3, 1.5, 1.2, 1.2, '#ff6b5a');
  g.strokeStyle = body[0];
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(9, 0);
  g.lineTo(15, 0);
  g.stroke();
  if (id === 'king') {
    poly(g, [[4, -3], [3, -9], [6, -6], [8, -10], [9.5, -5.5], [12, -7], [10, -2]], '#ffd43b');
    g.strokeStyle = '#a86f00';
    g.lineWidth = 0.7;
    g.stroke();
  }
}

/** 道具，中心在 (0, 0)，大約 34 高；lv 1～3 */
export function drawTool(g, id, lv) {
  oval(g, 0, 13, 14, 4.5, 'rgba(10,6,20,.35)');
  const gold = lv === 3;
  if (id === 'coil') {
    round(g, -14, 7, 28, 7, 3, gold ? '#ffd43b' : '#b9c2cc');
    round(g, -12, 10, 24, 5, 2, gold ? '#c08a10' : '#7f8a96');
    g.strokeStyle = lv === 1 ? '#2f7d4b' : lv === 2 ? '#1f9a72' : '#0f8f8a';
    g.lineWidth = 3.8;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = i * 0.24;
      const r = 1.6 + a * 0.86;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.78 - 3;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
    const a = 60 * 0.24;
    const r = 1.6 + a * 0.86;
    oval(g, Math.cos(a) * r, Math.sin(a) * r * 0.78 - 3, 4.6, 4.6, 'rgba(255,120,40,.45)');
    oval(g, Math.cos(a) * r, Math.sin(a) * r * 0.78 - 3, 2.5, 2.5, '#ff8a3a');
  } else if (id === 'racket') {
    const c = ['#2f8cf0', '#a04be0', '#f0a81e'][lv - 1];
    round(g, -3.2, 2, 6.4, 14, 3, c);
    round(g, -1.8, 6, 3.6, 3, 1, '#ffffff');
    oval(g, 0, -7, 11.5, 12.5, c);
    oval(g, 0, -7, 8.8, 9.8, '#1d2438');
    g.save();
    g.beginPath();
    g.ellipse(0, -7, 8.8, 9.8, 0, 0, 7);
    g.clip();
    g.strokeStyle = '#c7d6f5';
    g.lineWidth = 0.9;
    g.beginPath();
    for (let i = -9; i <= 9; i += 3) {
      g.moveTo(i, -18);
      g.lineTo(i, 4);
      g.moveTo(-10, i - 7);
      g.lineTo(10, i - 7);
    }
    g.stroke();
    g.restore();
  } else if (id === 'frog') {
    const [c, d] = [['#62bf4d', '#3c8f33'], ['#35b39a', '#1f7d6c'], ['#ffb52e', '#c27a0a']][lv - 1];
    oval(g, -10, 9, 6, 4.5, d);
    oval(g, 10, 9, 6, 4.5, d);
    oval(g, 0, 4, 13, 10.5, c);
    oval(g, 0, 7.5, 8.5, 6, '#f1f7d2');
    oval(g, 0, -4, 12, 8.5, c);
    for (const k of [-1, 1]) {
      oval(g, k * 7, -11, 5, 5, c);
      oval(g, k * 7, -11.5, 3.5, 3.5, '#ffffff');
      oval(g, k * 6.6, -11.5, 1.7, 2.2, '#1a1a1a');
      oval(g, k * 9, -2, 2, 1.3, 'rgba(255,110,100,.55)');
    }
    g.strokeStyle = d;
    g.lineWidth = 1.7;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, -7, 7.5, 0.45, Math.PI - 0.45);
    g.stroke();
  } else if (id === 'lamp') {
    const c = ['#3a4256', '#54388a', '#a8700a'][lv - 1];
    g.strokeStyle = c;
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(0, -15, 4, Math.PI, 0);
    g.stroke();
    round(g, -11, -15, 22, 6, 3, c);
    round(g, -9, -10, 18, 20, 2, '#b57bff');
    round(g, -4, -10, 3, 20, 1.5, '#f4e8ff');
    round(g, 2, -10, 3, 20, 1.5, '#f4e8ff');
    g.strokeStyle = c;
    g.lineWidth = 1.2;
    g.beginPath();
    for (let x = -9; x <= 9; x += 3.6) {
      g.moveTo(x, -10);
      g.lineTo(x, 10);
    }
    g.stroke();
    round(g, -12, 9, 24, 6, 3, c);
  } else {
    // 電風扇的外框，葉片另外轉
    const c = ['#4fb7e8', '#5cc48a', '#f0a81e'][lv - 1];
    round(g, -2, 4, 4, 10, 1, '#d8dee6');
    oval(g, 0, 13, 10, 3.6, c);
    oval(g, 0, -4, 13.5, 13.5, c);
    oval(g, 0, -4, 11.7, 11.7, '#e9f4fb');
  }
  // 等級：金色的點
  for (let i = 1; i < lv; i++) {
    oval(g, -5 * (lv - 2) + (i - 1) * 10, 16.5, 2.8, 2.8, '#7a4a00');
    oval(g, -5 * (lv - 2) + (i - 1) * 10, 16.5, 1.9, 1.9, '#ffe066');
  }
}

/** 電風扇的葉片和網罩 */
export function drawBlades(g, a, lv) {
  const c = ['#2f8fc4', '#36a06a', '#d08a10'][lv - 1];
  for (let i = 0; i < 4; i++) {
    const k = a + (i * Math.PI) / 2;
    oval(g, Math.cos(k) * 5.5, -4 + Math.sin(k) * 5.5, 5, 2.6, c, k + 0.4);
  }
  oval(g, 0, -4, 2.6, 2.6, '#ffffff');
  g.strokeStyle = 'rgba(90,110,130,.5)';
  g.lineWidth = 0.8;
  for (const r of [5.5, 8.8, 11.7]) {
    g.beginPath();
    g.arc(0, -4, r, 0, 7);
    g.stroke();
  }
}

export function write(g, str, x, y, size, color, align = 'center', weight = 900) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = color;
  g.fillText(str, x, y);
}
