/**
 * 烘焙「台北街頭」的人物模型：把 people/sculpt.mjs 的距離場轉成網格，
 * 計算骨架權重、體型變形與環境遮蔽，輸出 games/taipei-street/data/people.bin。
 * 用法：npm run build:people
 */
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { BONE, ARM_OUT } from '../games/taipei-street/view/skeleton.js';
import { clamp, mix, step, ball, makeBody, skin, headOnly, EYE, hair, shirt, pants, skirt, shoe, cap, helmet, pack, covered } from './people/sculpt.mjs';
import { simplify } from './people/simplify.mjs';

const { sin, cos, abs, min, max, hypot } = Math;

// ---------- 網格 ----------
const range = (a, b, s) => {
  const n = Math.ceil((b - a) / s);
  return Array.from({ length: n + 1 }, (_, i) => a + (i * (b - a)) / n);
};
/** 不等距座標軸：每段為 [起點, 間距]，最後一段只有終點 */
const axis = (...segs) => {
  const out = [];
  for (let i = 0; i < segs.length - 1; i++) out.push(...range(segs[i][0], segs[i + 1][0], segs[i][1]).slice(i ? 1 : 0));
  return out;
};
const mirror = (half) => [...half.slice(half[0] === 0 ? 1 : 0).map((v) => -v).reverse(), ...half];
const grad = (f, [x, y, z], e) => [(f(x + e, y, z) - f(x - e, y, z)) / (2 * e), (f(x, y + e, z) - f(x, y - e, z)) / (2 * e), (f(x, y, z + e) - f(x, y, z - e)) / (2 * e)];
const unit = (v) => {
  const l = hypot(...v) || 1;
  return v.map((k) => k / l);
};

/** surface nets：座標軸可不等距，頂點會貼回真正的表面 */
function polygonize(f, xs, ys, zs) {
  const axes = [xs, ys, zs];
  const [nx, ny, nz] = axes.map((a) => a.length);
  const val = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = f(xs[i], ys[j], zs[k]);
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [i, j, k];
    let n = 0;
    const s = [0, 0, 0];
    const edge = (a, b, e, u) => {
      const d = [a, b, e];
      const v0 = val[at(i + a, j + b, k + e)];
      d[u]++;
      const v1 = val[at(i + d[0], j + d[1], k + d[2])];
      if (v0 < 0 === v1 < 0) return;
      const q = [xs[i + a], ys[j + b], zs[k + e]];
      q[u] = mix(q[u], axes[u][c[u] + 1], v0 / (v0 - v1));
      for (let m = 0; m < 3; m++) s[m] += q[m];
      n++;
    };
    for (const a of [0, 1]) for (const b of [0, 1]) {
      edge(0, a, b, 0);
      edge(a, 0, b, 1);
      edge(a, b, 0, 2);
    }
    if (!n) continue;
    id[at(i, j, k)] = pos.length;
    let p = s.map((v) => v / n);
    const lim = min(xs[i + 1] - xs[i], ys[j + 1] - ys[j], zs[k + 1] - zs[k]) * 0.6;
    const p0 = p;
    for (let t = 0; t < 3; t++) {
      const d = f(...p);
      const g = grad(f, p, 0.0008);
      const l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1;
      p = p.map((v, m) => clamp(v - (d * g[m]) / l, p0[m] - lim, p0[m] + lim));
    }
    pos.push(p);
  }
  const tri = [];
  const quad = (a, b, c, d, flip) => {
    if (min(a, b, c, d) < 0) return;
    const q = flip ? [a, d, c, b] : [a, b, c, d];
    const L = (m, n) => hypot(pos[m][0] - pos[n][0], pos[m][1] - pos[n][1], pos[m][2] - pos[n][2]);
    if (L(q[0], q[2]) < L(q[1], q[3])) tri.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    else tri.push([q[1], q[2], q[3]], [q[1], q[3], q[0]]);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = val[at(i, j, k)] < 0;
    if (v !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !v);
    if (v !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !v);
    if (v !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !v);
  }
  return { pos, tri };
}

