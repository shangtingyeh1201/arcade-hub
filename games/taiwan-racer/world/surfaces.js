import * as THREE from '../../../vendor/three.module.min.js';
import { canvasTexture, noiseField, normalFrom } from './textures.js';
import { airy } from './air.js';

/** 路面、地面、混凝土等大面積材質。花紋用世界座標計算，所以各段網格的接縫看不出來。 */

/** 四張不同雜訊放在同一張貼圖的四個顏色裡 */
export const noiseTexture = () => canvasTexture('noise4', 256, 256, (g, size) => {
  const a = noiseField(size, 4, 5, 11);
  const b = noiseField(size, 16, 4, 23);
  const c = noiseField(size, 64, 2, 37);
  const img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    img.data[i * 4] = stretch(a[i]);
    img.data[i * 4 + 1] = stretch(b[i]);
    img.data[i * 4 + 2] = stretch(c[i]);
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}, { srgb: false });
const stretch = (v) => Math.max(0, Math.min(255, (v - 0.5) * 420 + 128));

function asphaltHeight(size) {
  const h = noiseField(size, 128, 2, 5);
  const soft = noiseField(size, 12, 3, 9);
  for (let i = 0; i < h.length; i++) h[i] = h[i] * 0.8 + soft[i] * 0.35;
  return h;
}

/** 柏油：顆粒、修補痕與裂縫 */
const asphaltTexture = () => canvasTexture('asphalt', 512, 512, (g, size) => {
  const h = asphaltHeight(size);
  const img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, 128 + (h[i] - 0.57) * 330));
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.lineWidth = 1.1;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = 'rgba(38,38,38,.75)';
  for (let k = 0; k < 5; k++) {
    let x = rnd() * size;
    let y = rnd() * size;
    let a = rnd() * 6.28;
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < 26; i++) {
      a += (rnd() - 0.5) * 1.1;
      x += Math.cos(a) * 7;
      y += Math.sin(a) * 7;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}, { srgb: false });
const asphaltNormal = () => normalFrom('asphalt-n', 512, asphaltHeight(512), 2.6);

/**
 * 路面。標線尺寸依《道路交通標誌標線號誌設置規則》：邊線寬 15 公分，分向線、車道線與紅線寬 10 公分，
 * 虛線一律畫 4 公尺空 6 公尺。
 * road = (離中心距離, 中心到邊線, 分向線位置, 車道數)，mark = (分向線, 左邊線, 右邊線, 水溝)，uv.x = 沿路距離。
 */
