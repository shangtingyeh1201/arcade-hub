import * as THREE from '../../../vendor/three.module.min.js';
import { AIR, AIR_GLSL } from './air.js';
import { noiseTexture } from './surfaces.js';
import { merge } from './sweep.js';
import { clamp, smooth } from '../config.js';

/**
 * 地形分三層：路旁邊坡（road.js）、2 公里內的地形塊、18 公里內的遠山。
 * 離路近的地形塊比較細；塊與塊之間用往下折的裙邊遮住縫隙。
 */
const TILE = 200;
/** 台北市中心這個半徑內是平地，由 city.js 的地面負責 */
const CITY = 2600;

function tile(ground, x0, z0, cells, near) {
  const size = TILE / cells;
  const w = cells + 3; // 外圍多一圈裙邊
  const pos = new Float32Array(w * w * 3);
  const nor = new Float32Array(w * w * 3);
  const keep = new Uint8Array(w * w);
  const hit = {};
  const e = size * 0.8;
  for (let j = 0; j < w; j++) {
    for (let i = 0; i < w; i++) {
      const ci = Math.min(cells, Math.max(0, i - 1));
      const cj = Math.min(cells, Math.max(0, j - 1));
      const x = x0 + ci * size;
      const z = z0 + cj * size;
      const edge = i === 0 || j === 0 || i === w - 1 || j === w - 1;
      const h = ground.height(x, z);
      const v = j * w + i;
      pos[v * 3] = x;
      pos[v * 3 + 1] = h - (edge ? size * 0.7 : 0);
      pos[v * 3 + 2] = z;
      const dx = ground.height(x - e, z) - ground.height(x + e, z);
      const dz = ground.height(x, z - e) - ground.height(x, z + e);
      const l = Math.hypot(dx, 2 * e, dz);
      nor[v * 3] = dx / l;
      nor[v * 3 + 1] = (2 * e) / l;
      nor[v * 3 + 2] = dz / l;
      // 路面上方不放地形；隧道上方要留著
      const r = near ? ground.roadNear(x, z, 40, hit) : null;
      keep[v] = !r || r.d > 7.5 || (r.p && r.p.tunnel) ? 1 : 0;
    }
  }
  const index = [];
  for (let j = 0; j < w - 1; j++) {
    for (let i = 0; i < w - 1; i++) {
      const a = j * w + i;
      const b = a + 1;
      const c = a + w;
      const d = c + 1;
      if (keep[a] && keep[c] && keep[b]) index.push(a, c, b);
      if (keep[b] && keep[c] && keep[d]) index.push(b, c, d);
    }
  }
  if (!index.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(w * w * 2), 2));
  g.setAttribute('extra', new THREE.BufferAttribute(new Float32Array(w * w), 1));
  g.setIndex(index);
  return g;
}

/** 分批產生，每做幾塊就讓瀏覽器喘口氣 */
export async function buildTiles(ground, add, pause, lite) {
  const g = ground.near;
  const area = tileArea(g);
  const nx = (area[1] - area[0]) / TILE;
  const ny = (area[3] - area[2]) / TILE;
  const hit = {};
  let done = 0;
  const blocks = new Map(); // 每 3 × 3 塊併成一個網格，減少繪製次數
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = g.x + i * TILE;
      const z = -(g.y + (j + 1) * TILE);
      let d = Infinity;
      for (const [a, b] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) d = Math.min(d, ground.roadNear(x + a * TILE, z + b * TILE, 220, hit).d);
      const close = d < 150;
      const geo = tile(ground, x, z, close ? (lite ? 14 : 20) : 6, d < 260);
      if (geo) {
        const key = `${Math.floor(i / 3)},${Math.floor(j / 3)}`;
        if (!blocks.has(key)) blocks.set(key, []);
        blocks.get(key).push(geo);
      }
      if (++done % 12 === 0) await pause();
    }
  }
  for (const list of blocks.values()) add(merge(list));
}

/** 細地形實際鋪到的範圍：[西, 東, 南, 北]（公尺，北為正） */
const tileArea = (g) => [
  g.x, g.x + Math.ceil(((g.nx - 1) * g.cell) / TILE) * TILE,
  g.y, g.y + Math.ceil(((g.ny - 1) * g.cell) / TILE) * TILE
];
const SEAM = 100; // 洞口邊緣的格子大小，和細地形的格線對齊
const FADE = 900; // 洞外這段距離內，高度由細地形慢慢接到粗地形

/**
 * 遠山：真實高度圖，每格 400 公尺。粗格子會比真正的地面高出很多，和細地形重疊就會從路面冒出來，
 * 所以中間一定要留洞：有細地形的地方挖掉整塊，台北則挖掉市區。
 */
