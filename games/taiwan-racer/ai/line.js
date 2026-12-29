import { G, clamp } from '../config.js';

/**
 * 走線：在路寬內找出彎曲程度最小的路徑（外—內—外切線），再依抓地力與煞車距離算每一點的速度。
 * 每 4 公尺一個節點；先從粗的間隔開始調，再逐步變細，幾毫秒就能算完。
 */
export const NODE = 4;

export function racingLine(track, margin = 0.7) {
  const n = track.closed ? Math.round(track.length / NODE) : Math.floor(track.length / NODE) + 1;
  const gap = track.closed ? track.length / n : NODE;
  const cx = new Float64Array(n);
  const cz = new Float64Array(n);
  const nx = new Float64Array(n);
  const nz = new Float64Array(n);
  const room = new Float64Array(n);
  const p = {};
  for (let i = 0; i < n; i++) {
    track.at(i * gap, p);
    cx[i] = p.x;
    cz[i] = p.z;
    nx[i] = -p.tz;
    nz[i] = p.tx;
    // 內側不能超過彎道圓心
    room[i] = Math.min(p.half - margin, Math.abs(p.k) > 0.02 ? 0.62 / Math.abs(p.k) : 99);
  }
  const d = new Float64Array(n);
  for (const stride of [10, 5, 2, 1]) {
    const m = track.closed ? Math.floor(n / stride) : Math.floor((n - 1) / stride) + 1;
    const id = (j) => (track.closed ? (((j % m) + m) % m) * stride : clamp(j, 0, m - 1) * stride);
    for (let sweep = 0; sweep < 90; sweep++) {
      for (let j = track.closed ? 0 : 2; j < (track.closed ? m : m - 2); j++) {
        const i = id(j);
        let qx = 0;
        let qz = 0;
        for (const [k, w] of KERNEL) {
          const o = id(j + k);
          qx += (cx[o] + nx[o] * d[o]) * w;
          qz += (cz[o] + nz[o] * d[o]) * w;
        }
        const want = (qx - cx[i]) * nx[i] + (qz - cz[i]) * nz[i];
        d[i] += (clamp(want, -room[i], room[i]) - d[i]) * 1.15;
        d[i] = clamp(d[i], -room[i], room[i]);
      }
    }
    // 把粗節點之間補滿，給下一層當起點
    for (let j = 0; j < (track.closed ? m : m - 1); j++) {
      const a = id(j);
      const b = track.closed && j === m - 1 ? n : id(j + 1);
      for (let i = a + 1; i < b; i++) {
        const t = (i - a) / (b - a);
        d[i] = d[a] + (d[b % n] - d[a]) * t;
      }
    }
  }
  const k = new Float64Array(n);
  const get = (i) => (track.closed ? (i + n) % n : clamp(i, 0, n - 1));
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [get(i - 1), i, get(i + 1)];
    const pt = (q) => [cx[q] + nx[q] * d[q], cz[q] + nz[q] * d[q]];
    const [A, B, C] = [pt(a), pt(b), pt(c)];
    const u = Math.atan2(B[1] - A[1], B[0] - A[0]);
    const v = Math.atan2(C[1] - B[1], C[0] - B[0]);
    const l = (Math.hypot(B[0] - A[0], B[1] - A[1]) + Math.hypot(C[0] - B[0], C[1] - B[1])) / 2 || 1;
    k[i] = a === b || b === c ? 0 : Math.atan2(Math.sin(v - u), Math.cos(v - u)) / l;
  }
  const smooth = k.map((_, i) => (k[get(i - 1)] + 2 * k[i] + k[get(i + 1)]) / 4);
  return { n, gap, d, k: smooth, closed: track.closed };
}
const KERNEL = [[-2, -1 / 6], [-1, 4 / 6], [1, 4 / 6], [2, -1 / 6]];

/** 每個節點的目標速度：過彎極限與煞車距離取較小者 */
export function speedPlan(track, line, spec, grip = 1) {
  const { n, gap, k, closed } = line;
  const mu = spec.mu * grip * 0.95;
  const v = new Float64Array(n);
  const p = {};
  const grade = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const c = Math.abs(k[i]);
    const left = c - mu * spec.aero * G;
    v[i] = left > 1e-5 ? Math.min(spec.vmax * 1.15, Math.sqrt((mu * G) / left)) : spec.vmax * 1.15;
    grade[i] = track.at(i * gap, p).grade;
  }
  const back = closed ? 2 * n : n - 1;
  for (let j = back - 1; j >= 0; j--) {
    const i = j % n;
    const o = (i + 1) % n;
    const used = clamp((v[i] ** 2 * Math.abs(k[i])) / (mu * G), 0, 0.95);
    const stop = mu * G * 0.78 * Math.sqrt(1 - used * used) + G * 0.75 * grade[i];
    v[i] = Math.min(v[i], Math.sqrt(v[o] ** 2 + 2 * Math.max(2, stop) * gap));
  }
  return v;
}

/** 依走線與動力估算跑完全程的秒數；用來替 AI 調整配速，也用來比較各車的實力 */
export function estimateTime(track, line, spec, { grip = 1, power = 1, laps = 1 } = {}) {
  const v = speedPlan(track, line, spec, grip);
  const { n, gap, closed } = line;
  const from = closed ? 0 : Math.round(track.start / gap);
  const to = closed ? n * laps : Math.round(track.finish / gap);
  const p = {};
  let u = 4;
  let t = 0;
  for (let j = from; j < to; j++) {
    const i = j % n;
    const grade = track.at(i * gap, p).grade;
    const a = Math.min(spec.launch, spec.power / Math.max(u, 1)) * power - spec.drag * u * u - G * 0.75 * grade;
    u = Math.min(v[i], Math.sqrt(Math.max(9, u * u + 2 * a * gap)));
    t += gap / u;
  }
  return t;
}

/** 取節點陣列在 s 的內插值 */
export function sampleLine(line, arr, s) {
  const f = s / line.gap;
  const i = Math.floor(f);
  const t = f - i;
  if (line.closed) {
    const a = ((i % line.n) + line.n) % line.n;
    return arr[a] + (arr[(a + 1) % line.n] - arr[a]) * t;
  }
  const a = clamp(i, 0, line.n - 1);
  const b = clamp(i + 1, 0, line.n - 1);
  return arr[a] + (arr[b] - arr[a]) * clamp(t, 0, 1);
}