/** 保留 keep(x,y,z) > 0 的部分，邊界切得平整 */
function cut(m, keep) {
  const val = m.pos.map((p) => keep(...p));
  const pos = [];
  const map = new Map();
  const vert = (i) => {
    if (!map.has(i)) map.set(i, pos.push(m.pos[i]) - 1);
    return map.get(i);
  };
  const between = (i, j) => {
    const key = i < j ? `${i},${j}` : `${j},${i}`;
    if (!map.has(key)) {
      const t = val[i] / (val[i] - val[j]);
      map.set(key, pos.push(m.pos[i].map((v, c) => mix(v, m.pos[j][c], t))) - 1);
    }
    return map.get(key);
  };
  const tri = [];
  for (const t of m.tri) {
    const inside = t.filter((i) => val[i] > 0).length;
    if (!inside) continue;
    if (inside === 3) {
      tri.push(t.map(vert));
      continue;
    }
    const poly = [];
    for (let e = 0; e < 3; e++) {
      const [i, j] = [t[e], t[(e + 1) % 3]];
      if (val[i] > 0) poly.push(vert(i));
      if (val[i] > 0 !== val[j] > 0) poly.push(between(i, j));
    }
    for (let e = 2; e < poly.length; e++) tri.push([poly[0], poly[e - 1], poly[e]]);
  }
  return { pos, tri };
}

// ---------- 骨架權重 ----------
const armSide = (y, a, B) => (a - (B.sh[2] - 0.017)) * 0.968 + (y - 1.31) * 0.252;
const reach = (y, z, B) => (y - B.sh[1]) * -cos(ARM_OUT) + (abs(z) - B.sh[2]) * sin(ARM_OUT);
function weigh([x, y, z], B, kind) {
  const w = new Float32Array(17);
  if (kind === 'head') {
    const n = step(1.6, 1.535, y) * step(0.05, 0, x - (y - 1.53) * 1.2);
    const c = step(1.52, 1.465, y);
    w[BONE.head] = 1 - max(n, c);
    w[BONE.neck] = max(n, c) * (1 - c);
    w[BONE.chest] = max(n, c) * c;
    return w;
  }
  if (kind === 'hair') {
    const c = step(1.56, 1.42, y) * 0.85;
    w[BONE.head] = 1 - c;
    w[BONE.chest] = c;
    return w;
  }
  const a = abs(z);
  const side = z > 0 ? 0 : 3;
  const low = kind === 'pants' || kind === 'skirt' || kind === 'shoe';
  let rest = 1;
  const arm = low ? 0 : step(-0.032, 0.066, armSide(y, a, B)) * step(0.7, 0.8, y + a * 0.5);
  if (arm > 0) {
    const u = reach(y, z, B);
    const el = step(0.245, 0.325, u);
    const wr = step(0.525, 0.56, u);
    w[BONE.armR + side] = arm * (1 - el);
    w[BONE.foreR + side] = arm * el * (1 - wr);
    w[BONE.handR + side] = arm * el * wr;
    rest -= arm;
  }
  const leg = step(1, 0.83, y - (kind === 'skirt' ? 0.02 : 0));
  const right = kind === 'skirt' ? step(-0.13, 0.13, z) : kind === 'shirt' ? step(-0.08, 0.08, z) : step(-0.02, 0.02, z);
  const kn = step(0.565, 0.435, y) * (kind === 'skirt' ? 0.25 : 1);
  const an = kind === 'shoe' ? step(0.13, 0.085, y) : kind === 'pants' ? step(0.1, 0, y) * 0.35 : step(0.12, 0.07, y);
  for (const [s, k] of [[0, right], [3, 1 - right]]) {
    const v = rest * leg * k;
    w[BONE.thighR + s] = v * (1 - kn);
    w[BONE.shinR + s] = v * kn * (1 - an);
    w[BONE.footR + s] = v * kn * an;
  }
  rest *= 1 - leg;
  const s1 = step(1, 1.12, y);
  const s2 = step(1.14, 1.3, y);
  const s3 = step(1.46, 1.53, y);
  const s4 = step(1.55, 1.62, y);
  w[BONE.hips] = rest * (1 - s1);
  w[BONE.spine] = rest * s1 * (1 - s2);
  w[BONE.chest] = rest * s2 * (1 - s3);
  w[BONE.neck] = rest * s3 * (1 - s4);
  w[BONE.head] = rest * s4;
  return w;
}

