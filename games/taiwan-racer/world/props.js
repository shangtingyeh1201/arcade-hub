import * as THREE from '../../../vendor/three.module.min.js';
import { Bucket } from '../vehicles/mesh.js';
import { SHOULDER } from '../tracks/spline.js';
import { AIR } from './air.js';
import { sweep } from './sweep.js';
import { Scatter } from './scatter.js';
import { texturedMaterial, glowMaterial } from './surfaces.js';
import { chevronSign } from './signs.js';
import { addMeshes } from './road.js';

/** 沿賽道擺放物件的共用工具 */
export const headingAt = (c) => Math.atan2(c.tx, -c.tz);

/**
 * 在 (s, d) 放一個物件，正面朝向來車
 * @returns {any}
 */
export function onTrack(track, s, d, y = 0, extra = {}) {
  const c = track.at(s, {});
  const e = c.half + SHOULDER;
  return { x: c.x - c.tz * d, y: c.y - Math.max(-e, Math.min(e, d)) * c.bank + y, z: c.z + c.tx * d, ry: -headingAt(c), ...extra };
}

/** 彎道外側的箭頭牌 */
export function chevrons(world) {
  const { track, scene } = world;
  const items = [];
  const posts = [];
  const limit = track.closed ? 0.035 : track.id === 'coast' ? 0.011 : 0.022;
  for (let s = 40; s < track.length - 40; s += 9) {
    const i = track.index(s);
    const k = track.k[i];
    if (Math.abs(k) < limit || track.roofAt(s)) continue;
    const side = k > 0 ? -1 : 1; // 彎道外側
    const p = onTrack(track, s, side * (track.half[i] + SHOULDER + 0.66), 1.42);
    // 箭頭指向彎道方向：右彎朝右，左彎轉 180 度
    p.ry += side * 0.45;
    p.rz = k > 0 ? 0 : Math.PI;
    items.push(p);
    posts.push({ ...p, y: p.y - 1.5, rz: 0 });
  }
  if (!items.length) return;
  const map = chevronSign();
  world.scatter.push(new Scatter(scene, items, { near: { geometry: new THREE.PlaneGeometry(0.72, 0.72).translate(0, 0, 0.05), range: 420, material: texturedMaterial(map, { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: world.mood.night > 0.5 ? 0.6 : 0.12, side: THREE.DoubleSide }) } }));
  world.scatter.push(new Scatter(scene, posts, { near: { geometry: new THREE.BoxGeometry(0.07, 1.9, 0.07).translate(0, 0.95, 0), range: 260, material: world.steel } }));
}

