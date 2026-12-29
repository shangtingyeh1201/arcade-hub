import { createSheet } from '../_shared/sheet.js';
import { pic, svg } from '../_shared/taiwan-art.js';
import { FRUITS } from './core.js';

/** 貪食蛇的圖：六個場景、障礙、水果和道具，先畫好存起來，之後直接貼上 */
export const LOOKS = [
  { a: '#b4e66e', b: '#a5dc5e', edge: '#3f9142', top: '#63bb52', line: '#2c6f35', bar: '#2f7d3c', dust: ['#ffffff', '#ffe27a', '#ffb3d1'], fall: 9, sway: 14 },
  { a: '#ffe3a6', b: '#ffd991', edge: '#a8622f', top: '#cf8a4b', line: '#74401c', bar: '#a35a26', dust: ['#ff9d4a', '#f2c23c', '#e8703a'], fall: 16, sway: 18 },
  { a: '#ffefc4', b: '#ffe6ae', edge: '#2fa7d3', top: '#8fe3f5', line: '#1c7fab', bar: '#1f8fbd', dust: ['#ffffff', '#d8f7ff'], fall: -5, sway: 10 },
  { a: '#4a3a86', b: '#42337a', edge: '#241a52', top: '#ff8a4c', line: '#171038', bar: '#7a3fb0', dust: ['#ffd76a', '#ff9ecb', '#8be9ff'], fall: -8, sway: 8 },
  { a: '#eef8ff', b: '#deeffb', edge: '#7fb4dc', top: '#ffffff', line: '#5a90bb', bar: '#4a86b8', dust: ['#ffffff', '#c9e6fa'], fall: 26, sway: 12 },
  { a: '#1b1f5c', b: '#171a50', edge: '#0d0f36', top: '#5ff2ff', line: '#5ff2ff', bar: '#5a3fd0', dust: ['#ffffff', '#9fe8ff', '#ffb8f4'], fall: 0, sway: 3 }
];

const dot = (g, x, y, r, color) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};
const oval = (g, x, y, rx, ry, color, turn = 0) => {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  g.fill();
};
const box = (g, x, y, w, h, r, color) => {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fill();
};
const line = (g, pts, width, color) => {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};

// ---------- 地板上的小裝飾（淡淡的，不會跟水果搞混） ----------
const DECOR = [
  (g, r) => {
    if (r < 0.5) line(g, [[-5, 4], [-3, -3], [0, 4], [3, -5], [5, 4]], 1.8, '#8cc848');
    else {
      for (let i = 0; i < 5; i++) dot(g, Math.cos(i * 1.257) * 2.6, Math.sin(i * 1.257) * 2.6, 1.8, r < 0.75 ? '#f7fff0' : '#ffe9f2');
      dot(g, 0, 0, 1.5, '#ffd65c');
    }
  },
  (g, r) => {
    oval(g, 0, 0, 5, 2.6, r < 0.5 ? '#f3b968' : '#e9c56a', r * 6);
    line(g, [[-3 * Math.cos(r * 6), -3 * Math.sin(r * 6)], [3 * Math.cos(r * 6), 3 * Math.sin(r * 6)]], 0.8, '#d89a48');
  },
  (g, r) => {
    if (r < 0.4) for (let i = 0; i < 3; i++) line(g, [[-7, i * 4 - 4], [-2, i * 4 - 6], [3, i * 4 - 4], [7, i * 4 - 6]], 1.3, '#f5d491');
    else {
      oval(g, 0, 1, 4.4, 3.6, r < 0.7 ? '#ffd3c2' : '#f7dca0');
      line(g, [[0, 4], [-2.6, -1]], 0.8, '#e8b39c');
      line(g, [[0, 4], [2.6, -1]], 0.8, '#e8b39c');
    }
  },
  (g, r) => {
    box(g, -5, -1.4, 10, 2.8, 1.4, r < 0.5 ? '#594796' : '#54428f');
    dot(g, 6, -5, 1.1, '#6d59ad');
  },
  (g, r) => {
    oval(g, 0, 1, 6, 2.6, '#cfe5f5');
    oval(g, -1, 0, 4, 1.6, '#ffffff');
    if (r > 0.6) dot(g, 6, -4, 1.4, '#c4def1');
  },
  (g, r) => {
    const k = 1.6 + r * 2.4;
    g.fillStyle = r < 0.3 ? '#7e86e0' : '#4a52b4';
    g.beginPath();
    for (let i = 0; i < 8; i++) g.lineTo(Math.cos(i * 0.785) * (i % 2 ? k * 0.35 : k), Math.sin(i * 0.785) * (i % 2 ? k * 0.35 : k));
    g.fill();
  }
];

