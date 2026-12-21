import * as THREE from '../../../vendor/three.module.min.js';

/**
 * 人物網格與材質。所有人共用一張資料貼圖：每列一人，
 * 依序放骨架矩陣（每根骨頭 3 格）與外型參數，頂點著色器再做蒙皮。
 */
export const BONE_COUNT = 18; // 17 根骨頭加 1 個手持物
export const WIDTH = 64;
export const PARAM = BONE_COUNT * 3;

const VERT_HEAD = /* glsl */`
attribute float aId;
attribute vec4 nrm; attribute vec4 fat; attribute vec4 fatN; attribute vec4 fit; attribute vec4 fitN;
attribute vec4 bone; attribute vec4 weight;
uniform highp sampler2D people;
varying vec3 vB; varying vec3 vBn; varying vec3 vMix;
flat varying vec4 vSkin; flat varying vec4 vTop; flat varying vec4 vLow; flat varying vec4 vHair;
flat varying vec4 vShoe; flat varying vec4 vGear; flat varying vec4 vFace; flat varying vec4 vMood; flat varying vec4 vMore;
vec4 cell(int x) { return texelFetch(people, ivec2(x, int(aId + 0.5)), 0); }
`;
const VERT_POSE = /* glsl */`
vec3 bp = position / 16000.0;
vSkin = cell(${PARAM}); vTop = cell(${PARAM + 1}); vLow = cell(${PARAM + 2}); vHair = cell(${PARAM + 3});
vShoe = cell(${PARAM + 4}); vGear = cell(${PARAM + 5}); vFace = cell(${PARAM + 6}); vMood = cell(${PARAM + 7}); vMore = cell(${PARAM + 8});
vB = bp;
float kFat = vSkin.a, kFit = vTop.a;
#ifdef HEAD
  kFit = vMore.z;
#endif
vec3 pp = bp + (fat.xyz * kFat + fit.xyz * kFit) * 0.127;
vec3 bn = normalize(nrm.xyz + (fatN.xyz * kFat + fitN.xyz * kFit) * 2.0);
vBn = nrm.xyz;
#ifdef HEAD
  // 說話時下顎往下
  float jaw = smoothstep(1.5775, 1.5745, bp.y) * smoothstep(1.52, 1.545, bp.y) * smoothstep(0.0, 0.06, bp.x);
  pp += vec3(-0.004, -0.011, 0.0) * jaw * vFace.w;
#endif
vMix = vec3(nrm.w, fat.w, fit.w);
vec4 r0 = vec4(0.0), r1 = vec4(0.0), r2 = vec4(0.0);
for (int i = 0; i < 4; i++) {
  float w = weight[i];
  if (w <= 0.0) continue;
  int b = int(bone[i] + 0.5) * 3;
  r0 += cell(b) * w; r1 += cell(b + 1) * w; r2 += cell(b + 2) * w;
}
vec4 hp = vec4(pp, 1.0);
vec3 transformed = vec3(dot(r0, hp), dot(r1, hp), dot(r2, hp));
vec3 objectNormal = normalize(vec3(dot(r0.xyz, bn), dot(r1.xyz, bn), dot(r2.xyz, bn)));
`;

