import * as THREE from '../../../vendor/three.module.min.js';

/** 天空、雲層與台北盆地周圍的山稜線，全部在著色器內產生 */
export function makeSky() {
  const u = {
    top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color() },
    day: { value: 1 }, rain: { value: 0 }, time: { value: 0 }
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      varying vec3 d; uniform vec3 top, low, sun, glow; uniform float day, rain, time;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0., w = .5; for (int i = 0; i < 4; i++) { a += w * n(p); p = p * 2.1 + 7.; w *= .5; } return a; }
      void main(){
        vec3 v = normalize(d);
        vec3 c = mix(low, top, pow(clamp(v.y * 1.35, 0., 1.), .62));
        float s = max(dot(v, sun), 0.);
        c += glow * (pow(s, 900.) * 5. + pow(s, 10.) * .28) * (1. - rain);
        if (v.y > .02) {
          vec2 q = v.xz / (v.y + .12);
          float k = smoothstep(.5 - rain * .35, .86 - rain * .3, fbm(q * 1.1 + time * .004));
          vec3 cloud = mix(vec3(.05, .06, .09), mix(vec3(1.), vec3(.55, .58, .6), rain), day) + glow * .25 * (1. - rain);
          c = mix(c, cloud, k * .8 * smoothstep(.02, .22, v.y));
          float star = step(.9975, h(floor(v.xz / (v.y + .3) * 190.)));
          c += star * (1. - day) * (1. - k) * (1. - rain) * .55;
        }
        // 北邊是陽明山，東南是四獸山，西邊較平
        float a = atan(v.z, v.x);
        float tall = .035 + .055 * smoothstep(-.1, 1., -sin(a)) + .04 * smoothstep(.3, 1., cos(a - .6));
        float ridge = tall * (.55 + .9 * fbm(vec2(cos(a), sin(a)) * 3.2 + 4.));
        c = mix(c, mix(low, low * vec3(.62, .74, .74), .62 - rain * .35), smoothstep(.004, -.002, v.y - ridge));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  const c = new THREE.Color();
  return {
    mesh,
    update({ day, rain, dusk, sun, fog, time }) {
      u.top.value.set('#3f86cf').lerp(c.set('#7f8c96'), rain).lerp(c.set('#5a6aa5'), dusk * 0.7).lerp(c.set('#070b18'), 1 - day);
      u.low.value.copy(fog);
      u.sun.value.copy(sun);
      u.glow.value.set('#ffe2ae').lerp(c.set('#ff8a3c'), dusk).multiplyScalar(day);
      u.day.value = day;
      u.rain.value = rain;
      u.time.value = time;
    }
  };
}
