import * as THREE from '../../../vendor/three.module.min.js';
import { makeRng } from '../../taipei-commute/map/geom.js';

/** 全部貼圖都以 Canvas 2D 現場繪製，不使用外部圖片。真實店家的招牌在 signs.js */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';

/** 畫好就要交給 WebGL 的畫布留在主記憶體，上傳時才不必從顯示卡讀回來 */
export const SOFT = { willReadFrequently: true };

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d', SOFT), w, h);
  return c;
}

function texture(c, { repeat = true, color = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

const speckle = (g, w, h, rng, n, alpha) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rng() < 0.5 ? '0,0,0' : '255,255,255'},${rng() * alpha})`;
    g.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
  }
};

// ==================== 建物外牆：一張 4×4 個開間 ====================
export const BAY = 3.2;
export const BAYS = 4;
export const FACADES = 7;
const CELL = 256;

/** 回傳各種外牆的 { map, glow }；glow 是夜間亮燈的窗戶 */
export function facades() {
  const styles = [
    { wall: '#d9cbb4', line: 'rgba(120,96,70,.35)', tile: [16, 6], window: 'grille' },
    { wall: '#b9b6ae', line: 'rgba(80,80,80,.12)', tile: [64, 64], window: 'grille' },
    { wall: '#5f7f95', line: 'rgba(20,30,40,.4)', tile: null, window: 'curtain' },
    { wall: '#cfc8bb', line: 'rgba(90,84,72,.35)', tile: [64, 42], window: 'office' },
    { wall: '#e6e6e0', line: 'rgba(110,120,130,.3)', tile: [12, 12], window: 'balcony' },
    { wall: '#e9e6df', line: 'rgba(90,90,90,.14)', tile: [64, 32], window: 'ribbon' },
    { wall: '#eef3f2', line: 'rgba(30,60,60,.2)', tile: null, window: 'glass' }
  ];
  return styles.map((s, k) => {
    const rng = makeRng(90 + k);
    const size = CELL * BAYS;
    const glow = canvas(size, size, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, size, size);
    });
    const gg = glow.getContext('2d', SOFT);
    const map = canvas(size, size, (g) => {
      g.fillStyle = s.wall;
      g.fillRect(0, 0, size, size);
      if (s.tile) {
        g.fillStyle = s.line;
        for (let x = 0; x < size; x += s.tile[0]) g.fillRect(x, 0, 1, size);
        for (let y = 0; y < size; y += s.tile[1]) g.fillRect(0, y, size, 1);
      }
      // 雨水痕
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(50,46,40,${0.03 + rng() * 0.07})`;
        g.fillRect(rng() * size, rng() * size, 3 + rng() * 14, 60 + rng() * 260);
      }
      for (let i = 0; i < BAYS; i++) for (let j = 0; j < BAYS; j++) bay(g, gg, i * CELL, j * CELL, s.window, rng);
      speckle(g, size, size, rng, 5000, 0.06);
    });
    return { map: texture(map), glow: texture(glow) };
  });
}

