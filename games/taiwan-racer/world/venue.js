import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket } from '../vehicles/mesh.js';
import { SHOULDER } from '../tracks/spline.js';
import { airy } from './air.js';
import { paintedMaterial, texturedMaterial } from './surfaces.js';
import { bannerSign, crowdTexture } from './signs.js';

/** 起點與終點：拱門、起跑燈、看台與觀眾 */
const DEPTH = 8.5;
const LONG = 30;

/** 先決定看台放哪裡，地形才能在產生之前整平 */
export function planStands(world) {
  const { track, ground } = world;
  // 台北的起點在高架道路上，旁邊沒有地方搭看台
  const list = track.closed ? [] : [[track.start - 22, [1, -1]], [track.finish - 14, [1, -1]], [track.finish + 34, [1, -1]]];
  const near = {};
  world.stands = [];
  for (const [want, sides] of list) {
    let best = null;
    // 看台是直的，路是彎的：前後找一段不會碰到路面的位置
    for (const move of [0, 8, -8, 16, -16, 24, -24, 34, -34, 46, -46]) {
      const s = want + move;
      if (!track.closed && (s < 16 || s > track.length - 12)) continue;
      const c = track.at(s, {});
      for (const side of sides) {
        const off = c.half + SHOULDER + 1.9 + DEPTH / 2;
        const p = { x: c.x - c.tz * off * side, z: c.z + c.tx * off * side };
        let clear = Infinity;
        for (let q = -LONG / 2; q <= LONG / 2; q += 5) {
          for (const w of [-DEPTH / 2, DEPTH / 2]) clear = Math.min(clear, ground.roadNear(p.x + c.tx * q - c.tz * w, p.z + c.tz * q + c.tx * w, 40, near).d);
        }
        if (clear < 0.7 || world.stands.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < LONG + 6)) continue;
        const cost = Math.abs(move) * 0.06 + (ground.flat ? 0 : Math.abs(ground.natural(p.x, p.z) - c.y));
        if (!best || cost < best.cost) best = { ...p, cost, c, side };
      }
    }
    if (!best || best.cost > 9) continue; // 真實地形太陡就不硬蓋
    const { c, side, x, z } = best;
    if (!ground.flat) for (const k of [-0.36, 0, 0.36]) ground.flats.push({ x: x + c.tx * LONG * k, z: z + c.tz * LONG * k, y: c.y - 0.12, r: 7.5 });
    world.stands.push({ x, z, y: c.y, side, heading: Math.atan2(c.tx, -c.tz), drop: ground.flat ? c.y + 0.3 : 1.5 });
  }
}

function standGeometry(drop) {
  const b = new Bucket();
  const rows = 6;
  for (let i = 0; i < rows; i++) {
    const x = -DEPTH / 2 + 1 + i * 1.05;
    b.box(x + 0.5, 0.5 + i * 0.55, 0, 1.05, 0.12, LONG, '#9aa1a9');
    b.box(x + 0.1, 0.78 + i * 0.55, 0, 0.42, 0.08, LONG, i % 2 ? '#1f5fbf' : '#d8342b');
    b.box(x, 0.3 + i * 0.55, 0, 0.06, 0.5, LONG, '#5b626b');
  }
  for (let k = 0; k <= 6; k++) {
    const f = -LONG / 2 + (k / 6) * LONG;
    b.box(DEPTH / 2 - 0.4, 3.3 - drop / 2, f, 0.18, 6.8 + drop, 0.18, '#c9ced4');
    b.box(-DEPTH / 2 + 1, 0.2 - drop / 2, f, 0.14, 0.6 + drop, 0.14, '#7d858e');
    b.box(0, 6.62, f, DEPTH + 0.6, 0.18, 0.14, '#c9ced4', { rz: -0.07 });
  }
  b.box(0, 6.8, 0, DEPTH + 1, 0.1, LONG + 1, '#f1f3f5', { rz: -0.07 });
  b.box(-DEPTH / 2 - 0.4, 7.0, 0, 0.12, 0.6, LONG + 1, '#d8342b');
  b.box(-DEPTH / 2 + 0.55, 0.85, 0, 0.08, 1.0, LONG, '#17427f');
  return b.build({ uv: false });
}

