/**
 * 貓咪消消樂 — 貓咪方塊、森林木牌與特效素材（全部向量自繪，預先畫成貼圖）
 */
import { createSheet } from '../_shared/sheet.js';

const TAU = Math.PI * 2;
export const CELL = 42;
const N = 8;
const BOARD = CELL * N;
export const FONT = '"Arial Rounded MT Bold", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';

/** 六種貓咪：顏色、臉型、耳朵與配件都不同，不只靠顏色分辨 */
export const CATS = [
  { name: '草莓貓', fill: '#ff5c8d', light: '#ffc2d6', dark: '#b81d54', w: 1, h: 0.86, ear: 0.42, tip: 0.74 },
  { name: '橘貓', fill: '#ff9330', light: '#ffd9a3', dark: '#b34c05', w: 1.1, h: 0.8, ear: 0.36, tip: 0.8 },
  { name: '檸檬貓', fill: '#ffd83d', light: '#fff6b8', dark: '#b98200', w: 1, h: 0.92, ear: 0.1, tip: 0.6 },
  { name: '薄荷貓', fill: '#3ecf6b', light: '#c4ffcf', dark: '#0e7a38', w: 0.94, h: 0.88, ear: 0.36, tip: 0.66 },
  { name: '藍莓貓', fill: '#3fa9ff', light: '#c9ecff', dark: '#0f58ab', w: 0.92, h: 0.96, ear: 0.4, tip: 0.6 },
  { name: '葡萄貓', fill: '#a561f5', light: '#e6ccff', dark: '#5520a3', w: 1.04, h: 0.86, ear: 0.5, tip: 0.86 }
];
const RAINBOW = ['#ff5a6e', '#ff9f2e', '#ffe03d', '#45d66f', '#3fb4ff', '#b06cff'];

/** 固定亂數：外觀每次一致，也不影響遊戲本身的亂數 */
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

/** 寬畫面木牌在左、棋盤在右；直式畫面木牌在上方 */
export function createLayout(wide) {
  return wide
    ? {
        wide, W: 516, H: 376, bx: 166, by: 20,
        goal: { x: 10, y: 14, w: 140, h: 96 }, moves: { x: 22, y: 126, w: 116, h: 62 }, meter: { x: 80, y: 206, h: 152 }
      }
    : {
        wide, W: 360, H: 486, bx: 12, by: 104,
        goal: { x: 10, y: 10, w: 224, h: 80 }, moves: { x: 246, y: 10, w: 104, h: 80 }, meter: null
      };
}

function dot(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, TAU);
  g.fill();
}

function oval(g, x, y, rx, ry, a = 0) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), a, 0, TAU);
  g.fill();
}

export function rr(g, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k);
  g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k);
  g.arcTo(x, y, x + w, y, k);
  g.closePath();
}

function grad(g, x0, y0, x1, y1, stops) {
  const m = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => m.addColorStop(i / (stops.length - 1), c));
  return m;
}

export function drawPaw(g, x, y, s, color) {
  g.fillStyle = color;
  oval(g, x, y + s * 0.3, s * 0.62, s * 0.5);
  for (const [dx, dy] of [[-0.68, -0.22], [-0.25, -0.62], [0.25, -0.62], [0.68, -0.22]]) oval(g, x + dx * s, y + dy * s, s * 0.22, s * 0.29, dx * 0.5);
}

// ---------- 貓咪 ----------

function headPath(g, c, s) {
  const w = c.w * s;
  const h = c.h * s;
  const e = c.ear * s;
  const tx = c.tip * s;
  const oy = s * 0.14;
  g.beginPath();
  g.moveTo(0, h + oy);
  g.bezierCurveTo(w * 0.75, h + oy, w, h * 0.62 + oy, w, h * 0.12 + oy);
  g.bezierCurveTo(w, -h * 0.25 + oy, w * 0.96, -h * 0.5 + oy, tx + s * 0.1, -h * 0.72 - e + oy);
  g.quadraticCurveTo(tx, -h * 0.82 - e + oy, tx - s * 0.12, -h * 0.72 - e + oy);
  g.quadraticCurveTo(w * 0.4, -h * 0.86 + oy, w * 0.26, -h * 0.82 + oy);
  g.quadraticCurveTo(0, -h * 0.9 + oy, -w * 0.26, -h * 0.82 + oy);
  g.quadraticCurveTo(-w * 0.4, -h * 0.86 + oy, -tx + s * 0.12, -h * 0.72 - e + oy);
  g.quadraticCurveTo(-tx, -h * 0.82 - e + oy, -tx - s * 0.1, -h * 0.72 - e + oy);
  g.bezierCurveTo(-w * 0.96, -h * 0.5 + oy, -w, -h * 0.25 + oy, -w, h * 0.12 + oy);
  g.bezierCurveTo(-w, h * 0.62 + oy, -w * 0.75, h + oy, 0, h + oy);
  g.closePath();
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s);
  g.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.2, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.5, y - s * 0.1, x, y + s);
  g.fill();
}

