import * as THREE from '../../../vendor/three.module.min.js';

/**
 * 程式產生的貼圖。同名的只做一次，全遊戲共用。
 * 顯示卡重新啟動時 three.js 會自己重新上傳；2D 畫布內容若也被清掉，就重畫一次再上傳。
 */
const store = new Map();

export function canvasTexture(name, w, h, draw, { srgb = true, repeat = true, mips = true } = {}) {
  if (store.has(name)) return store.get(name);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  c.addEventListener?.('contextrestored', () => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    draw(g, w, h);
    t.needsUpdate = true;
  });
  store.set(name, t);
  return t;
}

/** 離開遊戲時釋放全部貼圖 */
export function disposeTextures() {
  for (const t of store.values()) t.dispose();
  store.clear();
}

/** 可無縫重複的雜訊，回傳 0–1 的陣列 */
export function noiseField(size, cells, octaves, seed = 1) {
  const out = new Float32Array(size * size);
  const hash = (x, y, o) => {
    let h = (x * 374761393 + y * 668265263 + (seed + o * 17) * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  let amp = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const n = cells << o;
    const k = n / size;
    for (let y = 0; y < size; y++) {
      const fy = y * k;
      const y0 = Math.floor(fy);
      let v = fy - y0;
      v = v * v * (3 - 2 * v);
      for (let x = 0; x < size; x++) {
        const fx = x * k;
        const x0 = Math.floor(fx);
        let u = fx - x0;
        u = u * u * (3 - 2 * u);
        const a = hash(x0 % n, y0 % n, o);
        const b = hash((x0 + 1) % n, y0 % n, o);
        const c = hash(x0 % n, (y0 + 1) % n, o);
        const d = hash((x0 + 1) % n, (y0 + 1) % n, o);
        out[y * size + x] += (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/** 由高度圖做法線貼圖 */
export function normalFrom(name, size, height, strength = 1) {
  return canvasTexture(name, size, size, (g) => {
    const img = g.createImageData(size, size);
    const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
        const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
        const l = Math.hypot(dx, dy, 1);
        const i = (y * size + x) * 4;
        img.data[i] = (dx / l * 0.5 + 0.5) * 255;
        img.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255;
        img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false });
}

/** 碳纖維編織 */
export const carbonTexture = () => canvasTexture('carbon', 128, 128, (g, w) => {
  const n = 8;
  const s = w / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const warp = (x + y) % 4 < 2;
      const l = g.createLinearGradient(x * s, y * s, warp ? x * s : (x + 1) * s, warp ? (y + 1) * s : y * s);
      l.addColorStop(0, '#17191c');
      l.addColorStop(0.5, warp ? '#3a3e44' : '#2a2d32');
      l.addColorStop(1, '#17191c');
      g.fillStyle = l;
      g.fillRect(x * s, y * s, s, s);
    }
  }
});