/** 發亮的光點：路燈、隧道燈、航空警示燈。固定位置，一次畫完 */
export function makeHalos(world, list) {
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1);
  g.setIndex(q.index);
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('uv', q.attributes.uv);
  const at = new Float32Array(list.length * 4);
  const col = new Float32Array(list.length * 3);
  const c = new THREE.Color();
  list.forEach((l, i) => {
    at.set([l.x, l.y, l.z, l.size], i * 4);
    c.set(l.color).multiplyScalar(l.power ?? 1).toArray(col, i * 3);
  });
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
  g.setAttribute('tint', new THREE.InstancedBufferAttribute(col, 3));
  g.instanceCount = list.length;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...AIR },
    vertexShader: `attribute vec4 at; attribute vec3 tint; varying vec2 q; varying vec3 c; varying float k;
      void main(){ q = uv * 2. - 1.; c = tint; vec4 v = viewMatrix * vec4(at.xyz, 1.);
        float far = max(0., -v.z); float s = at.w * (1. + far * .004); k = smoothstep(1200., 500., far);
        v.xy += position.xy * s; v.z += .5; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 q; varying vec3 c; varying float k; void main(){ float r = length(q); float a = pow(max(0., 1. - r), 3.) * .34 + smoothstep(.13, .04, r) * 1.5;
        gl_FragColor = vec4(c * a * k, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 12;
  world.scene.add(m);
  return m;
}

/** 隧道與兩端洞口 */
export function buildTunnel(world, q) {
  const { track, scene, concrete } = world;
  const i0 = Math.floor(q.from / track.step);
  const i1 = Math.ceil(q.to / track.step);
  const c0 = track.at(q.from, {});
  const w = c0.half + SHOULDER + 0.5;
  const arc = [[w, 0], [w, 2.6]];
  for (let k = 1; k <= 12; k++) {
    const a = (k / 13) * Math.PI;
    arc.push([Math.cos(a) * w, 2.6 + Math.sin(a) * 4.6]);
  }
  arc.push([-w, 2.6], [-w, 0]);
  addMeshes(scene, sweep({
    from: i0, to: i1, cols: arc.length, extra: 2,
    point(i, c, out) {
      const j = Math.min(i, track.n - 1);
      const [d, h] = arc[c];
      out[0] = track.x[j] - track.tz[j] * d;
      out[1] = track.y[j] + h;
      out[2] = track.z[j] + track.tx[j] * d;
      out[3] = i * track.step;
      out[4] = c * 1.2;
      out[5] = 0;
      out[6] = 0.35;
    }
  }), concrete, { cast: true });
  const halos = [];
  const lamp = glowMaterial('#ffd9a0', 5);
  for (const side of [1, -1]) {
    addMeshes(scene, sweep({
      from: i0 + 2, to: i1 - 2, cols: 2, flip: false,
      point(i, c, out) {
        const j = Math.min(i, track.n - 1);
        const on = i % 6 < 4 ? 1 : 0.02;
        const d = side * (w * 0.62) + (0.5 - c) * 0.34 * on;
        out[0] = track.x[j] - track.tz[j] * d;
        out[1] = track.y[j] + 6.0;
        out[2] = track.z[j] + track.tx[j] * d;
        out[3] = i;
        out[4] = c;
      }
    }), lamp, { receive: false });
    for (let s = q.from + 8; s < q.to - 6; s += 12) halos.push({ ...onTrack(track, s, side * w * 0.62, 5.95), size: 2.2, color: '#ffc98a', power: 0.5 });
  }
  // 洞口：開了拱形洞的擋土牆
  const shape = new THREE.Shape([[-24, -3], [24, -3], [24, 9], [13, 13.5], [-13, 13.5], [-24, 9]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = new THREE.Path([[w, -3], ...arc, [-w, -3]].map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes.push(hole);
  const face = new THREE.ExtrudeGeometry(shape, { depth: 1.4, bevelEnabled: false });
  const n = face.attributes.position.count;
  face.setAttribute('extra', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const rim = new THREE.Shape([[w + 0.9, 0], ...arc.map(([x, y]) => [x * 1.1, y * 1.1]), [-w - 0.9, 0], [-w, 0], ...arc.slice().reverse(), [w, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const ring = new THREE.ExtrudeGeometry(rim, { depth: 0.5, bevelEnabled: false });
  const map = world.signs.plate(q.name, '#1d2024', '#ffffff');
  for (const [s, turn] of [[q.from, 0], [q.to, Math.PI]]) {
    const c = track.at(s, {});
    const g = new THREE.Group();
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = -headingAt(c) + turn;
    const wall = new THREE.Mesh(face, concrete);
    wall.position.z = -1.4;
    wall.castShadow = true;
    wall.receiveShadow = true;
    const trim = new THREE.Mesh(ring, glowMaterial('#a9adb0', 0.35));
    trim.position.z = 0.0;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.7), texturedMaterial(map, { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.15 }));
    plate.position.set(0, 10.2, 0.03);
    g.add(wall, trim, plate);
    scene.add(g);
  }
  return halos;
}

/** 第 i 個取樣點、離中線 d、離路面 h 的位置 */
function hold(track, i, d, h, out) {
  const j = track.closed ? i % track.n : Math.min(i, track.n - 1);
  out[0] = track.x[j] - track.tz[j] * d;
  out[1] = track.y[j] + h;
  out[2] = track.z[j] + track.tx[j] * d;
  out[3] = i * track.step;
  return j;
}

/** 頂板下的一排燈 */
function ceilingLamps(world, q, { height, offset, gap, color, size = 0.3 }) {
  const { track, scene } = world;
  const items = [];
  const halos = [];
  for (let s = q.from + gap / 2; s < q.to - 2; s += gap) {
    const c = track.at(s, {});
    items.push(onTrack(track, s, offset(c), height - 0.09));
    halos.push({ ...onTrack(track, s, offset(c), height - 0.14), size: 1.9, color, power: 0.5 });
  }
  world.scatter.push(new Scatter(scene, items, { near: { geometry: new THREE.BoxGeometry(size, 0.12, 1.3), material: glowMaterial(color, 4.5), range: 520 } }));
  return halos;
}

/**
 * 明隧道：靠山側整面混凝土牆，靠海側一格一格的拱形開口，頂上覆土長草。
 * @param {any} world
 * @param {any} q
 * @param {number} sea 靠海那一側
 */
export function buildGallery(world, q, sea, groundMat) {
  const { track, scene, concrete } = world;
  const high = 5.3;
  const i0 = Math.floor(q.from / track.step);
  const i1 = Math.ceil(q.to / track.step);
  const edge = (j) => track.half[j] + SHOULDER + 0.08;
  // 頂板底面與山側牆
  addMeshes(scene, sweep({
    from: i0, to: i1, cols: 4, extra: 2, hard: true, flip: sea < 0,
    point(i, c, out) {
      const j = Math.min(i, track.n - 1);
      const w = edge(j);
      const [d, h] = [[-sea * w, -0.1], [-sea * w, high], [sea * (w + 0.75), high], [sea * (w + 0.75), high + 0.95]][c];
      hold(track, i, d, h, out);
      out[4] = c * 3.7;
      out[5] = 0;
      out[6] = c < 2 ? 0.26 : 0.16;
    }
  }), concrete, { cast: true });
  // 覆土的屋頂，往山坡延伸
  addMeshes(scene, sweep({
    from: i0, to: i1, cols: 4, extra: 1, flip: sea < 0,
    point(i, c, out) {
      const j = Math.min(i, track.n - 1);
      const w = edge(j);
      const [d, h] = [[-sea * (w + 11), high + 3.6], [-sea * (w + 3), high + 1.9], [0, high + 1.35], [sea * (w + 0.76), high + 0.95]][c];
      hold(track, i, d, h, out);
      out[4] = d;
      out[5] = 0;
    }
  }), groundMat, { cast: true });
  // 靠海側的拱牆，一格 6 公尺
  const pitch = 6;
  const shape = new THREE.Shape([[-pitch / 2 - 0.12, -0.8], [pitch / 2 + 0.12, -0.8], [pitch / 2 + 0.12, high + 0.1], [-pitch / 2 - 0.12, high + 0.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const r = 2.35;
  const hole = [[-r, 0.72], [r, 0.72]];
  for (let k = 0; k <= 14; k++) hole.push([Math.cos((k / 14) * Math.PI) * r, 2.75 + Math.sin((k / 14) * Math.PI) * 1.75]);
  shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const arch = new THREE.ExtrudeGeometry(shape, { depth: 0.62, bevelEnabled: false }).rotateY(Math.PI / 2);
  const count = arch.attributes.position.count;
  arch.setAttribute('extra', new THREE.BufferAttribute(new Float32Array(count * 2).map((_, k) => (k % 2 ? 0.05 : 0)), 2));
  const items = [];
  const n = Math.round((q.to - q.from) / pitch);
  for (let k = 0; k < n; k++) {
    const s = q.from + (k + 0.5) * pitch;
    const c = track.at(s, {});
    const w = c.half + SHOULDER + 0.08;
    items.push(onTrack(track, s, sea > 0 ? w : -w - 0.62));
  }
  world.scatter.push(new Scatter(scene, items, { near: { geometry: arch, material: concrete, range: 900, cast: true } }));
  portalFrame(world, q, { high, name: q.name });
  return ceilingLamps(world, q, { height: high, offset: (c) => -sea * c.half * 0.55, gap: 9, color: '#ffb469' });
}

/** 箱形隧道兩端的門楣與名牌 */
function portalFrame(world, q, { high, name }) {
  const { track, scene, concrete } = world;
  for (const [s, turn] of [[q.from, 0], [q.to, Math.PI]]) {
    const c = track.at(s, {});
    const w = c.half + SHOULDER + 0.9;
    const g = new THREE.Group();
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = -headingAt(c) + turn;
    const beam = new THREE.BoxGeometry(w * 2, 1.35, 0.7).translate(0, high + 0.55, -0.2);
    beam.setAttribute('extra', new THREE.BufferAttribute(new Float32Array(beam.attributes.position.count * 2), 2));
    const lintel = new THREE.Mesh(beam, concrete);
    lintel.castShadow = true;
    g.add(lintel);
    if (name) {
      const map = world.signs.plate(name, '#0b6b3a', '#ffffff');
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.94), texturedMaterial(map, { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: world.mood.night > 0.5 ? 0.6 : 0.12 }));
      plate.position.set(0, high + 0.56, 0.17);
      g.add(plate);
    }
    scene.add(g);
  }
}

/** 車行地下道：平頂箱涵，兩側牆面貼磁磚 */
export function buildUnderpass(world, q) {
  const { track, scene, concrete } = world;
  const high = 4.8;
  addMeshes(scene, sweep({
    from: Math.floor(q.from / track.step), to: Math.ceil(q.to / track.step), cols: 4, extra: 2, hard: true,
    point(i, c, out) {
      const w = track.half[Math.min(i, track.n - 1)] + SHOULDER + 0.05;
      const [d, h] = [[w, -0.1], [w, high], [-w, high], [-w, -0.1]][c];
      hold(track, i, d, h, out);
      out[4] = c * 3.1;
      out[5] = 0;
      out[6] = 0.42;
    }
  }), concrete);
  portalFrame(world, q, { high, name: q.name });
  const halos = ceilingLamps(world, q, { height: high, offset: (c) => c.half * 0.72, gap: 7, color: '#fff0cf', size: 0.24 });
  return halos.concat(ceilingLamps(world, q, { height: high, offset: (c) => -c.half * 0.72, gap: 7, color: '#fff0cf', size: 0.24 }));
}

/** 路口紅綠燈：台灣的橫式三燈，懸臂伸到路中央。比賽日全部放行 */
export function signals(world, halos) {
  const { track, scene } = world;
  const items = [];
  for (const s of track.marks.signal || []) {
    if (track.roofAt(s)) continue;
    const c = track.at(s, {});
    items.push(onTrack(track, s, c.half + SHOULDER + 0.9));
    const lamp = onTrack(track, s, c.half + SHOULDER + 0.9 - 4.95, 5.6);
    halos.push({ ...lamp, x: lamp.x - c.tx * 0.3, z: lamp.z - c.tz * 0.3, size: 1.5, color: '#2dffa0', power: 1.2 });
  }
  if (!items.length) return;
  const b = new Bucket();
  b.geo(new THREE.CylinderGeometry(0.09, 0.13, 6, 10), '#8d959c', new THREE.Matrix4().makeTranslation(0, 3, 0));
  b.box(-2.6, 5.85, 0, 5.2, 0.12, 0.12, '#8d959c');
  b.box(-4.55, 5.6, 0, 1.3, 0.42, 0.3, '#1d2226', { bevel: 0.04 });
  for (const [i, color] of ['#3a1210', '#3a2c0c', '#38ffae'].entries()) b.geo(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14).rotateX(Math.PI / 2), color, new THREE.Matrix4().makeTranslation(-4.15 - i * 0.4, 5.6, 0.16));
  world.scatter.push(new Scatter(scene, items, { near: { geometry: b.build({ uv: false }), material: world.paint, range: 420, cast: true } }));
}