function starPath(g, x, y, r, inner = 0.48) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
}

function face(g, i, s, mood) {
  const eyeY = s * 0.2;
  const ex = s * (i === 1 ? 0.5 : 0.44);
  // 眼睛
  for (const m of [-1, 1]) {
    const x = m * ex;
    if (mood === 'happy' || mood === 'blink') {
      g.strokeStyle = '#2b1b2e';
      g.lineWidth = s * 0.12;
      g.lineCap = 'round';
      g.beginPath();
      if (mood === 'happy') g.arc(x, eyeY + s * 0.1, s * 0.19, Math.PI * 1.1, Math.PI * 1.9);
      else {
        g.moveTo(x - s * 0.17, eyeY + s * 0.03);
        g.lineTo(x + s * 0.17, eyeY + s * 0.03);
      }
      g.stroke();
      continue;
    }
    if (i === 5) {
      // 葡萄貓：大大的金色貓眼
      g.fillStyle = '#fff3a8';
      dot(g, x, eyeY, s * 0.3);
      g.fillStyle = '#ffcf33';
      dot(g, x, eyeY, s * 0.25);
      g.fillStyle = '#241430';
      oval(g, x, eyeY, s * 0.12, s * 0.21);
    } else {
      g.fillStyle = '#2b1b2e';
      oval(g, x, eyeY, s * 0.19, s * 0.25);
    }
    g.fillStyle = '#fff';
    dot(g, x - s * 0.06, eyeY - s * 0.1, s * 0.085);
    dot(g, x + s * 0.07, eyeY + s * 0.09, s * 0.04);
  }
  // 腮紅
  g.fillStyle = 'rgba(255,90,130,.5)';
  oval(g, -s * 0.74, s * 0.5, s * 0.15, s * 0.1);
  oval(g, s * 0.74, s * 0.5, s * 0.15, s * 0.1);
  // 口鼻
  g.fillStyle = 'rgba(255,255,255,.88)';
  oval(g, 0, s * 0.58, s * 0.34, s * 0.23);
  g.fillStyle = '#e8486e';
  g.beginPath();
  g.moveTo(-s * 0.1, s * 0.43);
  g.lineTo(s * 0.1, s * 0.43);
  g.lineTo(0, s * 0.53);
  g.closePath();
  g.fill();
  g.strokeStyle = '#4a2436';
  g.lineWidth = s * 0.07;
  g.lineCap = 'round';
  if (mood === 'happy') {
    g.fillStyle = '#c22b4f';
    g.beginPath();
    g.arc(0, s * 0.57, s * 0.17, 0, Math.PI);
    g.closePath();
    g.fill();
    g.stroke();
  } else {
    g.beginPath();
    g.arc(-s * 0.1, s * 0.57, s * 0.1, 0.1, Math.PI * 0.95);
    g.moveTo(s * 0.2, s * 0.58);
    g.arc(s * 0.1, s * 0.57, s * 0.1, 0.1, Math.PI * 0.95);
    g.stroke();
  }
  // 鬍鬚
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = s * 0.05;
  g.beginPath();
  for (const m of [-1, 1]) {
    g.moveTo(m * s * 0.56, s * 0.62); g.lineTo(m * s * 0.92, s * 0.56);
    g.moveTo(m * s * 0.55, s * 0.72); g.lineTo(m * s * 0.88, s * 0.76);
  }
  g.stroke();
}

