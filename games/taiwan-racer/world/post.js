import * as THREE from '../../../vendor/three.module.min.js';

/**
 * 後製：場景先畫到高動態範圍貼圖，再加上亮部光暈、氮氣時的放射狀模糊與速度線、暗角與色調。
 * 低畫質不走這裡，直接畫到螢幕，速度線改由 Streaks 疊一層。
 */
const VERT = 'varying vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0., 1.); }';

const BRIGHT = `varying vec2 q; uniform sampler2D src; uniform vec2 px;
  void main(){ vec3 c = vec3(0.);
    for (int i = 0; i < 4; i++) c += min(texture2D(src, q + (vec2(float(i / 2), mod(float(i), 2.)) - .5) * px * 2.).rgb, vec3(9.)); // 四點平均，光暈才不會閃
    c *= .25; float l = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c * smoothstep(.9, 2.2, l), 1.); }`;

const DOWN = `varying vec2 q; uniform sampler2D src; uniform vec2 px;
  void main(){ vec3 c = texture2D(src, q).rgb * 4.;
    c += texture2D(src, q + px * vec2(-1., -1.)).rgb + texture2D(src, q + px * vec2(1., -1.)).rgb + texture2D(src, q + px * vec2(-1., 1.)).rgb + texture2D(src, q + px * vec2(1., 1.)).rgb;
    gl_FragColor = vec4(c / 8., 1.); }`;

const UP = `varying vec2 q; uniform sampler2D src, add; uniform vec2 px; uniform float k;
  void main(){ vec3 c = vec3(0.);
    c += texture2D(src, q + px * vec2(-2., 0.)).rgb + texture2D(src, q + px * vec2(2., 0.)).rgb + texture2D(src, q + px * vec2(0., -2.)).rgb + texture2D(src, q + px * vec2(0., 2.)).rgb;
    c += 2. * (texture2D(src, q + px * vec2(-1., 1.)).rgb + texture2D(src, q + px * vec2(1., 1.)).rgb + texture2D(src, q + px * vec2(-1., -1.)).rgb + texture2D(src, q + px * vec2(1., -1.)).rgb);
    gl_FragColor = vec4(c / 12. * k + texture2D(add, q).rgb, 1.); }`;

const STREAK = `
  float h11(float p){ return fract(sin(p * 127.1) * 43758.5453); }
  float streaks(vec2 p, float time, float amount){
    float a = atan(p.y, p.x) * 34., r = length(p); float i = floor(a), f = fract(a) - .5;
    float seed = h11(i), run = fract(seed * 7. - time * (1.5 + seed * 1.6));
    float line = smoothstep(.5, .0, abs(f) * (2.4 + 3. * seed)) * step(.52, seed);
    float len = smoothstep(0., .18, r - .30 - run * .7) * smoothstep(.42, .1, r - .30 - run * .7);
    return line * len * smoothstep(.28, .75, r) * amount;
  }`;

const FINAL = `varying vec2 q; uniform sampler2D src, glow; uniform float bloom, time, boost, speed, aspect; uniform vec3 tint; ${STREAK}
  void main(){
    vec2 c0 = q - vec2(.5, .53); vec2 p = c0 * vec2(aspect, 1.); float r = length(p);
    float pull = boost * .055 * smoothstep(.16, .85, r);
    vec3 c = vec3(0.); float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    if (pull > .0015) { for (int i = 0; i < 6; i++) c += texture2D(src, q - c0 * pull * (float(i) + jit) / 6.).rgb; c /= 6.; }
    else c = texture2D(src, q).rgb;
    c += texture2D(glow, q).rgb * bloom;
    c += vec3(.75, .88, 1.) * streaks(p, time, boost * .5);
    gl_FragColor = vec4(c * tint, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 g = gl_FragColor.rgb;
    g = mix(g, g * g * (3. - 2. * g), .22);
    g *= 1. - dot(c0, c0) * (.42 + boost * .25);
    g += (jit - .5) * .012;
    gl_FragColor = vec4(g, 1.);
  }`;

const quad = () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  m.frustumCulled = false;
  return m;
};