// ---------- 輸出 ----------
const chunks = [];
let offset = 0;
const push = (arr) => {
  const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  const pad = (4 - (b.length % 4)) % 4;
  const at = offset;
  chunks.push(b, Buffer.alloc(pad));
  offset += b.length + pad;
  return at;
};
const list = [];
const i8 = (v) => Math.round(clamp(v, -1, 1) * 127);

/**
 * 寫出一個零件。sdf(B) 回傳該體型的距離場，用來算法線與體型變形。
 * paint(p) 回傳 [紅潤, 遮罩, 附加]，都在 0～1。
 */
// 各零件簡化後的面數上限 [近, 遠]
const BUDGET = {
  bust: [800, 110], nape: [500, 70], trunk: [2200, 320], arm: [1500, 200], leg: [1500, 200], hand: [2800, 200], head: [6500, 760], eye: [400, 100], hair: [4200, 420],
  'hair-long': [5200, 560], 'top-tee': [2600, 420], 'top-long': [4400, 600], 'top-tank': [2400, 380], collar: [1900, 160], pants: [3800, 460], shorts: [2400, 340],
  skirt: [1700, 260], shoe: [1900, 170], chain: [1400, 1400], cap: [1800, 240], helmet: [1300, 260], pack: [900, 160]
};
/** 五官與手指保留較多面 */
const detail = (x, y, z) => (y > 1.5 && x > 0.055 && abs(z) < 0.055 && y < 1.7 ? 14 : 1);
function emit(name, m, sdf, B, { kind = 'body', bone = null, morph = true, eps = 0.0015, paint = () => [0, 0, 0], ao = 1 } = {}) {
  const [, part, lod] = name.split('_');
  m = simplify(m, (BUDGET[part] || BUDGET[part.split('-')[0]])[lod === 'hi' ? 0 : 1], part === 'head' ? detail : undefined);
  const f = sdf(B);
  const targets = [morph && sdf(makeBody(B.sex, 1, 0)), morph && sdf(makeBody(B.sex, 0, 1))];
  const n = m.pos.length;
  if (n > 65535) throw new Error(`${name} 頂點過多 ${n}`);
  const P = new Int16Array(n * 4);
  const [N, H, HN, M, MN] = Array.from({ length: 5 }, () => new Int8Array(n * 4));
  const [SI, SW] = [new Uint8Array(n * 4), new Uint8Array(n * 4)];
  m.pos.forEach((p, i) => {
    const g = unit(grad(f, p, eps));
    let o = 0;
    for (const d of [0.006, 0.014, 0.028, 0.05, 0.08]) o += clamp((d - f(p[0] + g[0] * d, p[1] + g[1] * d, p[2] + g[2] * d)) / d) * 0.2;
    const [red, mask, aux] = paint(p);
    P.set([...p.map((v) => Math.round(v * 16000)), 0], i * 4);
    N.set([...g.map(i8), i8(1 - o * 0.95 * ao)], i * 4);
    targets.forEach((target, k) => {
      let t = 0;
      let gn = g;
      if (target) {
        // 腋下附近限制位移，避免推到手臂另一側
        const lim = kind === 'pants' || kind === 'skirt' ? 0.125 : mix(0.022, 0.125, step(-0.015, -0.06, armSide(p[1], abs(p[2]), B)));
        for (let s = 0; s < 14; s++) t = clamp(t - target(p[0] + g[0] * t, p[1] + g[1] * t, p[2] + g[2] * t) * 0.85, -0.03, lim);
        gn = unit(grad(target, p.map((v, c) => v + g[c] * t), eps));
      }
      (k ? M : H).set([...g.map((v) => i8((v * t) / 0.127)), i8(clamp(k ? mask : max(red, aux)))], i * 4);
      (k ? MN : HN).set([...gn.map((v, c) => i8((v - g[c]) / 2)), 0], i * 4);
    });
    let w;
    if (bone) {
      w = new Float32Array(17);
      w[BONE[bone]] = 1;
    } else w = weigh(p, B, kind);
    const best = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4);
    const sum = best.reduce((a, b) => a + w[b], 0) || 1;
    const q = best.map((b) => Math.round((w[b] / sum) * 255));
    q[0] += 255 - q.reduce((a, b) => a + b, 0);
    SI.set(best, i * 4);
    SW.set(q, i * 4);
  });
  const idx = Uint16Array.from(m.tri.flat());
  const at = Object.fromEntries(Object.entries({ P, N, H, HN, M, MN, SI, SW, I: idx }).filter(([k]) => morph || !/^MN|HN$/.test(k)).map(([k, a]) => [k, push(a)]));
  list.push({ name, n, i: idx.length, at });
}