function bay(g, gg, x, y, kind, rng) {
  const lit = rng() < (kind === 'curtain' || kind === 'office' ? 0.5 : 0.42);
  const warm = ['#ffdf9e', '#fff1cf', '#e9f3ff', '#ffc873'][Math.floor(rng() * 4)];
  const pane = (px, py, w, h) => {
    const grad = g.createLinearGradient(px, py, px + w * 0.4, py + h);
    grad.addColorStop(0, '#8fa9b8');
    grad.addColorStop(0.5, '#3e5260');
    grad.addColorStop(1, '#26343e');
    g.fillStyle = grad;
    g.fillRect(px, py, w, h);
    if (rng() < 0.5) { // 窗簾
      g.fillStyle = ['rgba(226,216,196,.75)', 'rgba(150,170,180,.6)', 'rgba(190,150,120,.55)'][Math.floor(rng() * 3)];
      g.fillRect(px, py, w * (0.25 + rng() * 0.5), h);
    }
    if (lit) {
      gg.fillStyle = warm;
      gg.globalAlpha = 0.55 + rng() * 0.45;
      gg.fillRect(px, py, w, h);
      gg.globalAlpha = 1;
    }
  };
  if (kind === 'curtain') {
    for (let i = 0; i < 2; i++) pane(x + 4 + i * 128, y + 4, 120, 176);
    g.fillStyle = '#48606f';
    g.fillRect(x + 4, y + 184, 248, 68);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(x, y, 256, 3);
    g.fillRect(x + 126, y, 4, 256);
    return;
  }
  if (kind === 'ribbon') { // 連續的水平窗帶
    pane(x, y + 58, 256, 112);
    g.fillStyle = '#30383d';
    for (let i = 0; i < 4; i++) g.fillRect(x + i * 64, y + 58, 5, 112);
    g.fillRect(x, y + 54, 256, 5);
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(x, y + 170, 256, 7);
    if (rng() < 0.3) {
      g.fillStyle = '#d3d6d4';
      g.fillRect(x + 20 + rng() * 150, y + 150, 50, 36);
    }
    return;
  }
  if (kind === 'glass') { // 淺色玻璃帷幕，顏色由外牆色決定
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const v = 206 + Math.floor(rng() * 24);
      const grad = g.createLinearGradient(x, y + j * 128, x + 60, y + j * 128 + 128);
      grad.addColorStop(0, `rgb(${v + 20},${v + 26},${v + 26})`);
      grad.addColorStop(1, `rgb(${v - 18},${v - 10},${v - 8})`);
      g.fillStyle = grad;
      g.fillRect(x + i * 128 + 3, y + j * 128 + 3, 122, 122);
      if (lit && j === 0) {
        gg.fillStyle = warm;
        gg.globalAlpha = 0.3;
        gg.fillRect(x + i * 128 + 3, y + 3, 122, 122);
        gg.globalAlpha = 1;
      }
    }
    return;
  }
  if (kind === 'office') {
    pane(x + 22, y + 44, 212, 140);
    g.fillStyle = '#7d7a72';
    g.fillRect(x + 125, y + 44, 6, 140);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(x + 22, y + 36, 212, 8);
    return;
  }
  if (kind === 'balcony') {
    g.fillStyle = 'rgba(30,34,40,.55)';
    g.fillRect(x + 16, y + 34, 224, 160);
    pane(x + 30, y + 44, 92, 150);
    pane(x + 130, y + 44, 92, 150);
    g.fillStyle = '#c9ccc9';
    g.fillRect(x + 8, y + 176, 240, 62);
    g.fillStyle = 'rgba(0,0,0,.14)';
    for (let i = 0; i < 12; i++) g.fillRect(x + 14 + i * 20, y + 184, 8, 46);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(x + 8, y + 238, 240, 6);
    if (rng() < 0.5) { // 曬衣服
      for (let i = 0; i < 5; i++) {
        g.fillStyle = ['#e8e8e8', '#c24b4b', '#3b6aa5', '#e2c04a', '#73a27c'][Math.floor(rng() * 5)];
        g.fillRect(x + 34 + i * 38, y + 60, 24, 38 + rng() * 26);
      }
    }
    return;
  }
  // 老公寓：鋁窗加鐵窗
  pane(x + 36, y + 56, 184, 128);
  g.strokeStyle = '#b9bec2';
  g.lineWidth = 6;
  g.strokeRect(x + 36, y + 56, 184, 128);
  g.fillStyle = '#b9bec2';
  g.fillRect(x + 125, y + 56, 6, 128);
  if (rng() < 0.7) {
    const c = ['#e9e9e4', '#7a6a58', '#4f7a66'][Math.floor(rng() * 3)];
    g.fillStyle = c;
    for (let i = 0; i <= 11; i++) g.fillRect(x + 24 + i * 19, y + 44, 3, 156);
    for (let i = 0; i <= 4; i++) g.fillRect(x + 24, y + 44 + i * 38, 211, 3);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(x + 22, y + 200, 214, 8);
    if (rng() < 0.6) { // 窗台盆栽
      for (let i = 0; i < 6; i++) {
        g.fillStyle = ['#3f7a3a', '#57964a', '#2f5f33'][i % 3];
        g.beginPath();
        g.arc(x + 40 + rng() * 170, y + 190, 8 + rng() * 10, 0, 7);
        g.fill();
      }
    }
  }
  if (rng() < 0.4) { // 冷氣室外機
    g.fillStyle = '#d8dbd9';
    g.fillRect(x + 150, y + 208, 62, 40);
    g.fillStyle = '#6b7175';
    g.beginPath();
    g.arc(x + 176, y + 228, 15, 0, 7);
    g.fill();
  }
}

