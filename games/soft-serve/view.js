import { createInk } from './ink.js';
import { MAX_NODES, R0, SLICES, SLICE_H, SQUASH_H, SQUASH_V, TAIL } from './sim.js';

/**
 * 霜淇淋的 3D 畫面（直接用 WebGL，不另外下載函式庫，開得快）
 * - 條的截面是星形花嘴擠出來的形狀，沿著模擬算出的路線長出來
 * - 塔的彎曲、晃動在顯示卡上算，所以每一格只要重算剛擠出來的那一小段
 * - 定型的部分一塊一塊存進顯示卡，之後不用再傳
 * - 不支援 WebGL 的裝置回傳 null，由 index.js 改用平面畫法
 */
const SIDES = 48;
const RIDGES = 8;
const STREAM = 18; // 空中那一段切成幾截
const CHUNK = 40; // 幾截存成一塊
const LIVE = 180; // 還沒定型的部分最多幾截
const SETTLE = 0.4;
const BYTES = 32;

export const FLAVORS = [
  { name: '牛奶', a: [1, 0.972, 0.905], sa: [0.86, 0.7, 0.56], dot: '#fff7e6' },
  { name: '巧克力', a: [0.6, 0.38, 0.25], sa: [0.3, 0.14, 0.08], dot: '#8a5637' },
  { name: '草莓', a: [1, 0.74, 0.79], sa: [0.86, 0.4, 0.5], dot: '#ffb3c4' },
  { name: '抹茶', a: [0.76, 0.84, 0.52], sa: [0.42, 0.55, 0.22], dot: '#b5cc74' },
  { name: '芋頭', a: [0.84, 0.75, 0.95], sa: [0.55, 0.4, 0.72], dot: '#cdb4ec' },
  { name: '綜合', a: [1, 0.972, 0.905], sa: [0.86, 0.7, 0.56], b: [0.55, 0.33, 0.21], sb: [0.28, 0.13, 0.07], dot: '#fff7e6', dot2: '#8a5637' }
];

