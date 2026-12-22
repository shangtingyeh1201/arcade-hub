import * as THREE from '../../../vendor/three.module.min.js';
import { hash } from '../../taipei-commute/map/geom.js';
import { CATEGORIES } from '../city/shops.js';
import { SOFT } from './textures.js';

/**
 * 真實店家的招牌：每個街廓一張貼圖，只畫會用到的店名。
 * 配色取接近各品牌的底色與字色，只寫店名文字，不含商標圖樣。
 */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
const BRANDS = [
  [/^7-ELEVEN/, '#0c7a43', '#ffffff'], [/^全家/, '#f4f8fa', '#0a8f6a'], [/^萊爾富/, '#d8232a', '#ffffff'], [/^OK超商|^OK ?mart/i, '#d8232a', '#ffd22e'],
  [/^麥當勞/, '#d8201f', '#ffd22e'], [/^肯德基/, '#c4161c', '#ffffff'], [/^摩斯/, '#0c7a43', '#ffffff'], [/^漢堡王/, '#8a2b12', '#ffb52e'], [/^Subway/i, '#0a7a3c', '#ffd22e'],
  [/^星巴克/, '#0b5a3c', '#ffffff'], [/^路易莎/, '#1b1b1b', '#f0a03c'], [/^cama/i, '#f7d417', '#22262e'], [/^85度C/, '#8a2b22', '#fff1d6'], [/^丹堤/, '#5a2a1a', '#fff1d6'],
  [/^50嵐/, '#f7d417', '#1a4fa8'], [/^清心/, '#ffffff', '#0c7a43'], [/^CoCo都可/, '#f36f21', '#ffffff'], [/^八方雲集/, '#f3a712', '#7a1a12'], [/^鬍鬚張/, '#b3201b', '#ffe27a'], [/^鼎泰豐/, '#b3201b', '#fff3a6'],
  [/^屈臣氏/, '#00979d', '#ffffff'], [/^康是美/, '#f36f21', '#ffffff'], [/^寶雅/, '#e2185d', '#ffffff'], [/^全聯/, '#1a5fc4', '#ffffff'], [/^家樂福/, '#ffffff', '#1a5fc4'], [/^美廉社/, '#d8232a', '#ffffff'],
  [/^信義房屋/, '#0c7a43', '#ffffff'], [/^永慶/, '#f7d417', '#22262e'], [/^中華電信/, '#1a66c9', '#ffffff'], [/^台灣大哥大/, '#f36f21', '#ffffff'], [/^遠傳/, '#d8232a', '#ffffff'],
  [/^全國電子/, '#f36f21', '#ffffff'], [/^燦坤/, '#f7d417', '#c4161c'], [/^誠品/, '#f4f0e0', '#1b1b1b'], [/^金石堂/, '#c4161c', '#ffffff'], [/^寶島眼鏡/, '#d8232a', '#ffffff'], [/^台灣彩券/, '#d8232a', '#ffe27a'],
  [/^蝦皮/, '#f0502d', '#ffffff'], [/^NET$/, '#1b1b1b', '#ffffff'], [/^uniqlo/i, '#d8201f', '#ffffff'], [/^國泰世華/, '#0a8f4a', '#ffffff'], [/^中國信託/, '#0a8f6a', '#ffffff'], [/^台北富邦/, '#0a8ac4', '#ffffff'],
  [/^玉山/, '#0a8f7a', '#ffffff'], [/^台新/, '#c4161c', '#ffffff'], [/郵局/, '#0c7a43', '#ffffff'], [/^錢櫃/, '#16233f', '#ffd22e'], [/^好樂迪/, '#f7d417', '#c4161c']
];
const TONES = [['#e8352b', '#fff5c9'], ['#ffffff', '#b3201b'], ['#f7d417', '#8a1a12'], ['#22262e', '#ffffff'], ['#1a66c9', '#ffffff'], ['#0c7a43', '#ffffff'], ['#f5f1e4', '#22262e'], ['#ff8a1f', '#ffffff'], ['#7a2d3a', '#ffe9c9'], ['#ffffff', '#1a5fc4'], ['#3a2a20', '#f3d9a0'], ['#12355b', '#9fe3ff']];
const code = (s) => [...s].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 1000003, 7);

export function colors(name) {
  const b = BRANDS.find(([re]) => re.test(name));
  return b ? [b[1], b[2]] : TONES[Math.floor(hash(code(name)) * TONES.length)];
}