// ==================== 招牌與店面 ====================
// 沒有真實店家資料時的通用店面；第五欄是店內樣式
const SHOPS = [
  ['早餐・咖啡', '#8a4b22', '#fff1d6', '輕食・飲品', 'eat'], ['便利商店', '#0c8a4d', '#ffffff', '24H', 'shelf'], ['小吃店', '#b3201b', '#ffe27a', '麵・飯・湯', 'eat'], ['藥局', '#1a66c9', '#ffffff', '健保處方箋', 'shelf'],
  ['手搖飲', '#f3a712', '#3a2208', '紅茶・奶茶', 'eat'], ['五金行', '#f5f1e4', '#b3201b', '水電・油漆', 'shut'], ['眼鏡行', '#12355b', '#9fe3ff', '配鏡・驗光', 'shelf'], ['雜貨行', '#ff8a1f', '#ffffff', '日用品', 'shelf'],
  ['髮廊', '#7a2d8a', '#ffd6f2', '剪・燙・染', 'office'], ['辦事處', '#e9ecef', '#22405f', '', 'office'], ['服飾店', '#22262e', '#ffffff', '男女裝', 'wear'], ['麵包店', '#8a4b22', '#fff1d6', '每日現烤', 'shelf'],
  ['文具・通訊', '#e2185d', '#ffffff', '維修・影印', 'shelf'], ['診所', '#2aa6a6', '#ffffff', '', 'office'], ['娃娃機', '#4327b0', '#8ffff2', '選物販賣機', 'shelf'], ['自助洗衣', '#2f7bff', '#ffffff', '24H', 'wash']
];
const TALL = ['當舖', '牙醫診所', '補習班', 'KTV', '卡拉OK', '按摩養生', '火鍋吃到飽', '網咖', '攝影沖印', '律師事務所', '英文家教', '旅社', '滷肉飯', '鎖印', '撞球', '中醫診所'];
const TALL_COLORS = [['#d8201f', '#fff3a6'], ['#ffffff', '#1a5fc4'], ['#f7d417', '#c4161c'], ['#16233f', '#ff5fb0'], ['#0c7a43', '#ffffff'], ['#f36f21', '#ffffff'], ['#1a5fc4', '#ffffff'], ['#f4f0e0', '#1b1b1b']];
export const SHOP_COUNT = SHOPS.length;
export const TALL_COUNT = TALL.length;
const ATLAS = 2048;

const rect = (x, y, w, h) => [x / ATLAS, 1 - (y + h) / ATLAS, (x + w) / ATLAS, 1 - y / ATLAS];
/** 貼圖座標 [u0, v0, u1, v1] */
export const shopUV = (i) => rect((i % 4) * 512 + 1, Math.floor(i / 4) * 256 + 1, 510, 254);
export const signUV = (i) => rect((i % 4) * 512 + 1, 1024 + Math.floor(i / 4) * 96 + 1, 510, 94);
export const tallUV = (i) => rect(i * 128 + 1, 1409, 126, 510);

