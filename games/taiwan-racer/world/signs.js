import { canvasTexture } from './textures.js';

/** 路牌、招牌、旗幟貼圖。全部自己畫，店名都是虛構的。 */
const FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';

function board(g, w, h, color, line = '#ffffff') {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = line;
  g.lineWidth = Math.max(3, h * 0.03);
  const m = h * 0.045;
  g.strokeRect(m, m, w - m * 2, h - m * 2);
}

/** 綠底指示牌：rows 是 [箭頭, 中文, 英文] */
export const guideSign = (key, rows, color = '#0b6b3a') => canvasTexture(`guide-${key}`, 512, 256, (g, w, h) => {
  board(g, w, h, color);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  const each = (h - 24) / rows.length;
  rows.forEach(([arrow, zh, en], i) => {
    const y = 12 + each * (i + 0.5);
    g.textAlign = 'left';
    g.font = `900 ${Math.min(66, each * 0.5)}px ${FONT}`;
    g.fillText(zh, 96, y - each * 0.12, w - 120);
    g.font = `600 ${Math.min(26, each * 0.22)}px Arial, sans-serif`;
    g.fillText(en, 98, y + each * 0.3, w - 120);
    g.font = `900 ${Math.min(64, each * 0.55)}px Arial, sans-serif`;
    g.textAlign = 'center';
    g.fillText(arrow, 52, y);
  });
}, { repeat: false });

export const chevronSign = () => canvasTexture('chevron', 128, 128, (g, w, h) => {
  g.fillStyle = '#f7c600';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#121212';
  g.beginPath();
  g.moveTo(30, 14);
  g.lineTo(70, 14);
  g.lineTo(106, 64);
  g.lineTo(70, 114);
  g.lineTo(30, 114);
  g.lineTo(66, 64);
  g.fill();
}, { repeat: false });

export const bannerSign = (key, text, a = '#e11d2a', b = '#ffffff') => canvasTexture(`banner-${key}`, 1024, 128, (g, w, h) => {
  g.fillStyle = a;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.25)';
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.moveTo(i * 130 - 40, 0);
    g.lineTo(i * 130 + 30, 0);
    g.lineTo(i * 130 - 34, h);
    g.lineTo(i * 130 - 104, h);
    g.fill();
  }
  const s = 16;
  for (let y = 0; y < h / s; y++) for (const x0 of [0, w - 7 * s]) for (let x = 0; x < 7; x++) {
    g.fillStyle = (x + y) % 2 ? '#111' : '#f5f5f5';
    g.fillRect(x0 + x * s, y * s, s, s);
  }
  g.fillStyle = b;
  g.font = `900 78px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 4, w - 280);
}, { repeat: false });

export const stoneSign = (lines) => canvasTexture(`stone-${lines[0]}`, 256, 512, (g, w, h) => {
  g.fillStyle = '#8d8b86';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.08)';
    g.fillRect((i * 97) % w, (i * 211) % h, 5, 3);
  }
  g.fillStyle = '#b01217';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 120px ${FONT}`;
  [...lines[0]].forEach((c, i) => g.fillText(c, w / 2, 110 + i * 130));
  g.font = `800 40px ${FONT}`;
  g.fillText(lines[1], w / 2, 400);
  g.font = '700 30px Arial, sans-serif';
  g.fillText(lines[2], w / 2, 450);
}, { repeat: false });

