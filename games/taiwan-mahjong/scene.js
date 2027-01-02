import { fade, oval, round, write } from './art.js';

/** 牌桌外面的山城老街夜景，還有木框綠絨布的牌桌 */

/** 大小固定的亂數，每次畫出來都一樣 */
function dice(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
const poly = (g, c, ...p) => {
  g.fillStyle = c;
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
};
function glow(g, x, y, r, rgb, a) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgba(${rgb},${a})`);
  f.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** 紅燈籠；x、y 是上緣 */
export function drawLantern(g, x, y, r, str = '') {
  glow(g, x, y + r, r * 3, '255,150,60', 0.34);
  round(g, x - r * 0.42, y - r * 0.08, r * 0.84, r * 0.26, r * 0.08, '#d99a2b');
  oval(g, x, y + r * 0.98, r * 1.08, r * 0.9, '#7d1210');
  oval(g, x, y + r * 0.96, r * 1.02, r * 0.84, fade(g, x - r, 0, x + r, 0, '#c21d18', '#ff6a3c', '#ffb066', '#f4502c', '#a81512'));
  g.strokeStyle = 'rgba(120,10,0,.38)';
  g.lineWidth = Math.max(0.6, r * 0.06);
  for (const k of [0.34, 0.72]) {
    g.beginPath();
    g.ellipse(x, y + r * 0.96, r * k, r * 0.84, 0, 0, 7);
    g.stroke();
  }
  round(g, x - r * 0.42, y + r * 1.72, r * 0.84, r * 0.24, r * 0.08, '#d99a2b');
  g.strokeStyle = '#ffc64a';
  g.lineWidth = Math.max(0.7, r * 0.09);
  for (const k of [-0.2, 0, 0.2]) {
    g.beginPath();
    g.moveTo(x + r * k, y + r * 1.95);
    g.lineTo(x + r * k * 1.3, y + r * 2.6);
    g.stroke();
  }
  if (str) write(g, str, x, y + r * 1.28, r * 0.92, '#fff0b8');
}

/** 一間店面。(x, y) 是左下角，k 是往街道那一側 */
function house(g, x, y, w, h, o, rnd) {
  const { wall, wall2, roof, sign, name, lit = '#ffd27a', brick } = o;
  g.fillStyle = fade(g, x, y - h, x + w, y, wall, wall2);
  g.fillRect(x, y - h, w, h);
  if (brick) {
    g.fillStyle = 'rgba(255,220,190,.16)';
    for (let i = 0; i * 5 < h; i++) {
      g.fillRect(x, y - h + i * 5, w, 0.8);
      for (let j = i % 2 ? 0 : 6; j < w; j += 12) g.fillRect(x + j, y - h + i * 5, 0.8, 5);
    }
  }
  const shop = Math.min(h * 0.42, w * 0.78);
  const floors = Math.max(1, Math.round((h - shop) / (w * 0.72)));
  const fh = (h - shop) / floors;
  // 樓上的窗
  for (let f = 0; f < floors; f++) {
    const fy = y - shop - (f + 1) * fh;
    for (const q of [0.1, 0.56]) {
      const wx = x + w * q;
      const ww = w * 0.34;
      const wh = fh * 0.58;
      const wy = fy + fh * 0.2;
      const on = rnd() > 0.18;
      g.fillStyle = 'rgba(40,12,10,.75)';
      g.beginPath();
      g.roundRect(wx - 2, wy - 2, ww + 4, wh + 4, brick ? [ww / 2, ww / 2, 1, 1] : 2);
      g.fill();
      g.fillStyle = on ? fade(g, 0, wy, 0, wy + wh, '#fff1b8', lit) : '#39406e';
      g.beginPath();
      g.roundRect(wx, wy, ww, wh, brick ? [ww / 2, ww / 2, 1, 1] : 1);
      g.fill();
      g.fillStyle = 'rgba(70,24,14,.8)';
      g.fillRect(wx + ww / 2 - 0.8, wy, 1.6, wh);
      g.fillRect(wx, wy + wh * 0.42, ww, 1.6);
      if (on) glow(g, wx + ww / 2, wy + wh / 2, ww * 1.1, '255,205,110', 0.24);
    }
    // 欄杆和盆栽
    const ry = fy + fh * 0.86;
    g.fillStyle = 'rgba(50,16,14,.85)';
    g.fillRect(x + 2, ry, w - 4, 1.8);
    for (let j = 4; j < w - 3; j += 5) g.fillRect(x + j, ry, 1.2, fh * 0.14);
    for (let j = 0; j < 4; j++) {
      const px = x + w * (0.14 + j * 0.24);
      oval(g, px, ry - 1, w * 0.08, w * 0.05, '#2f7a46');
      oval(g, px - 2, ry - 3, 1.8, 1.8, ['#ff7f9c', '#ffd84a', '#ff9d5c', '#ffffff'][j]);
    }
  }
  // 屋頂
  poly(g, roof[1], x - 5, y - h, x + w + 5, y - h, x + w - 3, y - h - w * 0.2, x + 3, y - h - w * 0.2);
  g.strokeStyle = roof[0];
  g.lineWidth = 1.6;
  for (let j = 0; j <= 8; j++) {
    g.beginPath();
    g.moveTo(x - 4 + ((w + 8) * j) / 8, y - h);
    g.lineTo(x + 3 + ((w - 6) * j) / 8, y - h - w * 0.2);
    g.stroke();
  }
  round(g, x - 6, y - h - 1.5, w + 12, 4, 2, roof[0]);
  round(g, x + 1, y - h - w * 0.2 - 2, w - 2, 3.4, 1.7, roof[0]);
  // 店面
  g.fillStyle = fade(g, 0, y - shop, 0, y, '#fff0b0', '#f09a3e');
  g.fillRect(x + 4, y - shop * 0.8, w - 8, shop * 0.8);
  glow(g, x + w / 2, y - shop * 0.4, w * 0.7, '255,190,90', 0.4);
  g.fillStyle = 'rgba(90,34,14,.72)';
  for (const q of [0, 0.32, 0.64, 0.97]) g.fillRect(x + 4 + (w - 10) * q, y - shop * 0.8, 2.4, shop * 0.8);
  g.fillRect(x + 4, y - shop * 0.24, w - 8, shop * 0.24);
  for (let j = 0; j < 5; j++) oval(g, x + w * (0.16 + j * 0.17), y - shop * 0.25, w * 0.055, w * 0.045, ['#e5533d', '#f7c843', '#6cbf5a', '#f08a3c', '#e5533d'][j]);
  // 遮陽棚
  const n = 7;
  for (let j = 0; j < n; j++) {
    const a = x - 3 + ((w + 6) * j) / n;
    const b = (w + 6) / n;
    g.fillStyle = j % 2 ? '#fff4de' : sign;
    g.beginPath();
    g.moveTo(a + b * 0.12, y - shop);
    g.lineTo(a + b * 0.92, y - shop);
    g.lineTo(a + b, y - shop * 0.76);
    g.arc(a + b / 2, y - shop * 0.76, b / 2, 0, Math.PI);
    g.closePath();
    g.fill();
  }
  // 招牌
  if (name) {
    const sw = w * 0.2;
    const sh = sw * (name.length * 1.06 + 0.5);
    const sx = o.left ? x - sw * 0.5 : x + w - sw * 0.5;
    const sy = y - h + fh * 0.16;
    round(g, sx - 2, sy - 2, sw + 4, sh + 4, 3, '#4c1a10');
    round(g, sx, sy, sw, sh, 2, fade(g, sx, sy, sx, sy + sh, sign, '#7c1614'));
    [...name].forEach((c, j) => write(g, c, sx + sw / 2, sy + sw * (1.06 * j + 1.02), sw * 0.86, '#fff3cc'));
    glow(g, sx + sw / 2, sy + sh / 2, sh * 0.8, '255,170,90', 0.22);
  }
}

/** 山城老街：夕陽剛下山的天空、遠山、燈籠和石板路 */
export function drawStreet(g, W, H) {
  const rnd = dice(41);
  const wide = W > H;
  const c = W / 2;
  const yg = wide ? 214 : H * 0.36;
  g.fillStyle = fade(g, 0, 0, 0, yg, '#1d1f58', '#4a2f86', '#a8477f', '#ff9a62');
  g.fillRect(0, 0, W, yg + 2);
  for (let i = 0; i < 70; i++) oval(g, rnd() * W, rnd() * yg * 0.55, 0.5 + rnd() * 0.8, 0.5 + rnd() * 0.8, `rgba(255,250,225,${0.35 + rnd() * 0.6})`);
  const mx = c + W * (wide ? 0.12 : -0.2);
  glow(g, mx, yg * 0.26, 70, '255,240,190', 0.5);
  oval(g, mx, yg * 0.26, wide ? 17 : 13, wide ? 17 : 13, '#fff6d6');
  oval(g, mx - 4, yg * 0.25, 3, 2.4, 'rgba(220,190,130,.35)');
  // 遠山，山坡上有人家
  for (const [base, amp, col, k] of [[0.7, 30, '#6d3f86', 0.9], [0.82, 24, '#4c2d70', 1.7], [0.93, 15, '#37205a', 2.6]]) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, yg + 2);
    for (let x = 0; x <= W; x += 6) g.lineTo(x, yg * base - Math.abs(Math.sin(x * 0.011 * k + k * 2)) * amp - Math.sin(x * 0.037 + k) * 4);
    g.lineTo(W, yg + 2);
    g.fill();
  }
  for (let i = 0; i < 60; i++) {
    const x = rnd() * W;
    const y = yg * (0.8 + rnd() * 0.18);
    round(g, x, y, 2.4, 2, 0.4, rnd() > 0.3 ? '#ffd88a' : '#ff9a5c');
  }
  // 石板路
  g.fillStyle = fade(g, 0, yg, 0, H, '#8d5a62', '#5d3a52', '#33213d');
  g.fillRect(0, yg, W, H - yg);
  g.strokeStyle = 'rgba(30,12,34,.42)';
  g.lineWidth = 1.3;
  for (let i = -14; i <= 14; i++) {
    g.beginPath();
    g.moveTo(c + i * W * 0.032, yg);
    g.lineTo(c + i * W * 0.21, H);
    g.stroke();
  }
  for (let i = 0, y = yg; y < H; i++, y += 5 + i * 2.6) {
    g.fillStyle = i % 2 ? 'rgba(255,190,140,.07)' : 'rgba(20,8,30,.1)';
    g.fillRect(0, y, W, 5 + i * 2.6);
    g.fillStyle = 'rgba(30,12,34,.42)';
    g.fillRect(0, y, W, 1.3);
  }
  glow(g, c, yg + 10, W * 0.4, '255,170,100', 0.4);
  // 兩排老屋，越靠中間越遠
  const kinds = [
    { wall: '#b5533c', wall2: '#7c2f2a', roof: ['#3d6b5a', '#274a42'], sign: '#d6372c', name: '茶樓', brick: true },
    { wall: '#e0b27a', wall2: '#a06a45', roof: ['#7d3b2c', '#552319'], sign: '#2f7fa8', name: '豆花' },
    { wall: '#8d4a4a', wall2: '#5c2b38', roof: ['#3d6b5a', '#274a42'], sign: '#e08a1e', name: '芋圓', brick: true },
    { wall: '#c98a72', wall2: '#874a4c', roof: ['#5a4a7a', '#3b2f58'], sign: '#2f9a72', name: '麵' }
  ];
  const s = wide ? 1 : 0.6;
  for (const side of [-1, 1]) {
    for (const [d, w, h, drop, k] of [[3, 54, 84, 2, 3], [2, 74, 122, 12, 2], [1, 96, 168, 28, 1], [0, 122, 224, 52, 0]]) {
      const reach = [0, 104, 190, 256][d] * s;
      const edge = Math.max(0, c - (wide ? 480 : 190));
      const x0 = side < 0 ? edge + reach - 12 : W - edge - reach - w * s + 12;
      house(g, x0, yg + drop * s, w * s, h * s * (wide ? 0.98 : 1.1), { ...kinds[(k + (side > 0 ? 1 : 0)) % 4], left: side > 0 }, rnd);
      if (d === 0 && edge) for (let x = side < 0 ? x0 - 122 : x0 + 122; side < 0 ? x > -130 : x < W; x += side * 122) house(g, x, yg + drop, w, h * 0.96, { ...kinds[(x > c ? 3 : 2) % 4], name: '', left: side > 0 }, rnd);
      if (d < 3) drawLantern(g, side < 0 ? x0 + w * s * 0.5 : x0 + w * s * 0.5, yg + drop * s - h * s * 0.42, (11 - d * 2.4) * s);
    }
  }
  // 橫過街道的燈籠串
  for (const [y0, sag, n, r] of wide ? [[-6, 34, 13, 11]] : [[-4, 26, 7, 9]]) {
    const at = (t) => [W * t, y0 + Math.sin(t * Math.PI) * sag];
    g.strokeStyle = '#2a1430';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let t = 0; t <= 1.001; t += 0.05) g.lineTo(...at(t));
    g.stroke();
    for (let i = 0; i < n; i++) {
      const [x, y] = at((i + 0.5) / n);
      drawLantern(g, x, y, r, '福春財喜'[i % 4]);
    }
  }
}

/** 飄上天的天燈 */
export function drawSkyLantern(g, x, y, r) {
  g.save();
  g.translate(x, y);
  glow(g, 0, 0, r * 2.2, '255,170,70', 0.5);
  g.fillStyle = fade(g, 0, -r, 0, r, '#e8702a', '#ffb04a');
  g.beginPath();
  g.moveTo(-r * 0.62, r);
  g.quadraticCurveTo(-r * 1.1, -r * 0.5, -r * 0.5, -r);
  g.quadraticCurveTo(0, -r * 1.3, r * 0.5, -r);
  g.quadraticCurveTo(r * 1.1, -r * 0.5, r * 0.62, r);
  g.fill();
  g.fillStyle = '#ffe48a';
  g.beginPath();
  g.ellipse(0, r * 0.5, r * 0.44, r * 0.5, 0, 0, 7);
  g.fill();
  g.restore();
}

/**
 * 牌桌。q：{ y 桌面上緣, back 上緣半寬, slope 每往下一點就寬多少, rail 木框粗細, foot 下緣木框 }
 * 木框以外是透明的，才看得到後面的牌友和老街。
 */
export function drawTable(g, W, H, q) {
  const c = W / 2;
  const half = (y) => q.back + (y - q.y) * q.slope;
  const quad = (pad, top, bottom) => {
    g.beginPath();
    g.moveTo(c - half(top) - pad, top);
    g.lineTo(c + half(top) + pad, top);
    g.lineTo(c + half(bottom) + pad, bottom);
    g.lineTo(c - half(bottom) - pad, bottom);
    g.closePath();
  };
  const r = q.rail;
  // 桌子落在地上的影子
  g.save();
  g.shadowColor = 'rgba(10,0,20,.7)';
  g.shadowBlur = 50;
  g.fillStyle = '#3a1a0c';
  quad(r, q.y - r, H + 30);
  g.fill();
  g.restore();
  // 木框
  quad(r, q.y - r, H + 30);
  g.fillStyle = fade(g, 0, q.y - r, 0, H, '#b56a33', '#8d4a22', '#6b3315');
  g.fill();
  g.save();
  g.clip();
  const rnd = dice(7);
  for (let i = 0; i < 240; i++) {
    const y = q.y - r + rnd() * (H - q.y + r);
    const k = rnd() > 0.5 ? 1 : -1;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(50,18,4,.26)' : 'rgba(255,205,140,.13)';
    g.lineWidth = 0.6 + rnd();
    g.beginPath();
    const x = c + k * (half(y) + rnd() * r);
    g.moveTo(x, y);
    g.lineTo(x + k * 46 * q.slope, y + 46);
    g.stroke();
    if (i < 90) {
      const a = c - half(q.y) + rnd() * half(q.y) * 2;
      const b = q.y - rnd() * r;
      g.beginPath();
      g.moveTo(a, b);
      g.lineTo(a + 60, b);
      g.stroke();
    }
  }
  g.restore();
  quad(r - 0.8, q.y - r + 0.8, H + 30);
  g.strokeStyle = 'rgba(255,214,150,.75)';
  g.lineWidth = 1.6;
  g.stroke();
  quad(2.6, q.y - 2.6, H + 30);
  g.fillStyle = '#2c1206';
  g.fill();
  quad(2.6, q.y - 2.6, H + 30);
  g.strokeStyle = '#e8b04c';
  g.lineWidth = 1.5;
  g.stroke();
  // 絨布
  quad(0, q.y, H + 30);
  g.save();
  g.clip();
  const mid = q.y + (H - q.y) * 0.36;
  const f = g.createRadialGradient(c, mid, 20, c, mid, Math.max(W * 0.56, H * 0.6));
  f.addColorStop(0, '#2fa583');
  f.addColorStop(0.55, '#15795f');
  f.addColorStop(1, '#0a473d');
  g.fillStyle = f;
  g.fillRect(0, q.y, W, H);
  for (let i = 0; i < (W * H) / 60; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,25,20,.06)';
    g.fillRect(rnd() * W, q.y + rnd() * (H - q.y), 2.2, 1);
  }
  // 木框壓在絨布上的影子
  g.fillStyle = fade(g, 0, q.y, 0, q.y + 24, 'rgba(0,20,16,.55)', 'rgba(0,20,16,0)');
  g.fillRect(0, q.y, W, 24);
  for (const k of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = `rgba(0,20,16,${0.075 - i * 0.007})`;
      g.lineWidth = 4 + i * 4;
      g.beginPath();
      g.moveTo(c + k * half(q.y), q.y);
      g.lineTo(c + k * half(H), H);
      g.stroke();
    }
  }
  // 金線和四角的雲紋
  const inset = (pad, top, bottom) => {
    g.beginPath();
    g.moveTo(c - half(top) + pad, top);
    g.lineTo(c + half(top) - pad, top);
    g.lineTo(c + half(bottom) - pad, bottom);
    g.lineTo(c - half(bottom) + pad, bottom);
    g.closePath();
    g.stroke();
  };
  g.strokeStyle = 'rgba(255,220,140,.3)';
  g.lineWidth = 1.6;
  inset(7, q.y + 6, H - q.foot - 6);
  g.lineWidth = 0.8;
  inset(11, q.y + 9.5, H - q.foot - 9.5);
  // 正中央的團花
  const m = q.info;
  const R = m.w * 0.62;
  g.save();
  g.translate(m.x + m.w / 2, m.y + m.h / 2);
  g.scale(1, 0.62);
  g.strokeStyle = 'rgba(255,224,150,.2)';
  g.lineWidth = 2;
  for (const k of [1, 1.07, 1.42]) {
    g.beginPath();
    g.arc(0, 0, R * k, 0, 7);
    g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i * Math.PI) / 8);
    g.translate(R * 1.24, 0);
    g.beginPath();
    g.arc(0, 0, R * 0.13, 0, 7);
    g.moveTo(R * 0.06, 0);
    g.arc(0, 0, R * 0.06, 0, 7);
    g.stroke();
    g.restore();
  }
  g.restore();
  g.restore();
  // 銅角
  for (const k of [-1, 1]) {
    const x = c + k * (half(q.y) + r * 0.4);
    poly(g, '#8a5510', x - k * r * 2.2, q.y - r, x + k * r * 0.62, q.y - r, x + k * (r * 0.62 + 24 * q.slope), q.y + 18, x - k * r * 0.4 + k * 18 * q.slope, q.y + 18, x - k * r * 0.5, q.y - 1, x - k * r * 2.2, q.y - 1);
    poly(g, '#f0bd52', x - k * r * 2, q.y - r + 1.4, x + k * r * 0.5, q.y - r + 1.4, x + k * (r * 0.5 + 22 * q.slope), q.y + 16, x - k * r * 0.26 + k * 16 * q.slope, q.y + 16, x - k * r * 0.34, q.y - 2.4, x - k * r * 2, q.y - 2.4);
    oval(g, x, q.y - r * 0.5, 2, 2, '#8a5510');
  }
  // 靠自己這邊的木框
  if (q.foot) {
    const y = H - q.foot;
    g.fillStyle = 'rgba(0,20,16,.3)';
    g.fillRect(0, y - 4, W, 4);
    g.fillStyle = fade(g, 0, y, 0, H, '#c47a3e', '#7a3f1a');
    g.fillRect(0, y, W, q.foot);
    g.fillStyle = '#e8b04c';
    g.fillRect(0, y, W, 1.3);
  }
}