function paintCat(g, i, mood, outline) {
  const c = CATS[i];
  const s = 16.4;
  if (outline) {
    // 特殊貓咪：白色或金色光邊
    g.lineJoin = 'round';
    for (const [w, a] of [[8.5, 0.35], [5.4, 1]]) {
      headPath(g, c, s);
      g.globalAlpha = a;
      g.strokeStyle = outline;
      g.lineWidth = w;
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  headPath(g, c, s);
  g.lineJoin = 'round';
  g.strokeStyle = c.dark;
  g.lineWidth = 2.2;
  g.stroke();
  const body = g.createRadialGradient(-s * 0.35, -s * 0.45, s * 0.1, 0, s * 0.1, s * 1.35);
  body.addColorStop(0, c.light);
  body.addColorStop(0.42, c.fill);
  body.addColorStop(1, c.dark);
  g.fillStyle = body;
  g.fill();

  g.save();
  headPath(g, c, s);
  g.clip();
  // 花紋
  if (i === 1) {
    g.fillStyle = '#c4560a';
    for (const x of [-0.26, 0, 0.26]) {
      g.beginPath();
      g.moveTo(x * s - s * 0.08, -s * 0.8);
      g.lineTo(x * s + s * 0.08, -s * 0.8);
      g.lineTo(x * s * 0.8, -s * (x ? 0.28 : 0.16));
      g.fill();
    }
    for (const m of [-1, 1]) {
      for (const y of [0.1, 0.36]) {
        g.beginPath();
        g.moveTo(m * s * 1.15, (y - 0.1) * s);
        g.lineTo(m * s * 0.8, (y + 0.02) * s);
        g.lineTo(m * s * 1.15, (y + 0.08) * s);
        g.fill();
      }
    }
  } else if (i === 4) {
    g.fillStyle = 'rgba(235,250,255,.8)';
    oval(g, 0, s * 0.82, s * 0.66, s * 0.5);
  } else if (i === 5) {
    g.fillStyle = 'rgba(62,18,120,.42)';
    oval(g, -s * 0.46, s * 0.2, s * 0.44, s * 0.42);
    oval(g, s * 0.46, s * 0.2, s * 0.44, s * 0.42);
    g.fillStyle = c.light;
    g.beginPath();
    g.moveTo(0, -s * 0.9);
    g.lineTo(s * 0.2, -s * 0.46);
    g.lineTo(0, -s * 0.12);
    g.lineTo(-s * 0.2, -s * 0.46);
    g.fill();
  }
  g.restore();

  // 耳朵
  const oy = s * 0.14;
  for (const m of [-1, 1]) {
    if (i === 2) {
      // 檸檬貓是摺耳
      g.fillStyle = '#e0a818';
      g.strokeStyle = c.dark;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(m * s * 0.28, -s * 0.72);
      g.quadraticCurveTo(m * s * 0.75, -s * 1.02, m * s * 0.9, -s * 0.34);
      g.quadraticCurveTo(m * s * 0.6, -s * 0.36, m * s * 0.28, -s * 0.72);
      g.fill();
      g.stroke();
      continue;
    }
    const tx = c.tip * s;
    const top = -c.h * s * 0.7 - c.ear * s + oy;
    g.fillStyle = i === 5 ? '#ffb3f0' : '#ffb0bf';
    g.beginPath();
    g.moveTo(m * (tx - s * 0.02), top + s * 0.14);
    g.lineTo(m * (tx + s * 0.06), -s * 0.46);
    g.lineTo(m * (tx - s * 0.28), -s * 0.58);
    g.closePath();
    g.fill();
  }

  // 亮面
  g.fillStyle = 'rgba(255,255,255,.42)';
  oval(g, -s * 0.36, -s * 0.42, s * 0.3, s * 0.12, -0.35);

  face(g, i, s, mood);

  // 配件
  if (i === 0) {
    g.save();
    g.translate(s * 0.56, -s * 0.66);
    g.rotate(0.35);
    g.fillStyle = '#fff';
    g.strokeStyle = '#d6336c';
    g.lineWidth = 1.2;
    for (const m of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(m * s * 0.24, -s * 0.36, m * s * 0.46, -s * 0.2);
      g.lineTo(m * s * 0.46, s * 0.2);
      g.quadraticCurveTo(m * s * 0.24, s * 0.36, 0, 0);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#ffd43b';
    dot(g, 0, 0, s * 0.14);
    g.restore();
  } else if (i === 2) {
    g.fillStyle = '#ff8a1f';
    starPath(g, 0, -s * 0.36, s * 0.28);
    g.fill();
  } else if (i === 3) {
    g.strokeStyle = '#2b7a1c';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, -s * 0.68);
    g.lineTo(0, -s * 0.98);
    g.stroke();
    g.strokeStyle = '#1d6b1a';
    g.lineWidth = 1;
    for (const m of [-1, 1]) {
      g.fillStyle = m < 0 ? '#b9f056' : '#95dd3b';
      g.beginPath();
      g.moveTo(0, -s * 0.96);
      g.quadraticCurveTo(m * s * 0.2, -s * 1.36, m * s * 0.56, -s * 1.12);
      g.quadraticCurveTo(m * s * 0.36, -s * 0.8, 0, -s * 0.96);
      g.fill();
      g.stroke();
    }
  } else if (i === 4) {
    g.fillStyle = '#ffd43b';
    g.strokeStyle = '#a86a00';
    g.lineWidth = 1;
    dot(g, 0, s * 1.02, s * 0.17);
    g.stroke();
  }
}

/** 彩虹貓：六色鬃毛環繞的白貓 */
function paintMane(g) {
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    g.save();
    g.rotate(a);
    g.fillStyle = RAINBOW[i % 6];
    g.strokeStyle = 'rgba(40,20,70,.45)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-5.4, -10);
    g.quadraticCurveTo(-4, -18, 0, -20);
    g.quadraticCurveTo(4, -18, 5.4, -10);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}

function paintRainbowCat(g) {
  const s = 11.5;
  const c = { w: 1.04, h: 0.88, ear: 0.4, tip: 0.72 };
  headPath(g, c, s);
  g.lineJoin = 'round';
  g.strokeStyle = '#6b4fa0';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = grad(g, 0, -s, 0, s, ['#ffffff', '#f3ecff']);
  g.fill();
  for (const m of [-1, 1]) {
    g.fillStyle = '#ffb0d0';
    g.beginPath();
    g.moveTo(m * s * 0.7, -s * 0.84); g.lineTo(m * s * 0.8, -s * 0.46); g.lineTo(m * s * 0.46, -s * 0.56);
    g.fill();
    g.fillStyle = '#5b2bbf';
    dot(g, m * s * 0.42, s * 0.2, s * 0.25);
    g.fillStyle = '#ffe14a';
    starPath(g, m * s * 0.42, s * 0.2, s * 0.21);
    g.fill();
  }
  g.fillStyle = 'rgba(255,110,160,.55)';
  dot(g, -s * 0.76, s * 0.52, s * 0.14);
  dot(g, s * 0.76, s * 0.52, s * 0.14);
  g.fillStyle = '#e8486e';
  dot(g, 0, s * 0.48, s * 0.1);
  g.strokeStyle = '#4a2436';
  g.lineWidth = 0.9;
  g.beginPath();
  g.arc(-s * 0.12, s * 0.6, s * 0.12, 0, Math.PI);
  g.moveTo(s * 0.24, s * 0.6);
  g.arc(s * 0.12, s * 0.6, s * 0.12, 0, Math.PI);
  g.stroke();
}

function paintArrows(g, vertical) {
  g.save();
  if (vertical) g.rotate(Math.PI / 2);
  for (const m of [-1, 1]) {
    g.fillStyle = '#fff';
    g.strokeStyle = '#e0368c';
    g.lineWidth = 1.3;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(m * 20.4, 0);
    g.lineTo(m * 14, -5.6);
    g.lineTo(m * 14, 5.6);
    g.closePath();
    g.stroke();
    g.fill();
  }
  g.restore();
}

function paintSpark(g) {
  g.fillStyle = '#fff';
  g.strokeStyle = '#ff7b00';
  g.lineWidth = 1.4;
  g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const r = i % 2 ? 3.6 : 7.6;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.stroke();
  g.fill();
  g.fillStyle = '#ff9f1c';
  dot(g, 0, 0, 2.8);
}

// ---------- 場景 ----------

function leafCluster(g, x, y, s, rnd, n = 26) {
  const tones = ['#1f7a2e', '#2f9e3c', '#55bf47', '#8bdc55'];
  for (let i = 0; i < n; i++) {
    g.fillStyle = tones[Math.min(3, Math.floor((i / n) * 4))];
    oval(g, x + (rnd() - 0.5) * s * 2.2, y + (rnd() - 0.5) * s, s * 0.3, s * 0.15, rnd() * 3);
  }
}

function plank(g, x, y, w, h, r = 10) {
  g.fillStyle = 'rgba(40,20,5,.35)';
  rr(g, x + 1, y + 4, w, h, r);
  g.fill();
  g.fillStyle = '#5d2f12';
  rr(g, x, y, w, h, r);
  g.fill();
  g.fillStyle = grad(g, 0, y, 0, y + h, ['#c98245', '#a4602b', '#844719']);
  rr(g, x + 2, y + 2, w - 4, h - 4, r - 1);
  g.fill();
  g.save();
  rr(g, x + 2, y + 2, w - 4, h - 4, r - 1);
  g.clip();
  g.strokeStyle = 'rgba(80,38,10,.35)';
  g.lineWidth = 1;
  for (let py = y + 7; py < y + h; py += 8) {
    g.beginPath();
    g.moveTo(x, py);
    g.bezierCurveTo(x + w * 0.3, py - 3, x + w * 0.6, py + 3, x + w, py);
    g.stroke();
  }
  g.restore();
  g.fillStyle = 'rgba(255,225,170,.45)';
  rr(g, x + 6, y + 3.5, w - 12, 2, 1);
  g.fill();
}

function rope(g, x, y0, y1) {
  g.strokeStyle = '#7a4e1e';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x, y0); g.lineTo(x, y1);
  g.stroke();
  g.strokeStyle = '#e2b86a';
  g.lineWidth = 3;
  g.setLineDash([3, 2]);
  g.stroke();
  g.setLineDash([]);
}

function paintBackdrop(g, L) {
  const { W, H } = L;
  const rnd = seeded(616);
  g.fillStyle = grad(g, 0, 0, 0, H, ['#3fb2f2', '#8ad8fb', '#d8f5ff']);
  g.fillRect(0, 0, W, H);
  for (const [x, y, s] of [[W * 0.1, H * 0.46, 1], [W * 0.82, H * 0.2, 0.9], [W * 0.42, H * 0.72, 1.2], [W * 0.95, H * 0.6, 1]]) {
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (const [dx, dy, r] of [[-30, 6, 16], [-12, -6, 21], [12, -10, 24], [34, 4, 17], [2, 8, 22]]) dot(g, x + dx * s, y + dy * s, r * s);
  }
  // 山丘與草地
  g.fillStyle = '#9be06a';
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, H - 46);
  g.quadraticCurveTo(W * 0.25, H - 84, W * 0.5, H - 44);
  g.quadraticCurveTo(W * 0.78, H - 88, W, H - 40);
  g.lineTo(W, H);
  g.fill();
  g.fillStyle = grad(g, 0, H - 34, 0, H, ['#6cc644', '#3d9430']);
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, H - 24);
  g.quadraticCurveTo(W * 0.3, H - 44, W * 0.62, H - 26);
  g.quadraticCurveTo(W * 0.85, H - 18, W, H - 32);
  g.lineTo(W, H);
  g.fill();
  for (let i = 0; i < 16; i++) {
    const u = rnd();
    // 直式畫面底部有操作提示，小花只長在兩側
    const x = (L.wide ? u : u < 0.5 ? u * 0.2 : 0.8 + u * 0.2) * W;
    const y = H - 4 - rnd() * 16;
    g.fillStyle = ['#fff', '#ffd1e6', '#fff3a0'][i % 3];
    for (let k = 0; k < 5; k++) dot(g, x + Math.cos(k * 1.257) * 2.2, y + Math.sin(k * 1.257) * 2.2, 1.5);
    g.fillStyle = '#ffb01f';
    dot(g, x, y, 1.3);
  }

  // 木牌
  const { goal, moves, meter } = L;
  if (L.wide) {
    rope(g, goal.x + 22, 0, goal.y + 8);
    rope(g, goal.x + goal.w - 22, 0, goal.y + 8);
    rope(g, moves.x + 20, goal.y + goal.h - 4, moves.y + 8);
    rope(g, moves.x + moves.w - 20, goal.y + goal.h - 4, moves.y + 8);
  } else {
    for (const b of [goal, moves]) {
      rope(g, b.x + 22, 0, b.y + 6);
      rope(g, b.x + b.w - 22, 0, b.y + 6);
    }
  }
  plank(g, goal.x, goal.y, goal.w, goal.h);
  g.fillStyle = '#7a4418';
  rr(g, goal.x + 8, goal.y + 24, goal.w - 16, goal.h - 32, 7);
  g.fill();
  g.fillStyle = grad(g, 0, goal.y + 26, 0, goal.y + goal.h - 10, ['#fff6db', '#f3ddab']);
  rr(g, goal.x + 10, goal.y + 26, goal.w - 20, goal.h - 36, 6);
  g.fill();
  plank(g, moves.x, moves.y, moves.w, moves.h);
  g.fillStyle = '#3b1b0a';
  rr(g, moves.x + 12, moves.y + 24, moves.w - 24, moves.h - 33, 8);
  g.fill();
  // 紅緞帶標題
  const ribbon = (cx, y, w) => {
    g.fillStyle = '#a32118';
    g.beginPath();
    g.moveTo(cx - w / 2 - 8, y + 3); g.lineTo(cx - w / 2 + 8, y + 3); g.lineTo(cx - w / 2 + 8, y + 19); g.lineTo(cx - w / 2 - 8, y + 19); g.lineTo(cx - w / 2 - 3, y + 11);
    g.moveTo(cx + w / 2 + 8, y + 3); g.lineTo(cx + w / 2 - 8, y + 3); g.lineTo(cx + w / 2 - 8, y + 19); g.lineTo(cx + w / 2 + 8, y + 19); g.lineTo(cx + w / 2 + 3, y + 11);
    g.fill();
    g.fillStyle = grad(g, 0, y, 0, y + 18, ['#f2604a', '#cf3527']);
    rr(g, cx - w / 2, y, w, 18, 5);
    g.fill();
  };
  ribbon(goal.x + goal.w / 2, goal.y + 3, goal.w - 26);
  ribbon(moves.x + moves.w / 2, moves.y + 3, 58);

  // 左側分數溫度計底座
  if (meter) {
    const { x, y, h } = meter;
    const bulb = y + h - 26;
    g.fillStyle = '#5d2f12';
    rr(g, x - 17, y - 8, 34, h - 20, 16);
    g.fill();
    dot(g, x, bulb, 35);
    g.fillStyle = grad(g, x - 35, 0, x + 35, 0, ['#c98245', '#9a5725']);
    rr(g, x - 14, y - 5, 28, h - 24, 13);
    g.fill();
    dot(g, x, bulb, 32);
    g.fillStyle = '#33414d';
    rr(g, x - 8, y, 16, h - 34, 8);
    g.fill();
    dot(g, x, bulb, 26);
    leafCluster(g, x - 34, y + h - 8, 15, rnd);
    leafCluster(g, x + 17, y + 70, 9, rnd, 18);
    leafCluster(g, x + 34, y + h - 4, 15, rnd);
  }
  leafCluster(g, 6, 2, 22, rnd, 34);
  leafCluster(g, W - 6, 2, 24, rnd, 34);
  if (L.wide) leafCluster(g, W * 0.6, 0, 18, rnd, 26);
}

