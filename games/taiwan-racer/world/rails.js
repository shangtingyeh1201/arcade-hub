import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket } from '../vehicles/mesh.js';
import { SHOULDER } from '../tracks/spline.js';
import { merge } from './sweep.js';
import { Scatter } from './scatter.js';
import { onTrack } from './props.js';
import { steelMaterial } from './surfaces.js';
import { PROFILES, railSweep, beamShape, pipeShape, addMeshes } from './road.js';

/**
 * 兩側護欄。每一段用哪一種，先看現場資料（marks.rail），沒寫到的依地形決定：
 * 靠山側是排水溝加混凝土矮擋牆，靠谷側是波形鋼板護欄。
 */

/** 每個取樣點、每一側的護欄種類 */
export function planRails(track, slope) {
  const n = track.n;
  const plan = { 1: new Array(n), [-1]: new Array(n) };
  const cell = 12; // 每 24 公尺判斷一次山側或谷側
  for (const side of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const s = i * track.step;
      if (track.sectionAt(s, 'tunnel') || track.sectionAt(s, 'gallery')) { plan[side][i] = 'none'; continue; }
      let type = null;
      for (const [who, a, b, kind] of track.marks.rail || []) if (who === side && s >= a && s <= b) type = kind;
      if (!track.closed && track.sectionAt(s, 'bridge')) type = 'bridge';
      if (!type) type = slope(Math.floor(i / cell) * cell * track.step + cell, side) > 1.4 ? 'hill' : 'beam';
      plan[side][i] = type;
    }
    // 比賽日把側邊路口封起來
    for (const [who, a, b] of track.marks.gap || []) if (who === side) for (let i = Math.ceil(a / track.step); i * track.step <= b && i < n; i++) if (plan[side][i] !== 'none') plan[side][i] = 'gap';
  }
  return plan;
}

/** 把相同種類的連續取樣點併成一段 */
export function runs(track, plan) {
  const out = [];
  for (const side of [1, -1]) {
    const list = plan[side];
    let from = 0;
    for (let i = 1; i <= track.n; i++) {
      // 太長的段落切開，看不到的部分才不用畫
      if (i < track.n && list[i] === list[from] && i - from < 150) continue;
      const to = Math.min(i, track.closed ? track.n : track.n - 1);
      if (to > from) out.push({ side, type: list[from], from, to });
      from = i;
    }
  }
  return out;
}

