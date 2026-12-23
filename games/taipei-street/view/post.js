import * as THREE from '../../../vendor/three.module.min.js';

/**
 * 高畫質的後製：先把場景畫到 HDR 貼圖，再依深度算出角落與接觸面的陰影，
 * 最後加上亮部光暈、底片色調與細微顆粒。跑不動時由 Scene.adapt 逐步關閉。
 */
const VERT = 'varying vec2 uv0; void main(){ uv0 = uv; gl_Position = vec4(position.xy, 0., 1.); }';

const AO = `
  varying vec2 uv0;
  uniform highp sampler2D depth;
  uniform vec2 px, tan2, range; // 一個像素的大小、半視角正切、近遠平面
  uniform float reach;
  float eyeZ(vec2 u){ float d = texture2D(depth, u).r; return range.x * range.y / (range.y - d * (range.y - range.x)); }
  vec3 at(vec2 u){ float z = eyeZ(u); return vec3((u * 2. - 1.) * tan2 * z, -z); }
  void main(){
    vec3 p = at(uv0);
    float z = -p.z;
    if (z > 190. || z < .9) { gl_FragColor = vec4(1., clamp(z / 200., 0., 1.), 0., 1.); return; }
    vec3 r = at(uv0 + vec2(px.x, 0.)) - p, l = p - at(uv0 - vec2(px.x, 0.));
    vec3 t = at(uv0 + vec2(0., px.y)) - p, b = p - at(uv0 - vec2(0., px.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
    float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
    float sum = 0.;
    // 近處抓車底與牆角，遠處抓屋簷與橋底：取樣半徑由小到大
    for (int i = 0; i < 9; i++) {
      float k = (float(i) + .5) / 9.;
      float R = reach * mix(.12, 1., k * k);
      float a = turn + float(i) * 2.39996;
      vec2 s = min(R / (z * tan2.y) * .5, .16) * vec2(cos(a) * tan2.y / tan2.x, sin(a));
      vec3 v = at(uv0 + s) - p;
      float d = length(v) + 1e-4;
      float fall = max(0., 1. - d / (R * 2.1));
      sum += max(0., dot(n, v) / d - .05 - z * .0006) * fall;
    }
    float ao = clamp(1. - sum / 9. * 5.2, 0., 1.);
    ao = mix(ao, 1., smoothstep(90., 190., z) + (1. - smoothstep(.9, 2., z)));
    gl_FragColor = vec4(ao, clamp(z / 200., 0., 1.), 0., 1.);
  }`;

const BLUR = `
  varying vec2 uv0; uniform sampler2D src; uniform vec2 px;
  void main(){
    vec2 c = texture2D(src, uv0).rg; float s = 0., w = 0.;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 q = texture2D(src, uv0 + vec2(float(i), float(j)) * 1.5 * px).rg; // 落在像素之間，一次取到四點
      float k = exp(-abs(q.g - c.g) / (c.g * .06 + .0004)) + 1e-4;
      s += q.r * k; w += k;
    }
    gl_FragColor = vec4(s / w, c.g, 0., 1.);
  }`;

const BRIGHT = `
  varying vec2 uv0; uniform sampler2D src; uniform vec2 px;
  void main(){
    vec3 c = vec3(0.);
    for (int i = 0; i < 4; i++) c += min(texture2D(src, uv0 + (vec2(float(i / 2), mod(float(i), 2.)) - .5) * px * 2.).rgb, vec3(6.));
    c *= .25;
    float l = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c * smoothstep(.75, 1.9, l), 1.);
  }`;

const SOFTEN = `
  varying vec2 uv0; uniform sampler2D src; uniform vec2 dir;
  void main(){
    vec3 c = texture2D(src, uv0).rgb * .2;
    for (int i = 1; i <= 5; i++) {
      float o = float(i) * 1.6, w = .15 * exp(-float(i * i) * .07);
      c += (texture2D(src, uv0 + dir * o).rgb + texture2D(src, uv0 - dir * o).rgb) * w;
    }
    gl_FragColor = vec4(c, 1.);
  }`;