function paintBoard(g, L, mask) {
  const cells = [];
  mask.forEach((row, r) => row.forEach((ch, c) => ch !== '#' && cells.push([L.bx + c * CELL, L.by + r * CELL, (r + c) % 2])));
  for (const [pad, color, dy] of [[7, 'rgba(30,16,6,.35)', 3], [6, '#5d2f12', 0], [4.4, '#c98245', 0], [2, '#6b3a17', 0]]) {
    g.fillStyle = color;
    for (const [x, y] of cells) {
      rr(g, x - pad, y - pad + dy, CELL + pad * 2, CELL + pad * 2, 9);
      g.fill();
    }
  }
  for (const [x, y, alt] of cells) {
    g.fillStyle = alt ? '#23386a' : '#2c4580';
    g.fillRect(x, y, CELL, CELL);
    g.strokeStyle = 'rgba(160,200,255,.16)';
    g.lineWidth = 1;
    rr(g, x + 1.5, y + 1.5, CELL - 3, CELL - 3, 6);
    g.stroke();
  }
}

function paintIce(g, level) {
  const S = CELL;
  const a = level === 2 ? 1 : 0.62;
  g.globalAlpha = a;
  g.fillStyle = grad(g, 0, 0, S, S, level === 2 ? ['#f4fdff', '#a9e4fb', '#6fc4ee'] : ['#bdeeff', '#6fc6ee', '#4a9fd4']);
  rr(g, 1, 1, S - 2, S - 2, 8);
  g.fill();
  g.globalAlpha = 1;
  g.strokeStyle = level === 2 ? '#ffffff' : 'rgba(230,250,255,.75)';
  g.lineWidth = level === 2 ? 2.6 : 1.4;
  rr(g, 2.4, 2.4, S - 4.8, S - 4.8, 7);
  g.stroke();
  if (level === 2) {
    // 雙層：四角積雪
    g.fillStyle = '#fff';
    for (const [x, y, r] of [[5, 5, 5], [12, 3, 4], [S - 5, 5, 4.4], [4, S - 4, 4], [S - 5, S - 5, 5.4], [S - 13, S - 3, 4]]) dot(g, x, y, r);
  } else {
    // 剩一層：裂痕
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(3, 12); g.lineTo(9, 8); g.lineTo(12, 3);
    g.moveTo(S - 3, S - 13); g.lineTo(S - 10, S - 8); g.lineTo(S - 12, S - 3);
    g.moveTo(S - 10, S - 8); g.lineTo(S - 5, S - 4);
    g.stroke();
  }
}

