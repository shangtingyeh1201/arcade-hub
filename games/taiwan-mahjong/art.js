import { nameOf } from './rules.js';

/** 台灣麻將的圖：牌、牌桌和六位牌友，全部用程式畫 */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
const KAI = `DFKai-SB,BiauKai,KaiTi,${FONT}`;
export const TW = 50;
export const TH = 68;
const RED = '#c8202b';
const GREEN = '#14784a';
const BLUE = '#1d3f8f';

export const round = (g, x, y, w, h, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const oval = (g, x, y, rx, ry, c, turn = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, 7);
  g.fill();
};
export function write(g, str, x, y, size, color, align = 'center', weight = 900) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = color;
  g.fillText(str, x, y);
}

// 筒和條的排法：x、y 是 0～1
const SPOTS = {
  2: [[0.5, 0.25], [0.5, 0.75]],
  3: [[0.2, 0.2], [0.5, 0.5], [0.8, 0.8]],
  4: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.75], [0.73, 0.75]],
  5: [[0.22, 0.2], [0.78, 0.2], [0.5, 0.5], [0.22, 0.8], [0.78, 0.8]],
  6: [[0.28, 0.17], [0.72, 0.17], [0.28, 0.5], [0.72, 0.5], [0.28, 0.83], [0.72, 0.83]],
  7: [[0.18, 0.12], [0.5, 0.23], [0.82, 0.34], [0.28, 0.6], [0.72, 0.6], [0.28, 0.87], [0.72, 0.87]],
  8: [[0.28, 0.125], [0.72, 0.125], [0.28, 0.375], [0.72, 0.375], [0.28, 0.625], [0.72, 0.625], [0.28, 0.875], [0.72, 0.875]],
  9: [[0.18, 0.17], [0.5, 0.17], [0.82, 0.17], [0.18, 0.5], [0.5, 0.5], [0.82, 0.5], [0.18, 0.83], [0.5, 0.83], [0.82, 0.83]]
};
const ROWS = { 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [3, 3], 7: [1, 3, 3], 8: [4, 4], 9: [3, 3, 3] };

function dot(g, x, y, r, c) {
  oval(g, x, y, r, r, c);
  oval(g, x, y, r * 0.72, r * 0.72, '#fffdf4');
  oval(g, x, y, r * 0.46, r * 0.46, c);
  oval(g, x, y, r * 0.16, r * 0.16, '#fffdf4');
}
function stick(g, x, y, w, h, c) {
  round(g, x - w / 2, y - h / 2, w, h, w / 2, c);
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.fillRect(x - w * 0.14, y - h * 0.36, w * 0.28, h * 0.27);
  g.fillRect(x - w * 0.14, y + h * 0.09, w * 0.28, h * 0.27);
  round(g, x - w * 0.62, y - h * 0.06, w * 1.24, h * 0.12, 1, c);
}

