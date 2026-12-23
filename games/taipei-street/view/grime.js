import * as THREE from '../../../vendor/three.module.min.js';
import { makeRng } from '../../taipei-commute/map/geom.js';

/**
 * 依世界座標疊上水痕、污漬與磨損，讓牆面、橋身和路面不會每塊都一樣新。
 * 雜訊貼圖現場產生：r 是大塊污漬、g 是細紋、b 是水痕用的橫向變化。
 */
const N = 256;
export function noiseTexture() {
  const rng = makeRng(17);
  const layer = (n) => {
    const v = Float32Array.from({ length: n * n }, () => rng());
    return (x, y) => {
      const [a, b] = [(x * n) / N, (y * n) / N];
      const [i, j] = [Math.floor(a), Math.floor(b)];
      const s = (t) => t * t * (3 - 2 * t);
      const [f, g] = [s(a - i), s(b - j)];
      const at = (p, q) => v[(q % n) * n + (p % n)];
      const top = at(i, j) + (at(i + 1, j) - at(i, j)) * f;
      return top + (at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * f - top) * g;
    };
  };
  const mix = (sizes) => {
    const l = sizes.map(layer);
    return (x, y) => l.reduce((a, f, k) => a + f(x, y) / 2 ** (k + 1), 0) / (1 - 1 / 2 ** l.length);
  };
  const [big, fine, run] = [mix([6, 13, 29, 64]), mix([32, 64, 128]), mix([24, 61, 128])];
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data.set([big(x, y) * 255, fine(x, y) * 255, run(x, y) * 255, 255], (y * N + x) * 4);
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const LOOKS = {
  // 混凝土與鋼構：由上往下的水痕，下緣積灰
  stone: `
    float side = 1. - abs(gN.y);
    vec2 q = side > .4 ? vec2(dot(gW.xz, normalize(vec2(-gN.z, gN.x) + 1e-5)), gW.y) : gW.xz;
    vec3 a = texture2D(grime, q / 19.).rgb, f = texture2D(grime, q / 3.1).rgb;
    float run = texture2D(grime, vec2(q.x / 13., q.y / 160. + .3)).b;
    float d = smoothstep(.38, .7, a.r) * .46 + smoothstep(.5, .78, run) * side * .4 * smoothstep(.3, .7, a.r) + (f.g - .5) * .3;
    diffuseColor.rgb *= mix(vec3(1.), vec3(.5, .47, .42), clamp(d, 0., .85));`,
  // 外牆：打散重複的貼圖，樓上水痕、近地面髒
  wall: `
    vec2 q = vec2(dot(gW.xz, normalize(vec2(-gN.z, gN.x) + 1e-5)), gW.y);
    float a = texture2D(grime, q / 47.).r, f = texture2D(grime, q / 9.).g;
    float run = texture2D(grime, vec2(q.x / 11., q.y / 130. + .1)).b;
    float d = smoothstep(.4, .75, a) * .26 + smoothstep(.47, .72, run) * .34 * (.5 + f) + smoothstep(7., 0., gW.y) * .12;
    diffuseColor.rgb *= mix(vec3(1.), vec3(.55, .52, .47), clamp(d, 0., .8));`,
  // 柏油：深淺不一的補丁與油漬
  road: `
    float a = texture2D(grime, gW.xz / 61.).r, f = texture2D(grime, gW.xz / 11.).r, o = texture2D(grime, gW.zx / 4.3 + .37).r;
    diffuseColor.rgb *= vec3(.84, .815, .78) * (.72 + a * .62) * (.84 + f * .32) * (1. - smoothstep(.66, .8, o) * .32);`,
  // 標線：磨到露出柏油
  mark: `
    float f = texture2D(grime, gW.xz / 2.7).g, a = texture2D(grime, gW.xz / 23.).r;
    diffuseColor.rgb = mix(diffuseColor.rgb * .86, vec3(.13), smoothstep(.5, .72, f * .75 + a * .4) * .72);`,
  pave: `
    float a = texture2D(grime, gW.xz / 27.).r, f = texture2D(grime, gW.xz / 5.).r;
    diffuseColor.rgb *= vec3(.8, .77, .73) * (.72 + a * .55) * (.86 + f * .28);`
};

/** 幫材質加上髒污；fine 為 false 時（手機）維持同樣效果，貼圖本身已經很省 */
export function weathered(mat, look, noise) {
  const old = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    old?.call(mat, s, r);
    s.uniforms.grime = { value: noise };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 gW; varying vec3 gN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngW = (modelMatrix * vec4(position, 1.)).xyz; gN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 gW; varying vec3 gN; uniform sampler2D grime;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n{${LOOKS[look]}\n}`);
  };
  mat.customProgramCacheKey = () => `grime-${look}`;
  return mat;
}
