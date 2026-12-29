import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket } from '../vehicles/mesh.js';
import { SHOULDER } from '../tracks/spline.js';
import { seeded, clamp } from '../config.js';
import { Scatter } from './scatter.js';
import { plantKit } from './plants.js';
import { paintedMaterial, steelMaterial } from './surfaces.js';
import { buildVenue } from './venue.js';
import { onTrack, chevrons, makeHalos, buildTunnel, buildGallery, buildUnderpass, signals } from './props.js';
import { buildRails, runs } from './rails.js';
import { Plates, PLATE, standardPlates } from './plates.js';
import { buildCity, streetLamps, lampGeometry } from './city.js';
import { buildBuildings, buildStreets, buildSidewalks, townGrid } from './town.js';
import { guideSign, stoneSign } from './signs.js';
import { canvasTexture } from './textures.js';

/** 依賽道擺上護欄、標誌、隧道、植物與建築 */
export async function dress(world, { pause, step }) {
  const { track } = world;
  world.paint = paintedMaterial({ side: THREE.DoubleSide });
  world.steel = steelMaterial('#b3bac1', 0.4, 0.7, { side: THREE.DoubleSide });
  world.signs = {
    plate: (text, bg, fg) => canvasTexture(`plate-${text}`, 512, 104, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = fg;
      g.lineWidth = 4;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = fg;
      g.font = '900 68px "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 4, w - 40);
    }, { repeat: false })
  };
  const halos = [];
  buildVenue(world);
  buildRails(world);
  buildSidewalks(world, runs(track, world.plan));
  for (const q of track.sections) {
    if (q.type === 'gallery') halos.push(...buildGallery(world, q, world.slope((q.from + q.to) / 2, 1) < world.slope((q.from + q.to) / 2, -1) ? 1 : -1, world.groundMat));
    else if (q.type === 'tunnel') halos.push(...(track.closed ? buildUnderpass : buildTunnel)(world, q));
  }
  await pause();
  step(0.68);
  const plates = new Plates(world);
  standardPlates(world, plates);
  if (track.closed) await city(world, halos, plates, pause);
  else await mountain(world, { plates, pause, step });
  plates.build();
  signals(world, halos);
  chevrons(world);
  if (halos.length) makeHalos(world, halos);
}

async function city(world, halos, plates, pause) {
  const { track } = world;
  await buildCity(world, halos, pause);
  streetLamps(world, halos);
  // 行道樹：只種在平面道路的人行道與分隔島
  const kit = world.plants = plantKit(world.wind = { value: 0 });
  world.live.push((t) => { world.wind.value = t; });
  const rnd = seeded(12);
  const trees = [];
  const busy = townGrid(track);
  for (let s = 0; s < track.length; s += 9) {
    const i = track.index(s);
    for (const side of [1, -1]) {
      if (!['fence', 'hedge'].includes(world.plan[side][i]) || rnd() < 0.2) continue;
      const hedge = world.plan[side][i] === 'hedge';
      const p = onTrack(track, s, side * (track.half[i] + SHOULDER + (hedge ? 1.5 : 2.3)));
      if (!hedge && busy(p.x, p.z)) continue;
      const k = 0.85 + rnd() * 0.3;
      trees.push({ ...p, y: p.y + 0.1, ry: rnd() * 6, s: [k, k * 1.35, k] }); // 行道樹的樹冠要高過車道
    }
  }
  plant(world, kit, 'broad', trees, { near: 95, far: 420 });
  // 橫跨道路的指示牌，內容照實際路線
  gantry(world, 640, guideSign('ta', [['↑', '市民大道高架', 'Civic Blvd. Elev. Rd.'], ['↗', '建國高架南行', 'Jianguo Elev. Rd. (S)']]));
  gantry(world, 2150, guideSign('tb', [['↗', '建國高架南行', 'Jianguo Elev. Rd. (S)'], ['↑', '建國南路一段', 'Jianguo S. Rd. Sec. 1']]));
  gantry(world, 3260, guideSign('tc', [['↗', '信義路', 'Xinyi Rd.'], ['↑', '建國高架南行', 'Jianguo Elev. Rd. (S)']]));
  gantry(world, 4650, guideSign('td', [['↑', '信義路四段', 'Xinyi Rd. Sec. 4'], ['↑', '台北 101', 'Taipei 101']]));
  gantry(world, 6060, guideSign('te', [['←', '基隆路一段', 'Keelung Rd. Sec. 1'], ['↑', '信義路五段', 'Xinyi Rd. Sec. 5']]));
  gantry(world, 7640, guideSign('tf', [['↑', '基隆路一段', 'Keelung Rd. Sec. 1'], ['↖', '市民大道高架', 'Civic Blvd. Elev. Rd.']]));
}

