/** 台灣麻將的牌：全部用程式畫。人物在 people.js、街景和牌桌在 scene.js */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
const KAI = 'DFKai-SB,BiauKai,BiauKaiTC,"Kaiti TC",STKaiti,KaiTi,"Noto Serif CJK TC","Noto Serif TC",serif';
export const TW = 50;
export const TH = 68;
const INK = '#1a2136';
// 每個顏色有深、中、亮三層，刻痕和竹節才有立體感
const RED = { d: '#9c1020', m: '#d3222f', l: '#ff8a80' };
const GREEN = { d: '#0b5433', m: '#17894f', l: '#8fe0a8' };
const BLUE = { d: '#15306f', m: '#2456b4', l: '#93bdf7' };
const PAPER = '#fffdf4';

export const round = (g, x, y, w, h, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
export const oval = (g, x, y, rx, ry, c, turn = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, 7);
  g.fill();
};
export const fade = (g, x0, y0, x1, y1, ...stops) => {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c));
  return f;
};
export function write(g, str, x, y, size, color, align = 'center', weight = 900) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = color;
  g.fillText(str, x, y);
}

// 筒的排法：x、y 是 0～1，第三個是顏色
const DOTS = {
  2: [[0.5, 0.24, GREEN], [0.5, 0.76, BLUE]],
  3: [[0.19, 0.18, BLUE], [0.5, 0.5, RED], [0.81, 0.82, GREEN]],
  4: [[0.25, 0.24, BLUE], [0.75, 0.24, GREEN], [0.25, 0.76, GREEN], [0.75, 0.76, BLUE]],
  5: [[0.2, 0.19, BLUE], [0.8, 0.19, GREEN], [0.5, 0.5, RED], [0.2, 0.81, GREEN], [0.8, 0.81, BLUE]],
  6: [[0.27, 0.16, GREEN], [0.73, 0.16, GREEN], [0.27, 0.53, RED], [0.73, 0.53, RED], [0.27, 0.84, RED], [0.73, 0.84, RED]],
  7: [[0.16, 0.11, GREEN], [0.5, 0.22, GREEN], [0.84, 0.33, GREEN], [0.27, 0.6, RED], [0.73, 0.6, RED], [0.27, 0.88, RED], [0.73, 0.88, RED]],
  8: [0.115, 0.372, 0.628, 0.885].flatMap((y) => [[0.27, y, BLUE], [0.73, y, BLUE]]),
  9: [[0.15, BLUE], [0.5, RED], [0.85, GREEN]].flatMap(([y, c]) => [[0.155, y, c], [0.5, y, c], [0.845, y, c]])
};
const DOT_R = { 2: 11, 3: 8.6, 4: 9, 5: 8, 6: 7.3, 7: 6.5, 8: 6.1, 9: 6.5 };

// 條的排法：每根竹子從 (x1, y1) 到 (x2, y2)，單位是牌面裡的點（38 × 47）
const up = (x, y1, y2, c = GREEN) => [x, y1, x, y2, c];
const STICKS = {
  2: [up(19, 0, 22.5), up(19, 24.5, 47)],
  3: [up(19, 0, 22.5), up(9, 24.5, 47), up(29, 24.5, 47)],
  4: [up(9, 0, 22.5, BLUE), up(29, 0, 22.5), up(9, 24.5, 47), up(29, 24.5, 47, BLUE)],
  5: [up(6, 0, 22.5), up(32, 0, 22.5, BLUE), up(19, 11, 36, RED), up(6, 24.5, 47, BLUE), up(32, 24.5, 47)],
  6: [6, 19, 32].flatMap((x) => [up(x, 0, 22.5), up(x, 24.5, 47)]),
  7: [up(19, 0, 14.6, RED), ...[6, 19, 32].flatMap((x) => [up(x, 16.2, 30.8), up(x, 32.4, 47)])],
  // 八條：外側四根直的，中間四根斜的，上面像屋頂、下面像山谷，圍成一個菱形
  8: [[7, 20.5, 18.2, 6, GREEN], [31, 20.5, 19.8, 6, GREEN], [7, 26.5, 18.2, 41, GREEN], [31, 26.5, 19.8, 41, GREEN], up(4.4, 0, 22.5), up(33.6, 0, 22.5), up(4.4, 24.5, 47), up(33.6, 24.5, 47)],
  9: [[6, GREEN], [19, RED], [32, GREEN]].flatMap(([x, c]) => [up(x, 0, 14.8, c), up(x, 16.1, 30.9, c), up(x, 32.2, 47, c)])
};