const FINAL = `
  varying vec2 uv0; uniform sampler2D src, shade, glow; uniform float ao, bloom, time, night;
  void main(){
    vec3 c = texture2D(src, uv0).rgb;
    float s = mix(1., texture2D(shade, uv0).r, ao);
    float lum = dot(c, vec3(.3, .59, .11));
    c *= mix(vec3(s), vec3(1.), smoothstep(1.2, 3., lum) * .8); // 發亮的燈不受角落陰影影響
    c += texture2D(glow, uv0).rgb * bloom;
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 g = gl_FragColor.rgb;
    float y = dot(g, vec3(.3, .59, .11));
    g = mix(vec3(y), g, mix(.8, .95, night));              // 相機的顏色比畫布收斂
    g = mix(g, g * g * (3. - 2. * g), mix(.42, .12, night));                // 加深暗部
    g *= mix(vec3(.965, .99, 1.02), vec3(1.02, 1., .97), smoothstep(.1, .8, y));
    vec2 q = uv0 - .5;
    g *= 1. - dot(q, q) * .3;
    g += (fract(sin(dot(gl_FragCoord.xy + mod(time, 9.) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022;
    gl_FragColor = vec4(g, 1.);
  }`;

export class Post {
  constructor(gl) {
    this.gl = gl;
    this.level = 2; // 2 全開、1 只留色調與光暈
    const pass = (fragmentShader, uniforms, tone = false) => new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: tone,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }]))
    });
    const v = () => new THREE.Vector2();
    this.ao = pass(AO, { depth: null, px: v(), tan2: v(), range: v(), reach: 2.6 });
    this.blur = pass(BLUR, { src: null, px: v() });
    this.bright = pass(BRIGHT, { src: null, px: v() });
    this.soften = pass(SOFTEN, { src: null, dir: v() });
    this.final = pass(FINAL, { src: null, shade: null, glow: null, ao: 1, bloom: 0.2, time: 0, night: 0 }, true);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false;
    this.stage = new THREE.Scene();
    this.stage.add(this.quad);
    this.eye = new THREE.Camera();
    const half = { type: THREE.HalfFloatType, depthBuffer: false };
    const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });
    this.shade = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half));
    this.glow = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half));
  }

  resize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w;
    this.h = h;
    this.main.setSize(w, h);
    const div = (list, k) => list.forEach((t) => t.setSize(Math.max(1, w / k | 0), Math.max(1, h / k | 0)));
    div(this.shade, 2);
    div(this.glow, 6);
  }

  draw(mat, target) {
    this.quad.material = mat;
    this.gl.setRenderTarget(target);
    this.gl.render(this.stage, this.eye);
  }

  render(scene, cam, { time, night }) {
    const { gl, ao, blur, bright, soften, final, shade, glow, main } = this;
    gl.setRenderTarget(main);
    gl.render(scene, cam);
    const update = gl.shadowMap.needsUpdate;
    gl.shadowMap.needsUpdate = false;
    if (this.level > 1) {
      const t = Math.tan((cam.fov * Math.PI) / 360);
      const u = ao.uniforms;
      u.depth.value = main.depthTexture;
      u.px.value.set(1 / this.w, 1 / this.h);
      u.tan2.value.set(t * cam.aspect, t);
      u.range.value.set(cam.near, cam.far);
      this.draw(ao, shade[0]);
      blur.uniforms.src.value = shade[0].texture;
      blur.uniforms.px.value.set(1 / shade[0].width, 1 / shade[0].height);
      this.draw(blur, shade[1]);
    }
    bright.uniforms.src.value = main.texture;
    bright.uniforms.px.value.set(1 / this.w, 1 / this.h);
    this.draw(bright, glow[0]);
    for (const [i, x, y] of [[0, 1, 0], [1, 0, 1]]) {
      soften.uniforms.src.value = glow[i].texture;
      soften.uniforms.dir.value.set(x / glow[0].width, y / glow[0].height);
      this.draw(soften, glow[1 - i]);
    }
    const f = final.uniforms;
    f.src.value = main.texture;
    f.shade.value = shade[1].texture;
    f.glow.value = glow[0].texture;
    f.ao.value = this.level > 1 ? 1 : 0;
    f.bloom.value = 0.2 + night * 0.35;
    f.night.value = night;
    f.time.value = time;
    this.draw(final, null);
    gl.shadowMap.needsUpdate = update;
  }

  dispose() {
    for (const m of [this.ao, this.blur, this.bright, this.soften, this.final]) m.dispose();
    for (const t of [this.main, ...this.shade, ...this.glow]) t.dispose();
    this.main.depthTexture.dispose();
    this.quad.geometry.dispose();
  }
}
