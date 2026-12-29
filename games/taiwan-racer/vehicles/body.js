import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket, loft, split, smax, polygon } from './mesh.js';
import { SHAPES } from './shapes.js';
import { addKit } from './kit.js';
import { clamp } from '../config.js';

/**
 * 由造型表組出車身：放樣 → 切輪拱 → 切燈與進氣口 → 車窗 → 板縫 → 空力套件。
 * 產出依材質分開的幾何：paint 烤漆、glass 玻璃、trim 深色件、carbon 碳纖、head 頭燈、tail 尾燈。
 */
const EDGE = 4 / 7; // 車艙第四個控制點（車頂邊線）在截面上的位置

function bodyRows(shape) {
  const F = shape.body[0][0];
  const B = -shape.body.at(-1)[0];
  const bow = (x, f) => {
    // 俯視時車頭車尾是圓弧，不是一刀切平
    const k = f > 0 ? shape.bow[0] * (f / F) ** 5 : -shape.bow[1] * (-f / B) ** 6;
    return f - k * (x / 0.95) ** 2;
  };
  return shape.body.map((s) => {
    const f = s[0];
    if (s.length === 3) return [0, 0.7, 1, 0.98, 0.95, 0.9, 0.76, 0.5, 0.24, 0].map((k) => [s[2] * k, s[1], bow(s[2] * k, f)]);
    const [, b, sx, mx, my, hx, hy, cy] = s;
    return [
      [0, b],
      [sx * 0.74, b],
      [sx, b + 0.004],
      [sx + (mx - sx) * 0.42, b + (my - b) * 0.36],
      [mx, my],
      [mx * 0.985, my + (hy - my) * 0.55],
      [hx, hy],
      [hx * 0.64, hy + (cy - hy) * 0.62],
      [hx * 0.3, cy],
      [0, cy]
    ].map(([x, y]) => [x, y, bow(x, f)]);
  });
}

const cabinRows = (shape) => shape.cabin.map(([f, bx, by, ex, ey, cy]) => [
  [bx, by, f],
  [bx * 0.62 + ex * 0.38 + 0.012, by + (ey - by) * 0.42, f],
  [bx * 0.2 + ex * 0.8 + 0.01, by + (ey - by) * 0.84, f],
  [ex, ey, f],
  [ex * 0.72, cy - (cy - ey) * 0.28, f],
  [ex * 0.36, cy - (cy - ey) * 0.04, f],
  [0, cy, f]
]);

/** 對清單裡每一塊曲面都切一次；回傳裡面的部分與切口，清單只留外面 */
function carve(skins, fn) {
  const taken = [];
  const cuts = [];
  for (let i = skins.length - 1; i >= 0; i--) {
    const r = split(skins[i], fn);
    if (r.inside.tris.length) {
      taken.push(r.inside);
      cuts.push(...r.cuts);
      if (r.outside.tris.length) skins[i] = r.outside;
      else skins.splice(i, 1);
    }
  }
  return { taken, cuts };
}

/** 往內推；dir 是固定方向，沒有時沿法線（車窗與燈殼） */
const inward = (v, depth, dir) => (dir
  ? [Math.max(0, v[0] + dir[0] * depth), v[1] + dir[1] * depth, v[2] + dir[2] * depth]
  : [Math.max(0, v[0] - v[3] * depth), v[1] - v[4] * depth, v[2] - v[5] * depth]);
const sink = (skin, depth, dir) => ({ ...skin, verts: skin.verts.map((v) => [...inward(v, depth, dir), ...v.slice(3)]) });

/** 每個三角形切成四個；燈條與光環很細，網格要夠密才不會斷掉 */
function refine(skin, times) {
  let { verts, tris } = skin;
  for (let k = 0; k < times; k++) {
    const mids = new Map();
    const next = verts.slice();
    const mid = (a, b) => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (!mids.has(key)) {
        mids.set(key, next.length);
        next.push(verts[a].map((x, i) => (x + verts[b][i]) / 2));
      }
      return mids.get(key);
    };
    tris = tris.flatMap(([a, b, c]) => {
      const [x, y, z] = [mid(a, b), mid(b, c), mid(c, a)];
      return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]];
    });
    verts = next;
  }
  return { ...skin, verts, tris };
}

/** 板縫：沿邊界切出很細的一圈黑線 */
function seam(skins, fn, out, w = 0.0035) {
  const { taken } = carve(skins, (...p) => fn(...p) - w);
  const inner = [...taken];
  const kept = [];
  for (const s of inner) {
    const r = split(s, (...p) => fn(...p) + w);
    if (r.inside.tris.length) kept.push(r.inside);
    if (r.outside.tris.length) out.trim.skin(r.outside, '#050506', { shift: -0.003 });
  }
  skins.push(...kept);
}

/**
 * detail：2 是車庫與玩家的車（最細），1 是對手，0 是遠處。
 */
