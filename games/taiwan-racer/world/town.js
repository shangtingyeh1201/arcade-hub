import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket } from '../vehicles/mesh.js';
import { SHOULDER } from '../tracks/spline.js';
import { seeded } from '../config.js';
import { airy } from './air.js';
import { noiseTexture } from './surfaces.js';
import { merge, sweep } from './sweep.js';
import { Scatter } from './scatter.js';
import { streetGeometry, addMeshes, CENTRE, EDGE } from './road.js';

/** 賽道旁的真實街道與樓房（OpenStreetMap 的位置、輪廓與樓層數） */

/** 展開壓縮過的座標；世界座標 z 向南 */
export function unpackTown(track) {
  if (track.townData) return track.townData;
  const streets = track.town.streets.map((q) => {
    const k = q.up ? 3 : 2;
    const pts = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < q.p.length; i += k) {
      x = (i ? x : 0) + q.p[i];
      y = (i ? y : 0) + q.p[i + 1];
      pts.push([x / 10, q.up ? q.p[i + 2] / 10 : 0, -y / 10]);
    }
    return { w: q.w / 10, lanes: q.n, one: !!q.one, up: !!q.up, pts };
  });
  const buildings = track.town.buildings.map((q) => {
    const ring = [];
    let x = 0;
    let y = 0;
    for (let i = 1; i < q.length; i += 2) {
      x += q[i];
      y += q[i + 1];
      ring.push([x / 10, -y / 10]);
    }
    const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length;
    const cz = ring.reduce((a, p) => a + p[1], 0) / ring.length;
    return { h: q[0] / 10, ring, cx, cz, r: Math.max(...ring.map((p) => Math.hypot(p[0] - cx, p[1] - cz))), y: 0 };
  });
  track.townData = { streets, buildings };
  return track.townData;
}

/** 有房子或街道的地方不種樹 */
export function townGrid(track) {
  const { streets, buildings } = unpackTown(track);
  const cell = 3;
  const busy = new Set();
  const put = (x, z, r) => {
    for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++) for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++) busy.add(i * 100003 + j);
  };
  for (const s of streets) if (!s.up) for (const p of s.pts) put(p[0], p[2], s.w + 0.6);
  for (const b of buildings) if (b.r < 60) put(b.cx, b.cz, b.r * 0.85 + 1);
  return (x, z) => busy.has(Math.floor(x / cell) * 100003 + Math.floor(z / cell));
}