const FRAG_HEAD = /* glsl */`
varying vec3 vB; varying vec3 vBn; varying vec3 vMix;
flat varying vec4 vSkin; flat varying vec4 vTop; flat varying vec4 vLow; flat varying vec4 vHair;
flat varying vec4 vShoe; flat varying vec4 vGear; flat varying vec4 vFace; flat varying vec4 vMood; flat varying vec4 vMore;
float gloss = 0.0;
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float line(float d, float w) { return 1.0 - smoothstep(w * 0.5, w * 1.5, abs(d)); }
vec3 ao(vec3 c, float o) { return c * pow(vec3(clamp(o, 0.0, 1.0)), vec3(0.85, 1.05, 1.1)); }

vec3 skinColor() {
  vec3 c = vSkin.rgb;
  float red = vMix.y;
  // 大尺度的色澤變化與細小斑點，避免塑膠感
  c *= 0.93 + 0.14 * n3(vB * 38.0 + vMood.z);
  c *= 0.965 + 0.07 * n3(vB * 420.0);
  c = mix(c, c * vec3(1.1, 0.7, 0.64), red * 0.62);
  gloss = 0.1 * n3(vB * 160.0);
  return c;
}
vec3 faceColor(vec3 c) {
  float a = abs(vB.z), y = vB.y;
  float front = smoothstep(0.045, 0.062, vB.x);
  float male = 1.0 - vMore.y;
  float old = vShoe.a;
  vec3 hairC = vHair.rgb;
  // 頭皮底色
  bool scalp = y > 1.606 || vB.x < -0.035;
  if (scalp) c = mix(c, mix(c, hairC, 0.86), vMix.z * vMore.x * (0.75 + 0.25 * n3(vB * 500.0)));
  else {
    float dots = n3(vB * vec3(900.0, 700.0, 900.0));
    c = mix(c, c * vec3(0.74, 0.76, 0.8), vMix.z * male * 0.32 * smoothstep(0.25, 0.7, dots));
    c = mix(c, hairC * (0.6 + 0.8 * n3(vB * vec3(420.0, 110.0, 420.0))), clamp(vMix.z * vHair.a * (0.75 + 0.6 * dots), 0.0, 0.94));
  }
  // 眼周
  float ex = (a - 0.0315) / 0.0132, ey = y - 1.6495;
  float eye = length(vec2(ex * 0.8, ey / 0.0125));
  c = mix(c, c * vec3(0.8, 0.68, 0.66), front * (1.0 - smoothstep(0.6, 1.5, eye)) * 0.55);
  float lid = ey - ex * 0.0009 - mix(0.0037, 0.0052, vMore.y) * (1.0 - pow(min(abs(ex), 1.0), 2.4));
  float inEye = 1.0 - smoothstep(0.98, 1.1, abs(ex));
  c = mix(c, vec3(0.035, 0.024, 0.02), front * inEye * line(lid - 0.0002, 0.0007 + 0.0005 * vMore.y) * 0.9);
  c = mix(c, c * 0.55, front * inEye * line(lid - 0.0042 - 0.0012 * (1.0 - ex * ex), 0.0006) * 0.7);
  float low = ey + 0.0036 * (1.0 - min(ex * ex, 1.0));
  c = mix(c, c * vec3(0.55, 0.42, 0.4), front * inEye * line(low, 0.0005) * 0.7);
  // 眼袋
  c *= 1.0 - front * line(ey + 0.0098 - ex * ex * 0.0025, 0.0011) * (0.07 + old * 0.24) * step(abs(ex), 1.0);
  // 眉毛
  float t = clamp((a - 0.0125) / 0.0375, 0.0, 1.0);
  float by = 1.6665 + 0.0048 * sin(t * 2.3) - 0.0022 * t + vMood.x * (0.5 - t) * 0.0085;
  float bw = mix(0.0036, 0.0013, t * t) * mix(0.72, 1.12, male);
  float hairs = n3(vec3((a * 0.8 + y * 1.4) * 900.0, (y - a * 0.4) * 260.0, 3.0));
  float brow = (1.0 - smoothstep(bw * 0.55, bw * 1.25, abs(y - by) + hairs * 0.0011)) * smoothstep(0.0095, 0.015, a) * (1.0 - smoothstep(0.047, 0.053, a));
  c = mix(c, hairC * 0.75, front * brow * (0.55 + 0.45 * hairs));
  // 嘴唇：唇峰、唇線與嘴角
  float my = y - 1.5772;
  float open = vFace.w;
  float edge = 1.0 - pow(min(a / 0.0245, 1.0), 2.0);
  float topL = 0.0082 * edge - 0.0016 * exp(-a * a / 0.000012);
  float botL = -0.0098 * (1.0 - pow(min(a / 0.0215, 1.0), 2.4));
  float lips = smoothstep(topL + 0.0007, topL - 0.0009, my) * smoothstep(botL - 0.0009, botL + 0.0009, my) * step(a, 0.0245) * front;
  vec3 lipC = mix(c * vec3(0.86, 0.6, 0.58), vec3(0.52, 0.13, 0.13) * (0.5 + c.r), vMore.y * 0.55);
  c = mix(c, lipC * (0.9 + 0.2 * n3(vec3(vB.z * 900.0, y * 60.0, 1.0))), lips * mix(0.6, 0.9, vMore.y));
  gloss += lips * 0.12;
  float gap = line(my + a * a * 1.2 - 0.0002, (0.0007 + open * 0.0011) * (0.25 + 0.75 * edge)) * (1.0 - smoothstep(0.021, 0.0245, a));
  c = mix(c, vec3(0.09, 0.025, 0.025), gap * front * 0.9);
  // 鼻孔
  float nos = length(vec2((a - 0.0066) / 0.0036, (y - 1.6022) / 0.0021));
  c = mix(c, c * 0.22, front * (1.0 - smoothstep(0.7, 1.25, nos)));
  // 歲月痕跡：法令紋、抬頭紋、魚尾紋
  float naso = line(a - 0.0165 - (1.606 - y) * 0.62, 0.0011) * smoothstep(1.578, 1.585, y) * (1.0 - smoothstep(1.603, 1.609, y));
  c *= 1.0 - front * naso * (0.1 + old * 0.34);
  float fore = line(fract((y - 1.6845 + a * a * 0.9) * 120.0) - 0.5, 0.09) * smoothstep(1.682, 1.687, y) * (1.0 - smoothstep(1.704, 1.71, y)) * (1.0 - smoothstep(0.025, 0.045, a));
  c *= 1.0 - front * fore * old * 0.2;
  float crow = line(fract(atan(ey, a - 0.043) * 2.6) - 0.5, 0.1) * smoothstep(0.047, 0.05, a) * (1.0 - smoothstep(0.056, 0.061, a)) * (1.0 - smoothstep(0.007, 0.011, abs(ey)));
  c *= 1.0 - crow * old * 0.28;
  gloss += front * 0.1 * exp(-a * a / 0.0003) * smoothstep(1.59, 1.7, y);
  return c;
}
vec3 clothColor(vec3 base, bool lower) {
  vec3 c = base;
  float back = gl_FrontFacing ? 0.0 : 1.0;
  float edge = vMix.y * 0.1; // 到布邊的距離（公尺）
  float kind = floor(vLow.a + 0.5);
  if (!lower) {
    float ang = atan(vB.z, vB.x + 0.012);
    if (kind == 1.0) c = mix(c, vGear.rgb, step(0.5, fract(vB.y * 17.0)) * 0.9);
    else if (kind == 2.0) {
      float u = abs(vB.z) > 0.2 ? vB.x * 14.0 : ang * 2.6;
      float g1 = step(0.55, fract(u)), g2 = step(0.55, fract(vB.y * 14.0));
      c = mix(c, vGear.rgb, (g1 + g2) * 0.32);
      c = mix(c, vec3(0.9), max(line(fract(u) - 0.28, 0.03), line(fract(vB.y * 14.0) - 0.28, 0.03)) * 0.45);
    } else if (kind == 3.0 && vB.x > 0.0) { // 胸前印花
      vec2 q = vec2(vB.z, vB.y - 1.27);
      float s = fract(vMood.z * 7.3);
      float d = s < 0.33 ? length(q) - 0.055 : s < 0.66 ? max(abs(q.x) - 0.075, abs(q.y) - 0.028) : min(abs(length(q) - 0.05) - 0.007, max(abs(q.x) - 0.09, abs(q.y) - 0.009));
      float ink = 1.0 - smoothstep(-0.001, 0.001, d);
      c = mix(c, vGear.rgb * (0.85 + 0.3 * n3(vB * 90.0)), ink * 0.92);
      if (s >= 0.33 && s < 0.66) c = mix(c, base, ink * step(0.45, n3(vec3(floor(q.x * 90.0), floor(q.y * 60.0), 4.0))));
    } else if (kind == 4.0) c = mix(c, vGear.rgb, smoothstep(1.215, 1.205, vB.y));
    if (kind == 2.0 || kind == 5.0) { // 襯衫門襟與鈕釦
      if (vB.y > 1.36) c *= (0.62 + 0.38 * smoothstep(0.0, 0.0035, edge)) * (1.0 - 0.25 * line(edge - 0.0065, 0.0009)); // 領緣
      if (vB.x > 0.0) {
        c *= 1.0 - 0.35 * line(abs(vB.z) - 0.016, 0.0012);
        float b = length(vec2(vB.z, mod(vB.y, 0.085) - 0.04));
        c = mix(c, vec3(0.82, 0.8, 0.76), 1.0 - smoothstep(0.0045, 0.006, b));
      }
    } else if (vB.y > 1.4 && abs(vB.z) < 0.13) c *= 1.0 - 0.3 * line(edge - 0.017, 0.0014); // 羅紋領
    c *= 1.0 - 0.22 * line(edge - 0.022, 0.0011) * step(0.0, 1.38 - vB.y);
  } else {
    float blue = smoothstep(0.02, 0.1, c.b - c.r);
    float weave = n3(vec3(vB.z * 700.0, vB.y * 700.0, vB.x * 700.0));
    c *= 0.9 + 0.2 * weave;
    float fade = smoothstep(0.0, 0.07, vB.x) * (exp(-pow((vB.y - 0.7) / 0.12, 2.0)) + 0.6 * exp(-pow((vB.y - 0.48) / 0.06, 2.0)));
    c = mix(c, c * 1.5 + 0.05, blue * fade * (0.5 + 0.5 * n3(vB * 60.0)));
    c *= 1.0 - 0.3 * line(vB.x + 0.004, 0.0011) * step(0.12, abs(vB.z)); // 側縫
    c *= 1.0 - 0.25 * line(edge - 0.024, 0.0011);
  }
  c *= 0.93 + 0.14 * n3(vB * vec3(26.0, 18.0, 26.0));
  c *= 0.95 + 0.1 * n3(vB * 900.0);
  return c * (1.0 - back * 0.5);
}
// 布料起伏：以螢幕微分把高度轉成法線擾動
float clothHeight() {
  vec3 q = vB * vec3(9.0, 15.0, 9.0) + vec3(vB.y * 4.0, abs(vB.z) * 8.0, 0.0);
  float a = n3(q), b = n3(q * 2.3 + 5.0);
  return a * a * 0.0062 + b * b * 0.0017;
}
vec3 bumped(vec3 n, vec3 eye, float h) {
  vec3 sx = dFdx(eye), sy = dFdy(eye);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - g);
}
vec3 eyeColor() {
  float s = sign(vB.z);
  vec2 d = vec2(vB.z - s * 0.0315, vB.y - 1.6495) - vec2(vFace.y, vFace.z) * 0.005;
  float r = length(d);
  vec3 white = vec3(0.62, 0.585, 0.55) * (1.0 - 0.3 * smoothstep(0.006, 0.013, r));
  white = mix(white, vec3(0.62, 0.3, 0.26), smoothstep(-0.007, -0.012, (vB.z - s * 0.0315) * s) * 0.6);
  float th = atan(d.y, d.x);
  vec3 iris = mix(vec3(0.045, 0.022, 0.012), vec3(0.19, 0.1, 0.05), smoothstep(0.002, 0.005, r) * (0.55 + 0.45 * n3(vec3(th * 7.0, r * 300.0, 1.0))));
  vec3 c = mix(iris, white, smoothstep(0.0063, 0.0071, r));
  c = mix(c, vec3(0.005), 1.0 - smoothstep(0.0021, 0.0027, r));
  c *= 1.0 - 0.62 * smoothstep(1.6497, 1.6545, vB.y); // 上眼皮的陰影
  float shut = mix(1.657, 1.6445, clamp(vFace.x + max(0.0, -vFace.z) * 0.75, 0.0, 1.0));
  if (vB.y > shut) c = vSkin.rgb * vec3(0.82, 0.7, 0.68);
  gloss = 0.5;
  return c;
}
vec3 personColor() {
  float o = vMix.x;
#if defined(HEAD)
  return ao(faceColor(skinColor()), o);
#elif defined(SKIN)
  vec3 c = skinColor();
  // 手臂刺青
  if (vGear.a > 0.5 && vB.z > 0.1 && (vB.z - 0.151) * 0.968 + (vB.y - 1.31) * 0.252 > 0.012 && vB.y > 1.17 && vB.y < 1.4) {
    vec2 q = vec2(vB.x * 42.0, vB.y * 42.0 + vB.z * 12.0);
    float band = smoothstep(1.2, 1.215, vB.y) * (1.0 - smoothstep(1.375, 1.395, vB.y));
    float w = abs(sin(q.x * 1.7 + 2.2 * sin(q.y * 0.9)) + sin(q.y * 1.3 + 1.8 * sin(q.x * 1.1)));
    float ink = max(1.0 - smoothstep(0.14, 0.26, w), 0.55 * step(0.62, n3(vec3(q * 0.5, 2.0))));
    c = mix(c, c * vec3(0.2, 0.27, 0.32), ink * band * 0.85);
  }
  return ao(c, o);
#elif defined(HAIR)
  float edge = vMix.y;
  float strand = n3(vec3(vB.z * 420.0, vB.x * 260.0 + vB.z * 90.0, vB.y * 38.0));
  float lock = n3(vec3(vB.z * 95.0, vB.x * 80.0, vB.y * 12.0));
  if (edge < 0.2 * strand + 0.02 || (vMood.w > 0.5 && vB.y > 1.7)) discard; // 帽子底下不畫頭髮
  gloss = 0.22 * strand;
  float shine = strand * lock * smoothstep(0.1, 0.8, vBn.y) * (1.0 - smoothstep(0.88, 1.0, vBn.y));
  return ao(vec3(0.05, 0.045, 0.042) * shine + (vHair.rgb * 1.35 + 0.004) * (0.42 + 0.75 * strand) * (0.7 + 0.6 * lock), o);
#elif defined(TOP)
  return clothColor(vTop.rgb, false) * o;
#elif defined(LOW)
  if (vMore.w > 0.0 && vB.y > vMore.w) discard; // 被上衣蓋住的褲腰
  return clothColor(vLow.rgb, true) * o;
#elif defined(SHOES)
  vec3 c = vShoe.rgb;
  float x = vB.x + 0.01, z = abs(abs(vB.z) - 0.09);
  if (vB.y < 0.026) c = mix(vec3(0.72, 0.71, 0.68), c, 0.12) * (0.9 + 0.1 * step(0.5, fract(vB.x * 90.0)));
  else {
    c *= 1.0 - 0.3 * line(x - 0.115, 0.0015) - 0.25 * line(x + 0.04, 0.0015);
    if (x > 0.03 && x < 0.1 && z < 0.017) c = mix(c, vec3(0.8), 0.75 * step(0.35, fract((x - 0.03) * 41.4)));
    if (vB.y > 0.104) c = vec3(0.8, 0.79, 0.77);
  }
  return c * (0.9 + 0.2 * n3(vB * 60.0)) * o;
#elif defined(EYES)
  return eyeColor();
#elif defined(CHAIN)
  gloss = 0.35;
  return vec3(0.78, 0.55, 0.2) * (0.55 + 0.6 * step(0.4, fract((vB.z + vB.y) * 170.0)));
#elif defined(HELMET)
  gloss = 0.45;
  if (vB.x > 0.06 && vB.y < 1.668) return vec3(0.05);
  return mix(vGear.rgb, vec3(0.08), line(vB.y - 1.63, 0.004)) * o;
#elif defined(DARK)
  gloss = 0.3;
  return vec3(0.03, 0.032, 0.036);
#elif defined(SCREEN)
  return vec3(0.25, 0.45, 0.62);
#else
  vec3 c = vGear.rgb;
  c *= 0.9 + 0.2 * n3(vB * 500.0);
  return c * o * (gl_FrontFacing ? 1.0 : 0.6);
#endif
}
`;