export function createArt(L, K) {
  const make = (w, h, paint, centered) => createSheet(w, h, K, (g) => {
    if (centered) g.setTransform(K, 0, 0, K, Math.ceil(w * K) / 2, Math.ceil(h * K) / 2);
    paint(g);
  });
  const S = 52;
  const sprite = (paint) => make(S, S, paint, true);
  const cats = CATS.map((_, i) => Object.fromEntries(['idle', 'blink', 'happy'].map((m) => [m, sprite((g) => paintCat(g, i, m))])));
  const lineCats = CATS.map((_, i) => sprite((g) => paintCat(g, i, 'idle', '#ffffff')));
  const bombCats = CATS.map((_, i) => sprite((g) => paintCat(g, i, 'idle', '#ffd21f')));
  const mane = sprite(paintMane);
  const rainbow = sprite(paintRainbowCat);
  const arrows = { h: sprite((g) => paintArrows(g, false)), v: sprite((g) => paintArrows(g, true)) };
  const spark = sprite(paintSpark);
  const ice = [null, make(CELL, CELL, (g) => paintIce(g, 1)), make(CELL, CELL, (g) => paintIce(g, 2))];
  const backdrop = make(L.W, L.H, (g) => paintBackdrop(g, L));
  let scene = backdrop;

  const put = (g, img, x = 0, y = 0, s = 1) => g.drawImage(img, x - (S * s) / 2, y - (S * s) / 2, S * s, S * s);

  return {
    /** 每關棋盤形狀不同，換關時重畫一次底圖 */
    setBoard(mask) {
      let first = true;
      scene = make(L.W, L.H, (g) => {
        if (first) g.drawImage(backdrop, 0, 0, L.W, L.H);
        else {
          // 圖被清掉要重畫時，backdrop 可能也還是空的，所以直接重畫底圖
          g.save();
          paintBackdrop(g, L);
          g.restore();
        }
        first = false;
        paintBoard(g, L, mask);
      });
    },
    scene: (g) => g.drawImage(scene, 0, 0, L.W, L.H),
    ice: (g, level, x, y, s = CELL) => g.drawImage(ice[level], x, y, s, s),
    /** opts: {mood, sx, sy, t} */
    cat(g, cell, x, y, { mood = 'idle', sx = 1, sy = 1, t = 0 } = {}) {
      g.save();
      g.translate(x, y);
      g.scale(sx, sy);
      if (cell.special === 'rainbow') {
        g.save();
        g.rotate(t * 1.1);
        put(g, mane);
        g.restore();
        put(g, rainbow);
      } else {
        const i = cell.color % CATS.length;
        if (cell.special === 'h' || cell.special === 'v') {
          put(g, lineCats[i]);
          const push = Math.sin(t * 6) * 0.9;
          put(g, arrows[cell.special], 0, 0, 1 + push * 0.03);
        } else if (cell.special === 'bomb') {
          put(g, bombCats[i]);
          g.translate(12.5, 12);
          g.rotate(t * 1.6);
          put(g, spark, 0, 0, 0.9 + Math.sin(t * 7) * 0.12);
        } else put(g, cats[i][mood]);
      }
      g.restore();
    }
  };
}