/** 畫一張牌；k 是 -1 就畫背面 */
export function drawTile(g, k, w = TW, h = TH) {
  g.save();
  g.scale(w / TW, h / TH);
  const back = k < 0;
  round(g, 0, 0, TW, TH, 7, '#2a2016');
  round(g, 0.8, 0.8, TW - 1.6, TH - 1.6, 6.4, back ? '#efe6cd' : '#1f8a58');
  round(g, 0.8, 0.8, TW - 1.6, TH - 5.6, 6.4, back ? '#cfc4a6' : '#d9cfb4');
  const face = g.createLinearGradient(0, 0, 0, TH);
  face.addColorStop(0, back ? '#35b078' : '#fffef8');
  face.addColorStop(1, back ? '#17704a' : '#f4ecd6');
  round(g, 0.8, 0.8, TW - 1.6, TH - 9, 6.4, face);
  if (back) {
    g.strokeStyle = 'rgba(255,255,255,.28)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.roundRect(7, 7, TW - 14, TH - 21, 4);
    g.stroke();
    g.restore();
    return;
  }
  const L = 6;
  const T = 5.5;
  const W = TW - 12;
  const H = TH - 19;
  const glyph = (str, x, y, size, c, font = KAI) => {
    g.font = `900 ${size}px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = c;
    g.fillText(str, x, y);
  };
  const n = (k % 9) + 1;
  if (k < 9) {
    glyph('一二三四五六七八九'[k], TW / 2, 18, 27, BLUE);
    glyph('萬', TW / 2, 43.5, 28, RED);
  } else if (k < 18) {
    if (n === 1) {
      oval(g, TW / 2, 30, 17.5, 17.5, GREEN);
      oval(g, TW / 2, 30, 14, 14, '#fffdf4');
      for (let i = 0; i < 8; i++) oval(g, TW / 2 + Math.cos(i * 0.785) * 9, 30 + Math.sin(i * 0.785) * 9, 4, 3, i % 2 ? BLUE : GREEN, i * 0.785);
      oval(g, TW / 2, 30, 5.6, 5.6, RED);
      oval(g, TW / 2, 30, 2, 2, '#fffdf4');
    } else {
      const r = n < 3 ? 10.5 : n < 6 ? 8.6 : n < 8 ? 7.2 : n === 8 ? 5.9 : 6.6;
      SPOTS[n].forEach(([x, y], i) => {
        const c = n === 7 ? (i < 3 ? GREEN : RED) : n === 6 ? (i < 2 ? GREEN : RED) : n === 9 ? [GREEN, RED, BLUE][Math.floor(i / 3)] : n === 5 && i === 2 ? RED : n === 3 && i === 1 ? RED : n === 2 && !i ? GREEN : n === 4 && (i === 1 || i === 2) ? GREEN : BLUE;
        dot(g, L + x * W, T + y * H, r, c);
      });
    }
  } else if (k < 27) {
    if (n === 1) {
      // 一條是一隻小藍鵲
      oval(g, 21, 44, 4.4, 15, BLUE, 0.7);
      oval(g, 17, 40, 3, 13, GREEN, 0.95);
      oval(g, 27, 30, 10.5, 12.5, BLUE, 0.35);
      oval(g, 28, 33, 6.4, 8, '#dfe7f5', 0.35);
      oval(g, 21, 29, 5, 9, GREEN, 0.5);
      oval(g, 32, 16.5, 7.6, 7, '#20283c');
      oval(g, 34, 15, 1.9, 1.9, '#fff');
      oval(g, 34.4, 15, 1, 1, '#000');
      g.fillStyle = RED;
      g.beginPath();
      g.moveTo(38.4, 14);
      g.lineTo(46, 17.5);
      g.lineTo(38, 19.6);
      g.fill();
      g.strokeStyle = RED;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(28, 42);
      g.lineTo(28, 50);
      g.moveTo(33, 41);
      g.lineTo(34, 49);
      g.stroke();
    } else {
      const rows = ROWS[n];
      const sh = H / rows.length - 2.4;
      rows.forEach((m, r) => {
        for (let i = 0; i < m; i++) {
          const x = TW / 2 + (i - (m - 1) / 2) * (m === 4 ? 9.6 : m === 3 ? 12 : 17);
          const mid = (n === 5 && r === 1) || (n === 7 && r === 0) || (n === 9 && i === 1) || (n === 3 && r === 0);
          stick(g, x, T + (r + 0.5) * (H / rows.length), m === 4 ? 5.2 : 6.4, sh, mid ? RED : n === 9 && i === 2 ? BLUE : GREEN);
        }
      });
    }
  } else if (k === 33) {
    g.strokeStyle = BLUE;
    g.lineWidth = 3.4;
    g.strokeRect(10, 10, TW - 20, TH - 29);
    g.lineWidth = 1.2;
    g.strokeRect(14, 14, TW - 28, TH - 37);
  } else if (k < 34) glyph('東南西北中發'[k - 27], TW / 2, 31, 38, k === 31 ? RED : k === 32 ? GREEN : BLUE);
  else {
    const c = k < 38 ? RED : BLUE;
    for (let i = 0; i < 5; i++) oval(g, 31 + Math.cos(i * 1.257) * 6.4, 42 + Math.sin(i * 1.257) * 6.4, 5, 4, ['#ff8fb0', '#ff9c4a', '#f2c230', '#8fb6ff'][k % 4], i * 1.257);
    oval(g, 31, 42, 3.4, 3.4, '#ffe066');
    oval(g, 14, 49, 7, 3, GREEN, -0.5);
    glyph('春夏秋冬梅蘭竹菊'[k - 34], 18, 20, 24, c);
    glyph(String((k - 34) % 4 + 1), 39, 14, 14, c, 'Arial');
  }
  g.restore();
}

// ==================== 牌友 ====================
export const CAST = [
  { name: '包租婆阿珠', skin: '#f6c9a4', hair: '#6a3b7c', cloth: '#e8488a', bg: '#ffd9ea', style: 'curler', pitch: 1.1, skill: 0.72 },
  { name: '廟公福伯', skin: '#eebf94', hair: '#d9d6d0', cloth: '#d9912b', bg: '#ffe9b8', style: 'bald', pitch: 0.6, skill: 1 },
  { name: '工程師阿德', skin: '#f2caa4', hair: '#26221f', cloth: '#3c6fd1', bg: '#cfe2ff', style: 'short', pitch: 0.95, skill: 0.85 },
  { name: '手搖店小喬', skin: '#ffdcc0', hair: '#8a4a2c', cloth: '#35b6a2', bg: '#cdf3ec', style: 'long', pitch: 1.45, skill: 0.45 },
  { name: '里長伯', skin: '#e3ab7d', hair: '#3b3531', cloth: '#d3382f', bg: '#ffd3cc', style: 'cap', pitch: 0.75, skill: 0.6 },
  { name: '菜市場阿好', skin: '#f1c29a', hair: '#45302a', cloth: '#6a9a2d', bg: '#e1f2c2', style: 'bun', pitch: 1.2, skill: 0.3 }
];

/** mood：calm / happy / sad / think */
export function drawFace(g, who, x, y, size, mood, t) {
  const p = CAST[who % CAST.length];
  g.save();
  g.translate(x, y);
  g.scale(size / 60, size / 60);
  oval(g, 0, 0, 33, 33, '#ffd763');
  oval(g, 0, 0, 30.5, 30.5, p.bg);
  g.beginPath();
  g.arc(0, 0, 30.5, 0, 7);
  g.clip();
  g.translate(0, Math.sin(t * 1.5 + who * 2) * 0.8);
  if (p.style === 'long') {
    oval(g, 0, 2, 23, 24, p.hair);
    round(g, -23, 0, 46, 32, 10, p.hair);
  } else if (p.style === 'bun') {
    oval(g, 0, -23, 9, 8, p.hair);
    oval(g, 0, -4, 21.5, 20, p.hair);
  } else if (p.style === 'curler') oval(g, 0, -5, 23, 21, p.hair);
  round(g, -23, 19, 46, 30, 13, p.cloth);
  oval(g, 0, 19.5, 8, 5, p.skin);
  if (who === 4) {
    // 里長的背心
    round(g, -23, 24, 46, 3, 0, '#ffe066');
  }
  if (who === 1) round(g, -3, 20, 6, 20, 2, '#fff1c9');
  if (who === 5) round(g, -12, 24, 24, 16, 4, '#fff6e0');
  for (const k of [-1, 1]) if (p.style !== 'long') oval(g, k * 18.5, 1, 3.4, 4.6, p.skin);
  oval(g, 0, 0, 18.6, 19, p.skin);
  g.fillStyle = p.hair;
  g.beginPath();
  if (p.style === 'short') {
    g.moveTo(-20, 1);
    g.quadraticCurveTo(-23, -25, 1, -25);
    g.quadraticCurveTo(24, -24, 20, 1);
    g.quadraticCurveTo(16, -12, 4, -11);
    g.quadraticCurveTo(-8, -9, -14, -13);
    g.quadraticCurveTo(-18, -8, -20, 1);
  } else if (p.style === 'bald') {
    g.ellipse(-18, -2, 4, 8, 0.2, 0, 7);
    g.ellipse(18, -2, 4, 8, -0.2, 0, 7);
  } else if (p.style !== 'cap') {
    g.moveTo(-19.5, 1);
    g.quadraticCurveTo(-21, -23, 0, -23);
    g.quadraticCurveTo(21, -23, 19.5, 1);
    g.quadraticCurveTo(15, -12, 3, -14);
    g.quadraticCurveTo(-12, -11, -19.5, 1);
  }
  g.fill();
  if (p.style === 'curler') {
    for (const [a, b] of [[-14, -16], [0, -21], [14, -16]]) {
      round(g, a - 6.5, b - 4.5, 13, 9, 4.5, '#ffb3d4');
      for (const q of [-3, 0, 3]) round(g, a + q - 0.7, b - 4.5, 1.4, 9, 0.7, '#e06aa0');
    }
  } else if (p.style === 'cap') {
    oval(g, 0, -12, 20, 12, '#d3382f');
    round(g, -21, -10, 42, 4.5, 2, '#a8221c');
    write(g, '里', 0, -12, 9, '#fff');
  } else if (p.style === 'long') oval(g, 15, -15, 4, 4, '#ff6b8a');
  oval(g, -11, 6.5, 4, 2.6, 'rgba(255,105,90,.4)');
  oval(g, 11, 6.5, 4, 2.6, 'rgba(255,105,90,.4)');
  const dark = '#33241d';
  g.strokeStyle = dark;
  g.lineWidth = 2.1;
  g.lineCap = 'round';
  for (const k of [-1, 1]) {
    g.beginPath();
    if (mood === 'happy') g.arc(k * 7.5, 1, 3.4, Math.PI, 0);
    else if (mood === 'sad') {
      g.moveTo(k * 10.5, -2.4);
      g.lineTo(k * 5, 0);
      g.lineTo(k * 10.5, 2.2);
    }
    if (mood === 'happy' || mood === 'sad') g.stroke();
    else oval(g, k * 7.5 + (mood === 'think' ? 1.4 : 0), mood === 'think' ? -1.2 : 0, 2.4, Math.sin(t * 0.8 + who * 2.3) > 0.985 ? 0.4 : 3, dark);
  }
  if (who === 2) {
    g.strokeStyle = '#22252d';
    g.lineWidth = 2.2;
    for (const k of [-1, 1]) {
      g.beginPath();
      g.roundRect(k * 7.5 - 6.2, -5, 12.4, 10, 3);
      g.stroke();
    }
  }
  if (who === 1) {
    g.strokeStyle = p.hair;
    g.lineWidth = 2.4;
    for (const k of [-1, 1]) {
      g.beginPath();
      g.moveTo(k * 11, -7);
      g.lineTo(k * 5, -6);
      g.stroke();
    }
    oval(g, 0, 17, 5, 6, p.hair);
  }
  g.strokeStyle = '#8d3b2a';
  g.lineWidth = 2;
  g.beginPath();
  if (mood === 'happy') {
    g.fillStyle = '#8d2f2a';
    g.arc(0, 7.6, 5, 0, Math.PI);
    g.fill();
  } else {
    if (mood === 'sad') g.arc(0, 13, 4, Math.PI + 0.4, -0.4);
    else g.arc(0, 7, 4.2, 0.35, Math.PI - 0.35);
    g.stroke();
  }
  g.restore();
}

/** 牌桌：木框加綠絨布，四角是花窗 */
export function drawTable(g, W, H) {
  const wood = g.createLinearGradient(0, 0, W, H);
  wood.addColorStop(0, '#7a4322');
  wood.addColorStop(1, '#4c2612');
  g.fillStyle = wood;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(0,0,0,.12)';
  g.lineWidth = 1;
  for (let i = 0; i < H; i += 7) {
    g.beginPath();
    g.moveTo(0, i);
    g.bezierCurveTo(W * 0.3, i + 5, W * 0.6, i - 5, W, i + 2);
    g.stroke();
  }
  const felt = g.createRadialGradient(W / 2, H * 0.4, 30, W / 2, H * 0.42, Math.max(W, H) * 0.62);
  felt.addColorStop(0, '#2c8f74');
  felt.addColorStop(1, '#0c4a41');
  round(g, 5, 5, W - 10, H - 10, 18, '#2a1409');
  round(g, 7, 7, W - 14, H - 14, 16, felt);
  g.strokeStyle = 'rgba(255,222,150,.22)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(13, 13, W - 26, H - 26, 12);
  g.stroke();
  for (const [x, y] of [[13, 13], [W - 13, 13], [13, H - 13], [W - 13, H - 13]]) {
    const sx = x < W / 2 ? 1 : -1;
    const sy = y < H / 2 ? 1 : -1;
    for (const r of [14, 22, 30]) {
      g.beginPath();
      g.moveTo(x + sx * r, y);
      g.lineTo(x + sx * r, y + sy * r);
      g.lineTo(x, y + sy * r);
      g.stroke();
    }
  }
}
export { nameOf };