export function signAtlas() {
  const rng = makeRng(7);
  const glow = canvas(ATLAS, ATLAS, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, ATLAS, ATLAS);
  });
  const gg = glow.getContext('2d', SOFT);
  const map = canvas(ATLAS, ATLAS, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    SHOPS.forEach(([name, bg, fg, sub, look], i) => {
      storefront(g, (i % 4) * 512, Math.floor(i / 4) * 256, look, bg, fg, rng);
      const x = (i % 4) * 512;
      const y = 1024 + Math.floor(i / 4) * 96;
      g.fillStyle = bg;
      g.fillRect(x, y, 512, 96);
      g.fillStyle = 'rgba(0,0,0,.18)';
      g.fillRect(x, y + 88, 512, 8);
      g.fillStyle = fg;
      g.font = `900 58px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(name, x + 22, y + 48, 300);
      g.textAlign = 'right';
      g.font = `700 24px ${FONT}`;
      g.fillText(sub, x + 494, y + 52, 178);
      g.textAlign = 'center';
    });
    TALL.forEach((name, i) => {
      const [bg, fg] = TALL_COLORS[(i * 3) % TALL_COLORS.length];
      const x = i * 128;
      g.fillStyle = bg;
      g.fillRect(x, 1408, 128, 512);
      g.strokeStyle = fg;
      g.lineWidth = 6;
      g.strokeRect(x + 9, 1417, 110, 494);
      g.fillStyle = fg;
      const n = [...(name === 'KTV' ? 'KTV' : name.replace('OK', ''))];
      const step = Math.min(116, 470 / n.length);
      g.font = `900 ${Math.min(88, step * 0.94)}px ${FONT}`;
      n.forEach((ch, j) => g.fillText(ch, x + 64, 1664 + (j - (n.length - 1) / 2) * step, 100));
    });
  });
  // 招牌夜間自發光，店面只有室內透光
  gg.drawImage(map, 0, 1024, ATLAS, 1024, 0, 1024, ATLAS, 1024);
  gg.globalAlpha = 0.8;
  gg.drawImage(map, 0, 0, ATLAS, 1024, 0, 0, ATLAS, 1024);
  return { map: texture(map, { repeat: false }), glow: texture(glow, { repeat: false }) };
}

function storefront(g, x, y, look, bg, fg, rng) {
  g.save();
  g.beginPath();
  g.rect(x, y, 512, 256);
  g.clip();
  if (look === 'shut') { // 鐵捲門半開
    g.fillStyle = '#a7acb0';
    g.fillRect(x, y, 512, 256);
    g.fillStyle = 'rgba(0,0,0,.16)';
    for (let k = 0; k < 256; k += 12) g.fillRect(x, y + k, 512, 4);
    g.fillStyle = '#14161a';
    g.fillRect(x + 24, y + 96, 290, 160);
    for (let k = 0; k < 14; k++) {
      g.fillStyle = ['#6e5a3c', '#8d2f22', '#3c5b7a', '#c0a040'][k % 4];
      g.fillRect(x + 34 + (k % 7) * 40, y + 120 + Math.floor(k / 7) * 60, 30, 44);
    }
  } else {
    const grad = g.createLinearGradient(x, y, x, y + 256);
    grad.addColorStop(0, '#fff6dc');
    grad.addColorStop(1, '#a98f68');
    g.fillStyle = grad;
    g.fillRect(x, y, 512, 256);
    if (look !== 'shelf') interior(g, x, y, look, bg, rng);
    // 貨架與商品
    for (let r = 0; look === 'shelf' && r < 4; r++) {
      g.fillStyle = 'rgba(60,44,30,.6)';
      g.fillRect(x + 14, y + 92 + r * 40, 484, 5);
      for (let k = 0; k < 26; k++) {
        g.fillStyle = `hsl(${Math.floor(rng() * 360)},${40 + rng() * 40}%,${40 + rng() * 25}%)`;
        const h = 14 + rng() * 18;
        g.fillRect(x + 18 + k * 18.4, y + 92 + r * 40 - h, 13, h);
      }
    }
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (let k = 0; k < 4; k++) g.fillRect(x + 40 + k * 118, y + 12, 76, 7);
    // 門與窗框
    g.fillStyle = bg;
    g.fillRect(x, y, 512, 34);
    g.fillStyle = fg;
    g.font = `800 20px ${FONT}`;
    g.fillText('歡迎光臨　營業中', x + 256, y + 18);
    g.fillStyle = '#50565c';
    for (const k of [0, 168, 336, 504]) g.fillRect(x + k, y + 34, 8, 222);
    g.fillStyle = 'rgba(190,225,240,.2)';
    g.fillRect(x + 176, y + 34, 160, 222);
    g.fillStyle = '#d8dde0';
    g.fillRect(x + 250, y + 140, 5, 46);
  }
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fillRect(x, y + 246, 512, 10);
  g.restore();
}

/** 店內樣式：eat 桌椅與菜單、office 櫃台與沙發、wear 吊衣架、wash 洗衣機 */
function interior(g, x, y, look, bg, rng) {
  const box = (c, a, b, w, h) => {
    g.fillStyle = c;
    g.fillRect(x + a, y + b, w, h);
  };
  if (look === 'eat') {
    for (let k = 0; k < 6; k++) { // 牆上菜單
      box('#fffdf2', 22 + k * 80, 44, 66, 46);
      for (let j = 0; j < 4; j++) box(j ? '#5a4636' : '#b3201b', 28 + k * 80, 50 + j * 10, 30 + rng() * 22, 4);
    }
    box('#7a5230', 0, 116, 150, 130); // 料理台
    box('#c9cdd0', 0, 108, 158, 10);
    box('#3a3d42', 20, 86, 50, 24);
    box('#d9dcde', 84, 94, 40, 16);
    for (const a of [190, 300, 410]) {
      box('#8a5a34', a, 178, 84, 9);
      box('#5a3a22', a + 38, 187, 8, 56);
      box('#c4392e', a - 16, 204, 24, 8);
      box('#c4392e', a + 76, 204, 24, 8);
      box('#f4f4ee', a + 26, 168, 14, 10);
      box('#b3201b', a + 50, 160, 8, 18);
    }
  } else if (look === 'office') {
    box('#e6eaec', 0, 34, 512, 212);
    box('#cfd6da', 0, 200, 512, 46);
    box(bg, 40, 58, 180, 40);
    box('#7d6a55', 30, 150, 220, 70);
    box('#efe9dd', 24, 142, 232, 10);
    for (const a of [60, 130, 196]) box('#22262e', a, 118, 34, 24);
    box('#5a6f86', 320, 176, 150, 34);
    box('#4a5d72', 320, 150, 150, 28);
    box('#4a7233', 482, 130, 18, 60);
  } else if (look === 'wear') {
    box('#f1ece4', 0, 34, 512, 212);
    for (const a of [14, 180, 350]) {
      box('#8d9297', a, 78, 144, 4);
      for (let k = 0; k < 9; k++) box(`hsl(${Math.floor(rng() * 360)},${15 + rng() * 40}%,${25 + rng() * 50}%)`, a + 4 + k * 15.5, 82, 13, 62 + rng() * 26);
    }
  } else if (look === 'wash') {
    box('#eef3f6', 0, 34, 512, 212);
    for (let r = 0; r < 2; r++) {
      for (let k = 0; k < 6; k++) {
        box('#d3dadf', 14 + k * 82, 62 + r * 92, 74, 86);
        g.fillStyle = '#2c3a48';
        g.beginPath();
        g.arc(x + 51 + k * 82, y + 110 + r * 92, 26, 0, 7);
        g.fill();
      }
    }
  }
}

// ==================== 地面 ====================
export function asphalt() {
  const rng = makeRng(3);
  return texture(canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#6a6c70';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, rng, 16000, 0.16);
    for (let i = 0; i < 5; i++) { // 補丁
      g.fillStyle = `rgba(30,32,36,${0.08 + rng() * 0.12})`;
      g.fillRect(rng() * w, rng() * h, 40 + rng() * 120, 30 + rng() * 90);
    }
    g.strokeStyle = 'rgba(20,20,22,.35)';
    for (let i = 0; i < 7; i++) {
      let x = rng() * w;
      let y = rng() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 9; k++) g.lineTo((x += (rng() - 0.5) * 60), (y += rng() * 34));
      g.stroke();
    }
  }));
}

export function pavement() {
  const rng = makeRng(5);
  return texture(canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#b5aea3';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 16; j++) {
        const k = 168 + rng() * 26;
        g.fillStyle = `rgb(${k + 6},${k},${k - 10})`;
        g.fillRect(i * 32 + (j % 2) * 16 - 16, j * 16, 30.5, 14.5);
        if (i === 0) g.fillRect(256 - 16 + (j % 2) * 16, j * 16, 30.5, 14.5);
      }
    }
    speckle(g, w, h, rng, 2500, 0.1);
  }));
}

/** 中央亮、邊緣透明的光暈 */
export function halo() {
  return texture(canvas(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,.42)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }), { repeat: false });
}

/** 任務地標的圓牌 */
export function badge(text, color) {
  return texture(canvas(128, 128, (g) => {
    g.fillStyle = '#15181f';
    g.beginPath();
    g.arc(64, 64, 62, 0, 7);
    g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.arc(64, 64, 54, 0, 7);
    g.fill();
    g.fillStyle = '#15181f';
    g.font = `900 66px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 64, 68);
  }), { repeat: false });
}

/** 計程車、警車與公車的車身文字 */
export function plate(text, bg, fg, w = 256, h = 64) {
  return texture(canvas(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = `900 ${h * 0.7}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h * 0.54, w - 12);
  }), { repeat: false });
}