/** 場景：外框加棋盤格。pad 是外框的寬度 */
export function stageSheet(kind, cols, rows, cell, pad, scale) {
  const L = LOOKS[kind];
  const bw = cols * cell;
  const bh = rows * cell;
  return createSheet(bw + pad * 2, bh + pad * 2, scale, (g, w, h) => {
    let seed = kind * 97 + 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    box(g, 0, 0, w, h, 12, L.edge);
    // 外框：一眼就看得出哪裡是牆
    const around = (stepSize, put) => {
      const nx = Math.round(w / stepSize);
      const ny = Math.round(h / stepSize);
      for (let i = 0; i <= nx; i++) for (const y of [pad / 2, h - pad / 2]) put(Math.min(w - pad / 2, Math.max(pad / 2, (i * w) / nx)), y, i);
      for (let i = 1; i < ny; i++) for (const x of [pad / 2, w - pad / 2]) put(x, (i * h) / ny, i);
    };
    if (kind === 0) around(13, (x, y, i) => { dot(g, x, y, 7.6, L.top); dot(g, x - 2, y - 2, 3, '#86d56b'); if (i % 4 === 2) dot(g, x + 1, y + 1, 2.2, '#ff8fb0'); });
    else if (kind === 1) {
      for (const y of [pad / 2, h - pad / 2]) line(g, [[4, y], [w - 4, y]], 5, L.top);
      for (const x of [pad / 2, w - pad / 2]) line(g, [[x, 4], [x, h - 4]], 5, L.top);
      around(26, (x, y) => { box(g, x - 4.5, y - 5.5, 9, 11, 3, '#e6a866'); dot(g, x, y, 1.5, '#8a5226'); });
    } else if (kind === 2) around(16, (x, y, i) => { oval(g, x, y, 8, 4.6, i % 2 ? '#5cc8e6' : '#48b9dc'); oval(g, x, y - 1, 5, 1.6, '#d9f8ff'); });
    else if (kind === 3) {
      line(g, [[pad / 2, pad / 2], [w - pad / 2, pad / 2], [w - pad / 2, h - pad / 2], [pad / 2, h - pad / 2], [pad / 2, pad / 2]], 1.4, '#6c55b8');
      around(18, (x, y, i) => { const c = ['#ffcf4a', '#ff7a8a', '#6fe3ff', '#9dff8a'][i % 4]; g.globalAlpha = 0.28; dot(g, x, y, 6.4, c); g.globalAlpha = 1; dot(g, x, y, 3.4, c); dot(g, x - 1, y - 1, 1.1, '#fff'); });
    } else if (kind === 4) around(15, (x, y) => { dot(g, x, y + 1, 8, '#c4e0f3'); dot(g, x, y - 0.5, 7.2, '#ffffff'); });
    else {
      g.setLineDash?.([7, 7]);
      line(g, [[pad / 2, pad / 2], [w - pad / 2, pad / 2], [w - pad / 2, h - pad / 2], [pad / 2, h - pad / 2], [pad / 2, pad / 2]], 3, '#5ff2ff');
      g.setLineDash?.([]);
    }
    g.save();
    g.translate(pad, pad);
    box(g, -2, -2, bw + 4, bh + 4, 5, L.line);
    g.beginPath();
    g.rect(0, 0, bw, bh);
    g.clip();
    g.fillStyle = L.a;
    g.fillRect(0, 0, bw, bh);
    g.fillStyle = L.b;
    for (let y = 0; y < rows; y++) for (let x = y % 2; x < cols; x += 2) g.fillRect(x * cell, y * cell, cell, cell);
    if (kind === 5) {
      for (const [x, y, r, c] of [[0.25, 0.3, 0.4, 'rgba(150,80,220,.30)'], [0.78, 0.66, 0.42, 'rgba(40,140,230,.26)'], [0.6, 0.15, 0.25, 'rgba(230,80,190,.18)']]) {
        const cloud = g.createRadialGradient(x * bw, y * bh, 0, x * bw, y * bh, r * Math.max(bw, bh));
        cloud.addColorStop(0, c);
        cloud.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = cloud;
        g.fillRect(0, 0, bw, bh);
      }
    }
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (rnd() > (kind === 5 ? 0.3 : 0.17)) continue;
      g.save();
      g.translate((x + 0.3 + rnd() * 0.4) * cell, (y + 0.3 + rnd() * 0.4) * cell);
      DECOR[kind](g, rnd());
      g.restore();
    }
    // 牆邊一圈影子，框比較立體
    if (kind !== 5) {
      g.fillStyle = 'rgba(30,20,60,.12)';
      g.fillRect(0, 0, bw, 4);
      g.fillRect(0, 0, 3, bh);
    }
    g.restore();
  });
}