// ---------- 介面文字 ----------

function label(g, text, x, y, size, color, align = 'center', maxW = 999) {
  g.font = `900 ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, x, y, maxW);
}

/** 立體氣球字 */
export function puffy(g, text, x, y, size, top = '#fff6b0', bottom = '#ffa51f', edge = '#8a3d06') {
  g.font = `900 ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = size * 0.34;
  g.strokeStyle = edge;
  g.strokeText(text, x, y + size * 0.06);
  g.lineWidth = size * 0.14;
  g.strokeStyle = '#fff';
  g.strokeText(text, x, y);
  g.fillStyle = grad(g, 0, y - size / 2, 0, y + size / 2, [top, bottom]);
  g.fillText(text, x, y);
}

/** info: {name, goal, value, target, progress, moves, score} */
export function drawHud(g, L, art, info, t) {
  const { goal, moves, meter } = L;
  label(g, info.name, goal.x + goal.w / 2, goal.y + 12.5, L.wide ? 11.5 : 13, '#fff', 'center', goal.w - 34);
  label(g, '步數', moves.x + moves.w / 2, moves.y + 12.5, 12, '#fff');
  const low = info.moves <= 5;
  const beat = low ? 1 + Math.abs(Math.sin(t * 5)) * 0.08 : 1;
  const my = moves.y + 24 + (moves.h - 33) / 2 + 1;
  puffy(g, String(info.moves), moves.x + moves.w / 2, my, (L.wide ? 25 : 33) * beat, low ? '#ffd0c8' : '#fff3a0', low ? '#ff4b3a' : '#ffa51f', '#5a1d04');

  // 目標圖示與進度
  const icon = (x, y, s) => {
    if (info.goal.type === 'collect') art.cat(g, { color: info.goal.color }, x, y, { sx: s, sy: s });
    else if (info.goal.type === 'jelly') art.ice(g, 2, x - 15 * s, y - 15 * s, 30 * s);
    else {
      g.fillStyle = '#ffb81f';
      g.strokeStyle = '#a85c00';
      g.lineWidth = 2;
      g.lineJoin = 'round';
      starPath(g, x, y, 15 * s, 0.52);
      g.stroke();
      g.fill();
    }
  };
  const what = { score: '得分', jelly: '剩餘冰塊', collect: '收集' }[info.goal.type];
  const num = info.goal.type === 'jelly' ? String(info.value) : `${Math.min(info.value, info.target)}/${info.target}`;
  if (L.wide) {
    icon(goal.x + 32, goal.y + 55, 0.95);
    label(g, what, goal.x + 54, goal.y + 43, 11, '#8a5a2a', 'left');
    label(g, num, goal.x + 53, goal.y + 62, 16, '#5d2f12', 'left', 70);
  } else {
    icon(goal.x + 32, goal.y + 47, 0.82);
    label(g, what, goal.x + 54, goal.y + 41, 12, '#8a5a2a', 'left');
    label(g, num, goal.x + goal.w - 20, goal.y + 41, 17, '#5d2f12', 'right', 120);
  }
  const bar = L.wide ? { x: goal.x + 18, y: goal.y + 76, w: goal.w - 36 } : { x: goal.x + 54, y: goal.y + 54, w: goal.w - 74 };
  g.fillStyle = '#8a5527';
  rr(g, bar.x, bar.y, bar.w, 9, 4.5);
  g.fill();
  if (info.progress > 0) {
    g.fillStyle = grad(g, 0, bar.y, 0, bar.y + 9, ['#b6f06a', '#4fb52c']);
    rr(g, bar.x + 1, bar.y + 1, Math.max(7, (bar.w - 2) * info.progress), 7, 3.5);
    g.fill();
  }

  if (!meter) return;
  const { x, y, h } = meter;
  const bulb = y + h - 26;
  const top = y + 4;
  const bottom = bulb - 16;
  const lvl = bottom - (bottom - top) * info.progress;
  g.fillStyle = grad(g, x - 8, 0, x + 8, 0, ['#8fe0ff', '#2d9bf0', '#1464b8']);
  rr(g, x - 6, lvl, 12, bulb - lvl, 6);
  g.fill();
  const ball = g.createRadialGradient(x - 8, bulb - 10, 2, x, bulb, 25);
  ball.addColorStop(0, '#c9f2ff');
  ball.addColorStop(0.5, '#369ff2');
  ball.addColorStop(1, '#115aa8');
  g.fillStyle = ball;
  dot(g, x, bulb, 24);
  g.fillStyle = 'rgba(255,255,255,.55)';
  oval(g, x - 9, bulb - 13, 7, 4, -0.6);
  label(g, '總分', x, bulb - 6, 11, '#fff');
  label(g, String(info.score), x, bulb + 9, 14, '#fff', 'center', 44);
  // 三個貓掌刻度
  [1 / 3, 2 / 3, 1].forEach((p, i) => {
    const py = bottom - (bottom - top) * p + (i === 2 ? 5 : 0);
    const on = info.progress >= p - 1e-6;
    g.fillStyle = '#5d2f12';
    rr(g, x - 56, py - 9, 40, 18, 6);
    g.fill();
    for (let k = 0; k <= i; k++) drawPaw(g, x - 36 + (k - i / 2) * 11.5, py, 5, on ? '#ffd84a' : '#9a6a3a');
  });
}