function dot(g, x, y, r, c) {
  oval(g, x, y + 0.5, r, r, 'rgba(90,60,20,.18)');
  oval(g, x, y, r, r, c.d);
  oval(g, x, y, r * 0.88, r * 0.88, c.m);
  oval(g, x, y, r * 0.7, r * 0.7, PAPER);
  if (r > 7.8) {
    // 大顆的多一圈花瓣
    for (let i = 0; i < 8; i++) oval(g, x + Math.cos(i * 0.785) * r * 0.5, y + Math.sin(i * 0.785) * r * 0.5, r * 0.13, r * 0.09, c.m, i * 0.785);
    oval(g, x, y, r * 0.32, r * 0.32, c.d);
    oval(g, x, y, r * 0.14, r * 0.14, PAPER);
  } else {
    oval(g, x, y, r * 0.48, r * 0.48, c.m);
    oval(g, x, y, r * 0.17, r * 0.17, PAPER);
  }
}

function stick(g, [x1, y1, x2, y2, c], w = 7.4) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const thin = x1 === x2 ? w : w * 0.76;
  g.save();
  g.translate(x1, y1);
  g.rotate(Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2);
  const n = len > 17 ? 3 : 2;
  const s = len / n;
  for (let i = 0; i < n; i++) {
    round(g, -thin / 2, i * s - 0.25, thin, s + 0.5, thin * 0.46, c.d);
    round(g, -thin / 2 + 1, i * s + 0.85, thin - 2, s - 1.7, thin * 0.34, c.m);
    round(g, -thin * 0.16, i * s + 1.7, thin * 0.3, s - 3.4, thin * 0.15, c.l);
  }
  g.restore();
}

/** 一條：站在竹枝上的台灣藍鵲 */
function magpie(g) {
  const feather = (x1, y1, cx, cy, x2, y2, w) => {
    g.lineCap = 'round';
    for (const [c, k, end] of [[BLUE.d, w + 1.4, 1], [BLUE.m, w, 1]]) {
      g.strokeStyle = c;
      g.lineWidth = k;
      g.beginPath();
      g.moveTo(x1, y1);
      g.quadraticCurveTo(cx, cy, x2, y2 * end);
      g.stroke();
    }
    oval(g, x2, y2, w * 0.62, w * 0.75, '#ffffff');
  };
  stick(g, [6, 43.5, 44, 40, GREEN], 5);
  feather(20, 33, 11, 38, 8.5, 50.5, 2.6);
  feather(21, 34, 14, 41, 14, 53, 2.6);
  feather(22, 35, 19, 42, 19.5, 52, 2.4);
  g.strokeStyle = RED.m;
  g.lineWidth = 1.9;
  g.beginPath();
  g.moveTo(26, 36);
  g.lineTo(26, 42);
  g.moveTo(31, 36);
  g.lineTo(31, 41.5);
  g.stroke();
  // 身體
  g.fillStyle = fade(g, 18, 14, 34, 38, '#3f86e8', BLUE.d);
  g.beginPath();
  g.moveTo(33, 14);
  g.bezierCurveTo(42, 22, 38, 38, 27, 38.5);
  g.bezierCurveTo(19, 39, 15, 35, 17, 29);
  g.bezierCurveTo(19, 22, 24, 18, 27, 13);
  g.fill();
  g.fillStyle = '#e9f2ff';
  g.beginPath();
  g.moveTo(37, 21);
  g.bezierCurveTo(40, 29, 36, 37, 28, 37.2);
  g.bezierCurveTo(33, 33, 35, 27, 33, 20);
  g.fill();
  // 翅膀
  g.fillStyle = BLUE.d;
  g.beginPath();
  g.moveTo(27, 20);
  g.bezierCurveTo(18, 22, 13, 30, 13, 37);
  g.bezierCurveTo(21, 37, 29, 33, 30, 24);
  g.fill();
  g.strokeStyle = '#8fbcff';
  g.lineWidth = 1;
  for (const k of [0, 1, 2]) {
    g.beginPath();
    g.moveTo(26 + k * 0.9, 23 + k * 2.6);
    g.quadraticCurveTo(20 + k, 27 + k * 2.6, 16 + k * 2.4, 34 + k * 0.8);
    g.stroke();
  }
  oval(g, 31.5, 12.5, 7.4, 7, '#1b2030');
  oval(g, 29.5, 9, 3, 1.6, 'rgba(255,255,255,.25)', -0.4);
  oval(g, 33.8, 11.4, 2.1, 2.1, '#ffd84a');
  oval(g, 34.1, 11.4, 1.15, 1.15, '#000');
  g.fillStyle = RED.m;
  g.beginPath();
  g.moveTo(37.6, 9.6);
  g.quadraticCurveTo(43, 10.4, 45.4, 14.6);
  g.quadraticCurveTo(41, 15, 37.4, 15.6);
  g.fill();
}