export function buildBody(car, detail = 2) {
  const shape = SHAPES[car.id];
  const out = Object.fromEntries(['paint', 'glass', 'trim', 'carbon', 'head', 'tail'].map((k) => [k, new Bucket()]));
  const [nu, nv] = [[24, 12], [46, 22], [88, 42]][detail];
  // 車頭車尾曲率大，取樣加密
  const ease = (t) => t + Math.sin(t * Math.PI * 2) * -0.055;
  const main = loft(bodyRows(shape), nu, nv, { ease });
  const cabin = loft(cabinRows(shape), Math.round(nu * 0.8), Math.round(nv * 0.8));

  // 貼圖座標：車身用展開弧長；車艙對應到同一個前後位置，彩繪才接得起來
  const ref = [];
  const col = Math.round(nv * 0.72);
  for (let i = 0; i <= nu; i++) {
    const v = main.verts[i * (nv + 1) + col];
    ref.push([v[2], v[6]]);
  }
  const alongAt = (f) => {
    let i = 1;
    while (i < ref.length - 1 && ref[i][0] > f) i++;
    const t = clamp((f - ref[i - 1][0]) / (ref[i][0] - ref[i - 1][0] || 1), 0, 1);
    return ref[i - 1][1] + (ref[i][1] - ref[i - 1][1]) * t;
  };
  const uvBody = (v, side) => [v[6] / main.length, 0.5 + 0.5 * side * Math.min(1, v[7] / 1.62)];
  const uvCabin = (v, side) => [alongAt(v[2]) / main.length, 0.5 + 0.5 * side * Math.min(1, v[7] / 1.62)];

  const R = car.wheel;
  const wheels = wheelSpots(car);
  let skins = [main];

  // ---------- 輪拱 ----------
  for (const w of wheels) {
    const arch = R + 0.048;
    const { cuts } = carve(skins, (x, y, f) => smax(Math.hypot(f - w.f, y - R * 0.98) - arch, (0.46 - x) * 0.9, 0.02));
    out.trim.walls(cuts, (p) => [Math.max(0.42, p[0] - 0.36), p[1], p[2]], '#08090a');
    if (detail > 0) archLip(out, cuts, w, R, shape.flare || 0);
    // 輪拱內側的蓋板
    const g = new THREE.CircleGeometry(arch + 0.02, 20);
    out.trim.geo(g, '#060607', new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0.44, R * 0.98, -w.f), true);
  }

  // ---------- 燈、進氣口 ----------
  for (const cut of shape.cuts) {
    const { taken, cuts } = carve(skins, cut.fn);
    const depth = cut.depth || 0;
    for (const piece of taken) {
      // 燈殼用原本的網格就夠平滑；只有發光的部分切得很細
      out[cut.mat].skin(sink(piece, depth, cut.fn.dir), cut.color || '#0a0c10');
      if (cut.sub && (detail > 0 || cut.mat === 'glass')) {
        const fine = [sink(refine(piece, detail), depth, cut.fn.dir)];
        for (const sub of cut.sub) for (const s of carve(fine, sub.fn).taken) out[sub.mat].skin(s, '#ffffff', { shift: 0.007 });
      }
    }
    if (depth > 0.004) {
      out.trim.walls(cuts, (p) => inward(p, depth, cut.fn.dir), cut.mat === 'glass' ? '#16181c' : '#0c0d0f');
    }
    if (detail > 1 && cut.louvre) louvres(out, taken, cut);
    if (detail > 1 && cut.grille) grille(out, taken, depth);
  }

  // ---------- 板縫 ----------
  const cab = [cabin];
  if (detail > 0) {
    const door = polygon(shape.door, 0.02);
    const doorFn = (x, y, f) => smax(door(f, y), 0.3 - x, 0.01);
    seam(skins, doorFn, out);
    if (shape.hood) {
      const h = shape.hood;
      seam(skins, (x, y, f) => smax(smax(x - h.half, f - h.from - 0.04 + x * x * 0.3, 0.12), Math.max(h.to - f - 0.5, 0.45 - y), 0.05), out);
    }
  }

  // 車底與前後下緣換成深色，不要露出烤漆
  if (detail > 0) {
    const under = carve(skins, (x, y, f, u, v) => v - 0.165);
    if (detail > 1) for (const p of under.taken) out.trim.skin(p, '#0b0c0e');
    else for (const p of carve(under.taken, (x, y, f, u, v) => 0.09 - v).taken) out.trim.skin(p, '#0b0c0e');
  }

  // ---------- 車窗 ----------
  const w = shape.window;
  const belt = (f) => {
    // 車身葉子板高度就是窗台
    const b = shape.body.filter((s) => s.length > 3);
    let i = 1;
    while (i < b.length - 1 && b[i][0] > f) i++;
    const t = clamp((f - b[i - 1][0]) / (b[i][0] - b[i - 1][0]), 0, 1);
    return Math.max(b[i - 1][6] + (b[i][6] - b[i - 1][6]) * t, b[i - 1][7] + (b[i][7] - b[i - 1][7]) * t);
  };
  const [rf, rr] = shape.roof;
  const wide = car.id === 'proto' ? 0.8 : 1.05;
  const panes = [
    (x, y, f, u, v) => smax((EDGE + 0.028 - v) * wide, rf + 0.05 - f - x * x * 0.22, 0.05),
    (x, y, f, u, v) => smax(smax((v - EDGE + 0.052) * wide, belt(f) + w.lift - y, 0.05), smax(f - w.front, w.rear - f + (y - belt(f)) * 0.55, 0.04), 0.06),
    (x, y, f, u, v) => smax(smax((EDGE + 0.05 - v) * wide, f - rr + x * x * 0.2, 0.05), belt(f) + 0.03 - y, 0.03)
  ];
  if (car.id === 'proto') panes.pop(); // 原型車後面是引擎蓋與背鰭
  for (const fn of panes) {
    const { taken, cuts } = carve(cab, fn);
    for (const s of taken) out.glass.skin(sink(s, 0.006), '#0a0d12');
    if (detail > 0) out.trim.walls(cuts, (p) => [p[0] - p[3] * 0.008, p[1] - p[4] * 0.008, p[2] - p[5] * 0.008], '#050506');
  }
  for (const s of skins) out.paint.skin(s, '#ffffff', { uv: uvBody });
  for (const s of cab) out.paint.skin(s, '#ffffff', { uv: uvCabin });

  // ---------- 底盤與套件 ----------
  addKit(out, car, shape, detail);
  return { out, shape, wheels };
}

