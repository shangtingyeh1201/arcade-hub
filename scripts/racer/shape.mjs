/** 賽道平面與高度的整理：等距取樣、放大過急的彎、限制坡度。 */
const at = (list, i, closed) => (closed ? list[(i + list.length) % list.length] : list[Math.max(0, Math.min(list.length - 1, i))]);

/** 等距重取樣；封閉賽道會把首尾接起來。其他欄位一起內插 */
export function resample(pts, step, closed) {
  const src = closed ? [...pts, pts[0]] : pts;
  const cum = [0];
  for (let i = 1; i < src.length; i++) cum.push(cum[i - 1] + Math.hypot(src[i].x - src[i - 1].x, src[i].y - src[i - 1].y));
  const total = cum.at(-1);
  const n = closed ? Math.round(total / step) : Math.floor(total / step) + 1;
  const gap = closed ? total / n : step;
  const out = [];
  let k = 1;
  for (let i = 0; i < n; i++) {
    const s = i * gap;
    while (k < cum.length - 1 && cum[k] < s) k++;
    const t = (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1);
    const p = {};
    for (const key of Object.keys(src[0])) p[key] = src[k - 1][key] + (src[k][key] - src[k - 1][key]) * t;
    out.push(p);
  }
  return out;
}

const bendAt = (pts, i, closed) => {
  const a = at(pts, i - 1, closed);
  const b = pts[i];
  const c = at(pts, i + 1, closed);
  const u = Math.atan2(b.y - a.y, b.x - a.x);
  const v = Math.atan2(c.y - b.y, c.x - b.x);
  return Math.atan2(Math.sin(v - u), Math.cos(v - u));
};

export function minRadius(pts, step, closed) {
  let most = 0;
  // 以三段平均，避免單一取樣點的雜訊
  for (let i = closed ? 0 : 2; i < pts.length - (closed ? 0 : 2); i++) {
    let sum = 0;
    for (let k = -1; k <= 1; k++) sum += bendAt(pts, (i + k + pts.length) % pts.length, closed);
    most = Math.max(most, Math.abs(sum) / 3 / step);
  }
  return 1 / Math.max(most, 1e-6);
}

/** 不相鄰路段之間最近的距離 */
export function minGap(pts, step, closed) {
  let best = Infinity;
  const skip = Math.round(75 / step);
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + skip; j < pts.length; j++) {
      if (closed && pts.length - (j - i) < skip) continue;
      best = Math.min(best, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
    }
  }
  return best;
}

/** 先找出有可能靠得太近的點對，之後每一輪只檢查這些 */
function closePairs(pts, gap, skip, closed) {
  const out = [];
  const n = pts.length;
  const reach = gap + 14;
  for (let i = 0; i < n; i++) {
    for (let j = i + skip; j < n; j++) {
      if (closed && n - (j - i) < skip) break;
      const dx = pts[j].x - pts[i].x;
      const dy = pts[j].y - pts[i].y;
      if (dx * dx + dy * dy < reach * reach) out.push([i, j]);
    }
  }
  return out;
}

/**
 * 彎道半徑小於 minR 的地方往外推開，靠得太近的路段彼此推開，同時盡量留在原來的位置。
 * 做法是位置式限制求解：每一輪各限制只修正一點點，跑很多輪後收斂。
 */
export function relax(input, { step, minR, gap, closed }) {
  let pts = input;
  // 之後的平滑會讓彎再緊一點，所以先留餘裕
  const limit = (1 / (minR * (minR < 25 ? 1.36 : 1.08))) * step * step;
  for (let round = 0; round < 12; round++) {
    const n = pts.length;
    const pairs = gap ? closePairs(pts, gap, Math.round(gap / step) + 3, closed) : [];
    for (let it = 0; it < 240; it++) {
      const from = closed ? 0 : 1;
      const to = closed ? n : n - 1;
      for (let i = from; i < to; i++) {
        const a = at(pts, i - 1, closed);
        const b = pts[i];
        const c = at(pts, i + 1, closed);
        const ex = a.x + c.x - 2 * b.x;
        const ey = a.y + c.y - 2 * b.y;
        const e = Math.hypot(ex, ey);
        if (e > limit) {
          const f = ((e - limit) / e) * 0.24;
          b.x += ex * f;
          b.y += ey * f;
          a.x -= ex * f * 0.5;
          a.y -= ey * f * 0.5;
          c.x -= ex * f * 0.5;
          c.y -= ey * f * 0.5;
        }
      }
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const a = pts[i];
        const b = at(pts, i + 1, closed);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1e-6;
        const f = ((d - step) / d) * 0.3;
        a.x += dx * f;
        a.y += dy * f;
        b.x -= dx * f;
        b.y -= dy * f;
      }
      if (it % 4 === 0) {
        for (const [i, j] of pairs) {
          const dx = pts[j].x - pts[i].x;
          const dy = pts[j].y - pts[i].y;
          const d = Math.hypot(dx, dy);
          if (d >= gap || d < 1e-6) continue;
          const f = ((gap - d) / d) * 0.12;
          pts[i].x -= dx * f;
          pts[i].y -= dy * f;
          pts[j].x += dx * f;
          pts[j].y += dy * f;
        }
      }
      const pull = round < 7 ? 0.004 : 0.0003;
      for (const p of pts) {
        p.x += (p.ox - p.x) * pull;
        p.y += (p.oy - p.y) * pull;
      }
    }
    pts = resample(pts, step, closed);
  }
  return pts;
}