const skinPaint = (B) => ([x, y, z]) => {
  const a = abs(z);
  const near = (cx, cy, cz, r) => Math.exp(-((hypot(x - cx, y - cy, a - cz) / r) ** 2));
  if (y > 1.5) {
    const red = max(near(0.075, 1.607, 0.04, 0.022) * 0.7, near(0.105, 1.612, 0, 0.016) * 0.75, near(-0.005, 1.635, 0.083, 0.03) * 0.9, near(0.085, 1.545, 0, 0.014) * 0.3);
    // 鬍子生長範圍
    const jaw = step(1.6, 1.578, y - max(0, 0.03 - x) * 1.1) * step(1.5, 1.53, y) * step(-0.03, 0.015, x);
    const lip = Math.exp(-(((y - 1.592) / 0.006) ** 2)) * step(0.03, 0.02, a) * step(0.06, 0.08, x);
    // 頭皮範圍（與鬍子共用遮罩，畫面依位置區分）
    if (y > 1.606 || x < -0.035) return [red, step(0, 0.012, covered(x, y, z)), 0];
    return [red, max(jaw, lip), 0];
  }
  const tip = near(B.wr[0] + 0.02, B.wr[1] - 0.12, B.wr[2] + 0.07, 0.06) * 0.8;
  return [max(tip, near(0.04, 0.5, B.leg[4][2], 0.05) * 0.5, near(-0.03, B.el[1], B.el[2], 0.04) * 0.6), 0, 0];
};

const wrap = (f, ...extra) => (B) => (x, y, z) => f(x, y, z, B, ...extra);