export function wheelSpots(car) {
  const mid = car.id === 'proto' ? 0.07 : car.id === 'hyper' ? 0.04 : 0.02;
  return [
    { f: car.base / 2 + mid, front: true },
    { f: -car.base / 2 + mid, front: false }
  ];
}

function archLip(out, cuts, w, R, flare) {
  const cy = R * 0.98;
  const width = 0.016 + flare * 1.1;
  const reach = 0.004 + flare;
  // 切口的每一段往外長出一小條輪眉；寬體車的更寬
  for (const side of [1, -1]) {
    for (const [a, b] of cuts) {
      if (a[0] < 0.6 || b[0] < 0.6) continue;
      const at = (p, r, x) => {
        const dx = p[2] - w.f;
        const dy = p[1] - cy;
        const l = Math.hypot(dx, dy) || 1;
        return [(p[0] + x) * side, p[1] + (dy / l) * r, p[2] + (dx / l) * r];
      };
      const rows = [[0, -0.02], [-0.004, reach], [width * 0.45, reach * 0.92], [width, -0.004]];
      for (let i = 1; i < rows.length; i++) {
        out[flare ? 'paint' : 'trim'].quad(at(a, ...rows[i - 1]), at(b, ...rows[i - 1]), at(b, ...rows[i]), at(a, ...rows[i]), flare ? '#ffffff' : '#0a0b0d', true);
      }
    }
  }
}

function span(pieces, k) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of pieces) {
    for (const v of s.verts) {
      lo = Math.min(lo, v[k]);
      hi = Math.max(hi, v[k]);
    }
  }
  return [lo, hi];
}

/** 引擎蓋散熱孔的葉片 */
function louvres(out, taken, cut) {
  if (!taken.length) return;
  const [x0, x1] = span(taken, 0);
  const verts = taken.flatMap((s) => s.verts);
  const [f1, f0] = cut.louvre;
  for (let f = f0 + 0.05; f < f1 - 0.02; f += 0.062) {
    let y = 0;
    let n = 0;
    for (const v of verts) {
      if (Math.abs(v[2] - f) < 0.05) {
        y += v[1];
        n++;
      }
    }
    if (n) out.trim.box((x0 + x1) / 2, y / n - 0.006, f, (x1 - x0) * 0.86, 0.006, 0.044, '#1d2024', { mirror: true, rx: 0.42, bevel: 0.002 });
  }
}

/** 水箱罩的橫條 */
function grille(out, taken, depth) {
  if (!taken.length) return;
  const [y0, y1] = span(taken, 1);
  const verts = taken.flatMap((s) => s.verts);
  for (let y = y0 + 0.03; y < y1 - 0.012; y += 0.036) {
    let hi = 0;
    let f = -9;
    for (const v of verts) {
      if (Math.abs(v[1] - y) < 0.016) {
        hi = Math.max(hi, v[0]);
        f = Math.max(f, v[2]);
      }
    }
    if (hi > 0.05) out.trim.box(0, y, f - depth * 0.55, hi * 1.9, 0.008, 0.02, '#23262b', { bevel: 0.002 });
  }
}