export function drawSelect(g, x, y, t) {
  const p = 1.5 + Math.sin(t * 8) * 1.2;
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 6;
  rr(g, x + p, y + p, CELL - p * 2, CELL - p * 2, 9);
  g.stroke();
  g.strokeStyle = '#ffe14a';
  g.lineWidth = 2.6;
  g.stroke();
}

/** 光束與爆風；life 由遊戲倒數 */
export function drawBeam(g, L, bm, max) {
  const a = Math.max(0, Math.min(1, (bm.life / max) * 1.6));
  const p = 1 - bm.life / max;
  g.save();
  g.globalAlpha = a;
  if (bm.type === 'ring') {
    const r = 18 + p * 62;
    const m = g.createRadialGradient(bm.x, bm.y, r * 0.2, bm.x, bm.y, r);
    m.addColorStop(0, 'rgba(255,255,255,.9)');
    m.addColorStop(0.55, 'rgba(255,205,60,.75)');
    m.addColorStop(1, 'rgba(255,110,30,0)');
    g.fillStyle = m;
    dot(g, bm.x, bm.y, r);
    for (let i = 0; i < 8; i++) drawPaw(g, bm.x + Math.cos(i * 0.785) * r * 0.9, bm.y + Math.sin(i * 0.785) * r * 0.9, 5, '#fff3a0');
  } else {
    const h = bm.type === 'h';
    g.beginPath();
    g.rect(L.bx - 4, L.by - 4, BOARD + 8, BOARD + 8);
    g.clip();
    const k = 0.6 + 0.4 * a;
    const cx = h ? 0 : bm.x;
    const cy = h ? bm.y : 0;
    for (const [w, c] of [[17, 'rgba(90,200,255,.45)'], [11, 'rgba(170,235,255,.8)'], [5, '#ffffff']]) {
      g.fillStyle = c;
      if (h) rr(g, L.bx - 4, cy - w * k, BOARD + 8, w * 2 * k, w * k);
      else rr(g, cx - w * k, L.by - 4, w * 2 * k, BOARD + 8, w * k);
      g.fill();
    }
  }
  g.restore();
}

/** 過關木牌 */
export function drawClear(g, L, art, bonus, t) {
  const cx = L.bx + BOARD / 2;
  const cy = L.by + BOARD / 2;
  const k = Math.min(1, t * 5);
  const s = k < 1 ? k * (1.25 - k * 0.25) : 1;
  g.save();
  g.fillStyle = `rgba(10,20,50,${0.45 * k})`;
  g.fillRect(L.bx, L.by, BOARD, BOARD);
  g.translate(cx, cy);
  g.scale(s, s);
  plank(g, -118, -58, 236, 116, 16);
  puffy(g, '過關啦！', 0, -20, 38);
  label(g, `剩餘步數獎勵 +${bonus}`, 0, 28, 15, '#fff6db');
  for (let i = 0; i < 6; i++) art.cat(g, { color: i }, -92 + i * 36.8, -70 - Math.abs(Math.sin(t * 7 + i * 0.7)) * 13, { mood: 'happy' });
  g.restore();
}