/** 一筒：大花輪 */
function wheel(g) {
  const x = 25;
  const y = 28.5;
  oval(g, x, y + 0.7, 19.4, 19.4, 'rgba(90,60,20,.2)');
  oval(g, x, y, 19.2, 19.2, GREEN.d);
  oval(g, x, y, 17.8, 17.8, GREEN.m);
  oval(g, x, y, 15.2, 15.2, PAPER);
  for (let i = 0; i < 16; i++) oval(g, x + Math.cos(i * 0.3927) * 16.5, y + Math.sin(i * 0.3927) * 16.5, 0.9, 0.9, PAPER);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.7854;
    const c = i % 2 ? BLUE : GREEN;
    oval(g, x + Math.cos(a) * 10.4, y + Math.sin(a) * 10.4, 4.4, 3.1, c.d, a);
    oval(g, x + Math.cos(a) * 10.6, y + Math.sin(a) * 10.6, 3.1, 1.9, c.m, a);
    oval(g, x + Math.cos(a) * 11.4, y + Math.sin(a) * 11.4, 1.3, 0.7, c.l, a);
  }
  oval(g, x, y, 6.6, 6.6, RED.d);
  oval(g, x, y, 5.5, 5.5, RED.m);
  for (let i = 0; i < 6; i++) oval(g, x + Math.cos(i * 1.047) * 3.4, y + Math.sin(i * 1.047) * 3.4, 1.2, 1.2, '#ffd9c9');
  oval(g, x, y, 1.7, 1.7, '#ffe066');
}

