import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket } from '../vehicles/mesh.js';
import { SHOULDER } from '../tracks/spline.js';
import { seeded } from '../config.js';
import { airy } from './air.js';
import { noiseTexture } from './surfaces.js';
import { Scatter } from './scatter.js';
import { onTrack } from './props.js';
import { shopAtlas, SIGN_GRID } from './signs.js';
import { buildBuildings, buildStreets, farBlocks, pierGeometry, unpackTown } from './town.js';

/** 台北市區：樓房、招牌、101、高架橋墩、路燈 */

/** 直式招牌：兩面都看得到 */
function signMaterial(night) {
  const map = shopAtlas();
  const mat = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.1 + night * 1.1, roughness: 0.4, side: THREE.DoubleSide });
  return airy(mat, (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 data;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vEmissiveMapUv = (uv + data.xy) / vec2(${SIGN_GRID[0]}., ${SIGN_GRID[1]}.);`);
  }, 'shopsign');
}

/** 會動的大螢幕 */
function screenMaterial(time) {
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  return airy(mat, (sh) => {
    sh.uniforms.beat = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; attribute vec4 data; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = uv; vK = data.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; varying float vK; uniform float beat;')
      .replace('#include <map_fragment>', `
        float t = beat * .5 + vK * 9.; vec2 p = vP - .5; p.x *= 1.7;
        float scene_ = floor(mod(t * .22 + vK * 5., 3.));
        vec3 c = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + vK + t * .05));
        vec3 col = scene_ < .5 ? mix(c, c.zxy, smoothstep(-.2, .2, sin(p.x * 9. + p.y * 5. - t * 5.))) :
          scene_ < 1.5 ? mix(vec3(.02, .02, .08), c * 1.3, smoothstep(.02, .0, abs(length(p) - fract(t * .4) * .9)) + smoothstep(.13, .11, length(p - vec2(sin(t) * .4, cos(t * 1.3) * .2)))) :
          mix(c.yzx * .25, vec3(1., .9, .6), step(.5, fract(p.x * 3. + step(0., p.y) * .5 - t * .3)) * step(abs(p.y), .3));
        col *= .75 + .25 * step(.25, fract(vP.y * 60.));
        diffuseColor.rgb = col * 1.6;`);
  }, 'screen');
}

/** 台北 101：八節向外張的塔身，加上裙樓與塔尖 */
function tower101() {
  const b = new Bucket();
  const tier = (y, h, w0, w1, color) => {
    const shape = [[-1, -0.62], [-0.86, -0.86], [-0.62, -1], [0.62, -1], [0.86, -0.86], [1, -0.62], [1, 0.62], [0.86, 0.86], [0.62, 1], [-0.62, 1], [-0.86, 0.86], [-1, 0.62]];
    for (let i = 0; i < shape.length; i++) {
      const [ax, az] = shape[i];
      const [bx, bz] = shape[(i + 1) % shape.length];
      b.quad([ax * w0, y, az * w0], [bx * w0, y, bz * w0], [bx * w1, y + h, bz * w1], [ax * w1, y + h, az * w1], color, true);
      b.tri([0, y + h, 0], [ax * w1, y + h, az * w1], [bx * w1, y + h, bz * w1], [0.05, 0.08, 0.08]);
      b.tri([0, y + h, 0], [bx * w1, y + h, bz * w1], [ax * w1, y + h, az * w1], [0.05, 0.08, 0.08]);
    }
  };
  tier(0, 18, 24, 22, '#41535a');
  tier(18, 58, 17, 12.5, '#2c5a5c');
  for (let i = 0; i < 8; i++) tier(76 + i * 24, 23.4, 11.4, 14.4, i % 2 ? '#2f6466' : '#2a5c60');
  tier(268, 14, 9, 8, '#2c5a5c');
  tier(282, 16, 6, 4.4, '#3f6e70');
  tier(298, 10, 2.6, 2, '#8aa0a2');
  tier(308, 38, 0.9, 0.25, '#c8d2d4');
  return b.build({ uv: false });
}

function towerMaterial(night) {
  return airy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.35 }), (sh) => {
    sh.uniforms.night = { value: night };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform float night;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fl = floor(vL.y / 3.), ux = floor((vL.x + vL.z) / 2.2); float r = fract(sin(dot(vec2(fl, ux), vec2(12.9, 78.2))) * 43758.5);
        float band = smoothstep(.2, .32, fract(vL.y / 3.)) * smoothstep(.95, .82, fract(vL.y / 3.));
        vec3 g = vec3(.95, .85, .6) * step(.62, r) * band * .55;
        float seg = fract((vL.y - 76.) / 24.);
        if (vL.y > 76. && vL.y < 268.) g += vec3(.25, 1., .62) * (smoothstep(.93, .985, seg) * 2.8 + smoothstep(.5, 1., seg) * .22);
        if (vL.y > 268.) g += vec3(.3, 1., .7) * (vL.y > 308. ? 2.4 : .7);
        if (vL.y < 18.) g += vec3(1., .8, .55) * band * .8;
        totalEmissiveRadiance += g * night;`);
  }, 'tower');
}