/** 台北街邊的招牌圖集：4 × 8 格，直式 */
const SHOPS = [
  ['永興茶行', '#0d5c3a', '#ffe9a8'], ['阿文滷肉飯', '#c41a1a', '#ffee6e'], ['好眠旅店', '#1c2b6e', '#ffffff'], ['大吉藥局', '#0a8f5b', '#ffffff'],
  ['夜貓書店', '#241738', '#ffb1f2'], ['日日鮮果汁', '#ff7a00', '#ffffff'], ['福氣牛肉麵', '#8f1111', '#ffd84d'], ['小巷咖啡', '#3a2417', '#ffe3bd'],
  ['晶亮眼鏡', '#e9f4ff', '#0b4fb3'], ['歡唱 KTV', '#d10f7a', '#ffffff'], ['老張水餃', '#ffcf1f', '#a11212'], ['星光電玩', '#0b1040', '#59e6ff'],
  ['巷口鹹酥雞', '#ff3d2e', '#fff3c4'], ['大安牙醫', '#ffffff', '#0a9ad1'], ['秋紅花店', '#f7c4d9', '#8f1d4c'], ['好運彩券', '#ffdf2b', '#c7121b'],
  ['松月日料', '#101418', '#ffffff'], ['阿海快炒', '#0f3fb0', '#ffe04d'], ['金紙舖', '#c7121b', '#ffd34a'], ['二手相機', '#20252b', '#ffab40'],
  ['麻辣鴛鴦鍋', '#7d0c12', '#ffffff'], ['手作甜甜圈', '#ffb3cf', '#6b1f3f'], ['修手機', '#00a3a3', '#ffffff'], ['五金百貨', '#f2f2f2', '#c7121b'],
  ['深夜豆漿', '#fff6df', '#b03a10'], ['健身 24H', '#141414', '#c8ff2e'], ['補習班', '#1e60d6', '#fff35c'], ['剪髮 200', '#f5f5f5', '#1f1f1f'],
  ['青草茶', '#1f7a36', '#ffffff'], ['機車行', '#e6321f', '#ffffff'], ['卡拉 OK', '#5a14c9', '#ffd1fb'], ['臭豆腐', '#0c0c0c', '#ff8a1f']
];
export const SIGN_GRID = [8, 4];
export const shopAtlas = () => canvasTexture('shops', 1024, 1024, (g, w, h) => {
  const [nx, ny] = SIGN_GRID;
  const cw = w / nx;
  const ch = h / ny;
  SHOPS.forEach(([name, bg, fg], i) => {
    const x = (i % nx) * cw;
    const y = Math.floor(i / nx) * ch;
    g.fillStyle = bg;
    g.fillRect(x, y, cw, ch);
    g.strokeStyle = fg;
    g.lineWidth = 5;
    g.strokeRect(x + 7, y + 7, cw - 14, ch - 14);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const chars = [...name.replace(/ /g, '')];
    const size = Math.min(cw * 0.66, (ch - 34) / chars.length);
    g.font = `900 ${size * 0.92}px ${FONT}`;
    chars.forEach((c, k) => g.fillText(c, x + cw / 2, y + ch / 2 + (k - (chars.length - 1) / 2) * size));
  });
}, { repeat: false });

/** 三角錐排的觀眾：一格一種顏色 */
export const crowdTexture = () => canvasTexture('crowd', 512, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const shirts = ['#e63946', '#f1faee', '#457b9d', '#ffb703', '#2a9d8f', '#8338ec', '#ff6b35', '#222831', '#7bd389', '#ff9ebb'];
  const skin = ['#f0c8a0', '#e0ac7e', '#c98f62', '#f5d6b8'];
  for (let i = 0; i < 16; i++) {
    const x = (i + 0.5) * (w / 16);
    const top = 40 + rnd() * 46;
    g.fillStyle = shirts[Math.floor(rnd() * 10)];
    g.beginPath();
    g.roundRect(x - 15, top + 38, 30, h - top, 10);
    g.fill();
    g.strokeStyle = g.fillStyle;
    g.lineWidth = 9;
    g.lineCap = 'round';
    if (rnd() < 0.45) {
      g.beginPath();
      g.moveTo(x - 13, top + 48);
      g.lineTo(x - 17 - rnd() * 4, top - 6);
      g.moveTo(x + 13, top + 48);
      g.lineTo(x + 17 + rnd() * 4, top - 6);
      g.stroke();
    }
    g.fillStyle = skin[Math.floor(rnd() * 4)];
    g.beginPath();
    g.arc(x, top + 20, 12.5, 0, 6.3);
    g.fill();
    g.fillStyle = ['#1b1512', '#3a2a1e', '#0e0e10', '#c7121b', '#f2f2f2'][Math.floor(rnd() * 5)];
    g.beginPath();
    g.arc(x, top + 16, 13.5, Math.PI, 0);
    g.fill();
  }
});