/** 輕度平滑後重新等距，讓曲率連續 */
export function smoothClosed(pts, step, closed) {
  let out = pts;
  for (let k = 0; k < 3; k++) {
    out = out.map((p, i) => {
      if (!closed && (i === 0 || i === out.length - 1)) return p;
      const a = at(out, i - 1, closed);
      const c = at(out, i + 1, closed);
      return { ...p, x: (a.x + 4 * p.x + c.x) / 6, y: (a.y + 4 * p.y + c.y) / 6 };
    });
  }
  return resample(out, step, closed);
}

function blur(values, weights, sigma, closed) {
  const n = values.length;
  const r = Math.ceil(sigma * 3);
  return values.map((_, i) => {
    let sum = 0;
    let w = 0;
    for (let k = -r; k <= r; k++) {
      let j = i + k;
      if (closed) j = (j + n * 4) % n;
      else if (j < 0 || j >= n) continue;
      const g = Math.exp((-k * k) / (2 * sigma * sigma)) * weights[j];
      sum += values[j] * g;
      w += g;
    }
    return w > 1e-9 ? sum / w : null;
  });
}

/** 高斯平滑後的某個欄位 */
export const soften = (pts, key, sigma, closed) => blur(pts.map((p) => p[key]), pts.map(() => 1), sigma, closed);

/** 由高度資料推算路面高度：先平滑、補隧道與橋，再限制坡度 */
export function fitHeights(pts, step, maxGrade, closed, sigma) {
  const n = pts.length;
  let h = blur(pts.map((p) => p.raw), pts.map((p) => p.weight), sigma / step, closed);
  // 長隧道中間完全沒有可用的高度：兩端直線內插
  for (let i = 0; i < n; i++) {
    if (h[i] !== null) continue;
    let a = i;
    let b = i;
    while (a > 0 && h[a] === null) a--;
    while (b < n - 1 && h[b] === null) b++;
    const ha = h[a] ?? h[b];
    const hb = h[b] ?? ha;
    for (let k = a + 1; k < b; k++) h[k] = ha + ((hb - ha) * (k - a)) / (b - a);
  }
  const lim = maxGrade * step * 0.94;
  for (let it = 0; it < 6000; it++) {
    let worst = 0;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n;
      const d = h[j] - h[i];
      const over = Math.abs(d) - lim;
      if (over > 0) {
        worst = Math.max(worst, over);
        const f = Math.sign(d) * over * 0.5;
        h[i] += f;
        h[j] -= f;
      }
    }
    if (worst < 1e-4) break;
  }
  h = blur(h, h.map(() => 1), 22 / step, closed);
  pts.forEach((p, i) => { p.h = h[i]; });
}

/** 取一格一格的高度，存成 base64 的 16 位元整數（單位 0.1 公尺，減去最低點） */
export async function gridHeights([x0, y0, x1, y1], margin, cell, height) {
  const ox = Math.round(x0 - margin);
  const oy = Math.round(y0 - margin);
  const nx = Math.ceil((x1 + margin - ox) / cell) + 1;
  const ny = Math.ceil((y1 + margin - oy) / cell) + 1;
  const vals = await Promise.all(Array.from({ length: nx * ny }, (_, k) => height(ox + (k % nx) * cell, oy + Math.floor(k / nx) * cell)));
  // 高度資料偶爾有一格壞點（海上冒出一千多公尺的尖錐），比四周都高太多就換成鄰居的高度
  const safe = vals.map((v, k) => {
    const i = k % nx;
    const near = [i > 0 && k - 1, i < nx - 1 && k + 1, k - nx, k + nx].filter((q) => q !== false && vals[q] !== undefined).map((q) => vals[q]);
    const top = Math.max(...near);
    return Math.max(-25, v > top + 20 + cell * 0.5 ? top : v);
  });
  const base = Math.floor(safe.reduce((a, b) => Math.min(a, b), Infinity));
  const buf = Buffer.alloc(nx * ny * 2);
  safe.forEach((v, i) => buf.writeUInt16LE(Math.min(65535, Math.round((v - base) * 10)), i * 2));
  return { x: ox, y: oy, nx, ny, cell, base, data: buf.toString('base64') };
}