/** 橫跨道路的指示牌 */
function gantry(world, s, map) {
  const { track, scene } = world;
  const c = track.at(s, {});
  const w = c.half + SHOULDER + 0.9;
  const p = onTrack(track, s, 0);
  const b = new Bucket();
  for (const x of [w, -w]) b.box(x, 3.6, 0, 0.26, 7.4, 0.26, '#9aa2aa');
  b.box(0, 7.1, 0, w * 2, 0.24, 0.24, '#9aa2aa');
  b.box(0, 6.1, 0, w * 2, 0.16, 0.16, '#9aa2aa');
  const g = new THREE.Group();
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = p.ry;
  const frame = new THREE.Mesh(b.build({ uv: false }), world.paint);
  frame.castShadow = true;
  const night = world.mood.night > 0.5;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: night ? 0.75 : 0.1, roughness: 0.5 }));
  face.position.set(0, 6.6, 0.2);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), world.paint);
  const gray = new Float32Array(12).fill(0.35);
  back.geometry.setAttribute('color', new THREE.BufferAttribute(gray, 3));
  back.position.set(0, 6.6, 0.16);
  g.add(frame, face, back);
  scene.add(g);
}

/**
 * @param {any} world
 * @param {any} options
 */
function posts(world, { gap, geometry, inset, material = world.steel, sides = [1, -1], range = 230, skip = () => false, cast = false, lift = 0 }) {
  const { track, scene } = world;
  const items = [];
  const n = Math.floor(track.length / gap);
  for (let k = 0; k < n; k++) {
    const s = k * gap;
    const c = track.at(s, {});
    for (const side of sides) if (!skip(s, side)) items.push({ ...onTrack(track, s, side * (c.half + SHOULDER + inset), lift), ry: -Math.atan2(c.tx, -c.tz) + (side < 0 ? Math.PI : 0) });
  }
  world.scatter.push(new Scatter(scene, items, { near: { geometry, material, range, cast } }));
}

function plant(world, kit, name, items, { near, far, cast = true }) {
  if (!items.length) return;
  const set = kit.sets[name];
  const k = world.detail;
  world.scatter.push(new Scatter(world.scene, items, {
    near: { geometry: set.near, material: set.material, range: near * k, cast },
    far: { geometry: set.far, material: set.material, range: far * (world.lite ? 0.75 : 1) }
  }));
  if (set.trunk) world.scatter.push(new Scatter(world.scene, items.map((i) => ({ ...i, tint: null })), { near: { geometry: set.trunk, material: kit.bark, range: far * 0.42 * k, cast } }));
}

/** 矮的植物長多寬：離路緣至少要這麼遠，葉子才不會伸進車道 */
const LEAF = { bush: 1.6, reed: 0.8, bamboo: 0.8 };