export class Post {
  constructor(gl, mood) {
    this.gl = gl;
    const pass = (fragmentShader, uniforms, toneMapped = false) => new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }]))
    });
    const v = () => new THREE.Vector2();
    this.bright = pass(BRIGHT, { src: null, px: v() });
    this.down = pass(DOWN, { src: null, px: v() });
    this.up = pass(UP, { src: null, add: null, px: v(), k: 0.85 });
    this.final = pass(FINAL, { src: null, glow: null, bloom: 0.1 + mood.night * 0.12, time: 0, boost: 0, speed: 0, aspect: 1, tint: new THREE.Vector3(...mood.tint) }, true);
    this.quad = quad();
    this.stage = new THREE.Scene();
    this.stage.add(this.quad);
    this.eye = new THREE.Camera();
    // 每個像素 4 位元組的浮點格式，傳輸量是一般高動態範圍貼圖的一半，內建顯示卡差很多
    const small = gl.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...small, samples: 4 });
    this.mips = Array.from({ length: 4 }, () => [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...small, depthBuffer: false })));
  }

  resize(w, h, samples = 4) {
    if (this.w === w && this.h === h && this.main.samples === samples) return;
    this.w = w;
    this.h = h;
    if (this.main.samples !== samples) {
      this.main.dispose();
      this.main.samples = samples;
    }
    this.main.setSize(w, h);
    this.mips.forEach((pair, i) => pair.forEach((t) => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2)))));
  }

  draw(mat, target) {
    this.quad.material = mat;
    this.gl.setRenderTarget(target);
    this.gl.render(this.stage, this.eye);
  }

  /** paint(target) 負責把場景畫進貼圖 */
  render(paint, { time, boost, speed }) {
    const { gl, mips, bright, down, up, final, main } = this;
    gl.setRenderTarget(main);
    paint();
    const live = gl.shadowMap.enabled;
    gl.shadowMap.enabled = false;
    bright.uniforms.src.value = main.texture;
    bright.uniforms.px.value.set(1 / this.w, 1 / this.h);
    this.draw(bright, mips[0][0]);
    for (let i = 1; i < mips.length; i++) {
      down.uniforms.src.value = mips[i - 1][0].texture;
      down.uniforms.px.value.set(1 / mips[i - 1][0].width, 1 / mips[i - 1][0].height);
      this.draw(down, mips[i][0]);
    }
    let last = mips[mips.length - 1][0];
    for (let i = mips.length - 2; i >= 0; i--) {
      up.uniforms.src.value = last.texture;
      up.uniforms.add.value = mips[i][0].texture;
      up.uniforms.px.value.set(1 / last.width, 1 / last.height);
      this.draw(up, mips[i][1]);
      last = mips[i][1];
    }
    const f = final.uniforms;
    f.src.value = main.texture;
    f.glow.value = last.texture;
    f.time.value = time;
    f.boost.value = boost;
    f.speed.value = speed;
    f.aspect.value = this.w / this.h;
    this.draw(final, null);
    gl.shadowMap.enabled = live;
  }

  dispose() {
    for (const m of [this.bright, this.down, this.up, this.final]) m.dispose();
    for (const t of [this.main, ...this.mips.flat()]) t.dispose();
    this.quad.geometry.dispose();
  }
}

/** 低畫質用的速度線 */
export class Streaks {
  constructor(gl) {
    this.gl = gl;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { time: { value: 0 }, boost: { value: 0 }, aspect: { value: 1 } },
      fragmentShader: `varying vec2 q; uniform float time, boost, aspect; ${STREAK} void main(){ vec2 p = (q - vec2(.5, .53)) * vec2(aspect, 1.); gl_FragColor = vec4(vec3(.7, .85, 1.) * streaks(p, time, boost * .55), 1.); }`
    });
    this.scene = new THREE.Scene();
    this.quad = quad();
    this.quad.material = this.mat;
    this.scene.add(this.quad);
    this.eye = new THREE.Camera();
  }

  render(time, boost, aspect) {
    if (boost < 0.02) return;
    Object.assign(this.mat.uniforms.time, { value: time });
    this.mat.uniforms.boost.value = boost;
    this.mat.uniforms.aspect.value = aspect;
    this.gl.render(this.scene, this.eye);
  }

  dispose() {
    this.mat.dispose();
    this.quad.geometry.dispose();
  }
}