/** 地面；地下道引道的位置要開洞 */
function floorGeometry(track) {
  const R = 4200;
  const shape = new THREE.Shape(Array.from({ length: 48 }, (_, i) => new THREE.Vector2(Math.cos((i / 48) * 2 * Math.PI) * R, Math.sin((i / 48) * 2 * Math.PI) * R)));
  for (const q of track.sections) {
    if (q.type !== 'trench') continue;
    const line = [[], []];
    for (let i = Math.ceil(q.from / track.step); i * track.step <= q.to; i++) {
      if (track.y[i] > -0.1) continue;
      const w = track.half[i] + SHOULDER + 0.3;
      line.forEach((l, k) => l.push(new THREE.Vector2(track.x[i] - track.tz[i] * (k ? -w : w), -(track.z[i] + track.tx[i] * (k ? -w : w)))));
    }
    if (line[0].length > 2) shape.holes.push(new THREE.Path([...line[0], ...line[1].reverse()]));
  }
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

export async function buildCity(world, halos, pause) {
  const { track, scene, ground, mood, lite } = world;
  const rnd = seeded(101);
  const night = mood.night;
  const time = { value: 0 };
  world.live.push((t) => { time.value = t; });

  // ---------- 地面 ----------
  const floor = airy(new THREE.MeshStandardMaterial({ color: '#17181c', roughness: 0.75 }), (sh) => {
    sh.uniforms.tNoise = { value: noiseTexture() };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tNoise;')
      .replace('#include <map_fragment>', `
        vec2 slab = abs(fract(vAir.xz / 1.2) - .5);
        diffuseColor.rgb = vec3(.1, .098, .1) * (.6 + .8 * texture2D(tNoise, vAir.xz / 31.).r) * (1. - .25 * smoothstep(.47, .49, max(slab.x, slab.y)) / (1. + length(vViewPosition) * .05));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .66, .36) * diffuseColor.rgb * .35;');
  }, 'cityfloor');
  const plane = new THREE.Mesh(floorGeometry(track), floor);
  plane.position.y = -0.12;
  plane.receiveShadow = true;
  scene.add(plane);

  // ---------- 真實街道與樓房 ----------
  await buildStreets(world, pause);
  const tower = towerSpot(track);
  const walls = await buildBuildings(world, pause, { skip: (b) => Math.hypot(b.cx - tower.x, b.cz - tower.z) < 62 });

  // 資料範圍以外的遠景
  const { buildings } = unpackTown(track);
  const cell = 60;
  const used = new Set();
  for (const b of buildings) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) used.add(`${Math.floor(b.cx / cell) + i},${Math.floor(b.cz / cell) + j}`);
  const near = {};
  const back = [];
  const pad = lite ? 420 : 700;
  const box = track.bounds(pad);
  for (let x = box.x0; x < box.x1; x += 44) {
    for (let z = box.z0; z < box.z1; z += 44) {
      if (rnd() < 0.16 || used.has(`${Math.floor(x / cell)},${Math.floor(z / cell)}`)) continue;
      const [px, pz] = [x + (rnd() - 0.5) * 9, z + (rnd() - 0.5) * 9];
      if (ground.roadNear(px, pz, 128, near).d < 120 || Math.hypot(px - tower.x, pz - tower.z) < 110) continue;
      const [w, d] = [10 + rnd() * 6, 10 + rnd() * 6];
      const h = 15 + rnd() ** 2 * 46;
      back.push({ h, y: 0, ring: [[px - w, pz + d], [px + w, pz + d], [px + w, pz - d], [px - w, pz - d]], cx: px, cz: pz, r: w });
      if (h > 57) halos.push({ x: px, y: h + 1.4, z: pz, size: 4, color: '#ff2a1a', power: 0.9 });
    }
  }
  await pause();
  farBlocks(world, back);

  // ---------- 招牌與螢幕：掛在真的靠路邊的牆上 ----------
  const signs = [];
  const signData = [];
  const screens = [];
  const screenData = [];
  for (const w of walls) {
    const hit = ground.roadNear(w.x, w.z, 64, near);
    if (!hit.p || hit.d > 34 || hit.d < 1.5) continue;
    const { p } = hit;
    // 牆要面向道路
    if ((p.x - w.x) * w.nx + (p.z - w.z) * w.nz < Math.hypot(p.x - w.x, p.z - w.z) * 0.5) continue;
    const ry = onTrack(track, p.s, 0).ry;
    const top = w.h - 2.4;
    const n = Math.min(3, 1 + Math.floor(w.l / 9));
    for (let k = 0; k < n; k++) {
      const wide = 1.15 + rnd() * (p.y > 3 ? 1.4 : 0.6);
      const y = Math.max(4.8 + wide, p.y + 1.5) + rnd() * 6;
      if (rnd() < 0.3 || y + wide > top) continue;
      const along = ((k + 0.5) / n - 0.5) * w.l;
      signs.push({ x: w.x + w.nx * (0.3 + wide / 2) - w.nz * along, y, z: w.z + w.nz * (0.3 + wide / 2) + w.nx * along, ry, s: [wide, wide * 2, 1] });
      signData.push(Math.floor(rnd() * SIGN_GRID[0]), Math.floor(rnd() * SIGN_GRID[1]), 0, 0);
    }
    if (w.l > 14 && w.h > p.y + 16 && rnd() < 0.1) {
      screens.push({ x: w.x + w.nx * 0.4, y: p.y + 10 + rnd() * 4, z: w.z + w.nz * 0.4, ry: Math.atan2(w.nx, w.nz), s: [9.5, 5.6, 1] });
      screenData.push(rnd(), 0, 0, 0);
    }
  }
  if (signs.length) world.scatter.push(new Scatter(scene, signs, { near: { geometry: new THREE.PlaneGeometry(1, 1), material: signMaterial(night), range: 420, receive: false }, data: new Float32Array(signData), dataSize: 4 }));
  if (screens.length) world.scatter.push(new Scatter(scene, screens, { near: { geometry: new THREE.PlaneGeometry(1, 1), material: screenMaterial(time), range: 900, receive: false }, data: new Float32Array(screenData), dataSize: 4 }));

  // ---------- 101 ----------
  const t101 = new THREE.Mesh(tower101(), towerMaterial(night));
  t101.position.set(tower.x, 0, tower.z);
  t101.scale.setScalar(508 / 346); // 真實高度 508 公尺
  t101.frustumCulled = false;
  scene.add(t101);
  halos.push({ x: tower.x, y: 508, z: tower.z, size: 20, color: '#ff3a24', power: 1.1 });

  // ---------- 高架橋墩：立在平面道路中央，避開底下的車道 ----------
  const piers = [];
  for (const q of track.sections) {
    if (q.type !== 'bridge') continue;
    for (let s = q.from + 12; s < q.to - 6; s += 30) {
      const c = track.at(s, {});
      if (c.y > 3.4 && !ground.under(c.x, c.z, c.y - 3, 1.6)) piers.push({ x: c.x, y: 0, z: c.z, ry: -Math.atan2(c.tx, -c.tz), s: [c.half / 4.4, c.y - 2.2, 1] });
    }
  }
  world.scatter.push(new Scatter(scene, piers, { near: { geometry: pierGeometry(), material: world.paint, range: 700, cast: true } }));
}

/** 101 在真實世界的位置，換算成賽道座標 */
export function towerSpot(track) {
  const [x, y] = track.proj.toXY(121.56454, 25.03398);
  return { x, z: -y };
}

/** 路燈桿的外形，懸臂朝 +x */
export function lampGeometry(high = 8.8) {
  const b = new Bucket();
  b.geo(new THREE.CylinderGeometry(0.06, 0.11, high, 8), '#8f979f', new THREE.Matrix4().makeTranslation(0, high / 2, 0));
  b.box(1.25, high + 0.05, 0, 2.7, 0.08, 0.08, '#8f979f');
  b.box(2.45, high + 0.02, 0, 0.8, 0.1, 0.26, '#6f767d');
  return b.build({ uv: false });
}

/** 路燈：左右交錯，位置和路面光斑一致；地下道裡沒有 */
export function streetLamps(world, halos) {
  const { track, scene, lampGap } = world;
  const items = [];
  const n = Math.round(track.length / lampGap);
  for (let i = 0; i < n; i++) {
    for (const [side, o] of [[-1, 0.5], [1, 0]]) {
      const s = (i + o) * lampGap;
      if (track.roofAt(s) || track.sectionAt(s, 'trench')) continue;
      const c = track.at(s, {});
      const p = onTrack(track, s, side * (c.half + SHOULDER + 0.75));
      items.push({ ...p, ry: p.ry + (side > 0 ? Math.PI : 0) });
      halos.push({ ...onTrack(track, s, side * (c.half + SHOULDER - 1.65), 8.72), size: 2.4, color: '#ffc07a', power: 0.9 });
    }
  }
  world.scatter.push(new Scatter(scene, items, { near: { geometry: lampGeometry(), material: world.paint, range: 620 } }));
}