export function farGeometry(ground) {
  const f = ground.far;
  const hole = ground.near ? tileArea(ground.near) : null;
  const lines = (from, count, a, b) => {
    const all = Array.from({ length: count }, (_, i) => from + i * f.cell);
    if (!hole) return all;
    const seam = Array.from({ length: Math.round((b - a) / SEAM) + 1 }, (_, i) => a + i * SEAM);
    return [...all.filter((v) => v < a - 40), ...seam, ...all.filter((v) => v > b + 40)];
  };
  const xs = lines(f.x, f.nx, hole?.[0], hole?.[1]);
  const ys = lines(f.y, f.ny, hole?.[2], hole?.[3]);
  const raw = (x, y) => {
    const h = ground.farHeight(x, -y);
    return h < 0.8 ? -6 : h;
  };
  const height = (x, y) => {
    const h = raw(x, y);
    if (!hole) {
      // 台北市區周圍壓平，山留在盆地邊緣
      const r = Math.hypot(x, y);
      return r < CITY ? -3 : h * Math.min(1, (r - CITY) / 1400);
    }
    const cx = clamp(x, hole[0], hole[1]);
    const cy = clamp(y, hole[2], hole[3]);
    const out = Math.hypot(x - cx, y - cy);
    return out < FADE ? h + (ground.natural(cx, -cy) - raw(cx, cy)) * (1 - smooth(0, FADE, out)) : h;
  };
  const w = xs.length;
  const pos = [];
  for (const y of ys) for (const x of xs) pos.push(x, height(x, y), -y);
  const inside = (i, j) => {
    const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
    if (hole) return x0 >= hole[0] && x1 <= hole[1] && y0 >= hole[2] && y1 <= hole[3];
    return Math.hypot(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(y0), Math.abs(y1))) < CITY;
  };
  const index = [];
  for (let j = 0; j < ys.length - 1; j++) {
    for (let i = 0; i < w - 1; i++) {
      const v = j * w + i;
      if (!inside(i, j)) index.push(v, v + 1, v + w, v + 1, v + w + 1, v + w);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (hole) skirt(g, xs, ys, hole);
  const n = g.attributes.position.count;
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('extra', new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
}

/** 洞口往下折一圈，遮住和細地形之間的小縫；沿用邊緣的法線，看起來就是同一片山坡 */
function skirt(g, xs, ys, hole) {
  const w = xs.length;
  const [i0, i1] = [xs.indexOf(hole[0]), xs.indexOf(hole[1])];
  const [j0, j1] = [ys.indexOf(hole[2]), ys.indexOf(hole[3])];
  const loop = [];
  for (let i = i0; i < i1; i++) loop.push(j0 * w + i);
  for (let j = j0; j < j1; j++) loop.push(j * w + i1);
  for (let i = i1; i > i0; i--) loop.push(j1 * w + i);
  for (let j = j1; j > j0; j--) loop.push(j * w + i0);
  const pos = Array.from(g.attributes.position.array);
  const nor = Array.from(g.attributes.normal.array);
  const index = Array.from(g.index.array);
  const base = pos.length / 3;
  loop.forEach((v, k) => {
    pos.push(pos[v * 3], pos[v * 3 + 1] - 45, pos[v * 3 + 2]);
    nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
    const q = (k + 1) % loop.length;
    index.push(v, loop[q], base + k, loop[q], base + q, base + k);
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
}

/** 海面：近岸淺色與浪花、遠處反射天空與陽光 */
export function makeSea(mood, sun, ground) {
  const seg = 110;
  const near = ground.near;
  const cx = near.x + ((near.nx - 1) * near.cell) / 2;
  const cz = -(near.y + ((near.ny - 1) * near.cell) / 2);
  const g = new THREE.PlaneGeometry(1, 1, seg, seg).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const deep = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    // 中間密、外圍疏
    const spread = (t, near_, far_) => Math.sign(t) * (Math.abs(t) * 2 * near_ + Math.max(0, Math.abs(t) * 2 - 0.6) ** 3 * far_);
    const x = cx + spread(p.getX(i), 1500, 260000);
    const z = cz + spread(p.getZ(i), 3400, 240000);
    p.setXYZ(i, x, 0, z);
    deep[i] = ground.inside(x, z, 2) ? Math.min(1, Math.max(0, -ground.natural(x, z) / 14)) : 1;
  }
  g.setAttribute('deep', new THREE.BufferAttribute(deep, 1));
  const c = (h) => ({ value: new THREE.Color(h) });
  const time = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...AIR, time, tNoise: { value: noiseTexture() }, low: c(mood.sky[1]), top: c(mood.sky[0]), sun: { value: sun }, sunColor: c(mood.sunColor) },
    vertexShader: 'attribute float deep; varying vec3 p; varying float dp; void main(){ p = position; dp = deep; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `${AIR_GLSL}
      varying vec3 p; varying float dp; uniform sampler2D tNoise; uniform float time; uniform vec3 low, top, sun, sunColor;
      void main(){
        vec3 v = normalize(cameraPosition - p); float dist = length(cameraPosition - p);
        vec2 a = texture2D(tNoise, p.xz / 71. + time * vec2(.011, .006)).rg - .5, b = texture2D(tNoise, p.zx / 23. - time * vec2(.017, .012)).gr - .5, e = texture2D(tNoise, p.xz / 7.3 + time * vec2(.05, .02)).bg - .5;
        float soft = 1. / (1. + dist * .0022);
        vec3 n = normalize(vec3(a.x * .30 + b.x * .22 * soft + e.x * .16 * soft * soft, 1., a.y * .30 + b.y * .22 * soft + e.y * .16 * soft * soft));
        float f = .02 + .98 * pow(1. - max(dot(n, v), 0.), 5.);
        vec3 r = reflect(-v, n); r.y = abs(r.y);
        vec3 sky = mix(low, top, pow(clamp(r.y * 1.6, 0., 1.), .6));
        vec3 body = mix(vec3(.03, .33, .34), vec3(.004, .066, .135), smoothstep(.02, .75, dp));
        body += vec3(.0, .035, .035) * (a.x + .5);
        vec3 col = mix(body, sky, f);
        col += sunColor * pow(max(dot(r, sun), 0.), 260.) * 9. + sunColor * pow(max(dot(r, sun), 0.), 30.) * .12;
        // 岸邊的碎浪往岸上推
        float w = sin(dp * 46. + time * .9 + a.x * 9.) * .5 + .5;
        float foam = smoothstep(.3, .0, dp) * smoothstep(.55, 1., w * .72 + b.x * .8 + e.x * .7 + .2) * .8 + smoothstep(.06, .0, dp) * .7;
        float caps = smoothstep(.86, .97, texture2D(tNoise, p.xz / 97. + time * .008).r * .62 + texture2D(tNoise, p.zx / 13. - time * .02).g * .42) * soft;
        col = mix(col, vec3(.86, .92, .94), clamp(foam * .85 + caps * .5, 0., 1.));
        gl_FragColor = vec4(breathe(col, p, cameraPosition), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  return { mesh, time };
}

/** 雲海：幾層半透明雲面，與山坡相接處自然變淡 */
export function makeCloudSea(mood, sun, level) {
  const time = { value: 0 };
  const c = (h) => ({ value: new THREE.Color(h) });
  const g = new THREE.PlaneGeometry(36000, 36000, 96, 96).rotateX(-Math.PI / 2);
  const mat = (layer) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { ...AIR, time, layer: { value: layer }, tNoise: { value: noiseTexture() }, lit: c(mood.cloudLit), dark: c('#9aa6c4'), sun: { value: sun }, sunColor: c(mood.sunColor) },
    vertexShader: `varying vec3 p; uniform sampler2D tNoise; uniform float time, layer;
      void main(){ p = (modelMatrix * vec4(position, 1.)).xyz;
        float h = texture2D(tNoise, p.xz / 5200. + time * .0006).r * 150. + texture2D(tNoise, p.xz / 1700. - time * .0011).r * 80.;
        p.y += h - 115. + layer * 16.;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `${AIR_GLSL}
      varying vec3 p; uniform sampler2D tNoise; uniform float time, layer; uniform vec3 lit, dark, sun, sunColor;
      float H(vec2 q){ return texture2D(tNoise, q / 5200. + time * .0006).r * 150. + texture2D(tNoise, q / 1700. - time * .0011).r * 80. + texture2D(tNoise, q / 420. + time * .003).r * 26. + texture2D(tNoise, q / 130. - time * .004).g * 9.; }
      void main(){
        float e = 26.; float h = H(p.xz);
        vec3 n = normalize(vec3(H(p.xz - vec2(e, 0.)) - H(p.xz + vec2(e, 0.)), 2. * e, H(p.xz - vec2(0., e)) - H(p.xz + vec2(0., e))));
        float l = clamp(dot(n, normalize(sun + vec3(0., .25, 0.))) * .75 + .42, 0., 1.);
        vec3 v = normalize(p - cameraPosition);
        vec3 col = mix(dark, lit, l) * (.62 + .45 * l) + sunColor * pow(max(dot(v, sun), 0.), 7.) * .35 * l;
        float a = mix(1., smoothstep(.34, .72, texture2D(tNoise, p.xz / 300. + time * .002 + layer).r * .6 + texture2D(tNoise, p.xz / 90. - time * .003).g * .5), step(.5, layer));
        a *= smoothstep(16000., 9000., length(p.xz));
        a *= smoothstep(20., 160., length(p - cameraPosition));
        gl_FragColor = vec4(breathe(col, p, cameraPosition), a * mix(1., .55, step(.5, layer)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const group = new THREE.Group();
  for (let k = 0; k < 2; k++) {
    const m = new THREE.Mesh(g, mat(k));
    m.position.y = level;
    m.renderOrder = 3 + k;
    m.frustumCulled = false;
    group.add(m);
  }
  return { mesh: group, time };
}