// ---------- 障礙（以格子中心為原點，格子大小 24） ----------
const BLOCKS = [
  (g) => { oval(g, 0, 7, 11, 5, 'rgba(0,0,0,.2)'); box(g, -10, -7, 20, 16, 7, '#7c8794'); oval(g, -1, -4, 8, 5, '#a9b4c0'); },
  (g) => { // 樹樁
    oval(g, 0, 8, 12, 4.5, 'rgba(0,0,0,.2)');
    box(g, -10, -4, 20, 14, 5, '#8a5a33');
    line(g, [[-6, 2], [-6, 8]], 1.4, '#6d4322');
    line(g, [[5, 3], [5, 8]], 1.4, '#6d4322');
    oval(g, 0, -4, 10, 6, '#e9c08a');
    oval(g, 0, -4, 6.4, 3.7, '#d3a066');
    oval(g, 0, -4, 3, 1.7, '#e9c08a');
    oval(g, 9, -7, 4, 2.4, '#6cbf4a', -0.6);
  },
  (g) => { // 椰子
    oval(g, 0, 8, 11, 4, 'rgba(0,0,0,.18)');
    dot(g, 0, 0, 10, '#7a4e2c');
    dot(g, -2, -2, 7.4, '#96653b');
    for (const [x, y] of [[-3, -4], [2, -5], [0, -1]]) dot(g, x, y, 1.6, '#4a2c16');
    line(g, [[-6, 4], [-2, 6]], 1, '#b98455');
  },
  (g) => { // 夜市的紅色塑膠椅
    oval(g, 0, 9, 11, 3.6, 'rgba(0,0,0,.3)');
    line(g, [[-7, -3], [-9, 9]], 3.4, '#b71f2c');
    line(g, [[7, -3], [9, 9]], 3.4, '#b71f2c');
    line(g, [[-8, 4], [8, 4]], 2, '#9c1824');
    box(g, -10, -9, 20, 9, 3.4, '#f0414c');
    box(g, -8, -7.6, 16, 3, 1.5, '#ff7d80');
    dot(g, 0, -3, 1.7, '#b71f2c');
  },
  (g) => { // 雪人
    oval(g, 0, 10, 10, 3, 'rgba(40,90,140,.22)');
    dot(g, 0, 4, 8, '#b9d8ee');
    dot(g, -0.6, 3.4, 7.4, '#ffffff');
    dot(g, 0, -5, 6, '#b9d8ee');
    dot(g, -0.4, -5.4, 5.6, '#ffffff');
    line(g, [[-5, -0.6], [5, -0.6]], 2.8, '#f0525f');
    dot(g, -2, -6.4, 1, '#27324a');
    dot(g, 2, -6.4, 1, '#27324a');
    line(g, [[0, -4.6], [3.4, -4]], 1.8, '#ff9a3c');
    box(g, -4, -12, 8, 3.4, 1, '#3c4a78');
  },
  (g) => { // 隕石
    g.globalAlpha = 0.35;
    dot(g, 0, 0, 12, '#ff7be0');
    g.globalAlpha = 1;
    dot(g, 0, 0, 9.6, '#6b5aa8');
    dot(g, -2, -2, 7, '#8d7bd0');
    dot(g, -3, 1, 2.4, '#5a4a94');
    dot(g, 3, -3, 1.8, '#5a4a94');
    dot(g, 2.6, 4, 1.5, '#5a4a94');
  }
];
function crabArt(g) {
  oval(g, 0, 8, 10, 3, 'rgba(0,0,0,.18)');
  for (const k of [-1, 1]) {
    for (const y of [1, 4, 7]) line(g, [[6 * k, y - 1], [10.5 * k, y + 1.6]], 1.9, '#d8432f');
    line(g, [[7 * k, -2], [9.5 * k, -6]], 2.6, '#e8523a');
    dot(g, 9.6 * k, -8, 3.6, '#ff6a4d');
    line(g, [[9.6 * k, -11.6], [9.6 * k, -8.4]], 1.3, '#a82a1c');
    line(g, [[3 * k, -4], [3 * k, -7]], 1.6, '#d8432f');
  }
  oval(g, 0, 1.5, 9, 6.8, '#e8523a');
  oval(g, 0, -0.4, 7, 4, '#ff7d5e');
  for (const k of [-1, 1]) {
    dot(g, 3 * k, -8, 2.5, '#fff');
    dot(g, 3 * k, -7.8, 1.3, '#27203a');
  }
  line(g, [[-2, 4], [0, 5], [2, 4]], 1.2, '#8f2115');
}
function heartArt(g, full) {
  g.beginPath();
  g.moveTo(0, 8);
  g.bezierCurveTo(-14, -2, -8, -11, 0, -4.6);
  g.bezierCurveTo(8, -11, 14, -2, 0, 8);
  g.closePath();
  g.lineWidth = 2.6;
  g.lineJoin = 'round';
  g.strokeStyle = full ? '#8e1637' : 'rgba(255,255,255,.55)';
  g.stroke();
  g.fillStyle = full ? '#ff4d6d' : 'rgba(20,16,50,.45)';
  g.fill();
  if (full) oval(g, -4, -3.4, 2.6, 1.7, 'rgba(255,255,255,.8)', -0.7);
}
const ICONS = {
  slow(g) {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      const c = Math.cos(a);
      const n = Math.sin(a);
      line(g, [[-7 * c, -7 * n], [7 * c, 7 * n]], 2, '#2b8fd6');
      for (const k of [-1, 1]) for (const e of [-0.6, 0.6]) line(g, [[4 * k * c, 4 * k * n], [4 * k * c + 3 * k * Math.cos(a + e), 4 * k * n + 3 * k * Math.sin(a + e)]], 1.4, '#2b8fd6');
    }
  },
  magnet(g) {
    g.lineCap = 'butt';
    g.lineWidth = 4.6;
    g.strokeStyle = '#e8404a';
    g.beginPath();
    g.moveTo(-4.6, -3);
    g.lineTo(-4.6, 1);
    g.arc(0, 1, 4.6, Math.PI, 0, true);
    g.lineTo(4.6, -3);
    g.stroke();
    g.fillStyle = '#c9d3de';
    g.fillRect(-6.9, -7, 4.6, 4);
    g.fillRect(2.3, -7, 4.6, 4);
  },
  heart: (g) => { g.scale(0.72, 0.72); heartArt(g, true); }
};