const ROUGH = { HEAD: 0.62, SKIN: 0.66, HAIR: 0.62, TOP: 0.92, LOW: 0.94, SHOES: 0.72, EYES: 0.62, CHAIN: 0.6, HELMET: 0.7, DARK: 0.6, SCREEN: 0.5, GEAR: 0.88 };

/** 建立共用的資料貼圖與各部位材質 */
export class PeopleKit {
  constructor(max) {
    this.max = max;
    this.data = new Float32Array(WIDTH * max * 4);
    this.tex = new THREE.DataTexture(this.data, WIDTH, max, THREE.RGBAFormat, THREE.FloatType);
    this.uniform = { value: this.tex };
    this.mats = {};
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    depth.onBeforeCompile = (s) => {
      s.uniforms.people = this.uniform;
      s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_POSE);
    };
    this.depth = depth;
  }

  material(kind) {
    if (this.mats[kind]) return this.mats[kind];
    const cloth = ['TOP', 'LOW', 'GEAR', 'HAIR'].includes(kind);
    const m = new THREE.MeshStandardMaterial({ roughness: ROUGH[kind], side: cloth ? THREE.DoubleSide : THREE.FrontSide });
    m.defines = { ...m.defines, [kind]: 1 };
    m.customProgramCacheKey = () => `people-${kind}`;
    m.onBeforeCompile = (s) => {
      s.uniforms.people = this.uniform;
      s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', VERT_POSE).replace('#include <begin_vertex>', '');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
        .replace('#include <color_fragment>', 'diffuseColor.rgb = personColor();')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness - gloss, 0.08, 1.0);');
      if (kind === 'TOP' || kind === 'LOW') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = bumped(normal, -vViewPosition, clothHeight());');
      if (kind === 'HEAD' || kind === 'SKIN') {
        // 皮膚透光：明暗交界帶暖色
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
          float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
          outgoingLight += diffuseColor.rgb * vec3(0.16, 0.055, 0.035) + diffuseColor.rgb * rim * vec3(0.3, 0.2, 0.16) * dot(outgoingLight, vec3(0.33));
          #include <opaque_fragment>`);
      }
    };
    return (this.mats[kind] = m);
  }

  /** 建立可重複畫的部位；ids 為每個 instance 對應的資料列 */
  part(attrs, index, kind, scene) {
    const g = new THREE.InstancedBufferGeometry();
    for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a);
    g.setAttribute('normal', attrs.nrm); // 少了它 three.js 會改用平面著色
    g.setIndex(index);
    const ids = new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1);
    ids.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aId', ids);
    g.instanceCount = 0;
    const m = new THREE.Mesh(g, this.material(kind));
    m.customDepthMaterial = this.depth;
    m.frustumCulled = false;
    m.castShadow = !['EYES', 'CHAIN', 'DARK', 'SCREEN'].includes(kind);
    m.receiveShadow = kind !== 'EYES';
    m.visible = false;
    scene.add(m);
    return { mesh: m, ids: ids.array, attr: ids, n: 0 };
  }
}

