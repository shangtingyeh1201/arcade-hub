import { canvasTexture } from '../world/textures.js';
import { liveryOf } from './specs.js';
import { seeded } from '../config.js';

/**
 * 車身塗裝貼圖。u 沿車長（0 車頭、1 車尾），v 橫跨整台車（0.5 是中線，兩端是車側下緣），
 * 所以花紋從車頂到車側是連續的。
 */
const PALETTES = {
  rainbow: ['#ff2e63', '#ffb400', '#ffe94a', '#1fd38a', '#12b5e8', '#7a3ff2', '#ff6ec7', '#ffffff'],
  sunset: ['#ff4e33', '#ff8a1f', '#ffd23f', '#e8317a', '#8a2be2', '#fff1d6', '#c41e4a'],
  ocean: ['#00c2d1', '#0a6cff', '#8df5ff', '#0b2a6f', '#27e0a3', '#ffffff', '#3d9bff'],
  candy: ['#ff7ac6', '#ffd1ec', '#8be9ff', '#b388ff', '#fff59d', '#ff4f9a', '#ffffff'],
  forest: ['#0f9d58', '#b6e34b', '#f4f1c9', '#046a4a', '#ffd447', '#2fd0a0', '#e9ffe1'],
  mono: ['#ffffff', '#c9ced6', '#7d8590', '#2a2e35', '#0e1013', '#eceff3', '#ff3b30']
};

/** 車庫色票要顯示的顏色 */
export function swatch(livery, color) {
  const c = liveryOf(livery).colors[color];
  if (livery === 'solid') return [c];
  if (livery === 'stripe') return c.split('/');
  return PALETTES[c].slice(0, 5);
}

function wrap(g, w, h, name) {
  const colors = PALETTES[name];
  const rng = seeded(name.length * 977 + name.charCodeAt(0));
  const pick = () => colors[Math.floor(rng() * colors.length)];
  g.fillStyle = colors[0];
  g.fillRect(0, 0, w, h);
  // 每公尺的像素不同（車長約 5 公尺、橫幅約 3.2 公尺），所以先換成同樣比例
  // 大塊斜向碎片
  for (let i = 0; i < 90; i++) {
    const x = rng() * w * 1.2 - w * 0.1;
    const y = rng() * h;
    const len = (0.18 + rng() * 0.45) * w;
    const wide = (0.025 + rng() * 0.09) * h;
    const a = -0.42 + (rng() - 0.5) * 0.5 + (rng() < 0.22 ? 1.3 : 0);
    const c = Math.cos(a);
    const s = Math.sin(a) * 1.35;
    g.fillStyle = pick();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + c * len, y + s * len);
    g.lineTo(x + c * len * 0.82 - s * wide, y + s * len * 0.82 + c * wide);
    g.lineTo(x - s * wide * 1.6, y + c * wide * 1.6);
    g.closePath();
    g.fill();
  }
  // 三角碎片
  for (let i = 0; i < 70; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = (0.02 + rng() * 0.05) * w;
    const a = rng() * 6.28;
    g.fillStyle = pick();
    g.beginPath();
    for (let k = 0; k < 3; k++) g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a + k * 2.1 + rng() * 0.5) * r, y + Math.sin(a + k * 2.1) * r * 1.3);
    g.fill();
  }
  // 細線條強調速度感
  g.lineCap = 'butt';
  for (let i = 0; i < 46; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = (0.12 + rng() * 0.4) * w;
    const a = -0.42 + (rng() - 0.5) * 0.24;
    g.strokeStyle = rng() < 0.5 ? '#ffffff' : pick();
    g.lineWidth = 2 + rng() * 5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * 1.35 * len);
    g.stroke();
  }
}

function stripes(g, w, h, [base, line]) {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const mid = h / 2;
  const m = h / 3.24; // 每公尺的像素
  g.fillStyle = line;
  for (const s of [1, -1]) {
    g.fillRect(0, mid + s * 0.175 * m - 0.115 * m, w, 0.23 * m);
    g.fillRect(0, mid + s * 0.345 * m - 0.011 * m, w, 0.022 * m);
    // 車側下方的長箭頭線條
    const y = mid + s * 1.2 * m;
    g.beginPath();
    g.moveTo(w * 0.24, y - s * 0.012 * m);
    g.lineTo(w * 0.8, y - s * 0.075 * m);
    g.lineTo(w * 0.82, y + s * 0.02 * m);
    g.lineTo(w * 0.24, y + s * 0.012 * m);
    g.fill();
  }
}

export function liveryTexture(setup, small = false) {
  const { livery, color } = setup;
  const value = liveryOf(livery).colors[color];
  if (livery === 'solid') return null;
  const size = small ? 512 : 1024;
  return canvasTexture(`livery-${livery}-${value}-${size}`, size, size, (g, w, h) => {
    if (livery === 'stripe') stripes(g, w, h, value.split('/'));
    else wrap(g, w, h, value);
  }, { repeat: false });
}