export function roadMaterial({ mood, wet, tone = [[0.07, 0.07, 0.073], [0.19, 0.187, 0.182]], lampGap = 0 }) {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0, normalMap: asphaltNormal(), normalScale: new THREE.Vector2(wet ? 0.28 : 0.55, wet ? 0.28 : 0.55) });
  const uniforms = {
    tAsphalt: { value: asphaltTexture() },
    tNoise: { value: noiseTexture() },
    look: { value: new THREE.Vector4(wet ? 1 : 0, 0, lampGap, mood.night) },
    toneA: { value: new THREE.Vector3(...tone[0]) },
    toneB: { value: new THREE.Vector3(...tone[1]) }
  };
  return airy(mat, (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 road, mark; varying vec4 vRoad, vMark; varying float vAlong;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvRoad = road; vMark = mark; vAlong = uv.x; vNormalMapUv = vec2(road.x, uv.x) / 1.9;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vRoad, vMark; varying float vAlong; uniform sampler2D tAsphalt, tNoise; uniform vec4 look; uniform vec3 toneA, toneB;
        float strip(float x, float c, float w) { float a = fwidth(x) + .004; return 1. - smoothstep(w - a, w + a, abs(x - c)); }
        vec3 edgeInk(float code) { return code < 1.5 ? vec3(.8, .8, .77) : code < 2.5 ? vec3(.55, .045, .035) : vec3(.8, .5, .05); }`)
      .replace('#include <map_fragment>', `
        float d = vRoad.x, half_ = vRoad.y, s = vAlong, ad = abs(d);
        float grain = texture2D(tAsphalt, vec2(d, s) / 3.4).r;
        float grain2 = texture2D(tAsphalt, vec2(d + s * .07, s) / 11.).r;
        vec4 big = texture2D(tNoise, vec2(d * 1.6, s) / 61.);
        vec4 mid = texture2D(tNoise, vec2(d, s * .35) / 17.);
        vec3 col = mix(toneA, toneB, grain * .72 + grain2 * .28) * (.76 + .46 * big.r);
        // 補過的柏油：整段車道重鋪，顏色較深
        float lanes = max(1., floor(vRoad.w + .5)), centre = floor(vMark.x + .5);
        float lane = centre > 3.5 ? half_ * 2. / lanes : half_;
        float patchy = smoothstep(.60, .63, texture2D(tNoise, floor(vec2((d + half_) / lane, s / 13.)) / 23.7).g);
        col = mix(col, col * vec3(.66, .67, .7), patchy * .7);
        float inLane = abs(fract((d + half_) / lane) - .5) * lane;
        float worn = strip(inLane, .85, .38) * smoothstep(.25, .7, mid.r);
        col *= 1. - worn * .24;
        // ---------- 標線 ----------
        float wear = .55 + .45 * smoothstep(.22, .55, grain * .55 + mid.g * .5);
        float dash = smoothstep(0., .06, 4. - mod(s, 10.)), e = d - vRoad.z;
        float ink = 0.; vec3 tint = vec3(.8, .5, .05);
        if (centre > .5 && centre < 1.5) ink = max(strip(e, .105, .055), strip(e, -.105, .055));
        else if (centre > 1.5 && centre < 2.5) ink = strip(e, 0., .055) * dash;
        else if (centre > 2.5 && centre < 3.5) {
          float inside_ = 1. - smoothstep(.56, .6, abs(e));
          ink = max(max(strip(e, .62, .06), strip(e, -.62, .06)), inside_ * strip(abs(fract((s + e) / 1.6) - .5) * 1.6, 0., .16));
        } else if (centre > 3.5) {
          float q = (d + half_) / lane, k = floor(q + .5);
          ink = strip(q * lane, k * lane, .055) * dash * step(.5, k) * step(k, lanes - .5);
          tint = vec3(.8, .8, .77);
        }
        float code = floor((d < 0. ? vMark.y : vMark.z) + .5);
        float line = strip(ad, half_ - .075, .08) * step(.5, code);
        col = mix(col, tint, ink * wear);
        col = mix(col, edgeInk(code), line * wear);
        // 靠山側的排水溝
        float ditch = floor(vMark.w + .5); float gutter = d > 0. ? mod(ditch, 2.) : step(1.5, ditch);
        gutter *= smoothstep(half_ + .5, half_ + .54, ad);
        vec3 slab = mix(vec3(.2, .195, .185), vec3(.36, .35, .325), grain) * (.65 + .55 * big.g);
        float grate = step(abs(fract(s / 8.) - .5) * 8., .35);
        slab = mix(slab, vec3(.035) + .06 * step(.5, fract(s * 9.)), grate * step(half_ + .62, ad));
        col = mix(col, slab, gutter);
        float damp_ = look.x * smoothstep(.28, .62, big.b * .35 + big.r * .75);
        col *= 1. - look.x * .3 - damp_ * .18;
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(.93 - grain * .12, .66, max(ink, line));
        roughnessFactor = mix(roughnessFactor, .42, look.x * .8 + look.w * .28);
        roughnessFactor = mix(roughnessFactor, .07, damp_);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, damp_ * .92));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (look.z > .5) {
          // 路燈灑下的光斑：左右兩排交錯
          float g = look.z;
          float a = abs(fract(s / g) - .5) * g, b = (.5 - abs(fract(s / g) - .5)) * g;
          float pool = exp(-(a * a / 60. + pow(d + half_ * .62, 2.) / 34.)) + exp(-(b * b / 60. + pow(d - half_ * .62, 2.) / 34.));
          totalEmissiveRadiance += col * vec3(1., .8, .58) * pool * 1.55;
        }`);
  }, 'road');
}

/** 山坡地面：草地與岩壁依坡度混合，近路處帶砌石擋土牆 */
export function groundMaterial(mood, { snowy = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0 });
  const c = (h) => ({ value: new THREE.Color(h) });
  const uniforms = {
    tNoise: { value: noiseTexture() }, gA: c(mood.grass[0]), gB: c(mood.grass[1]), gC: c(mood.grass[2]), rA: c(mood.rock[0]), rB: c(mood.rock[1]),
    ground: { value: new THREE.Vector4(snowy ? 1 : 0, 0, 0, 0) }
  };
  return airy(mat, (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float extra; varying float vWall; varying vec3 vFlat;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvWall = extra; vFlat = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vWall; varying vec3 vFlat; uniform sampler2D tNoise; uniform vec3 gA, gB, gC, rA, rB; uniform vec4 ground;`)
      .replace('#include <map_fragment>', `
        vec3 p = vAir; vec3 fn = normalize(vFlat);
        vec2 side = abs(fn.x) > abs(fn.z) ? p.zy : p.xy;
        // 三層花紋各轉不同角度，遠看才不會出現格狀重複；細節隨距離淡出
        float away = length(p - cameraPosition), fine = 1. / (1. + away * .012);
        vec4 n1 = texture2D(tNoise, mat2(.8, .6, -.6, .8) * p.xz / 233.), n2 = texture2D(tNoise, mat2(.96, -.28, .28, .96) * p.xz / 41.), n3 = mix(vec4(.5), texture2D(tNoise, mat2(.6, .8, -.8, .6) * p.xz / 6.1), fine);
        vec4 r1 = texture2D(tNoise, side / vec2(23., 9.)), r2 = texture2D(tNoise, side / 3.1);
        float steep = 1. - fn.y;
        float rocky = smoothstep(.27, .43, steep + (n2.r - .5) * .22 + (r1.r - .5) * .16);
        vec3 grass = mix(gB, gA, smoothstep(.25, .75, n2.r * .6 + n3.g * .45));
        grass = mix(grass, gC, smoothstep(.48, .78, n1.r * .7 + n2.g * .4) * .75);
        grass *= (.62 + .6 * n3.r) * (.8 + .4 * n1.g);
        vec3 rock = mix(rB, rA, smoothstep(.2, .8, r1.g * .55 + r2.r * .5)) * (.6 + .65 * r2.g);
        rock *= 1. - .5 * smoothstep(.62, .5, abs(r1.r - .5) * 2. + .45); // 裂隙
        rock = mix(rock, gB * .7, smoothstep(.55, .75, r1.b * .3 + n2.g * .7) * .45);
        vec3 col = mix(grass, rock, rocky);
        // 砌石擋土牆
        if (vWall > .01) {
          vec2 q = side / vec2(.95, .52); q.x += step(1., mod(q.y, 2.)) * .5;
          vec2 f = abs(fract(q) - .5); float id = fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 43758.5);
          float joint = smoothstep(.5, .43, max(f.x, f.y));
          vec3 stone = mix(vec3(.17, .165, .155), vec3(.33, .32, .3), id) * (.7 + .5 * r2.g);
          stone = mix(vec3(.09, .088, .082), stone, joint);
          stone = mix(stone, gB * .55, smoothstep(.5, .8, r1.g) * .5);
          col = mix(col, stone, smoothstep(.0, .3, vWall) * smoothstep(.25, .42, steep));
        }
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', `
        vec2 bump = ((n3.rg - .5) * .55 + (n2.rg - .5) * .3) * fine;
        vec3 dn = mix(vec3(bump.x, 0., bump.y) * .8, vec3(r2.r - .5, r2.g - .5, r1.r - .5) * 1.5 * fine, rocky);
        normal = normalize(normal + (viewMatrix * vec4(dn, 0.)).xyz);`);
  }, 'ground');
}

/** 混凝土；extra.x > 0 的地方塗上警示色，uv = (沿賽道距離, 剖面弧長) */
export function concreteMaterial(mood, paint = ['#d9a514', '#1b1b1b']) {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
  const uniforms = { tNoise: { value: noiseTexture() }, pA: { value: new THREE.Color(paint[0]) }, pB: { value: new THREE.Color(paint[1]) }, look: { value: new THREE.Vector4(mood.night, 0, 0, 0) } };
  return airy(mat, (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 extra; varying vec2 vMark; varying vec2 vRun;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMark = extra; vRun = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMark; varying vec2 vRun; uniform sampler2D tNoise; uniform vec3 pA, pB; uniform vec4 look;')
      .replace('#include <map_fragment>', `
        vec4 a = texture2D(tNoise, vRun / vec2(9., 5.)), b = texture2D(tNoise, vRun / vec2(1.7, 1.3)), c = texture2D(tNoise, vRun / vec2(1.1, 7.));
        vec3 col = mix(vec3(.24, .235, .225), vec3(.46, .45, .43), a.r * .5 + b.g * .5);
        col *= 1. - .42 * smoothstep(.5, .85, c.r * .75 + a.g * .3); // 雨水痕
        float seam = 1. - smoothstep(.015, .045, abs(fract(vRun.x / 4.) - .5) * 4. * .0 + abs(mod(vRun.x + 2., 4.) - 2.));
        col *= 1. - seam * .6;
        float tone = step(.5, fract(vRun.x / 4.));
        vec3 paint_ = mix(pA, pB, tone) * (.72 + .4 * b.r);
        col = mix(col, paint_, vMark.x * smoothstep(.12, .3, b.g * .6 + a.r * .5) * .94);
        diffuseColor.rgb = col;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += col * vec3(1., .74, .46) * vMark.y;`);
  }, 'concrete');
}

/** 鍍鋅鋼材等一般材質 */
export const steelMaterial = (color = '#aab2ba', rough = 0.42, metal = 0.75, opts = {}) => airy(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...opts }), null, 'plain');
export const paintedMaterial = (opts = {}) => airy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.1, ...opts }), null, 'plain');
export const glowMaterial = (color, power = 1, opts = {}) => airy(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), ...opts }), null, 'glow');
export const texturedMaterial = (map, opts = {}) => airy(new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0, ...opts }), null, opts.emissiveMap ? 'mapE' : 'map');