/** 外牆：窗格、燈光、店面都由著色器依實際公尺數畫。data = (亂數, 樣式, 亮燈比例, 屋頂高度；負值表示有裝飾燈) */
export function facadeMaterial(night) {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, metalness: 0 });
  return airy(mat, (sh) => {
    sh.uniforms.tNoise = { value: noiseTexture() };
    sh.uniforms.night = { value: night };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 data; varying vec4 vB; varying vec2 vW; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = data; vN = normal; vW = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vB; varying vec2 vW; varying vec3 vN; uniform sampler2D tNoise; uniform float night;
        float h1(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `
        float seed = vB.x, style = vB.y, lit = vB.z, top = abs(vB.w); vec3 glow = vec3(0.); float shiny = 0.;
        float pick = fract(seed * 7.31);
        vec3 tile = pick < .3 ? vec3(.56, .53, .48) : pick < .55 ? vec3(.44, .4, .36) : pick < .75 ? vec3(.36, .37, .38) : pick < .9 ? vec3(.5, .4, .32) : vec3(.33, .24, .2);
        vec3 base = style < .5 ? tile * (.8 + .35 * seed) : style < 1.5 ? mix(vec3(.05, .08, .11), vec3(.1, .13, .16), seed) : style < 2.5 ? mix(vec3(.42, .36, .31), vec3(.33, .37, .4), seed) : mix(vec3(.62, .6, .55), vec3(.42, .42, .41), seed);
        if (vN.y > .5) {
          float n = texture2D(tNoise, vAir.xz / 9.).r;
          base = vec3(.15, .15, .155) * (.7 + .6 * n);
          // 鐵皮屋頂
          if (style > 2.5 || fract(seed * 13.7) < .3) base = (pick < .35 ? vec3(.4, .1, .07) : pick < .6 ? vec3(.12, .2, .3) : pick < .8 ? vec3(.13, .26, .17) : vec3(.42, .42, .4)) * (.75 + .4 * n) * (.86 + .14 * step(.5, fract(vAir.x * 1.6)));
        } else {
          float u = vW.x, v = vW.y;
          float face = floor(dot(vN, vec3(7., 2., 13.)) * 3.);
          vec2 cell = style < .5 ? vec2(3.1, 3.2) : style < 1.5 ? vec2(1.6, 3.6) : style < 2.5 ? vec2(4.4, 3.2) : vec2(3.6, 3.1);
          float shopTop = style > 2.5 ? 0. : 4.4;
          vec2 g = vec2(u, v - shopTop) / cell, id = floor(g), f = fract(g);
          vec2 aa = fwidth(g) * .7;
          vec2 lo = style < .5 ? vec2(.16, .26) : style < 1.5 ? vec2(.05, .08) : style < 2.5 ? vec2(.1, .3) : vec2(.24, .36), hi = style < .5 ? vec2(.84, .82) : style < 1.5 ? vec2(.95, .92) : style < 2.5 ? vec2(.9, .86) : vec2(.76, .78);
          vec2 e = smoothstep(lo - aa, lo + aa, f) * (1. - smoothstep(hi - aa, hi + aa, f));
          float win = e.x * e.y * step(shopTop, v) * step(v, top - .9);
          float r = h1(vec3(id, face + seed * 91.)), on = step(1. - lit, r);
          float r2 = h1(vec3(id.yx, seed * 37. + face));
          vec3 warm = r2 < .55 ? vec3(1., .72, .4) : r2 < .85 ? vec3(.95, .93, .85) : vec3(.6, .8, 1.);
          float room = .45 + .75 * f.y * (.6 + .4 * h1(vec3(id, 5.)));
          vec3 wall = base * (.72 + .5 * texture2D(tNoise, vec2(u, v) / 27.).r) * (1. - .22 * step(.93, f.y));
          wall *= 1. - .35 * smoothstep(.55, .85, texture2D(tNoise, vec2(u / 2.1, v / 31.)).g); // 雨水痕
          base = mix(wall, vec3(.03, .04, .05) + .05 * r2, win);
          shiny = win;
          glow += warm * room * on * win * (.16 + .8 * r2 * r2) * (1. - .35 * step(.5, fract(f.x * 2. + r2)) * step(.4, r2));
          glow += vec3(.5, .6, 1.) * win * (1. - on) * .02;
          if (style < .5) base = mix(base, wall * .55, step(f.y, .13) * step(4.4, v));
          // 一樓店面
          if (v < shopTop) {
            float shop = floor(u / 5.), q = fract(u / 5.), sr = h1(vec3(shop, seed * 9., face));
            vec3 hue = .5 + .5 * cos(6.283 * (sr + vec3(0., .33, .67)));
            float sign_ = smoothstep(3.2, 3.3, v) * smoothstep(4.3, 4.2, v) * smoothstep(.02, .05, q) * smoothstep(.98, .95, q);
            float door = step(v, 3.) * smoothstep(.06, .1, q) * smoothstep(.94, .9, q);
            base = mix(vec3(.06), hue * .5, sign_);
            glow += (hue * .9 + .25) * sign_ * .95 * step(.2, sr) + mix(vec3(1., .8, .55), hue + .3, .35) * door * (.2 + .7 * h1(vec3(floor(u / .42), floor(v / .5), sr)) * smoothstep(.08, .16, fract(v / .5)) + .5 * step(.8, h1(vec3(floor(u / 1.3), 3., sr)))) * (.45 + .75 * sr) * step(.25, sr);
          }
          if (style > 2.5 && v < 2.7 && h1(vec3(floor(u / 4.), seed, face)) < .5) base = mix(base, vec3(.2, .23, .25) * (.8 + .4 * step(.5, fract(v * 4.))), step(.12, fract(u / 4.)) * step(fract(u / 4.), .82));
          if (vB.w < 0.) {
            vec3 led = .5 + .5 * cos(6.283 * (seed * 3. + vec3(0., .33, .67)));
            glow += led * smoothstep(1.4, .9, top - v) * 2.4;
          }
        }
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.8, .12, shiny);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow * mix(.0, 1.25, night) + base * vec3(.16, .13, .2) * night * smoothstep(34., 0., vW.y);');
  }, 'facade');
}

/** 一棟樓：外牆加屋頂 */
function buildingGeometry(b, seed, style, lit, deco) {
  const pos = [];
  const nor = [];
  const uv = [];
  const data = [];
  const top = b.y + b.h;
  const foot = b.foot ?? b.y;
  const push = (x, y, z, n, u) => {
    pos.push(x, y, z);
    nor.push(...n);
    uv.push(u, y - b.y);
    data.push(seed, style, lit, deco ? -b.h : b.h);
  };
  let run = 0;
  const n = b.ring.length;
  for (let i = 0; i < n; i++) {
    const p = b.ring[i];
    const q = b.ring[(i + 1) % n];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const out = [-(q[1] - p[1]) / l, 0, (q[0] - p[0]) / l];
    for (const [w, y] of [[0, foot], [1, foot], [1, top], [0, foot], [1, top], [0, top]]) push(w ? q[0] : p[0], y, w ? q[1] : p[1], out, run + w * l);
    run += l;
  }
  const flat = b.ring.map(([x, z]) => new THREE.Vector2(x, -z));
  for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) for (const i of t) push(b.ring[i][0], top, b.ring[i][1], [0, 1, 0], 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('data', new THREE.Float32BufferAttribute(data, 4));
  return g;
}

/** 依位置分塊合併，看不到的街區不用畫 */
class Blocks {
  constructor(size) {
    this.size = size;
    this.map = new Map();
  }

  add(x, z, g) {
    const k = `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`;
    if (!this.map.has(k)) this.map.set(k, []);
    this.map.get(k).push(g);
  }

  mesh(scene, mat, opts) {
    for (const list of this.map.values()) addMeshes(scene, [merge(list)], mat, opts);
  }
}

/**
 * 樓房；回傳每一面夠長的牆，用來掛招牌
 * @param {any} world
 * @param {() => Promise<any>} pause
 * @param {{ skip?: (b: any) => boolean }} [options]
 */
export async function buildBuildings(world, pause, { skip = () => false } = {}) {
  const { track, scene, ground, mood } = world;
  const { buildings } = unpackTown(track);
  const rnd = seeded(77);
  const night = mood.night;
  const blocks = new Blocks(ground.flat ? 560 : 700);
  const walls = [];
  const roofs = [];
  let done = 0;
  for (const b of buildings) {
    if (++done % 260 === 0) await pause();
    const seed = rnd();
    const roll = rnd();
    if (skip(b)) continue;
    if (!ground.flat) {
      const hs = b.ring.map(([x, z]) => ground.height(x, z));
      b.y = Math.max(...hs) * 0.5 + (hs.reduce((a, h) => a + h, 0) / hs.length) * 0.5;
      b.foot = Math.min(...hs) - 0.6;
    }
    const style = b.h < 12.5 && !ground.flat ? 3 : b.h > 46 ? (roll < 0.62 ? 1 : 2) : roll < 0.66 ? 0 : 2;
    blocks.add(b.cx, b.cz, buildingGeometry(b, seed, style, night > 0.5 ? 0.18 + rnd() * 0.42 : 0.05, b.h > 62 && rnd() < 0.5));
    if (b.h < 46 && roll > 0.35 && b.r > 5) roofs.push({ x: b.cx + (rnd() - 0.5) * 3, y: b.y + b.h, z: b.cz + (rnd() - 0.5) * 3, ry: rnd() * 6, s: 0.8 + rnd() * 0.4 });
    b.ring.forEach((p, i) => {
      const q = b.ring[(i + 1) % b.ring.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l > 4) walls.push({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, l, nx: -(q[1] - p[1]) / l, nz: (q[0] - p[0]) / l, h: b.h, y: b.y });
    });
  }
  blocks.mesh(scene, facadeMaterial(night), { cast: !ground.flat });
  const tank = new Bucket();
  tank.geo(new THREE.CylinderGeometry(0.75, 0.75, 1.7, 12), '#aeb6bd', new THREE.Matrix4().makeTranslation(0, 1.6, 0));
  tank.box(0, 0.4, 0, 1.5, 0.8, 1.5, '#5d6268');
  if (roofs.length) world.scatter.push(new Scatter(scene, roofs, { near: { geometry: tank.build({ uv: false }), material: world.paint, range: 330 } }));
  return walls;
}

/** 遠處的樓房，只當背景 */
export function farBlocks(world, list) {
  const rnd = seeded(31);
  const blocks = new Blocks(1100);
  for (const b of list) blocks.add(b.cx, b.cz, buildingGeometry(b, rnd(), b.h > 46 ? 1 : rnd() < 0.6 ? 0 : 2, 0.18 + rnd() * 0.42, b.h > 58));
  blocks.mesh(world.scene, facadeMaterial(world.mood.night), { receive: false });
}

/** 把路線切成短段，貼合山坡 */
export function resample(pts, gap) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / gap));
    for (let k = 1; k <= n; k++) out.push(a.map((v, q) => v + ((b[q] - v) * k) / n));
  }
  return out;
}

/**
 * 高架道路和賽道匯流或並排的地方，橋面和胸牆不可以伸進賽道。回傳 fit(i, out)：把第 i 個斷面上
 * 跑進賽道的點退到護欄外；離賽道很遠或上下錯開（立體交叉）的橋回傳 null。
 */
function keepOff(track, ground, pts) {
  const hit = {};
  const spot = {};
  const at = pts.map(([x, y, z]) => {
    const { p, d } = ground.roadNear(x, z, 32, hit);
    if (!p || d > 14 || y - p.y > 5.6 || y - p.y < -3) return null;
    track.locate(x, z, p.s, spot);
    return { s: spot.s, side: Math.abs(spot.d) > spot.half + SHOULDER ? Math.sign(spot.d) : 0 };
  });
  if (!at.some(Boolean)) return null;
  // 中線已經在賽道裡（匯流處）：看前後最近的一點是從哪一側過來的
  at.forEach((q, i) => {
    if (!q || q.side) return;
    for (let k = 1; k < at.length && !q.from; k++) q.from = at[i - k]?.side || at[i + k]?.side || 0;
  });
  return (i, out) => {
    const q = at[i];
    if (!q) return;
    const side = q.side || q.from || 1;
    track.locate(out[0], out[2], q.s, spot);
    const over = spot.half + SHOULDER + 0.6 - side * spot.d;
    if (over <= 0) return;
    out[0] -= spot.tz * side * over;
    out[2] += spot.tx * side * over;
  };
}

/**
 * 山區岔路：賽道旁的山壁是挖出來的，岔路剛好落在山壁上時會變成貼在牆上的柏油，
 * 所以只留下地面夠平的路段。回傳一段段的座標。
 */
export function gentle(pts, w, lift) {
  const flat = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const across = [-1, -0.5, 0, 0.5, 1].map((k) => lift(p[0] - ((b[2] - a[2]) / l) * w * k, p[2] + ((b[0] - a[0]) / l) * w * k));
    return Math.max(...across) - Math.min(...across) < w * 0.7 && Math.abs(lift(b[0], b[2]) - lift(a[0], a[2])) < l * 0.4;
  });
  const runs = [];
  let run = [];
  pts.forEach((p, i) => {
    if (flat[i]) run.push(p);
    if (flat[i] && i < pts.length - 1) return;
    if (run.length > 7) runs.push(run);
    run = [];
  });
  return runs;
}

/** 街道：平面道路貼在地上，高架道路加上橋面、胸牆與橋墩 */
export async function buildStreets(world, pause) {
  const { track, scene, ground, concrete, roadMat, paint } = world;
  const { streets } = unpackTown(track);
  const flats = new Blocks(800);
  const decks = new Blocks(800);
  const sides = new Blocks(800);
  const piers = [];
  let done = 0;
  const hit = {};
  // 貼著山坡走；靠到賽道邊就沉到路面底下，不會蓋住賽道的標線
  const over = (x, z) => {
    ground.roadNear(x, z, 32, hit);
    return hit.d < 0.5 ? hit.p.y - 0.25 : ground.height(x, z) + 0.14;
  };
  for (const st of streets) {
    if (st.pts.length < 2) continue;
    if (++done % 60 === 0) await pause();
    const [x, , z] = st.pts[0];
    const look = { w: st.w, lanes: Math.max(1, st.lanes), centre: st.one ? (st.lanes > 1 ? CENTRE.lanes : 0) : st.w > 3.4 ? CENTRE.yellow : 0, left: st.up ? EDGE.yellow : EDGE.none, right: st.up ? EDGE.white : EDGE.none };
    if (!st.up) {
      if (ground.flat) for (const g of streetGeometry(st.pts, { ...look, drop: 0.03 })) flats.add(x, z, g);
      else for (const part of gentle(resample(st.pts, 3), st.w, over)) for (const g of streetGeometry(part, { ...look, lift: over })) flats.add(x, z, g);
      continue;
    }
    const close = st.pts.some(([a, , c]) => ground.roadNear(a, c, 32, hit).d < 20);
    const pts = close ? resample(st.pts, 4) : st.pts;
    const fit = close ? keepOff(track, ground, pts) : null;
    for (const g of streetGeometry(pts, { ...look, fit })) decks.add(x, z, g);
    const n = pts.length;
    // 橋面邊緣、胸牆與底部
    const line = [[-1, 0.8, -0.25], [-1, 0.8, 0], [-1, -0.55, 0.05], [-0.4, -1.25, 0], [0.4, -1.25, 0], [1, -0.55, -0.05], [1, 0.8, 0], [1, 0.8, 0.25]];
    for (const g of sweep({
      from: 0, to: n - 1, cols: line.length, extra: 2, hard: true, chunk: 4000, flip: true,
      point(i, c, out) {
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(n - 1, i + 1)];
        const p = pts[i];
        const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
        const d = line[c][0] * (st.w + 0.05) - line[c][2] * Math.sign(line[c][0] || 1) * Math.sign(line[c][2] || 1);
        out[0] = p[0] - ((b[2] - a[2]) / l) * d;
        out[1] = Math.max(-0.4, p[1] + line[c][1]);
        out[2] = p[2] + ((b[0] - a[0]) / l) * d;
        fit?.(i, out);
        out[3] = i * (close ? 4 : 12);
        out[4] = c * 1.7;
        out[5] = 0;
        out[6] = c < 2 || c > 5 ? 0.25 : 0.05;
      }
    })) sides.add(x, z, g);
    for (let i = 1; i < st.pts.length; i += 3) {
      const [a, h, c] = st.pts[i];
      if (h < 4) continue;
      // 橋墩不能落在賽道上
      if (ground.under(a, c, h - 3, 2.2)) continue;
      const q = st.pts[i - 1];
      piers.push({ x: a, y: 0, z: c, ry: -Math.atan2(a - q[0], -(c - q[2])), s: [Math.min(1.1, st.w / 5), h - 1.2, 1] });
    }
  }
  for (const list of flats.map.values()) for (const m of addMeshes(scene, [merge(list)], roadMat)) m.renderOrder = -1;
  decks.mesh(scene, roadMat, {});
  sides.mesh(scene, concrete, { cast: false });
  if (piers.length) world.scatter.push(new Scatter(scene, piers, { near: { geometry: pierGeometry(), material: paint, range: 620 } }));
}

export function pierGeometry() {
  const pier = new Bucket();
  pier.box(0, 0.42, 0, 1.9, 0.84, 1.9, '#8a8a87', { bevel: 0.02 });
  pier.box(0, 0.93, 0, 6.6, 0.14, 2.1, '#94948f', { bevel: 0.02 });
  return pier.build({ uv: false });
}

/** 人行道：路緣石外側的鋪面 */
export function buildSidewalks(world, all) {
  const { track, scene, concrete, ground } = world;
  const strips = all.filter((r) => r.type === 'fence' || r.type === 'hedge').map((r) => ({ ...r, wide: ground.flat ? 3.6 : 1.5, h: 0.16 }));
  for (const [a, b, side, wide] of track.marks.pave || []) strips.push({ side, from: Math.ceil(a / track.step), to: Math.floor(b / track.step), wide, h: 0.05 });
  const list = strips.flatMap((r) => sweep({
    from: r.from, to: r.to, cols: 3, extra: 2, flip: r.side < 0, chunk: 4000, hard: true,
    point(i, c, out) {
      const j = track.closed ? i % track.n : Math.min(i, track.n - 1);
      const d = r.side * (track.half[j] + SHOULDER + [0.24, r.wide, r.wide + 0.02][c]);
      out[0] = track.x[j] - track.tz[j] * d;
      out[1] = track.y[j] + [r.h, r.h, -0.5][c];
      out[2] = track.z[j] + track.tx[j] * d;
      out[3] = i * track.step;
      out[4] = Math.abs(d);
      out[5] = 0;
      out[6] = world.mood.night > 0.5 ? 0.25 : 0;
    }
  }));
  if (list.length) addMeshes(scene, [merge(list)], concrete);
}
