import { createSheet } from '../_shared/sheet.js';

import { NAME } from './rules.js';

/** 暗棋的圖：木頭棋子、棋盤、大樹下的背景，還有三位對手 */
const KAI = '"DFKai-SB","BiauKai","TW-Kai","KaiTi","STKaiti","Noto Serif TC","Noto Serif CJK TC",serif';

export function createPieces(scale) {
  const cache = new Map();

  function disc(g, r, tone) {
    // 厚度
    g.fillStyle = tone[3];
    g.beginPath();
    g.arc(0, r * 0.1, r, 0, 7);
    g.fill();
    const f = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.05);
    f.addColorStop(0, tone[0]);
    f.addColorStop(0.6, tone[1]);
    f.addColorStop(1, tone[2]);
    g.fillStyle = f;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
    // 木紋
    g.save();
    g.clip();
    g.lineWidth = r * 0.035;
    for (let i = -5; i <= 5; i++) {
      g.strokeStyle = `rgba(110,60,15,${0.09 + 0.05 * Math.abs(Math.sin(i * 5.3))})`;
      g.beginPath();
      g.moveTo(-r, i * r * 0.21);
      g.bezierCurveTo(-r * 0.3, i * r * 0.21 + Math.sin(i * 2.1) * r * 0.12, r * 0.3, i * r * 0.21 - Math.sin(i * 1.7) * r * 0.12, r, i * r * 0.21 + r * 0.03);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = 'rgba(255,245,215,.65)';
    g.lineWidth = r * 0.06;
    g.beginPath();
    g.arc(0, 0, r * 0.955, Math.PI * 0.95, Math.PI * 1.75);
    g.stroke();
  }

  /** p：棋子數字，0 是蓋著的背面 */
  function sprite(p, r) {
    const key = `${p}|${r}`;
    let s = cache.get(key);
    if (s) return s;
    const size = r * 2.4;
    const c = createSheet(size, size, scale, (g) => {
      g.translate(size / 2, size / 2);
      paint(g, p, r);
    });
    s = { c, size };
    cache.set(key, s);
    return s;
  }

  function paint(g, p, r) {
    if (!p) {
      disc(g, r, ['#d9a15c', '#b97935', '#8a5220', '#5d3411']);
      // 背面刻一朵祥雲
      g.strokeStyle = 'rgba(70,34,8,.75)';
      g.lineWidth = r * 0.075;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(0, 0, r * 0.74, 0, 7);
      g.stroke();
      for (let i = 0; i < 4; i++) {
        g.save();
        g.rotate((i * Math.PI) / 2);
        g.beginPath();
        g.arc(r * 0.27, -r * 0.27, r * 0.19, Math.PI * 0.75, Math.PI * 2.4);
        g.stroke();
        g.restore();
      }
      g.fillStyle = 'rgba(70,34,8,.75)';
      g.beginPath();
      g.arc(0, 0, r * 0.09, 0, 7);
      g.fill();
    } else {
      disc(g, r, ['#fff3d2', '#f0d199', '#cf9c56', '#8c5a24']);
      const ink = p > 0 ? '#c4161c' : '#1c1a1a';
      g.strokeStyle = ink;
      g.lineWidth = r * 0.055;
      g.beginPath();
      g.arc(0, 0, r * 0.8, 0, 7);
      g.stroke();
      g.font = `700 ${r * 1.18}px ${KAI}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,250,230,.75)'; // 刻字的亮邊
      g.fillText(NAME[p], r * 0.02, r * 0.09);
      g.fillStyle = ink;
      g.lineWidth = r * 0.03;
      g.strokeText(NAME[p], 0, r * 0.05);
      g.fillText(NAME[p], 0, r * 0.05);
    }
  }

  /** 畫一顆棋；sx 是左右壓扁（翻面用），lift 是離桌面多高 */
  return function piece(ctx, p, x, y, r, { sx = 1, lift = 0, alpha = 1, zoom = 1 } = {}) {
    const s = sprite(p, Math.round(r));
    const w = s.size * zoom;
    ctx.globalAlpha = 0.34 * alpha;
    ctx.fillStyle = '#1b0d02';
    ctx.beginPath();
    ctx.ellipse(x + lift * 0.25, y + r * 0.2 + lift * 0.55, Math.max(1, r * 1.02 * zoom * Math.max(0.25, Math.abs(sx))), r * 0.98 * zoom, 0, 0, 7);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.drawImage(s.c, x - (w / 2) * sx, y - w / 2 - lift, w * sx, w);
    ctx.globalAlpha = 1;
  };
}

/** 先把不會動的背景畫好：大樹下的石桌和木頭棋盤 */
export function drawTable(g, W, H, bx, by, cell, cols, rows) {
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(41);
  const sky = g.createLinearGradient(0, 0, 0, 110);
  sky.addColorStop(0, '#ffe2a6');
  sky.addColorStop(1, '#ffc27a');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, 110);
  // 遠遠的廟
  g.fillStyle = '#e8a45c';
  g.fillRect(222, 52, 120, 50);
  g.fillStyle = '#c74632';
  g.beginPath();
  g.moveTo(206, 56);
  g.quadraticCurveTo(222, 46, 238, 32);
  g.lineTo(326, 32);
  g.quadraticCurveTo(342, 46, 358, 56);
  g.closePath();
  g.fill();
  g.strokeStyle = '#f7c948';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(204, 55);
  g.quadraticCurveTo(222, 46, 236, 30);
  g.moveTo(360, 55);
  g.quadraticCurveTo(342, 46, 328, 30);
  g.stroke();
  g.fillStyle = '#9b2f23';
  for (const x of [232, 262, 296, 326]) g.fillRect(x, 58, 6, 44);
  for (const x of [250, 314]) {
    g.fillStyle = '#e53a2c';
    g.beginPath();
    g.ellipse(x, 68, 7, 8, 0, 0, 7);
    g.fill();
    g.fillStyle = '#ffd45e';
    g.fillRect(x - 4, 59, 8, 2.5);
    g.fillRect(x - 4, 75, 8, 2.5);
  }
  // 榕樹和垂下來的氣根
  g.fillStyle = '#6a4628';
  g.beginPath();
  g.moveTo(8, 110);
  g.quadraticCurveTo(26, 60, 16, 0);
  g.lineTo(52, 0);
  g.quadraticCurveTo(44, 60, 66, 110);
  g.fill();
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W;
    const y = rnd() * 22 * (1.3 - Math.abs(x - 90) / 300) - 4;
    g.fillStyle = ['#3f7d3a', '#5a9a45', '#2f6632', '#77b255'][i % 4];
    g.beginPath();
    g.ellipse(x, y, 13 + rnd() * 9, 8 + rnd() * 5, rnd() * 3, 0, 7);
    g.fill();
  }
  g.strokeStyle = 'rgba(96,66,36,.7)';
  g.lineWidth = 1.4;
  for (const x of [92, 108, 131, 182, 204]) {
    g.beginPath();
    g.moveTo(x, 12);
    g.quadraticCurveTo(x + 4, 28, x - 1, 34 + rnd() * 18);
    g.stroke();
  }
  // 石桌
  const stone = g.createLinearGradient(0, 88, 0, H);
  stone.addColorStop(0, '#cfc6b4');
  stone.addColorStop(1, '#978d7b');
  g.fillStyle = stone;
  g.beginPath();
  g.roundRect(-14, 92, W + 28, H, 26);
  g.fill();
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(60,50,40,.13)';
    g.fillRect(rnd() * W, 96 + rnd() * (H - 96), 1 + rnd() * 1.6, 1 + rnd() * 1.6);
  }
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.fillRect(0, 93, W, 2);
  // 樹影
  for (let i = 0; i < 16; i++) {
    g.fillStyle = 'rgba(50,60,30,.07)';
    g.beginPath();
    g.ellipse(rnd() * W, 110 + rnd() * H, 26 + rnd() * 40, 14 + rnd() * 18, rnd() * 3, 0, 7);
    g.fill();
  }
  // 棋盤
  const w = cols * cell;
  const h = rows * cell;
  g.fillStyle = 'rgba(30,18,6,.4)';
  g.beginPath();
  g.roundRect(bx - 9, by - 4, w + 18, h + 18, 9);
  g.fill();
  const wood = g.createLinearGradient(bx, by, bx + w, by + h);
  wood.addColorStop(0, '#e2b06a');
  wood.addColorStop(1, '#c78a42');
  g.fillStyle = '#7e4a1c';
  g.beginPath();
  g.roundRect(bx - 9, by - 9, w + 18, h + 18, 9);
  g.fill();
  g.fillStyle = wood;
  g.fillRect(bx, by, w, h);
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = `rgba(110,60,15,${0.05 + rnd() * 0.1})`;
    g.lineWidth = 0.6 + rnd() * 1.6;
    const x = bx + rnd() * w;
    g.beginPath();
    g.moveTo(x, by);
    g.bezierCurveTo(x + (rnd() - 0.5) * 24, by + h * 0.3, x + (rnd() - 0.5) * 24, by + h * 0.7, x + (rnd() - 0.5) * 12, by + h);
    g.save();
    g.beginPath();
    g.rect(bx, by, w, h);
    g.clip();
    g.beginPath();
    g.moveTo(x, by);
    g.bezierCurveTo(x + (rnd() - 0.5) * 24, by + h * 0.3, x + (rnd() - 0.5) * 24, by + h * 0.7, x + (rnd() - 0.5) * 12, by + h);
    g.stroke();
    g.restore();
  }
  g.strokeStyle = '#6b3b12';
  g.lineWidth = 1.6;
  g.beginPath();
  for (let i = 0; i <= cols; i++) {
    g.moveTo(bx + i * cell, by);
    g.lineTo(bx + i * cell, by + h);
  }
  for (let i = 0; i <= rows; i++) {
    g.moveTo(bx, by + i * cell);
    g.lineTo(bx + w, by + i * cell);
  }
  g.stroke();
}

/** 三位對手：who 0 小弟、1 阿伯、2 棋王；mood：calm think happy sad */
export function drawRival(g, who, x, y, s, mood, t) {
  g.save();
  g.translate(x, y + (mood === 'happy' ? -Math.abs(Math.sin(t * 9)) * 4 : 0));
  g.scale(s, s);
  g.lineCap = g.lineJoin = 'round';
  const skin = ['#ffd9b0', '#eebb8a', '#e2ad7c'][who];
  const dark = '#3a2415';
  const oval = (cx, cy, rx, ry, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, 7);
    g.fill();
  };
  // 身體
  g.fillStyle = ['#ffb52e', '#f7f7f2', '#3d6b8e'][who];
  g.beginPath();
  g.moveTo(-34, 46);
  g.quadraticCurveTo(-32, 20, -12, 17);
  g.lineTo(12, 17);
  g.quadraticCurveTo(32, 20, 34, 46);
  g.fill();
  if (who === 1) {
    // 吊嘎露出來的肩膀
    oval(-26, 33, 9, 14, skin);
    oval(26, 33, 9, 14, skin);
    g.fillStyle = skin;
    g.beginPath();
    g.moveTo(-9, 16);
    g.quadraticCurveTo(0, 32, 9, 16);
    g.fill();
  }
  if (who === 2) {
    g.strokeStyle = '#f2e6c8';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-9, 17);
    g.lineTo(0, 30);
    g.lineTo(9, 17);
    g.stroke();
  }
  g.fillStyle = skin;
  g.fillRect(-6, 8, 12, 12);
  // 頭
  oval(-20, -5, 5, 6, skin);
  oval(20, -5, 5, 6, skin);
  oval(0, -8, 20, 21, skin);
  if (who === 0) {
    g.fillStyle = '#2b1a10';
    g.beginPath();
    g.ellipse(0, -14, 21.5, 18, 0, Math.PI, 0);
    g.lineTo(21, -8);
    g.quadraticCurveTo(12, -13, 0, -12);
    g.quadraticCurveTo(-12, -13, -21, -8);
    g.fill();
    oval(-12, 1, 4, 2.6, 'rgba(255,110,90,.5)');
    oval(12, 1, 4, 2.6, 'rgba(255,110,90,.5)');
  } else if (who === 1) {
    oval(-7, -23, 6, 3, 'rgba(255,255,255,.5)'); // 光亮的頭頂
    g.fillStyle = '#b9b4ac';
    for (const k of [-1, 1]) {
      g.beginPath();
      g.ellipse(k * 19, -10, 4, 8, k * 0.2, 0, 7);
      g.fill();
    }
  } else {
    // 斗笠和白鬍子
    g.fillStyle = '#d9b36a';
    g.beginPath();
    g.moveTo(-36, -17);
    g.quadraticCurveTo(0, -56, 36, -17);
    g.quadraticCurveTo(0, -10, -36, -17);
    g.fill();
    g.strokeStyle = '#a97f38';
    g.lineWidth = 1.3;
    for (const k of [-22, -11, 0, 11, 22]) {
      g.beginPath();
      g.moveTo(k * 0.12, -36);
      g.lineTo(k, -15);
      g.stroke();
    }
    g.fillStyle = '#f6f4ee';
    g.beginPath();
    g.moveTo(-11, 5);
    g.quadraticCurveTo(0, 0, 11, 5);
    g.quadraticCurveTo(9, 22, 0, 30);
    g.quadraticCurveTo(-9, 22, -11, 5);
    g.fill();
  }
  // 眼睛和嘴巴
  const eyeY = -6;
  g.strokeStyle = dark;
  g.fillStyle = dark;
  g.lineWidth = 2;
  for (const k of [-1, 1]) {
    if (mood === 'happy') {
      g.beginPath();
      g.arc(k * 8, eyeY + 1, 3.4, Math.PI, 0);
      g.stroke();
    } else if (mood === 'sad') {
      g.beginPath();
      g.moveTo(k * 11, eyeY - 1);
      g.lineTo(k * 5.5, eyeY + 1.5);
      g.lineTo(k * 11, eyeY + 3);
      g.stroke();
    } else {
      const look = mood === 'think' ? 2 : 0;
      const blink = Math.sin(t * 0.9 + who) > 0.985 ? 0.2 : 1;
      oval(k * 8, eyeY + look, 2.3, 2.9 * blink, dark);
    }
  }
  if (who === 1) {
    g.strokeStyle = '#51463b';
    g.lineWidth = 1.7;
    for (const k of [-1, 1]) {
      g.beginPath();
      g.arc(k * 8, eyeY, 6.4, 0, 7);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(-1.6, eyeY);
    g.lineTo(1.6, eyeY);
    g.stroke();
  }
  if (who === 2) {
    g.strokeStyle = '#efece4';
    g.lineWidth = 3;
    for (const k of [-1, 1]) {
      g.beginPath();
      g.moveTo(k * 4, -12);
      g.lineTo(k * 13, -11);
      g.stroke();
    }
  }
  g.strokeStyle = who === 2 ? '#a4553c' : '#8c3b26';
  g.lineWidth = 2;
  g.beginPath();
  if (mood === 'happy') g.arc(0, 2, 5.5, 0.15, Math.PI - 0.15);
  else if (mood === 'sad') g.arc(0, 9, 4.5, Math.PI + 0.3, -0.3);
  else if (mood === 'think') {
    g.moveTo(-3, 6);
    g.lineTo(3, 5);
  } else g.arc(0, 2, 4.6, 0.4, Math.PI - 0.4);
  g.stroke();
  if (mood === 'think') {
    // 手撐著下巴
    oval(13, 14, 6, 5, skin);
    oval(8, 11, 2.6, 4, skin);
  }
  g.restore();
}