// ==================== 著色器 ====================
const CREAM_VS = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aInfo; attribute vec4 aTone;
uniform mat4 uVP; uniform vec3 uCone; uniform float uCut; uniform float uFree; uniform float uArc;
uniform vec4 uC[${SLICES + 1}]; uniform vec4 uT[${SLICES + 1}];
varying vec3 vN; varying vec3 vP; varying vec3 vQ; varying vec4 vTone; varying vec2 vAo;
void main() {
  vec3 p = aPos; vec3 n = aNor;
  vec3 at = vec3(0.0, p.y, 0.0); vec2 lean = vec2(0.0); vec2 h = p.xz;
  if (uFree < 0.5 && p.y > 0.0) {
    float f = p.y / ${SLICE_H.toFixed(3)};
    float k = min(${(SLICES - 1).toFixed(1)}, floor(f));
    if (aInfo.x < uCut * ${SLICE_H.toFixed(3)}) k = max(0.0, min(k, uCut - 2.0)); else k = max(k, uCut);
    float u = f - k; int i = int(k + 0.5);
    vec4 c = mix(uC[i], uC[i + 1], u);
    at = c.xyz; h *= c.w; lean = mix(uT[i].xy, uT[i + 1].xy, u);
  }
  float a = length(lean);
  if (a > 0.0001) {
    vec2 d = lean / a; float s = sin(a); float c = cos(a);
    float g = dot(h, d); h += d * g * (c - 1.0); at.y -= g * s;
    float m = dot(n.xz, d); n = vec3(n.xz + d * (m * c + n.y * s - m), n.y * c - m * s).xzy;
  }
  vec3 w = at + vec3(h.x, 0.0, h.y) + (uFree < 0.5 ? uCone : vec3(0.0));
  // 上一圈蓋住下一圈、條和條之間的縫，都會比較暗
  float covered = uFree < 0.5 ? smoothstep(-1.5, 1.0, uArc - aInfo.y) : 0.0;
  float inner = max(0.0, -dot(normalize(aPos.xz + vec2(0.0001)), aNor.xz));
  float under = smoothstep(-1.0, -0.12, aNor.y);
  float over = 1.0 - covered * smoothstep(0.3, 0.95, aNor.y);
  vAo = vec2((0.4 + 0.6 * under) * (0.42 + 0.58 * over) * (1.0 - 0.8 * inner * covered), covered);
  vN = n; vP = w; vQ = aPos; vTone = aTone;
  gl_Position = uVP * vec4(w, 1.0);
}`;

const CREAM_FS = `
precision highp float;
varying vec3 vN; varying vec3 vP; varying vec3 vQ; varying vec4 vTone; varying vec2 vAo;
uniform vec3 uEye; uniform vec3 uSun; uniform vec3 uFill; uniform vec3 uA; uniform vec3 uSA; uniform vec3 uB; uniform vec3 uSB; uniform float uTwist; uniform float uMachine;
uniform sampler2D uGrain;
void main() {
  vec3 N = normalize(vN); vec3 V = normalize(uEye - vP); vec3 L = uSun;
  vec2 skin = vec2(vQ.x + vQ.z * 0.71, vQ.y * 1.3 + vQ.z * 0.43);
  float grain = texture2D(uGrain, skin * 0.085).r * 0.6 + texture2D(uGrain, skin * 0.22).r * 0.4;
  N = normalize(N + (grain - 0.5) * 0.1);
  float mixB = uTwist * smoothstep(0.46, 0.54, vTone.y + (grain - 0.5) * 0.05);
  vec3 lit = mix(uA, uB, mixB); vec3 deep = mix(uSA, uSB, mixB);
  float groove = vTone.x;
  float ao = vAo.x * (1.0 - 0.5 * groove * groove);
  // 出口就在正上方，會遮掉一點光
  ao *= 1.0 - uMachine * 0.3 * exp(-dot(vP.xz, vP.xz) * 0.12 - max(0.0, -vP.y) * 0.55);
  float key = clamp(dot(N, L) * 0.68 + 0.32, 0.0, 1.0);
  float sky = 0.5 + 0.5 * N.y;
  float side = clamp(dot(N, uFill), 0.0, 1.0);
  float light = (key * 0.72 + sky * 0.2 + side * 0.12) * ao + 0.05;
  // 光會透進冰淇淋裡，暗部不會死黑，而是變成比較濃的同色
  vec3 col = mix(deep * 0.62, deep, smoothstep(0.0, 0.34, light));
  col = mix(col, lit, smoothstep(0.2, 0.74, light));
  col += (lit * 0.1) * smoothstep(0.72, 1.0, light);
  col += vTone.z * 0.1 * lit;
  vec3 H = normalize(L + V);
  float shine = max(dot(N, H), 0.0);
  col += (pow(shine, 60.0) * 0.28 + pow(shine, 14.0) * 0.08) * ao;
  col += pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.16 * ao * vec3(0.8, 0.95, 1.0);
  gl_FragColor = vec4(col, 1.0);
}`;

const SOLID_VS = `
attribute vec3 aPos; attribute vec3 aNor;
uniform mat4 uVP; uniform mat4 uM;
varying vec3 vN; varying vec3 vP; varying vec3 vQ;
void main() {
  vec4 w = uM * vec4(aPos, 1.0);
  vN = (uM * vec4(aNor, 0.0)).xyz; vP = w.xyz; vQ = aPos;
  gl_Position = uVP * w;
}`;

const SOLID_FS = `
precision highp float;
varying vec3 vN; varying vec3 vP; varying vec3 vQ;
uniform vec3 uEye; uniform vec3 uSun; uniform vec3 uColor; uniform vec3 uDeep; uniform float uKind; uniform float uInside;
void main() {
  vec3 N = normalize(vN); vec3 V = normalize(uEye - vP); vec3 L = uSun;
  if (!gl_FrontFacing) N = -N;
  float key = clamp(dot(N, L) * 0.7 + 0.3, 0.0, 1.0);
  float sky = 0.5 + 0.5 * N.y;
  vec3 H = normalize(L + V);
  float shine = max(dot(N, H), 0.0);
  vec3 col = uColor; float gloss = 0.1; float ao = 1.0;
  if (uKind > 0.5 && uKind < 1.5) {
    // 鬆餅格紋的甜筒
    float turn = atan(vQ.z, vQ.x) / 6.2831853;
    float d1 = turn * 13.0 + vQ.y * 0.62; float d2 = turn * 13.0 - vQ.y * 0.62;
    vec2 cell = vec2(fract(d1), fract(d2)); vec2 edge = min(cell, 1.0 - cell);
    float ridge = 1.0 - smoothstep(0.05, 0.2, min(edge.x, edge.y));
    float dent = (cell.x - 0.5) * 0.24 - (cell.y - 0.5) * 0.1;
    col = mix(uDeep, uColor, ridge * 0.75 + 0.12 + dent);
    col *= 0.94 + 0.1 * sin(vQ.y * 2.1 + turn * 19.0) * sin(turn * 31.0 - vQ.y);
    ao = 1.0 - uInside * 0.45 * smoothstep(-1.3, 0.0, vQ.y);
    if (dot(vN.xz, vQ.xz) < 0.0 || length(vQ.xz) < 1.9 && vQ.y > -2.0) ao *= 0.55; // 甜筒裡面
  } else if (uKind > 1.5 && uKind < 2.5) {
    // 紙套
    float turn = atan(vQ.z, vQ.x) / 6.2831853;
    float stripe = smoothstep(0.46, 0.5, abs(fract(turn * 9.0 + vQ.y * 0.16) - 0.5) * 2.0);
    col = mix(uColor, uDeep, stripe);
    ao = 0.72 + 0.28 * smoothstep(0.0, 0.5, -2.45 - vQ.y);
    gloss = 0.04;
  } else if (uKind > 2.5 && uKind < 3.5) {
    // 不鏽鋼
    vec3 R = reflect(-V, N);
    float band = smoothstep(-0.35, 0.05, R.y) * (1.0 - 0.5 * smoothstep(0.1, 0.24, R.y)) + 0.6 * smoothstep(0.35, 0.9, R.y);
    float streak = 0.5 + 0.5 * sin(R.x * 7.0 + R.y * 2.0);
    vec3 m = mix(vec3(0.24, 0.3, 0.35), vec3(0.96, 0.98, 1.0), clamp(band * 0.85 + streak * 0.12, 0.0, 1.0));
    m *= 0.62 + 0.38 * key;
    gl_FragColor = vec4(m * uColor + pow(shine, 50.0) * 0.5, 1.0);
    return;
  } else if (uKind > 3.5) {
    gloss = 0.35;
  }
  vec3 c = col * (0.34 + 0.74 * key * ao + 0.16 * sky) * (0.55 + 0.45 * ao);
  c += pow(shine, 30.0) * gloss + pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.1;
  gl_FragColor = vec4(c, 1.0);
}`;

const BACK_VS = `
attribute vec2 aPos; varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.999, 1.0); }`;

// 背景很模糊，先畫好兩張小圖（擠的時候、看成品的時候），之後直接貼上
const WALL_FS = `
precision mediump float;
varying vec2 vUv; uniform sampler2D uDim; uniform sampler2D uLit; uniform float uGlow;
void main() { gl_FragColor = vec4(mix(texture2D(uDim, vUv).rgb, texture2D(uLit, vUv).rgb, uGlow), 1.0); }`;

const BACK_FS = `
precision highp float;
varying vec2 vUv; uniform float uAspect; uniform float uGlow;
float disc(vec2 p, vec2 c, float r) { float d = length(p - c); return smoothstep(r, r * 0.82, d) * (0.7 + 0.3 * smoothstep(r * 0.5, r * 0.9, d)); }
void main() {
  vec2 p = vec2(vUv.x, vUv.y * uAspect);
  vec3 col = mix(vec3(0.13, 0.36, 0.44), vec3(0.24, 0.57, 0.62), smoothstep(0.0, 0.62, vUv.y));
  col = mix(col, vec3(0.13, 0.4, 0.49), smoothstep(0.6, 1.0, vUv.y));
  col += vec3(0.1, 0.1, 0.07) * exp(-3.2 * dot(p - vec2(0.5, uAspect * 0.6), p - vec2(0.5, uAspect * 0.6)));
  float h = uAspect;
  col += vec3(1.0, 0.83, 0.5) * 0.17 * (disc(p, vec2(0.1, h * 0.72), 0.085) + disc(p, vec2(0.92, h * 0.8), 0.11) + disc(p, vec2(0.8, h * 0.56), 0.06));
  col += vec3(1.0, 0.66, 0.68) * 0.14 * (disc(p, vec2(0.2, h * 0.5), 0.06) + disc(p, vec2(0.96, h * 0.42), 0.09));
  col += vec3(0.75, 1.0, 0.95) * 0.1 * (disc(p, vec2(0.04, h * 0.34), 0.1) + disc(p, vec2(0.7, h * 0.27), 0.05) + disc(p, vec2(0.33, h * 0.8), 0.045));
  // 看成品時打一盞燈
  float beam = smoothstep(0.5, 0.0, abs(p.x - 0.5) - 0.12 * (1.0 - vUv.y));
  col = mix(col, col * 0.72 + vec3(0.32, 0.3, 0.2) * beam * (0.35 + 0.65 * vUv.y), uGlow);
  col *= 1.0 - 0.42 * pow(length(vUv - 0.5) * 1.25, 2.4);
  gl_FragColor = vec4(col, 1.0);
}`;

export function createView(canvas, width, height) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  // 星形截面：八道圓圓的稜、中間是細溝
  const shapeX = new Float32Array(SIDES);
  const shapeY = new Float32Array(SIDES);
  const normX = new Float32Array(SIDES);
  const normY = new Float32Array(SIDES);
  const groove = new Uint8Array(SIDES);
  const tint = new Uint8Array(SIDES);
  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2;
    const c = Math.abs(Math.cos((a * RIDGES) / 2)) ** 0.8;
    const d = 0.83 + 0.17 * c;
    shapeX[i] = Math.cos(a) * d;
    shapeY[i] = Math.sin(a) * d;
    groove[i] = Math.round((1 - c) * 255);
    tint[i] = Math.round((0.5 + 0.5 * Math.cos(a + 0.4)) * 255);
  }
  for (let i = 0; i < SIDES; i++) {
    const p = (i + SIDES - 1) % SIDES;
    const n = (i + 1) % SIDES;
    const x = shapeY[n] - shapeY[p];
    const y = shapeX[p] - shapeX[n];
    const l = Math.hypot(x, y);
    normX[i] = x / l;
    normY[i] = y / l;
  }

  const raw = new ArrayBuffer(MAX_NODES * SIDES * BYTES);
  const rope = { f: new Float32Array(raw), s: new Int16Array(raw), b: new Uint8Array(raw) };
  const rawAir = new ArrayBuffer(STREAM * SIDES * BYTES);
  const air = { f: new Float32Array(rawAir), s: new Int16Array(rawAir), b: new Uint8Array(rawAir) };
  const slabC = new Float32Array((SLICES + 1) * 4);
  const slabT = new Float32Array((SLICES + 1) * 4);
  const vp = new Float32Array(16);
  const eye = [0, 0, 0];
  const sun = [0, 0, 0];
  const fill = [0, 0, 0];

  let P = null;
  let B = null;
  let lost = false;
  let seen = null; // 正在畫哪一支
  let made = 0; // 算好幾截了
  let sealed = 0; // 存好幾塊了
  let nub = 0; // 停下來後，出口還掛著的一小截
  let lever = 0;
  const ink = createInk(gl, program, width, height);
  if (!setup()) return null;

  const onLost = (e) => {
    e.preventDefault();
    lost = true;
  };
  const onBack = () => {
    lost = !setup();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onBack);

  function program(vs, fs, attribs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        if (log) console.warn('[soft-serve]', log);
        return null;
      }
      gl.attachShader(p, s);
    }
    attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name.replace('[0]', '')] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  function buffer(target, data, usage) {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, usage);
    return b;
  }

  function setup() {
    const cream = program(CREAM_VS, CREAM_FS, ['aPos', 'aNor', 'aInfo', 'aTone']);
    const solid = cream && program(SOLID_VS, SOLID_FS, ['aPos', 'aNor']);
    const back = solid && program(BACK_VS, BACK_FS, ['aPos']);
    const wall = back && program(BACK_VS, WALL_FS, ['aPos']);
    if (!wall || !ink.setup()) return false;
    P = { cream, solid, wall };
    seen = null;
    const index = new Uint16Array((LIVE - 1) * SIDES * 6);
    let k = 0;
    for (let i = 0; i < LIVE - 1; i++) {
      for (let j = 0; j < SIDES; j++) {
        const a = i * SIDES + j;
        const b = i * SIDES + ((j + 1) % SIDES);
        index[k++] = a;
        index[k++] = a + SIDES;
        index[k++] = b;
        index[k++] = b;
        index[k++] = a + SIDES;
        index[k++] = b + SIDES;
      }
    }
    B = {
      index: buffer(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW),
      chunks: Array.from({ length: Math.ceil(MAX_NODES / CHUNK) }, () => gl.createBuffer()),
      live: gl.createBuffer(),
      air: gl.createBuffer(),
      quad: buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW),
      cone: lathe([[0, -11.45], [0.26, -11.35], [0.5, -11], [2.7, -0.6], [2.74, -0.42], [2.82, -0.14], [2.78, 0.04], [2.66, 0.1], [2.56, 0.05], [2.5, -0.1], [2.05, -1.5], [0, -1.7]]),
      sleeve: lathe([[0, -11.62], [0.4, -11.5], [0.62, -11.1], [2.42, -2.45], [2.42, -2.45], [2.3, -2.45]]),
      nozzle: lathe([[0.7, 0.35], [0.98, 0], [1.1, 0], [1.1, 0], [1.24, 0.1], [1.34, 0.95], [1.34, 0.95], [1.95, 1.0], [2.02, 1.12], [2.02, 1.95], [1.95, 2.07], [1.95, 2.07], [1.45, 2.1], [1.45, 2.1], [1.45, 3.4]]),
      body: box(46, 24, 8),
      rod: lathe([[0, 0], [0.22, 0], [0.22, 0], [0.2, 2.7]], 16),
      ball: lathe(Array.from({ length: 13 }, (_, i) => [Math.sin((i / 12) * Math.PI), -Math.cos((i / 12) * Math.PI)]), 20)
    };
    B.dim = wallpaper(back, 0);
    B.lit = wallpaper(back, 1);
    const speckle = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < speckle.length; i++) speckle[i] = Math.random() * 256;
    B.grain = texture(64, 64, speckle, gl.REPEAT);
    return true;
  }

  function texture(w, h, data, wrap) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  }

  /** 把背景畫進一張小圖 */
  function wallpaper(back, glow) {
    const w = 256;
    const h = Math.round((w * height) / width);
    const t = texture(w, h, null, gl.CLAMP_TO_EDGE);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(back.p);
    arrays(1);
    gl.bindBuffer(gl.ARRAY_BUFFER, B.quad);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(back.u.uAspect, h / w);
    gl.uniform1f(back.u.uGlow, glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    return t;
  }

  /** 把一條輪廓線繞一圈；同一點寫兩次代表那裡是銳利的邊 */
  function lathe(line, seg = 48) {
    const n = line.length;
    const flat = [];
    const normal = line.map((p, i) => {
      let x = 0;
      let y = 0;
      for (const [a, b] of [[line[i - 1], p], [p, line[i + 1]]]) {
        if (!a || !b) continue;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const l = Math.hypot(dx, dy);
        if (l > 1e-6) {
          x += dy / l;
          y -= dx / l;
        }
      }
      const l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    });
    const vert = (i, j) => {
      const a = (j / seg) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      flat.push(line[i][0] * c, line[i][1], line[i][0] * s, normal[i][0] * c, normal[i][1], normal[i][0] * s);
    };
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < seg; j++) {
        vert(i, j);
        vert(i + 1, j);
        vert(i, j + 1);
        vert(i, j + 1);
        vert(i + 1, j);
        vert(i + 1, j + 1);
      }
    }
    return { b: buffer(gl.ARRAY_BUFFER, new Float32Array(flat), gl.STATIC_DRAW), n: flat.length / 6 };
  }

  function box(w, h, d) {
    const flat = [];
    for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const u = (ax + 1) % 3;
      const v = (ax + 2) % 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0];
        const n = [0, 0, 0];
        p[ax] = s;
        p[u] = a;
        p[v] = b;
        n[ax] = s;
        flat.push((p[0] * w) / 2, (p[1] * h) / 2, (p[2] * d) / 2, ...n);
      }
    }
    return { b: buffer(gl.ARRAY_BUFFER, new Float32Array(flat), gl.STATIC_DRAW), n: 36 };
  }

  // ==================== 條 ====================
  /** 算出一圈截面。head 是走的方向，bend 是從直的彎到平的角度；花紋的方向永遠跟著出口，不會打結 */
  function ring(out, row, x, y, z, r, head, bend, sv, sh, slope, base, cover, thin) {
    const ch = Math.cos(head);
    const hs = Math.sin(head);
    const cb = Math.cos(bend);
    const sb = Math.sin(bend);
    const ax = ch * cb * ch + hs * hs;
    const ay = -ch * sb;
    const az = ch * cb * hs - hs * ch;
    const bx = hs * cb * ch - ch * hs;
    const by = -hs * sb;
    const bz = hs * cb * hs + ch * ch;
    for (let j = 0; j < SIDES; j++) {
      let ox = (shapeX[j] * ax + shapeY[j] * bx) * r;
      const oy = (shapeX[j] * ay + shapeY[j] * by) * r * sv;
      let oz = (shapeX[j] * az + shapeY[j] * bz) * r;
      const side = (ox * hs - oz * ch) * (sh - 1);
      ox += hs * side;
      oz -= ch * side;
      let nx = normX[j] * ax + normY[j] * bx;
      let ny = (normX[j] * ay + normY[j] * by) / sv;
      let nz = normX[j] * az + normY[j] * bz;
      const ns = (nx * hs - nz * ch) * (1 / sh - 1);
      nx += hs * ns + sb * ch * slope;
      ny += cb * slope;
      nz += -ch * ns + sb * hs * slope;
      const l = 32767 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      const v = (row * SIDES + j) * (BYTES / 4);
      out.f[v] = x + ox;
      out.f[v + 1] = y + oy;
      out.f[v + 2] = z + oz;
      out.s[v * 2 + 6] = nx * l;
      out.s[v * 2 + 7] = ny * l;
      out.s[v * 2 + 8] = nz * l;
      out.f[v + 5] = base;
      out.f[v + 6] = cover;
      out.b[v * 4 + 28] = groove[j];
      out.b[v * 4 + 29] = tint[j];
      out.b[v * 4 + 30] = thin;
    }
  }

  const soft = (t) => 1 - (1 - Math.min(1, t)) ** 3;

  /** 剛落下的條會慢慢攤平 */
  function settle(serve, i) {
    return soft((serve.time - serve.node.born[i]) / 0.3);
  }

  function refresh(serve) {
    const { node } = serve;
    const n = serve.count;
    if (serve !== seen) {
      seen = serve;
      made = sealed = 0;
    }
    let from = Math.min(serve.dirty, made, n);
    while (from > 0 && serve.time - node.born[from - 1] < SETTLE) from--;
    for (let i = from; i < n; i++) {
      const s = settle(serve, i);
      const flat = node.kind[i] === TAIL ? 0.35 : 1;
      const p = i > 0 ? node.r[i - 1] : 0;
      const q = i < n - 1 ? node.r[i + 1] : node.r[i];
      const slope = Math.max(-2, Math.min(2, (p - q) / 0.5));
      ring(
        rope,
        i,
        node.x[i],
        node.y[i] + (1 - s) * 0.22,
        node.z[i],
        node.r[i],
        node.head[i],
        node.bend[i],
        1 + (SQUASH_V - 1) * s * flat,
        1 + (SQUASH_H - 1) * s * flat,
        slope,
        node.y[i],
        node.arc[i] + node.lap[i],
        node.kind[i] === TAIL ? Math.round(Math.max(0, 1 - node.r[i] / R0) * 200) : 0
      );
    }
    made = serve.dirty = n;
    sealed = Math.min(sealed, Math.floor(Math.max(0, from - 1) / CHUNK));
    let steady = n;
    while (steady > 0 && serve.time - node.born[steady - 1] < SETTLE) steady--;
    // 每一塊多帶一截，和下一塊接起來才沒有縫
    while ((sealed + 1) * CHUNK < steady - 1) {
      gl.bindBuffer(gl.ARRAY_BUFFER, B.chunks[sealed]);
      gl.bufferData(gl.ARRAY_BUFFER, rows(raw, sealed * CHUNK, CHUNK + 1), gl.STATIC_DRAW);
      sealed++;
    }
  }

  function rows(data, from, n) {
    return new Uint8Array(data, from * SIDES * BYTES, n * SIDES * BYTES);
  }

  const tip = { x: 0, y: 0, z: 0 };
  const ahead = { x: 0, y: 0, z: 0 };
  /** 從出口到塔頂、還在空中的那一段 */
  function pourAir(serve, dt) {
    const { cone, node } = serve;
    const i = serve.count - 1;
    nub += ((serve.pouring ? 1 : 0) - nub) * Math.min(1, dt * 9);
    let count = STREAM;
    if (serve.pouring && i >= 0 && node.r[i] > 0) {
      const s = settle(serve, i);
      serve.place(node.x[i], node.y[i] + (1 - s) * 0.22, node.z[i], tip, node.y[i]);
      const x0 = cone.x + tip.x;
      const y0 = cone.y + tip.y;
      const z0 = cone.z + tip.z;
      const head = node.head[i];
      const gap = Math.max(0.3, -y0);
      const lead = Math.min(0.9, gap * 0.55);
      // 塔歪了，條的方向也跟著歪
      serve.place(node.x[i] + Math.cos(head) * 0.5, node.y[i] + (1 - s) * 0.22, node.z[i] + Math.sin(head) * 0.5, ahead, node.y[i]);
      const x1 = x0 + (ahead.x - tip.x) * 2 * lead;
      const y1 = y0 + (ahead.y - tip.y) * 2 * lead;
      const z1 = z0 + (ahead.z - tip.z) * 2 * lead;
      const y2 = -gap * 0.62;
      let ph = head;
      for (let k = 0; k < STREAM; k++) {
        const u = k / (STREAM - 1);
        const v = 1 - u;
        const w0 = v * v * v;
        const w1 = 3 * v * v * u;
        const w2 = 3 * v * u * u;
        const w3 = u * u * u;
        const x = w0 * x0 + w1 * x1;
        const y = w0 * y0 + w1 * y1 + w2 * y2 + w3 * 0.3;
        const z = w0 * z0 + w1 * z1;
        const tx = 3 * v * v * (x1 - x0) + 6 * v * u * (0 - x1);
        const tz = 3 * v * v * (z1 - z0) + 6 * v * u * (0 - z1);
        const ty = 3 * v * v * (y1 - y0) + 6 * v * u * (y2 - y1) + 3 * u * u * (0.3 - y2);
        const level = Math.hypot(tx, tz);
        if (level > 0.05) ph = Math.atan2(tz, tx);
        const bend = Math.atan2(level, ty);
        const r = node.r[i] + (R0 * 0.97 - node.r[i]) * u * u * (3 - 2 * u);
        const f = (1 - u) * s;
        ring(air, k, x, y, z, r * (1 - 0.05 * Math.sin(Math.PI * u)), ph, bend, 1 + (SQUASH_V - 1) * f, 1 + (SQUASH_H - 1) * f, 0, 99, 99, 0);
      }
      // 第一圈直接用塔頂最後一圈的位置，接起來才沒有縫
      const step = BYTES / 4;
      for (let j = 0; j < SIDES; j++) {
        const from = (i * SIDES + j) * step;
        serve.place(rope.f[from], rope.f[from + 1], rope.f[from + 2], ahead, node.y[i]);
        air.f[j * step] = cone.x + ahead.x;
        air.f[j * step + 1] = cone.y + ahead.y;
        air.f[j * step + 2] = cone.z + ahead.z;
      }
    } else {
      count = 8;
      const long = 0.28 + nub * 0.8;
      for (let k = 0; k < count; k++) {
        const u = k / (count - 1);
        ring(air, k, 0, -long + u * (long + 0.3), 0, R0 * 0.95 * Math.min(1, Math.sqrt(u * 2.6)), 0, 0, 1, 1, k === 0 ? -3 : -0.7 * (1 - u), 99, 99, 0);
      }
    }
    return count;
  }

  // ==================== 鏡頭 ====================
  function aim(cam, w, h) {
    const f = 1 / Math.tan(cam.fov / 2);
    const near = 4;
    const far = 260;
    const ce = Math.cos(cam.up);
    const back = [Math.sin(cam.turn) * ce, Math.sin(cam.up), Math.cos(cam.turn) * ce];
    const right = [Math.cos(cam.turn), 0, -Math.sin(cam.turn)];
    const up = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]];
    for (let i = 0; i < 3; i++) eye[i] = cam.at[i] + back[i] * cam.far;
    // 燈跟著鏡頭轉，看起來就像甜筒放在轉盤上，不會轉到暗的那一面
    const cs = Math.cos(cam.turn);
    const sn = Math.sin(cam.turn);
    for (const [to, a, b, c] of [[sun, -0.459, 0.619, 0.639], [fill, 0.919, 0.108, 0.378]]) {
      to[0] = a * cs + c * sn;
      to[1] = b;
      to[2] = c * cs - a * sn;
    }
    const px = f / (w / h);
    const a = (far + near) / (near - far);
    const b = (2 * far * near) / (near - far);
    const tr = -(right[0] * eye[0] + right[1] * eye[1] + right[2] * eye[2]);
    const tu = -(up[0] * eye[0] + up[1] * eye[1] + up[2] * eye[2]);
    const tb = -(back[0] * eye[0] + back[1] * eye[1] + back[2] * eye[2]);
    for (let i = 0; i < 3; i++) {
      vp[i * 4] = px * right[i];
      vp[i * 4 + 1] = f * up[i];
      vp[i * 4 + 2] = a * back[i];
      vp[i * 4 + 3] = -back[i];
    }
    vp[12] = px * tr;
    vp[13] = f * tu;
    vp[14] = a * tb + b;
    vp[15] = -tb;
  }

  /** 3D 位置 → 畫面上的 0～1 座標（給文字用） */
  function project(x, y, z) {
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    return {
      x: 0.5 + (0.5 * (vp[0] * x + vp[4] * y + vp[8] * z + vp[12])) / w,
      y: 0.5 - (0.5 * (vp[1] * x + vp[5] * y + vp[9] * z + vp[13])) / w
    };
  }

  const model = new Float32Array(16);
  function move(x, y, z, s = 1, roll = 0) {
    const c = Math.cos(roll);
    const n = Math.sin(roll);
    model.set([c * s, n * s, 0, 0, -n * s, c * s, 0, 0, 0, 0, s, 0, x, y, z, 1]);
    gl.uniformMatrix4fv(P.solid.u.uM, false, model);
  }

  function solid(mesh, kind, color, deep = color) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.b);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.uniform1f(P.solid.u.uKind, kind);
    gl.uniform3fv(P.solid.u.uColor, color);
    gl.uniform3fv(P.solid.u.uDeep, deep);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
  }

  function arrays(n) {
    for (let i = 0; i < 4; i++) {
      if (i < n) gl.enableVertexAttribArray(i);
      else gl.disableVertexAttribArray(i);
    }
  }

  /** 畫一段條；有給 data 就先傳進去（每一格都在變的那一小段） */
  function strip(buf, n, data) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, BYTES, 0);
    gl.vertexAttribPointer(1, 4, gl.SHORT, true, BYTES, 12);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, BYTES, 20);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, BYTES, 28);
    gl.drawElements(gl.TRIANGLES, (n - 1) * SIDES * 6, gl.UNSIGNED_SHORT, 0);
  }

  function render(serve, look, dt) {
    if (lost) return;
    const w = canvas.width;
    const h = canvas.height;
    const { cone } = serve;
    const flavor = FLAVORS[look.flavor];
    gl.viewport(0, 0, w, h);
    aim(look.cam, w, h);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 甜筒、機器
    gl.useProgram(P.solid.p);
    arrays(2);
    gl.uniformMatrix4fv(P.solid.u.uVP, false, vp);
    gl.uniform3fv(P.solid.u.uEye, eye);
    gl.uniform3fv(P.solid.u.uSun, sun);
    gl.uniform1f(P.solid.u.uInside, Math.min(1, serve.count / 30));
    move(cone.x, cone.y, cone.z);
    solid(B.cone, 1, [0.98, 0.72, 0.36], [0.76, 0.45, 0.17]);
    solid(B.sleeve, 2, [0.99, 0.97, 0.95], [0.96, 0.42, 0.5]);
    for (const d of look.drops) {
      move(d.x, d.y, d.z, d.r);
      solid(B.ball, 0, flavor.a);
    }
    if (look.lift < 0.99) {
      const y = look.lift * 16;
      lever += ((serve.pouring ? 1 : 0) - lever) * Math.min(1, dt * 14);
      move(0, y, 0);
      solid(B.nozzle, 3, [1, 1, 1]);
      move(0, 15 + y, -1.6);
      solid(B.body, 3, [0.86, 0.9, 0.93]);
      // 拉桿：擠的時候往下拉
      const roll = -1.68 - lever * 0.7;
      move(2.2, 2.55 + y, 2.6, 0.5);
      solid(B.ball, 3, [0.85, 0.88, 0.92]);
      move(2.2, 2.55 + y, 2.6, 1, roll);
      solid(B.rod, 3, [0.9, 0.9, 0.95]);
      move(2.2 - Math.sin(roll) * 2.9, 2.55 + Math.cos(roll) * 2.9 + y, 2.6, 0.58);
      solid(B.ball, 4, [0.92, 0.2, 0.25]);
    }

    // 冰淇淋
    refresh(serve);
    const inAir = look.lift < 0.03 ? pourAir(serve, dt) : 0;
    for (let k = 0; k <= SLICES; k++) {
      slabC[k * 4] = serve.cx[k];
      slabC[k * 4 + 1] = serve.cy[k];
      slabC[k * 4 + 2] = serve.cz[k];
      slabC[k * 4 + 3] = serve.wide[k];
      slabT[k * 4] = serve.tiltX[k];
      slabT[k * 4 + 1] = serve.tiltZ[k];
    }
    const u = P.cream.u;
    gl.useProgram(P.cream.p);
    arrays(4);
    gl.uniformMatrix4fv(u.uVP, false, vp);
    gl.uniform3fv(u.uEye, eye);
    gl.uniform3fv(u.uSun, sun);
    gl.uniform3fv(u.uFill, fill);
    gl.uniform3f(u.uCone, cone.x, cone.y, cone.z);
    gl.uniform4fv(u.uC, slabC);
    gl.uniform4fv(u.uT, slabT);
    gl.uniform1f(u.uCut, serve.cut);
    gl.uniform1f(u.uArc, serve.arc);
    gl.uniform1f(u.uMachine, 1 - look.lift);
    gl.uniform3fv(u.uA, flavor.a);
    gl.uniform3fv(u.uSA, flavor.sa);
    gl.uniform3fv(u.uB, flavor.b || flavor.a);
    gl.uniform3fv(u.uSB, flavor.sb || flavor.sa);
    gl.uniform1f(u.uTwist, flavor.b ? 1 : 0);
    gl.bindTexture(gl.TEXTURE_2D, B.grain);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.index);
    gl.enable(gl.CULL_FACE); // 條的裡面看不到，不用畫
    gl.cullFace(gl.BACK);
    gl.uniform1f(u.uFree, 0);
    for (let i = 0; i < sealed; i++) strip(B.chunks[i], CHUNK + 1);
    const start = sealed * CHUNK;
    const live = Math.min(LIVE, serve.count - start);
    if (live > 1) strip(B.live, live, rows(raw, start, live));
    if (inAir) {
      gl.uniform1f(u.uFree, 1);
      strip(B.air, inAir, rows(rawAir, 0, inAir));
    }
    gl.disable(gl.CULL_FACE);

    // 背景最後畫，被擋住的地方就不用算
    gl.useProgram(P.wall.p);
    arrays(1);
    gl.bindBuffer(gl.ARRAY_BUFFER, B.quad);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, B.lit);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, B.dim);
    gl.uniform1i(P.wall.u.uDim, 0);
    gl.uniform1i(P.wall.u.uLit, 1);
    gl.uniform1f(P.wall.u.uGlow, look.glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return {
    render,
    project,
    ink,
    destroy() {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onBack);
      gl.getExtension('WEBGL_lose_context')?.loseContext(); // 馬上還給手機，不然換幾款遊戲就會不夠用
    }
  };
}