export function buildRails(world) {
  const { track, scene, concrete, steel, paint, plan, mood } = world;
  const all = runs(track, plan);
  const groups = new Map();
  /** 相鄰的同材質網格併在一起，減少繪製次數 */
  const add = (mat, key, r, list) => {
    const k = `${key}:${Math.floor(r.from / 220)}`;
    if (!groups.has(k)) groups.set(k, { mat, list: [] });
    groups.get(k).list.push(...list);
  };
  const glowAt = (s, side) => {
    const g = world.lampGap;
    if (!g) return 0;
    const f = ((s / g) % 1) - (side < 0 ? 0.5 : 0);
    const a = Math.abs(f - Math.round(f)) * g;
    return Math.exp((-a * a) / 60) * 0.9 + 0.05;
  };
  const wall = (r, profile) => add(concrete, 'concrete', r, railSweep(track, { ...r, shape: () => profile, extra: (j, c) => [0, c < profile.length - 1 ? glowAt(j * track.step, r.side) : 0] }));
  const pipe = (r, lift, inset, rad, mat = steel, key = 'steel') => add(mat, key, r, railSweep(track, { ...r, shape: () => PIPE(lift, inset, rad), hard: false }));
  const spots = { beam: [], rail: [], glare: [], noise: [], fence: [], barrier: [], hedge: [] };
  /** 沿一段護欄每隔 gap 公尺放一個 */
  const every = (r, gap, out, inset = 0, lift = 0, extra = {}) => {
    const [a, b] = [r.from * track.step, r.to * track.step];
    const n = Math.max(1, Math.round((b - a) / gap));
    for (let k = 0; k < n; k++) {
      const s = a + ((k + 0.5) * (b - a)) / n;
      const c = track.at(s, {});
      out.push({ ...onTrack(track, s, r.side * (c.half + SHOULDER + inset), lift), ry: -Math.atan2(c.tx, -c.tz) + (r.side < 0 ? Math.PI : 0), ...extra });
    }
  };
  const green = steelMaterial('#4f8f6b', 0.55, 0.1, { side: THREE.DoubleSide });

  for (const r of all) {
    if (r.type === 'beam') {
      add(steel, 'steel', r, railSweep(track, { ...r, shape: () => BEAM, hard: false }));
      every(r, 4, spots.beam);
    } else if (r.type === 'hill') wall(r, track.id === 'wuling' ? PROFILES.curb : PROFILES.wall);
    else if (r.type === 'wall') wall(r, PROFILES.bridge);
    else if (r.type === 'bridge') {
      wall(r, PROFILES.bridge);
      pipe(r, 1.02, 0.2, 0.045);
      every(r, 2, spots.rail, 0.24);
    } else if (r.type === 'noise') {
      wall(r, PROFILES.parapet);
      every(r, 4, spots.noise, 0.24);
      add(green, 'panel', r, railSweep(track, { ...r, shape: () => PANEL }));
    } else if (r.type === 'median') {
      wall(r, PROFILES.median);
      every(r, 2.5, spots.glare, 0.32);
    } else if (r.type === 'trench') {
      const top = (j) => Math.max(1, 1.05 - track.y[j]);
      add(concrete, 'concrete', r, railSweep(track, { ...r, shape: (j) => [[0, 0], [0.02, top(j)], [0.34, top(j)], [0.36, Math.max(0, top(j) - 1.05)]], extra: (j, c) => [0, c < 3 ? glowAt(j * track.step, r.side) * 0.8 : 0] }));
    } else if (r.type === 'fence' || r.type === 'hedge') {
      add(concrete, 'concrete', r, railSweep(track, { ...r, shape: () => KERB, extra: (j) => [0, glowAt(j * track.step, r.side) * 0.7] }));
      if (r.type === 'fence') every(r, 2.3, spots.fence, 0.28);
      else every(r, 1.15, spots.hedge, 0.75, 0.1);
    } else if (r.type === 'gap') every(r, 1.55, spots.barrier, 0.32);
  }
  for (const { mat, list } of groups.values()) addMeshes(scene, [merge(list)], mat, { cast: true });

  // ---------- 柱子與其他重複的東西 ----------
  const scatter = (items, geometry, material, range, cast = false) => {
    if (items.length) world.scatter.push(new Scatter(scene, items, { near: { geometry, material, range, cast } }));
  };
  // 圓鋼管立柱
  scatter(spots.beam, new THREE.CylinderGeometry(0.07, 0.07, 1.5, 10).translate(0.17, 0, 0), steel, 240, true);
  scatter(spots.rail, new THREE.BoxGeometry(0.06, 0.32, 0.06).translate(0, 0.88, 0), steel, 170);
  scatter(spots.noise, slabs([[0, 1.65, 0, 0.12, 1.6, 0.16, '#5e9c79']]), paint, 260);
  scatter(spots.glare, slabs([[0, 0.98, 0, 0.05, 0.74, 0.2, '#1c7a4c']]), paint, 260);
  scatter(spots.fence, fenceGeometry(), paint, 190, true);
  scatter(spots.barrier, barrierGeometry(), paint, 330, true);
  spots.hedge.forEach((h, i) => { h.s = [0.9 + ((i * 37) % 10) * 0.02, 0.86 + ((i * 53) % 10) * 0.03, 1.1]; });
  const leaf = mood.night > 0.5 ? '#2c4a2a' : '#3f6b33';
  scatter(spots.hedge, new THREE.IcosahedronGeometry(0.62, 1).scale(0.9, 0.85, 1.25).translate(0, 0.42, 0), steelMaterial(leaf, 0.95, 0), 260);
}
const BEAM = beamShape();
const PIPE = pipeShape;
// 高架道路的隔音板，下半截實心、上緣略往內彎
const PANEL = [[0.2, 0.9], [0.2, 2.15], [0.12, 2.42]];
// 人行道的路緣石，頂面塗紅
const KERB = [[0.06, 0], [0.08, 0.16], [0.24, 0.17], [0.26, 0.12]];

/** 用最少的面做出一堆直角方塊；這些東西一次會畫上百個，不做倒角 */
function slabs(list) {
  const b = new Bucket();
  for (const [x, y, z, w, h, l, color] of list) b.geo(new THREE.BoxGeometry(w, h, l), color, new THREE.Matrix4().makeTranslation(x, y, z));
  return b.build({ uv: false });
}

/** 鐵馬：比賽日圍在人行道邊的活動圍欄 */
function fenceGeometry() {
  const c = '#c3cad1';
  const list = [0.28, 1.12].map((y) => [0, y, 0, 0.04, 0.04, 2.2, c]);
  for (let i = 0; i <= 8; i++) list.push([0, 0.7, -1.08 + i * 0.27, 0.02, 0.84, 0.02, c]);
  for (const z of [-1.08, 1.08]) list.push([0, 0.6, z, 0.045, 1.1, 0.045, c], [0, 0.06, z * 0.75, 0.6, 0.05, 0.05, '#8c949c']);
  list.push([-0.03, 0.78, 0, 0.012, 0.34, 1.5, '#e0262b']);
  return slabs(list);
}

/** 紅白注水護欄 */
function barrierGeometry() {
  return slabs([[-0.38, '#dd2a22'], [0.38, '#f2f1ec']].flatMap(([z, c]) => [[0, 0.14, z, 0.46, 0.28, 0.75, c], [0, 0.54, z, 0.28, 0.6, 0.75, c]]));
}