/** 小圖：每張都是正方形，中心就是原點 */
export function createArt(scale) {
  const size = 34;
  const tile = (draw, s = size) => createSheet(s, s, scale, (g) => { g.clearRect(0, 0, s, s); g.save(); g.translate(s / 2, s / 2); draw(g); g.restore(); });
  const art = { size, blocks: BLOCKS.map((d) => tile(d)), crab: tile(crabArt), heart: tile((g) => heartArt(g, true)), noHeart: tile((g) => heartArt(g, false)), pics: {}, items: {} };
  const bubble = (color, draw) => tile((g) => {
    oval(g, 0, 12, 9, 2.6, 'rgba(0,0,0,.18)');
    dot(g, 0, 0, 13, color);
    dot(g, 0, 0, 10.8, '#ffffff');
    draw(g);
  });
  art.items.slow = bubble('#4db4f0', ICONS.slow);
  art.items.magnet = bubble('#ff8a5c', ICONS.magnet);
  art.items.heart = bubble('#ff7d9a', ICONS.heart);
  art.items.cut = bubble('#7ccf5a', (g) => line(g, [[-6, 6], [6, -6]], 3, '#5b6b80'));
  art.glow = createSheet(80, 80, 1, (g) => {
    g.clearRect(0, 0, 80, 80);
    const light = g.createRadialGradient(40, 40, 4, 40, 40, 40);
    light.addColorStop(0, 'rgba(255,240,140,.95)');
    light.addColorStop(0.45, 'rgba(255,214,70,.45)');
    light.addColorStop(1, 'rgba(255,200,40,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, 80, 80);
  });
  art.hole = tile((g) => {
    g.globalAlpha = 0.35;
    oval(g, 0, 0, 16, 16, '#7df0ff');
    g.globalAlpha = 1;
    oval(g, 0, 0, 13, 13, '#38d6f2');
    oval(g, 0, 0, 10.6, 10.6, '#120b33');
    oval(g, 0, 2.4, 7.6, 6.6, '#2a1c66');
  }, 36);
  // 水果沿用台灣圖庫的畫；載入前先用圓球代替
  const load = (name, done) => {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.onload = () => done(img);
    img.src = `data:image/svg+xml,${encodeURIComponent(svg(pic(name), '-50 -50 100 100', 'width="200" height="200"'))}`;
  };
  for (const name of [...FRUITS, 'pineapple']) load(name, (img) => (art.pics[name] = tile((g) => {
    dot(g, 0, 0, 15.5, 'rgba(255,255,255,.22)'); // 淡淡的白底，水果在每種場景都看得清楚
    dot(g, 0, 0, 13, 'rgba(255,255,255,.3)');
    g.drawImage(img, -15, -15, 30, 30);
  })));
  load('scissors', (img) => (art.items.cut = bubble('#7ccf5a', (g) => g.drawImage(img, -9, -9, 18, 18))));
  return art;
}