/** 花牌右下的小圖：0～3 春夏秋冬、4～7 梅蘭竹菊 */
function blossom(g, n) {
  const petals = (x, y, r, k, c, c2, heart = '#ffd84a') => {
    for (let i = 0; i < k; i++) {
      const a = (i * 6.283) / k - 1.57;
      oval(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.78, r * 0.62, c2, a);
      oval(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.62, r * 0.46, c, a);
    }
    oval(g, x, y, r * 0.42, r * 0.42, heart);
  };
  const line = (c, w, ...p) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]);
    g.stroke();
  };
  if (n === 0) {
    line('#7a4a2b', 2, 8, 52, 20, 46, 42, 34);
    petals(33, 38, 5, 5, '#ffb3cd', '#f0769f');
    petals(19, 46, 3.9, 5, '#ffc9dc', '#f0769f');
    oval(g, 41, 48, 4.6, 2.2, GREEN.m, 0.6);
  } else if (n === 1) {
    oval(g, 26, 49, 17, 4.4, GREEN.d);
    oval(g, 26, 48.2, 15.5, 3.4, GREEN.m);
    for (const [a, w] of [[-0.95, 4], [0.95, 4], [-0.5, 4.4], [0.5, 4.4], [0, 4.8]]) oval(g, 29 + Math.sin(a) * 9, 46 - Math.cos(a) * 9, w * 0.72, 8.4, a ? '#f58fb4' : '#ffc4d9', a);
    oval(g, 29, 45, 3, 1.8, '#ffd84a');
  } else if (n === 2) {
    line('#a5561d', 1.6, 27, 54, 28, 48, 28, 42);
    g.fillStyle = fade(g, 18, 28, 38, 50, '#ffb02e', '#e2461d');
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = -1.571 + (i - 5) * 0.5;
      const r = i % 2 ? 13.5 : 6.4;
      g.lineTo(28 + Math.cos(a) * r, 42 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    for (const a of [-2.57, -2.07, -1.571, -1.07, -0.57]) line('#8c2a10', 0.9, 28, 46, 28, 44, 28 + Math.cos(a) * 9, 42 + Math.sin(a) * 9);
  } else if (n === 3) {
    line('#6a4630', 2, 9, 51, 22, 47, 43, 50);
    for (const [x, h] of [[17, 11], [33, 15]]) {
      for (const k of [0, 1, 2]) {
        g.fillStyle = GREEN.m;
        g.beginPath();
        g.moveTo(x, 48 - h - 3 + k * h * 0.33);
        g.lineTo(x + 4 + k * 1.9, 48 - h + 3 + k * h * 0.33);
        g.lineTo(x - 4 - k * 1.9, 48 - h + 3 + k * h * 0.33);
        g.fill();
        oval(g, x, 48 - h - 0.6 + k * h * 0.33, 2 + k, 1.2, '#e8f4ff');
      }
    }
    for (const [x, y] of [[11, 36], [25, 33], [42, 31], [25, 43], [43, 42]]) oval(g, x, y, 1, 1, '#8fc0f2');
  } else if (n === 4) {
    line('#5d3a28', 2.4, 9, 53, 17, 44, 30, 43, 38, 41, 43, 31);
    line('#5d3a28', 1.4, 25, 44, 24, 38, 27, 34);
    petals(32, 41, 4.8, 5, '#ff8fa3', '#d3324f');
    petals(18, 47, 4, 5, '#ffb0bd', '#d3324f');
    oval(g, 27, 33, 2.1, 2.1, '#e8506a');
  } else if (n === 5) {
    for (const [x, y, c] of [[8, 34, -6], [14, 30, -2], [43, 38, 8], [40, 48, 9]]) line(GREEN.m, 2.1, 25, 54, 22 + c, 42, x, y);
    for (const a of [-1.9, -0.9, 0.1, 2.2, 3.6]) oval(g, 30 + Math.cos(a) * 5, 38 + Math.sin(a) * 5, 5, 2.3, '#b98af0', a);
    oval(g, 30, 39, 2.6, 2.6, '#ffe48a');
    oval(g, 30, 40, 1.2, 1.2, '#c0392b');
  } else if (n === 6) {
    stick(g, [18, 30, 18, 54, GREEN], 5);
    stick(g, [29, 33, 29, 54, GREEN], 4.4);
    for (const [x, y, a] of [[24, 33, 0.5], [13, 38, 2.6], [36, 38, 0.5], [37, 45, 0.1], [23, 44, 2.5], [34, 31, -0.4]]) oval(g, x, y, 5.4, 1.8, GREEN.d, a);
  } else {
    line(GREEN.m, 2, 27, 54, 25, 48, 29, 42);
    oval(g, 19, 50, 5.4, 2.4, GREEN.m, 0.4);
    oval(g, 36, 50, 5.4, 2.4, GREEN.m, -0.4);
    for (const [r, k, c] of [[7.6, 14, '#e39a12'], [5.2, 11, '#ffbf2e'], [2.8, 8, '#ffe27a']]) for (let i = 0; i < k; i++) oval(g, 29 + Math.cos((i * 6.283) / k) * r, 39 + Math.sin((i * 6.283) / k) * r, 3.2, 1.5, c, (i * 6.283) / k);
    oval(g, 29, 39, 1.8, 1.8, '#c97a08');
  }
}