async function mountain(world, { plates, pause, step }) {
  const { track, scene, ground, lite } = world;
  const id = track.id;
  const rnd = seeded(id.length * 97 + 5);
  const tunnel = (s) => !!track.roofAt(s);
  const slope = (s, side) => world.slope(s, side);
  if (id === 'wuling') {
    // 合歡山的紅白雪桿：積雪時標示路緣
    const pole = new Bucket();
    for (let i = 0; i < 6; i++) pole.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 8), i % 2 ? '#d4201c' : '#f3f3ef', new THREE.Matrix4().makeTranslation(0, 0.25 + i * 0.5, 0));
    posts(world, { gap: 24, geometry: pole.build({ uv: false }), material: world.paint, inset: 0.5, range: 420, cast: true });
  }
  // ---------- 村落 ----------
  if (track.town.buildings.length) await buildBuildings(world, pause);
  if (track.town.streets.length) await buildStreets(world, pause);
  const busy = townGrid(track);
  await pause();
  step(0.74);

  // ---------- 植物 ----------
  const kit = world.plants = plantKit(world.wind = { value: 0 });
  world.live.push((t) => { world.wind.value = t; });
  const lists = { broad: [], bush: [], reed: [], pine: [], bamboo: [], palm: [] };
  const near = {};
  const tone = (lo = 0.72) => { const k = lo + rnd() * (1.12 - lo); return [k * (0.92 + rnd() * 0.16), k, k * (0.88 + rnd() * 0.16)]; };
  const put = (name, x, z, gapRoad, scale, { max = 1.3, min = 1.5 } = {}) => {
    if (busy(x, z) || ground.roadNear(x, z, 40, near).d < gapRoad) return;
    const y = ground.height(x, z);
    if (y < min) return;
    const e = 1.5;
    const steep = Math.hypot(ground.height(x + e, z) - y, ground.height(x, z + e) - y) / e;
    if (steep > max) return;
    for (const f of ground.flats) if (Math.hypot(f.x - x, f.z - z) < f.r + 1.5) return;
    const it = { x, y: y - 0.1, z, ry: rnd() * 6.283, s: scale * (0.78 + rnd() * 0.5), tint: tone() };
    if (near.d > (LEAF[name] || 0) * it.s) lists[name].push(it);
  };
  const beside = (s, side, off) => {
    const c = track.at(s, {});
    const p = onTrack(track, s, side * (c.half + SHOULDER + off));
    return [p.x, p.z];
  };
  const k = lite ? 1.7 : 1;
  for (let s = 0; s < track.length; s += 2.1 * k) {
    if (Math.floor(s / 40) !== Math.floor((s - 2.1 * k) / 40)) await pause();
    for (const side of [1, -1]) {
      if (tunnel(s) && rnd() < 0.7) continue;
      if (id === 'beiyi') {
        if (rnd() < 0.5) put('reed', ...beside(s, side, 1 + rnd() * 3), 0.7, 0.95, { max: 2.2 });
        if (rnd() < 0.4) put('bush', ...beside(s, side, 2.4 + rnd() * 6), 1.8, 1.05, { max: 2 });
        if (rnd() < 0.42) put('broad', ...beside(s, side, 5 + rnd() * 9), 4.2, 1.0, { max: 1.7 });
        if (rnd() < 0.75) put('broad', ...beside(s, side, 14 + rnd() * 40), 6, 1.2, { max: 1.7 });
        if (rnd() < 0.55) put('broad', ...beside(s, side, 50 + rnd() * 130), 8, 1.45, { max: 1.7 });
      } else if (id === 'coast') {
        const up = slope(s, side) > 1;
        if (rnd() < 0.42) put(up ? 'bush' : 'reed', ...beside(s, side, 1 + rnd() * 4), 0.8, 0.85, { max: 2.1 });
        if (rnd() < 0.5) put('bush', ...beside(s, side, 4 + rnd() * 22), 2.5, 1.15, { max: 1.9 });
        if (up && rnd() < 0.62) put('broad', ...beside(s, side, 9 + rnd() * 50), 5, 1.0, { max: 1.6, min: 6 });
        if (up && rnd() < 0.8) put('broad', ...beside(s, side, 50 + rnd() * 170), 7, 1.35, { max: 1.6, min: 6 });
        if (!up && rnd() < 0.045) put('palm', ...beside(s, side, 3 + rnd() * 5), 2.4, 1, { max: 1.2, min: 2 });
      } else {
        const h = track.at(s, {}).y;
        for (let q = 0; q < 2; q++) put('bamboo', ...beside(s + rnd() * 2, side, 0.9 + rnd() * 3.4), 0.7, 0.95, { max: 3 });
        for (let q = 0; q < 3; q++) put('bamboo', ...beside(s + rnd() * 2, side, 3 + rnd() * 14), 1.5, 1.35, { max: 2.4 });
        for (let q = 0; q < 2; q++) put('bamboo', ...beside(s + rnd() * 2, side, 14 + rnd() * 42), 4, 2, { max: 2 });
        const cold = clamp((3230 - h) / 260, 0.12, 1); // 越高樹越少
        if (rnd() < 0.24 * cold) put('pine', ...beside(s, side, 5 + rnd() * 14), 4, 0.95, { max: 1.5 });
        if (rnd() < 0.62 * cold) put('pine', ...beside(s, side, 18 + rnd() * 110), 6, 1.25, { max: 1.5 });
      }
    }
  }
  plant(world, kit, 'broad', lists.broad, { near: 80, far: 760 });
  plant(world, kit, 'pine', lists.pine, { near: 90, far: 900 });
  plant(world, kit, 'palm', lists.palm, { near: 160, far: 600 });
  plant(world, kit, 'bush', lists.bush, { near: 60, far: 300, cast: false });
  plant(world, kit, 'reed', lists.reed, { near: 55, far: 210, cast: false });
  plant(world, kit, 'bamboo', lists.bamboo, { near: 48, far: 210, cast: false });
  await pause();
  step(0.88);

  // ---------- 岩石 ----------
  const rocks = [];
  const tetra = [];
  for (let s = 6; s < track.length - 6; s += 4) {
    for (const side of [1, -1]) {
      if (id === 'coast') {
        // 沿著水邊找位置放礁石與消波塊
        if (slope(s, side) > 0.5 || rnd() < 0.25) continue;
        const c = track.at(s, {});
        for (let q = 6; q < 90; q += 4) {
          const p = onTrack(track, s, side * (c.half + SHOULDER + q));
          const y = ground.height(p.x, p.z);
          if (y > 0.9) continue;
          const block = q < 34 && Math.floor(s / 160) % 2 === 0;
          for (let n = 0; n < (block ? 3 : 2); n++) {
            const x = p.x + (rnd() - 0.5) * 6;
            const z = p.z + (rnd() - 0.5) * 6;
            if (ground.roadNear(x, z, 40, near).d < 4) continue;
            const it = { x, z, y: Math.max(-0.9, ground.height(x, z)) + (block ? 0.5 + n * 0.5 : 0), rx: rnd() * 6, ry: rnd() * 6, rz: rnd() * 6 };
            if (block) tetra.push({ ...it, s: 1.15 });
            else rocks.push({ ...it, s: [1 + rnd() * 2.8, 0.8 + rnd() * 1.4, 1 + rnd() * 2.8], tint: tone(0.6) });
          }
          break;
        }
      } else if (rnd() < (id === 'wuling' ? 0.16 : 0.05)) {
        const [x, z] = beside(s, side, 3 + rnd() * 26);
        if (ground.roadNear(x, z, 40, near).d > 2.6) rocks.push({ x, z, y: ground.height(x, z), rx: rnd() * 6, ry: rnd() * 6, rz: rnd() * 6, s: [0.5 + rnd() * 1.5, 0.4 + rnd() * 1, 0.5 + rnd() * 1.5], tint: tone(0.6) });
      }
    }
  }
  if (rocks.length) world.scatter.push(new Scatter(scene, rocks, { near: { geometry: rockGeometry(), material: rockMaterial(world), range: 520, cast: true } }));
  if (tetra.length) world.scatter.push(new Scatter(scene, tetra, { near: { geometry: tetraGeometry(), material: world.paint, range: 520, cast: true } }));

  // ---------- 路燈、標誌與地標 ----------
  const lamps = [];
  for (const [from, to, side] of track.marks.lamps || []) {
    for (let s = from; s < to; s += 38) {
      const c = track.at(s, {});
      const p = onTrack(track, s, side * (c.half + SHOULDER + 0.8));
      lamps.push({ ...p, ry: p.ry + (side > 0 ? Math.PI : 0) });
    }
  }
  if (lamps.length) world.scatter.push(new Scatter(scene, lamps, { near: { geometry: lampGeometry(7.6), material: world.paint, range: 480, cast: true } }));
  const guide = (s, side, rows, bg) => plates.add(s, side, PLATE.guide(rows, bg), { lift: 2.1, out: 0.6 });
  const near2 = (label) => track.marks.km.find(([n]) => n === label)?.[1] ?? 0;
  if (id === 'beiyi') {
    guide(260, 1, [['↑', '礁溪', 'Jiaoxi'], ['↑', '宜蘭', 'Yilan']]);
    guide(near2('65.0') + 120, 1, [['', '九彎十八拐', 'Jiuwan Shibaguai']], '#6b3d12');
    guide(4380, 1, [['↖', '頭城', 'Toucheng'], ['↑', '礁溪', 'Jiaoxi']]);
  } else if (id === 'coast') {
    guide(60, 1, [['↑', '福隆', 'Fulong'], ['↑', '宜蘭', 'Yilan']]);
    guide(3900, 1, [['↖', '鼻頭漁港', 'Bitou Harbor'], ['↑', '龍洞', 'Longdong']]);
    guide(5020, 1, [['↖', '鼻頭角步道', 'Bitoujiao Trail']], '#6b3d12');
    guide(6120, 1, [['↖', '龍洞', 'Longdong'], ['↑', '福隆', 'Fulong']]);
  } else if (id === 'wuling') {
    guide(300, 1, [['↑', '武嶺', 'Wuling'], ['↑', '合歡山', 'Hehuanshan']]);
    guide(3300, 1, [['↗', '松雪樓', 'Songsyue Lodge'], ['↑', '武嶺', 'Wuling']]);
    // 武嶺石碑立在終點旁
    const s = track.finish + 12;
    const c = track.at(s, {});
    const side = world.stands.length > 1 ? -world.stands.at(-1).side : 1;
    const p = onTrack(track, s, side * (c.half + SHOULDER + 2.4));
    const stone = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.4, 0.5).translate(0, 1.7, 0), new THREE.MeshStandardMaterial({ color: '#8d8b86', roughness: 0.9 }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 3.24), new THREE.MeshStandardMaterial({ map: stoneSign(['武嶺', '標高 3275 公尺', 'WULING 3275 M']), roughness: 0.85 }));
    face.position.set(0, 1.7, 0.27);
    const g = new THREE.Group();
    g.add(stone, face);
    g.position.set(p.x, Math.min(p.y, ground.height(p.x, p.z)), p.z);
    g.rotation.y = p.ry - side * 0.35;
    stone.castShadow = true;
    scene.add(g);
  }
  // 橋名牌
  for (const q of track.sections) if (q.type === 'bridge' && q.name) plates.add(q.from - 6, 1, PLATE.name(q.name), { lift: 0.9, out: 0.25 });
}

function rockGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const n = 1 + 0.2 * Math.sin(x * 3.1 + y * 1.7) + 0.15 * Math.sin(z * 4.3 - y * 2.9) + 0.1 * Math.sin(x * 7 + z * 6);
    // 削出幾個平面，看起來才像岩石
    const flat = Math.min(1, 0.92 / Math.max(Math.abs(x + y * 0.4), Math.abs(z - y * 0.3), Math.abs(y)));
    p.setXYZ(i, x * n * flat, y * n * flat, z * n * flat);
  }
  g.computeVertexNormals();
  return g;
}

function rockMaterial(world) {
  return steelMaterial(world.mood.rock[0], 0.92, 0);
}

function tetraGeometry() {
  const b = new Bucket();
  const dirs = [[0, 1, 0], [0.943, -0.333, 0], [-0.471, -0.333, 0.816], [-0.471, -0.333, -0.816]];
  for (const d of dirs) {
    const g = new THREE.CylinderGeometry(0.34, 0.52, 1.25, 10).translate(0, 0.62, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d));
    b.geo(g, '#a7a59e', new THREE.Matrix4().makeRotationFromQuaternion(q));
  }
  return b.build({ uv: false });
}