function person(sex, lod) {
  const B = makeBody(sex);
  const hi = lod === 'hi';
  const c = hi ? 0.0145 : 0.024;
  const name = (k) => `${sex}_${k}_${lod}`;
  const skinOf = wrap(skin);
  const armOut = (x, y, z) => armSide(y, abs(z), B) - 0.03;
  const o = { paint: skinPaint(B), eps: hi ? 0.0025 : 0.004 };

  // 皮膚：整副身體一次成形，再切成不同衣服會露出的部位
  const whole = polygonize(skinOf(B), range(-0.2, 0.2, c * 0.9), range(0.05, 1.6, c), mirror(range(0, 0.56, c * 0.9)));
  emit(name('bust'), cut(whole, (x, y, z) => min(y - 1.36, (hi ? 1.522 : 1.545) - y, 0.004 - armOut(x, y, z))), skinOf, B, o);
  // 衣領內的脖子與鎖骨，避免皮膚從衣服底下穿出
  emit(name('nape'), cut(whole, (x, y, z) => min((hi ? 1.522 : 1.545) - y, y - 1.36, 0.004 - armOut(x, y, z), 0.016 - ball(x, y, z, 0, 1.525, 0, 0.102, sex === 'f' ? 0.092 : 0.077, sex === 'f' ? 0.086 : 0.081))), skinOf, B, o);
  emit(name('trunk'), cut(whole, (x, y, z) => min(y - 0.9, 1.362 - y, 0.002 - armOut(x, y, z))), skinOf, B, o);
  emit(name('arm'), cut(whole, (x, y, z) => min(armOut(x, y, z), 0.532 - reach(y, z, B), y + abs(z) * 0.5 - 0.7)), skinOf, B, o);
  emit(name('leg'), cut(whole, (x, y, z) => min(0.62 - y, 0.24 - abs(z))), skinOf, B, o);

  const hc = hi ? 0.0052 : 0.011;
  const right = cut(polygonize(skinOf(B), range(-0.075, 0.105, hc), range(B.wr[1] - 0.2, B.wr[1] + 0.05, hc), range(B.wr[2] - 0.05, B.wr[2] + 0.17, hc)), (x, y, z) => reach(y, z, B) - 0.52);
  const n = right.pos.length;
  emit(name('hand'), { pos: [...right.pos, ...right.pos.map((p) => [p[0], p[1], -p[2]])], tri: [...right.tri, ...right.tri.map((t) => [t[0] + n, t[2] + n, t[1] + n])] }, skinOf, B, { ...o, eps: hi ? 0.001 : 0.003 });

  // 頭：五官處加密，眼睛開口沿眼形切開
  const head = hi
    ? polygonize(skinOf(B), axis([-0.13, 0.009], [0.04, 0.006], [0.062, 0.0036], [0.128]), axis([1.49, 0.009], [1.535, 0.0055], [1.562, 0.0033], [1.622, 0.0045], [1.638, 0.0024], [1.664, 0.005], [1.69, 0.009], [1.79]), mirror(axis([0, 0.0034], [0.052, 0.006], [0.105])))
    : polygonize(skinOf(B), axis([-0.13, 0.013], [0.05, 0.006], [0.13]), axis([1.49, 0.01], [1.55, 0.006], [1.68, 0.012], [1.8]), mirror(axis([0, 0.0065], [0.05, 0.01], [0.12])));
  const slot = (x, y, z) => {
    const e = (abs(z) - EYE[2]) / 0.0132;
    const v = y - EYE[1] - e * 0.0009;
    const up = (sex === 'f' ? 0.0052 : 0.0037) * (1 - abs(e) ** 2.4);
    return x < 0.06 || abs(e) > 1.1 ? 0.01 : max(v - up, -v - 0.0036 * (1 - e * e));
  };
  emit(name('head'), cut(hi ? cut(head, slot) : head, (x, y) => y - 1.512), skinOf, B, { kind: 'head', paint: skinPaint(B), eps: hi ? 0.0007 : 0.0022, ao: 0.8 });
  if (hi) {
    const eye = () => (x, y, z) => ball(x, y, abs(z), EYE[0], EYE[1], EYE[2], 0.0133);
    const e = polygonize(eye(), range(0.068, 0.09, 0.003), range(1.633, 1.666, 0.003), mirror(range(0.014, 0.049, 0.003)));
    emit(name('eye'), cut(e, (x) => x - 0.0745), eye, B, { bone: 'head', morph: false, eps: 0.001, ao: 0 });
  }

  // 項鍊：繞著脖子貼在皮膚上
  if (hi) {
    const N = 90;
    const pos = [];
    const tri = [];
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const front = (1 + cos(t)) / 2;
      let p = [mix(-0.085, 0.09, front), mix(1.512, 1.375, front ** 1.5), sin(t) * 0.082];
      for (let s = 0; s < 30; s++) {
        const d = skin(...p, B) - 0.0015;
        const g = grad(skinOf(B), p, 0.002);
        p = p.map((v, c) => v - d * g[c] * 0.7);
      }
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * Math.PI * 2;
        const e = cos(a) * 0.0024;
        pos.push([p[0] + cos(t) * e, p[1] + sin(a) * 0.0024, p[2] + sin(t) * e]);
        const [q, u] = [i * 6 + j, i * 6 + ((j + 1) % 6)];
        const [v, w] = [((i + 1) % N) * 6 + j, ((i + 1) % N) * 6 + ((j + 1) % 6)];
        tri.push([q, u, v], [u, w, v]);
      }
    }
    emit(name('chain'), { pos, tri }, skinOf, B, { eps: 0.002, ao: 0 });
  }

  for (const s of sex === 'm' ? ['crew', 'short', 'thin', 'long'] : ['short', 'long', 'bob', 'bun']) {
    const hf = wrap(hair, s);
    const k = hi ? 0.0062 : 0.011;
    const g = polygonize(hf(B), range(-0.17, 0.14, k), range(s === 'long' ? 1.33 : 1.53, 1.83, k), mirror(range(0, 0.13, k)));
    const lift = (x, y, z) => headOnly(x, y, z, B);
    emit(name(`hair-${s}`), cut(g, (...p) => lift(...p) - (hi ? 0.0012 : 0.002)), hf, B, { kind: 'hair', eps: hi ? 0.0022 : 0.005, morph: false, paint: (p) => [0, 0, (lift(...p) - 0.001) / 0.02] });
  }

  // 上衣：領口、袖口與下襬都切成俐落的邊
  for (const type of ['tee', 'long', 'tank']) {
    const sf = wrap(shirt, type);
    const hem = sex === 'f' ? 0.93 : 0.895;
    const keep = (x, y, z) => {
      const neck = type === 'tank' ? ball(x, y, z, 0.03, 1.5, 0, 0.115, 0.115, 0.09) : ball(x, y, z, 0, 1.525, 0, 0.102, sex === 'f' ? 0.092 : 0.077, sex === 'f' ? 0.086 : 0.081);
      const e = min(y - hem, neck);
      // 袖口只切手臂，不碰到身體
      const torso = (0.02 - armSide(y, abs(z), B)) * 2;
      if (type === 'tee') return min(e, max(0.19 - reach(y, z, B), torso));
      if (type === 'long') return min(e, max(0.528 - reach(y, z, B), torso));
      return min(e, torso, 0.112 + max(0, 1.4 - y) * 0.55 - abs(z) + (y < 1.27 ? (1.27 - y) * 2 : 0));
    };
    const g = polygonize(sf(B), range(-0.24, 0.24, c * 0.92), range(0.85, 1.56, c), mirror(range(0, 0.52, c * 0.92)));
    emit(name(`top-${type}`), cut(g, keep), sf, B, { kind: 'shirt', eps: hi ? 0.0035 : 0.006, paint: (p) => [0, 0, keep(...p) / 0.1] });
  }
  // 襯衫翻領：沿脖子一圈，外緣貼著衣服往下摺，前緣收成領尖
  {
    const sf = wrap(shirt, 'tee');
    const N = hi ? 56 : 20;
    const R = hi ? 6 : 3;
    const pos = [];
    const tri = [];
    const rim = []; // 每個頂點到領緣的距離，用來畫車線
    const neck = sex === 'f' ? 0.058 : 0.069;
    for (let i = 0; i <= N; i++) {
      const t = 0.3 + (i / N) * (Math.PI * 2 - 0.6);
      const front = (1 + cos(t)) / 2;
      const tipK = step(0.75, 0.97, front);
      const top = [-0.016 + cos(t) * (neck + 0.012), 1.525 - front * 0.052, sin(t) * neck];
      const len = 0.036 + tipK * 0.026;
      let low = [top[0] + cos(t) * 0.03 + tipK * 0.012, top[1] - len, top[2] * 1.22 + Math.sign(sin(t)) * tipK * 0.012];
      for (let s = 0; s < 25; s++) {
        const d = sf(B)(...low) - 0.0095;
        const g = grad(sf(B), low, 0.003);
        low = low.map((v, c) => v - d * g[c] * 0.6);
      }
      for (let j = 0; j <= R; j++) {
        const k = j / R;
        const puff = sin(k * Math.PI) * 0.011;
        rim.push(min((1 - k) * len, min(i, N - i) * 0.007));
        pos.push([mix(top[0], low[0], k) + cos(t) * puff, mix(top[1], low[1], k) + puff, mix(top[2], low[2], k) + sin(t) * puff]);
        if (i < N && j < R) {
          const q = i * (R + 1) + j;
          tri.push([q, q + R + 1, q + 1], [q + 1, q + R + 1, q + R + 2]);
        }
      }
    }
    const nearest = (p) => pos.reduce((b, q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); return d < b[0] ? [d, i] : b; }, [9, 0])[1];
    emit(name('collar'), { pos, tri }, sf, B, { kind: 'shirt', eps: 0.006, ao: 0.4, paint: (p) => [0, 0, rim[nearest(p)] / 0.1] });
  }

  for (const type of ['pants', 'shorts']) {
    const end = type === 'shorts' ? 0.5 : 0.032;
    const keep = (x, y) => min(y - end - (type === 'pants' ? max(0, x) * 0.12 : 0), 1.045 - y);
    const g = polygonize(wrap(pants, type)(B), range(-0.22, 0.22, c * 0.92), range(end - 0.05, 1.12, c), mirror(range(0, 0.25, c * 0.92)));
    emit(name(type), cut(g, keep), wrap(pants, type), B, { kind: 'pants', eps: hi ? 0.0035 : 0.006, paint: (p) => [0, 0, keep(...p) / 0.1] });
  }
  if (sex === 'f') {
    const keep = (x, y) => min(y - 0.53, 1.06 - y);
    emit(name('skirt'), cut(polygonize(wrap(skirt)(B), range(-0.27, 0.27, c), range(0.47, 1.12, c * 1.5), mirror(range(0, 0.29, c))), keep), wrap(skirt), B, { kind: 'skirt', eps: 0.004, paint: (p) => [0, 0, keep(...p) / 0.1] });
  }
  const k = hi ? 0.0075 : 0.013;
  emit(name('shoe'), cut(polygonize(wrap(shoe)(B), range(-0.13, 0.22, k * 1.15), range(-0.02, 0.17, k), mirror(range(0.004, 0.17, k))), (x, y) => 0.118 - y), wrap(shoe), B, { kind: 'shoe', morph: false, eps: 0.0016 });
}
function gear(lod) {
  const B = makeBody('m');
  const c = lod === 'hi' ? 0.008 : 0.014;
  const rigid = (name, f, xs, ys, zs, bone) => emit(`u_${name}_${lod}`, polygonize(wrap(f)(B), xs, ys, zs), wrap(f), B, { bone, morph: false, eps: 0.002 });
  rigid('cap', cap, range(-0.16, 0.2, c * 0.8), range(1.62, 1.84, c * 0.62), mirror(range(0, 0.13, c * 0.8)), 'head');
  rigid('helmet', helmet, range(-0.17, 0.16, c), range(1.54, 1.84, c), mirror(range(0, 0.15, c)), 'head');
  rigid('pack', pack, range(-0.34, -0.12, c * 1.3), range(0.98, 1.46, c * 1.6), mirror(range(0, 0.18, c * 1.3)), 'chest');
}