/** 牌面的圖案，畫在 50 × 57 的範圍裡 */
function pattern(g, k) {
  const glyph = (str, x, y, size, c) => {
    g.font = `900 ${size}px ${KAI}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // 先墊一層亮的，看起來像刻進去再上色
    g.fillStyle = '#ffffff';
    g.fillText(str, x + 0.7, y + 0.9);
    g.fillStyle = c;
    g.fillText(str, x, y);
    g.lineWidth = size * 0.022;
    g.strokeStyle = c;
    g.strokeText(str, x, y);
  };
  const n = (k % 9) + 1;
  if (k < 9) {
    glyph('一二三四五六七八九'[k], 25, 16.5, 25, INK);
    glyph('萬', 25, 41.5, 28, RED.m);
  } else if (k < 18) {
    if (n === 1) wheel(g);
    else for (const [x, y, c] of DOTS[n]) dot(g, 6 + x * 38, 5 + y * 47, DOT_R[n], c);
  } else if (k < 27) {
    if (n === 1) magpie(g);
    else {
      g.save();
      g.translate(6, 5);
      for (const s of STICKS[n]) stick(g, s);
      g.restore();
    }
  } else if (k === 33) {
    g.strokeStyle = BLUE.d;
    g.lineWidth = 2.6;
    g.beginPath();
    g.roundRect(9, 7, 32, 43, 2);
    g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = BLUE.m;
    g.strokeRect(12.6, 10.6, 24.8, 35.8);
    for (const [x, y, a, b] of [[12.6, 10.6, 1, 1], [37.4, 10.6, -1, 1], [12.6, 46.4, 1, -1], [37.4, 46.4, -1, -1]]) {
      g.beginPath();
      g.moveTo(x + a * 7, y);
      g.lineTo(x + a * 7, y + b * 4);
      g.lineTo(x + a * 4, y + b * 4);
      g.lineTo(x + a * 4, y + b * 7);
      g.lineTo(x, y + b * 7);
      g.stroke();
    }
  } else if (k < 34) glyph('東南西北中發'[k - 27], 25, 29, 41, k === 31 ? RED.m : k === 32 ? GREEN.m : INK);
  else {
    blossom(g, k - 34);
    glyph('春夏秋冬梅蘭竹菊'[k - 34], 15, 16.5, 21, k < 38 ? RED.m : BLUE.d);
    g.font = '900 13px Arial,sans-serif';
    g.fillStyle = k < 38 ? RED.m : BLUE.d;
    g.fillText(String(((k - 34) % 4) + 1), 40, 11.5);
  }
}

/**
 * 畫一張牌；k 是 -1 就畫背面。
 * 平放的牌看得到下緣（象牙色加竹黃色），立著的（stand）看得到上緣。
 */
export function drawTile(g, k, w = TW, h = TH, stand = false) {
  g.save();
  g.scale(w / TW, h / TH);
  const back = k < 0;
  const amber = fade(g, 0, 0, TW, 0, '#c8730f', '#ffb640', '#f29a1e', '#b8650b');
  const ivory = fade(g, 0, 0, TW, 0, '#d9ceb4', '#fffaf0', '#f1e8d3', '#cbbf9f');
  round(g, 0, 0, TW, TH, 7.5, '#3b210f');
  if (stand) {
    if (back) {
      // 別人的手牌：看到的是竹黃色的背
      round(g, 1, 1, 48, 66, 6.5, ivory);
      round(g, 1, 7, 48, 60, 6, '#ffd27a');
      round(g, 1, 12, 48, 55, 6, fade(g, 0, 12, 0, TH, '#f8ab33', '#d27d12'));
      g.strokeStyle = 'rgba(120,60,0,.3)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.roundRect(7.5, 19, 35, 41, 4);
      g.stroke();
    } else {
      round(g, 1, 1, 48, 66, 6.5, amber);
      round(g, 1, 5.5, 48, 61.5, 5, '#ffffff');
      round(g, 1, 11.5, 48, 55.5, 6, fade(g, 0, 11, 0, TH, '#f6f0df', '#fffdf6', '#efe6cf'));
      g.fillStyle = 'rgba(120,95,50,.16)';
      g.fillRect(3, 11.5, 44, 1);
      g.translate(0, 11);
      pattern(g, k);
    }
  } else {
    round(g, 1, 1, 48, 66, 6.5, back ? ivory : amber);
    round(g, 1, 1, 48, 61.5, 6.5, back ? amber : ivory);
    round(g, 1, 56, 48, 1.6, 0, 'rgba(90,60,20,.28)');
    round(g, 1, 1, 48, 55.8, 6.5, back ? fade(g, 0, 0, TW, TH, '#ffc053', '#e08b18') : fade(g, 0, 0, 0, 57, '#fffffb', '#f5eedc'));
    if (back) {
      g.strokeStyle = 'rgba(120,60,0,.32)';
      g.lineWidth = 1.8;
      g.beginPath();
      g.roundRect(7, 7, 36, 44, 4);
      g.stroke();
      g.save();
      g.translate(25, 29);
      g.rotate(0.785);
      g.strokeRect(-8, -8, 16, 16);
      g.strokeRect(-4, -4, 8, 8);
      g.restore();
    } else pattern(g, k);
  }
  g.restore();
}

/** 兩側牌友立著的牌，從旁邊看：上面是牌頂，下面是牌的側面；flip 是右邊那家 */
export const SW = 17;
export const SH = 38;
export function drawSideTile(g, w, h, flip) {
  g.save();
  g.scale(w / SW, h / SH);
  if (flip) {
    g.translate(SW, 0);
    g.scale(-1, 1);
  }
  round(g, 0, 0, SW, SH, 3.4, '#3b210f');
  // 牌頂
  round(g, 1, 1, 15, 18, 2.6, '#fffdf3');
  g.fillStyle = '#ffc765';
  g.fillRect(9.5, 1.6, 6.5, 16);
  // 側面
  round(g, 1, 14, 15, 23, 2.6, fade(g, 0, 14, 0, SH, '#efe5cb', '#cfc19c'));
  g.fillStyle = fade(g, 0, 14, 0, SH, '#f2a02a', '#bf6c0d');
  g.beginPath();
  g.roundRect(9.5, 14, 6.5, 23, [0, 2, 2.6, 0]);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.fillRect(1.6, 14, 14, 1);
  g.restore();
}