const WIDE = [384, 72];
const TALL = [72, 288];
/** 適合直式招牌的店名：短，而且不是整串英文 */
export const upright = (name) => /^[\u3400-\u9fff0-9A-Z]{2,6}$/.test(name) && /[\u3400-\u9fff]/.test(name);

/** 收集一個街廓用到的店名並排版；uv 在 build 前就能取得 */
export class SignSheet {
  constructor(boards, talls, scale) {
    this.k = scale;
    this.boards = new Map([...new Map(boards.map((q) => [q.name, q])).values()].map((q, i) => [q.name, { q, i }]));
    this.talls = new Map([...new Set(talls)].map((n, i) => [n, i]));
    // 挑面積最小的欄數，招牌少的街廓貼圖就小
    const fit = [1, 2, 3, 4, 5].map((cols) => {
      const w = cols * WIDE[0];
      const row = Math.floor(w / TALL[0]);
      const top = Math.ceil(this.boards.size / cols) * WIDE[1];
      return { cols, w, row, top, h: Math.max(8, top + Math.ceil(this.talls.size / row) * TALL[1]) };
    });
    Object.assign(this, fit.filter((f) => f.h <= 2048).sort((a, b) => a.w * a.h - b.w * b.h)[0] || fit[4]);
  }

  get empty() { return !this.boards.size; }

  rect(x, y, w, h) {
    return [(x + 1) / this.w, 1 - (y + h - 1) / this.h, (x + w - 1) / this.w, 1 - (y + 1) / this.h];
  }

  boardAt(i) { return [(i % this.cols) * WIDE[0], Math.floor(i / this.cols) * WIDE[1]]; }
  tallAt(i) { return [(i % this.row) * TALL[0], this.top + Math.floor(i / this.row) * TALL[1]]; }
  board(name) { return this.rect(...this.boardAt(this.boards.get(name).i), ...WIDE); }
  tall(name) { return this.rect(...this.tallAt(this.talls.get(name)), ...TALL); }

  /** 分段畫完整張貼圖，最後回傳貼圖 */
  * texture() {
    const c = document.createElement('canvas');
    c.width = Math.round(this.w * this.k);
    c.height = Math.round(this.h * this.k);
    const g = c.getContext('2d', SOFT);
    g.scale(this.k, this.k);
    g.textBaseline = 'middle';
    const [W, H] = WIDE;
    for (const { q, i } of this.boards.values()) {
      const [x, y] = this.boardAt(i);
      const [bg, fg] = q.tone || colors(q.name);
      const note = q.note ?? CATEGORIES[q.cat].note;
      g.fillStyle = bg;
      g.fillRect(x, y, W, H);
      g.fillStyle = 'rgba(0,0,0,.16)';
      g.fillRect(x, y + H - 6, W, 6);
      g.fillStyle = fg;
      g.font = `900 46px ${FONT}`;
      const wide = g.measureText(q.name).width;
      const small = note && wide < W * 0.62;
      if (small) {
        g.textAlign = 'left';
        g.fillText(q.name, x + 16, y + H / 2, W * 0.64);
        g.textAlign = 'right';
        g.font = `700 18px ${FONT}`;
        g.fillText(note, x + W - 14, y + H / 2 + 6, W * 0.3);
      } else {
        g.textAlign = 'center';
        if (wide > W * 1.15) g.font = `900 ${Math.max(26, Math.floor((46 * W * 1.08) / wide))}px ${FONT}`;
        g.fillText(q.name, x + W / 2, y + H / 2, W - 24);
      }
      if (i % 6 === 5) yield;
    }
    g.textAlign = 'center';
    for (const [name, i] of this.talls) {
      const [x, y] = this.tallAt(i);
      const [bg, fg] = colors(name);
      g.fillStyle = bg;
      g.fillRect(x, y, ...TALL);
      g.strokeStyle = fg;
      g.lineWidth = 3;
      g.strokeRect(x + 5, y + 5, TALL[0] - 10, TALL[1] - 10);
      g.fillStyle = fg;
      const list = [...name];
      const step = Math.min(66, 264 / list.length);
      g.font = `900 ${Math.min(50, step * 0.94)}px ${FONT}`;
      list.forEach((ch, j) => g.fillText(ch, x + TALL[0] / 2, y + TALL[1] / 2 + (j - (list.length - 1) / 2) * step, 56));
      if (i % 6 === 5) yield;
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
}