if (isMainThread) {
  const jobs = [['m', 'hi'], ['f', 'hi'], ['m', 'lo'], ['f', 'lo'], ['gear', 'hi'], ['gear', 'lo']];
  const parts = await Promise.all(jobs.map((job) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: job }).once('message', done).once('error', fail);
  })));
  const all = [];
  const data = [];
  let base = 0;
  for (const p of parts) {
    for (const q of p.list) all.push({ ...q, at: Object.fromEntries(Object.entries(q.at).map(([k, v]) => [k, v + base])) });
    data.push(p.data);
    base += p.data.length;
  }
  const head = Buffer.from(JSON.stringify(all));
  const pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(head.length + pad.length);
  const out = Buffer.concat([size, head, pad, ...data]);
  fs.mkdirSync(new URL('../games/taipei-street/data/', import.meta.url), { recursive: true });
  fs.writeFileSync(new URL('../games/taipei-street/data/people.bin', import.meta.url), out);
  for (const q of all) console.log(`${q.name.padEnd(16)} ${String(q.n).padStart(6)} 頂點 ${String(q.i / 3).padStart(6)} 面`);
  console.log(`共 ${all.length} 個零件，${(out.length / 1048576).toFixed(2)} MB`);
} else {
  const [who, lod] = workerData;
  if (who === 'gear') gear(lod);
  else person(who, lod);
  parentPort.postMessage({ list, data: Buffer.concat(chunks) });
}
