import * as THREE from '../../../vendor/three.module.min.js';

/**
 * 沿著賽道掃出長條網格：路面、護欄、邊坡、橋面、隧道都用這個。
 * point(i, c, out) 回傳第 i 個取樣點、第 c 欄的 [x, y, z, u, v, ...其他]。
 * hard 為真時每一欄之間是硬邊（護欄），否則是平滑曲面（地面）。
 * 結果依賽道切成數段，看不到的段落顯示卡會直接略過。
 */
export function sweep({ from, to, wrap = 0, cols, point, hard = false, flip = false, chunk = 110, extra = 0, stride = 1 }) {
  const rows = Math.floor((to - from) / stride) + 1;
  const size = 5 + extra;
  const P = new Float32Array(rows * cols * size);
  const tmp = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      point(from + r * stride, c, tmp);
      for (let k = 0; k < size; k++) P[(r * cols + c) * size + k] = tmp[k] || 0;
    }
  }
  const pos = (r, c, k) => P[(r * cols + c) * size + k];
  const lanes = hard ? Array.from({ length: cols - 1 }, (_, c) => [c, c + 1]) : [Array.from({ length: cols }, (_, c) => c)];
  const sign = flip ? -1 : 1;
  const list = [];
  for (let r0 = 0; r0 < rows - 1; r0 += chunk) {
    const r1 = Math.min(rows - 1, r0 + chunk);
    const height = r1 - r0 + 1;
    const wide = lanes.reduce((n, l) => n + l.length, 0);
    const position = new Float32Array(height * wide * 3);
    const normal = new Float32Array(height * wide * 3);
    const uv = new Float32Array(height * wide * 2);
    const more = extra ? new Float32Array(height * wide * extra) : null;
    const index = [];
    let base = 0;
    for (const lane of lanes) {
      const w = lane.length;
      for (let r = r0; r <= r1; r++) {
        for (let q = 0; q < w; q++) {
          const c = lane[q];
          const v = base + (r - r0) * w + q;
          for (let k = 0; k < 3; k++) position[v * 3 + k] = pos(r, c, k);
          uv[v * 2] = pos(r, c, 3);
          uv[v * 2 + 1] = pos(r, c, 4);
          for (let k = 0; k < extra; k++) more[v * extra + k] = pos(r, c, 5 + k);
          // 封閉賽道的頭尾要用對面的鄰居算法線，接縫才不會看到線
          let ra = r - 1;
          let rb = r + 1;
          if (ra < 0) ra = wrap ? rows - 2 : 0;
          if (rb >= rows) rb = wrap ? 1 : rows - 1;
          const ca = lane[Math.max(0, q - 1)];
          const cb = lane[Math.min(w - 1, q + 1)];
          const ax = pos(rb, c, 0) - pos(ra, c, 0);
          const ay = pos(rb, c, 1) - pos(ra, c, 1);
          const az = pos(rb, c, 2) - pos(ra, c, 2);
          const bx = pos(r, cb, 0) - pos(r, ca, 0);
          const by = pos(r, cb, 1) - pos(r, ca, 1);
          const bz = pos(r, cb, 2) - pos(r, ca, 2);
          let nx = by * az - bz * ay;
          let ny = bz * ax - bx * az;
          let nz = bx * ay - by * ax;
          const l = Math.hypot(nx, ny, nz);
          if (l < 1e-6) [nx, ny, nz] = [0, sign, 0];
          else {
            nx /= l;
            ny /= l;
            nz /= l;
          }
          normal[v * 3] = nx * sign;
          normal[v * 3 + 1] = ny * sign;
          normal[v * 3 + 2] = nz * sign;
        }
      }
      for (let r = 0; r < height - 1; r++) {
        for (let q = 0; q < w - 1; q++) {
          const a = base + r * w + q;
          const b = a + 1;
          const d = a + w;
          const e = d + 1;
          if (flip) index.push(a, d, b, b, d, e);
          else index.push(a, b, d, b, e, d);
        }
      }
      base += height * w;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (extra) g.setAttribute('extra', new THREE.BufferAttribute(more, extra));
    g.setIndex(index);
    list.push(g);
  }
  return list;
}

/** 合併同樣屬性的幾何（左右兩側併成一個，減少繪製次數） */
export function merge(list) {
  const src = list.filter(Boolean);
  if (src.length === 1) return src[0];
  const out = new THREE.BufferGeometry();
  const names = Object.keys(src[0].attributes);
  for (const name of names) {
    const size = src[0].attributes[name].itemSize;
    const total = src.reduce((n, g) => n + g.attributes[name].array.length, 0);
    const a = new Float32Array(total);
    let at = 0;
    for (const g of src) {
      a.set(g.attributes[name].array, at);
      at += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  const index = [];
  let base = 0;
  for (const g of src) {
    const n = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) index.push(g.index.array[i] + base);
    else for (let i = 0; i < n; i++) index.push(i + base);
    base += n;
  }
  out.setIndex(index);
  for (const g of src) g.dispose();
  return out;
}