function crowdGeometry() {
  const p = [];
  const n = [];
  const u = [];
  for (let i = 0; i < 6; i++) {
    const x = -DEPTH / 2 + 1.35 + i * 1.05;
    const y = 0.62 + i * 0.55;
    const rep = LONG / 9.6;
    const o = (i * 0.371) % 1;
    const quad = [[x, y, LONG / 2, 0, 0], [x, y, -LONG / 2, rep, 0], [x, y + 1.3, -LONG / 2, rep, 1], [x, y + 1.3, LONG / 2, 0, 1]];
    for (const k of [0, 2, 1, 0, 3, 2]) {
      p.push(quad[k][0], quad[k][1], quad[k][2]);
      n.push(-0.8, 0.6, 0);
      u.push(quad[k][3] + o, quad[k][4]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  return g;
}

function archGeometry(half, drop) {
  const b = new Bucket();
  const x = half + 1.1;
  for (const s of [1, -1]) {
    for (const [dx, df] of [[0, 0.35], [0, -0.35], [0.7, 0.35], [0.7, -0.35]]) b.box(s * (x + dx), 3.5 - drop / 2, df, 0.1, 7.2 + drop, 0.1, '#d5dade');
    for (let i = 0; i < 6; i++) {
      b.box(s * (x + 0.35), 0.7 + i * 1.15, 0.35, 0.9, 0.06, 0.06, '#aeb5bc', { rz: i % 2 ? 0.8 : -0.8 });
      b.box(s * (x + 0.35), 0.7 + i * 1.15, -0.35, 0.9, 0.06, 0.06, '#aeb5bc', { rz: i % 2 ? 0.8 : -0.8 });
    }
    b.box(s * (x + 0.35), 0.5, 0, 1.5, 1, 1.5, '#e8b400');
  }
  for (const [y, f] of [[6.1, 0.35], [6.1, -0.35], [7.1, 0.35], [7.1, -0.35]]) b.box(0, y, f, x * 2 + 1.6, 0.1, 0.1, '#d5dade');
  const n = 16;
  for (let i = 0; i < n; i++) b.box(-x + ((i + 0.5) / n) * x * 2, 6.6, -0.35, 0.06, 1.35, 0.06, '#aeb5bc', { rz: i % 2 ? 0.75 : -0.75 });
  return b.build({ uv: false });
}

export function buildVenue(world) {
  const { scene, track, stands } = world;
  const paint = paintedMaterial();
  const time = { value: 0 };
  world.live.push((t) => { time.value = t; });
  const crowdMat = airy(new THREE.MeshStandardMaterial({ map: crowdTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }), (sh) => {
    sh.uniforms.beat = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float beat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += uv.y * .16 * abs(sin(beat * 6. + position.x * 3.1)) ;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${world.mood.night > 0.5 ? '.35' : '.0'};`);
  }, `crowd-${world.mood.night > 0.5}`);
  const crowd = crowdGeometry();
  for (const s of stands) {
    const group = new THREE.Group();
    group.position.set(s.x, s.y, s.z);
    // 本體做成面向 -x；左側看台要轉半圈才會面向賽道
    group.rotation.y = -s.heading + (s.side < 0 ? Math.PI : 0);
    const body = new THREE.Mesh(standGeometry(s.drop), paint);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body, new THREE.Mesh(crowd, crowdMat));
    scene.add(group);
  }
  const arch = (s, text, key, color) => {
    const c = track.at(s, {});
    const w = c.half + SHOULDER;
    const g = new THREE.Group();
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = -Math.atan2(c.tx, -c.tz);
    const body = new THREE.Mesh(archGeometry(w, track.closed ? 0 : 2), paint);
    body.castShadow = true;
    const map = bannerSign(key, text, color);
    const mat = texturedMaterial(map, { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: world.mood.night > 0.5 ? 0.8 : 0.08 });
    const face = new THREE.PlaneGeometry(w * 1.9, 1.35);
    const front = new THREE.Mesh(face, mat);
    front.position.set(0, 6.6, 0.42);
    const back = new THREE.Mesh(face, mat);
    back.position.set(0, 6.6, -0.42);
    back.rotation.y = Math.PI;
    g.add(body, front, back);
    scene.add(g);
    return g;
  };
  const start = arch(track.closed ? 0 : track.start, track.closed ? '台灣疾速　台北市區站' : '台灣疾速　起點', 'start', '#0f1216');
  if (!track.closed) arch(track.finish, '終點　FINISH', 'finish', '#d3121b');
  // 起跑燈：倒數時一盞盞亮起
  world.lights = [0, 1, 2].map((i) => {
    const off = new THREE.Color('#2a0808');
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), new THREE.MeshBasicMaterial({ color: off.clone() }));
    m.position.set((i - 1) * 0.72, 5.55, 0.46);
    start.add(m);
    return m;
  });
  const box = new Bucket();
  box.box(0, 5.55, -0.36, 2.4, 0.72, 0.16, '#0c0d0f');
  start.add(new THREE.Mesh(box.build({ uv: false }), paint));
  world.signal = (state) => world.lights.forEach((m, i) => {
    if (state === 'go') m.material.color.setRGB(0.3, 7, 1.2);
    else if (state === 'off') m.material.color.set('#2a0808');
    else m.material.color.setRGB(...(i <= state ? [9, 0.25, 0.15] : [0.03, 0.005, 0.005]));
  });
}