const KIND = (part) => ({ head: 'HEAD', eye: 'EYES', shoe: 'SHOES', collar: 'TOP', chain: 'CHAIN', helmet: 'HELMET', pants: 'LOW', shorts: 'LOW', skirt: 'LOW', cap: 'GEAR', pack: 'GEAR' }[part] || (part.startsWith('hair') ? 'HAIR' : part.startsWith('top') ? 'TOP' : 'SKIN'));

/** 讀取烘焙好的模型 */
export async function loadPeople(kit, scene) {
  const res = await fetch(new URL('../data/people.bin', import.meta.url));
  if (!res.ok) throw new Error(`人物模型載入失敗 ${res.status}`);
  const buf = await res.arrayBuffer();
  const size = new DataView(buf).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size)));
  const base = 4 + size;
  const parts = {};
  for (const q of list) {
    const a = (k, T, norm) => new THREE.BufferAttribute(new T(buf, base + q.at[k], q.n * 4), 4, norm);
    const zero = new THREE.BufferAttribute(new Int8Array(q.n * 4), 4, true);
    const attrs = {
      position: a('P', Int16Array, false), nrm: a('N', Int8Array, true), fat: a('H', Int8Array, true), fit: a('M', Int8Array, true),
      fatN: 'HN' in q.at ? a('HN', Int8Array, true) : zero, fitN: 'MN' in q.at ? a('MN', Int8Array, true) : zero,
      bone: a('SI', Uint8Array, false), weight: a('SW', Uint8Array, true)
    };
    const part = q.name.split('_')[1];
    parts[q.name] = kit.part(attrs, new THREE.BufferAttribute(new Uint16Array(buf, base + q.at.I, q.i), 1), KIND(part), scene);
  }
  return parts;
}

/** 把一般幾何體轉成掛在單一骨頭上的部位 */
export function rigidPart(kit, scene, geos, bone, kind) {
  const pos = [];
  const nrm = [];
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array);
    nrm.push(...g.attributes.normal.array);
  }
  const n = pos.length / 3;
  const P = new Int16Array(n * 4);
  const N = new Int8Array(n * 4);
  const W = new Uint8Array(n * 4);
  const S = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      P[i * 4 + c] = Math.round(pos[i * 3 + c] * 16000);
      N[i * 4 + c] = Math.round(nrm[i * 3 + c] * 127);
    }
    N[i * 4 + 3] = 127;
    S[i * 4] = bone;
    W[i * 4] = 255;
  }
  const zero = new THREE.BufferAttribute(new Int8Array(n * 4), 4, true);
  const attrs = {
    position: new THREE.BufferAttribute(P, 4), nrm: new THREE.BufferAttribute(N, 4, true), fat: zero, fit: zero, fatN: zero, fitN: zero,
    bone: new THREE.BufferAttribute(S, 4), weight: new THREE.BufferAttribute(W, 4, true)
  };
  return kit.part(attrs, new THREE.BufferAttribute(Uint16Array.from({ length: n }, (_, i) => i), 1), kind, scene);
}
