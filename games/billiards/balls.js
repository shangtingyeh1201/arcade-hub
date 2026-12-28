import { createSheet } from '../_shared/sheet.js';
import { R } from './physics.js';

/**
 * 立體撞球：每顆球用像素算成真的圓球，花紋和號碼會跟著滾動轉。
 * 只有轉動過的球才重畫，其他直接貼上一次的圖。
 */
// 0 是母球；1–7 全色、8 黑、9–15 花球（顏色同 1–7）
const COLORS = ['#f8f3e6', '#f6c41a', '#1c4fc6', '#d9262f', '#6a2f9c', '#f06c18', '#0d6b3d', '#8a1f2b', '#17171b'];
const IVORY = [248, 243, 230];
const GLYPH = 30;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function createBallArt(scale) {
  const size = Math.ceil(R * scale * 2) + 4;
  const rad = R * scale;
  const list = [];
  // 每個像素的法線、明暗、反光和邊緣柔化只算一次
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - size / 2) / rad;
      const ny = (y + 0.5 - size / 2) / rad;
      const d = Math.hypot(nx, ny);
      const edge = Math.max(0, Math.min(1, (1 - d) * rad + 0.5));
      if (!edge) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d * d));
      const light = Math.max(0, nx * -0.42 + ny * -0.56 + nz * 0.71);
      const gloss = Math.max(0, nx * -0.227 + ny * -0.303 + nz * 0.925);
      list.push((y * size + x) * 4, nx, ny, nz, (0.36 + 0.76 * light) * (0.72 + 0.28 * nz), 235 * gloss ** 70 + 26 * gloss ** 9, edge * 255, (1 - nz) * 26);
    }
  }
  const px = Float32Array.from(list); // 每 8 個數字是一個像素

  const masks = [];
  function numberMask(n) {
    if (masks[n]) return masks[n];
    const c = document.createElement('canvas');
    c.width = c.height = GLYPH;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, GLYPH, GLYPH);
    g.fillStyle = '#000000';
    g.font = `900 ${n > 9 ? 19 : 23}px Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), GLYPH / 2, GLYPH / 2 + 1.5);
    if (n === 6 || n === 9) g.fillRect(9, 24.5, 12, 2);
    const data = g.getImageData(0, 0, GLYPH, GLYPH)?.data;
    masks[n] = Float32Array.from({ length: GLYPH * GLYPH }, (_, i) => (data ? data[i * 4] / 255 : 1));
    return masks[n];
  }

  function paint(b, art) {
    const [w, x, y, z] = b.q;
    const a = 1 - 2 * (y * y + z * z);
    const d = 2 * (x * y - w * z);
    const e = 2 * (x * z + w * y);
    const f = 2 * (x * y + w * z);
    const h = 1 - 2 * (x * x + z * z);
    const i = 2 * (y * z - w * x);
    const j = 2 * (x * z - w * y);
    const k = 2 * (y * z + w * x);
    const l = 1 - 2 * (x * x + y * y);
    const { data } = art.img;
    const { mask } = art;
    const [cr, cg, cb] = art.color;
    const cue = b.n === 0;
    const striped = b.n > 8;
    for (let t = 0; t < px.length; t += 8) {
      const nx = px[t + 1];
      const ny = px[t + 2];
      const nz = px[t + 3];
      // 轉回球自己的座標，看這一點是底色、花紋還是號碼
      const lx = a * nx + f * ny + j * nz;
      const ly = d * nx + h * ny + k * nz;
      const lz = e * nx + i * ny + l * nz;
      let r = cr;
      let g = cg;
      let u = cb;
      if (cue) {
        if (lx > 0.966 || lx < -0.966 || ly > 0.966 || ly < -0.966 || lz > 0.966 || lz < -0.966) {
          r = 214;
          g = 40;
          u = 44;
        }
      } else if (lz > 0.86 || lz < -0.86) {
        const gx = Math.min(GLYPH - 1, Math.max(0, ((lz > 0 ? lx : -lx) * 0.98 + 0.5) * GLYPH)) | 0;
        const gy = Math.min(GLYPH - 1, Math.max(0, (ly * 0.98 + 0.5) * GLYPH)) | 0;
        const ink = mask[gy * GLYPH + gx];
        r = 24 + (IVORY[0] - 24) * ink;
        g = 24 + (IVORY[1] - 24) * ink;
        u = 28 + (IVORY[2] - 28) * ink;
      } else if (striped && (ly > 0.6 || ly < -0.6)) {
        r = IVORY[0];
        g = IVORY[1];
        u = IVORY[2];
      }
      const at = px[t];
      const shade = px[t + 4];
      const gloss = px[t + 5];
      const bounce = px[t + 7];
      data[at] = r * shade + gloss;
      data[at + 1] = g * shade + gloss + bounce;
      data[at + 2] = u * shade + gloss + bounce * 0.55;
      data[at + 3] = px[t + 6];
    }
    art.g.putImageData(art.img, 0, 0);
  }

  const arts = new WeakMap();
  let turnNow = 0;
  let many = false;
  /** 每一格畫球之前呼叫：很多球同時在滾時，花紋輪流重畫，手機才順 */
  function begin(balls) {
    turnNow ^= 1;
    let n = 0;
    for (const b of balls) if (b.on && b.turn) n++;
    many = n > 7;
  }

  function sprite(b) {
    let art = arts.get(b);
    if (!art) {
      // 顯示卡重新啟動會把球清掉，花紋的資料還在，再貼上去就好
      let img = null;
      const canvas = createSheet(size, size, 1, (pen) => img && pen.putImageData(img, 0, 0));
      const g = canvas.getContext('2d');
      img = g.createImageData(size, size);
      art = { canvas, g, img, color: rgb(COLORS[b.n > 8 ? b.n - 8 : b.n]), mask: b.n ? numberMask(b.n) : null };
      arts.set(b, art);
      b.turn = 1;
    }
    if (b.turn && art.img && (!many || !art.ready || (b.n & 1) === turnNow)) {
      paint(b, art);
      art.ready = true;
      b.turn = 0;
    }
    return art.canvas;
  }

  /** 把球畫在 (x, y)，k 是縮放（掉進袋口時會變小） */
  function draw(ctx, b, x, y, k = 1) {
    const w = (size / scale) * k;
    ctx.drawImage(sprite(b), x - w / 2, y - w / 2, w, w);
  }

  return { begin, draw };
}
