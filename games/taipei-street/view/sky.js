import * as THREE from '../../../vendor/three.module.min.js';

/** 天空、雲層與台北盆地周圍的山稜線，全部在著色器內產生 */
export function makeSky() {
  const u = {
    top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color() },
    day: { value: 1 }, rain: { value: 0 }, cloudy: { value: 0 }, time: { value: 0 }
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2 + 0.0002), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      varying vec3 d; uniform vec3 top, low, sun, glow; uniform float day, rain, cloudy, time;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0., w = .5; for (int i = 0; i < 4; i++) { a += w * n(p); p = p * 2.1 + 7.; w *= .5; } return a; }
      void main(){
        vec3 v = normalize(d);
        vec3 c = mix(low, top, pow(clamp(v.y * 1.35, 0., 1.), .58));
        float s = max(dot(v, sun), 0.);
        // 太陽瑞利/米氏大氣散射光暈
        c += glow * (pow(s, 950.) * 5.2 * (1. - cloudy) + pow(s, 36.) * .42 + pow(s, 6.) * .16) * (1. - rain);
        if (v.y > .018) {
          vec2 q = v.xz / (v.y + .14);
          float baseN = fbm(q * 1.05 + time * .0038);
          float detailN = fbm(q * 2.4 - time * .0022);
          float k = smoothstep(.48 - rain * .34 - cloudy * .1, .84 - rain * .28 - cloudy * .2, baseN * .78 + detailN * .22);
          // 雲層底部柔和陰影 + 迎向太陽的亮銀邊 (silver lining)
          vec3 cloudShadow = mix(vec3(.04, .05, .08), mix(vec3(.76, .81, .86), vec3(.45, .49, .53), rain), day);
          vec3 cloudLit = mix(vec3(.08, .1, .14), mix(vec3(1., .99, .97), vec3(.6, .63, .66), rain), day) + glow * (.28 + pow(s, 10.) * .45) * (1. - rain);
          vec3 cloud = mix(cloudShadow, cloudLit, smoothstep(.28, .78, detailN) * .7 + .3);
          cloud = mix(cloud, vec3(dot(cloud, vec3(.33))) * vec3(2.5, 2.6, 2.72), cloudy * day);
          c = mix(c, cloud, k * .84 * smoothstep(.018, .22, v.y));
          float star = step(.9975, h(floor(v.xz / (v.y + .3) * 190.)));
          c += star * (1. - day) * (1. - k) * (1. - rain) * .6;
        }
        // 雙層台北盆地遠山：遠處陽明山脈（較淡空氣透視）+ 近景四獸山/仙跡岩稜線
        float a = atan(v.z, v.x);
        float tallFar = .04 + .062 * smoothstep(-.15, 1., -sin(a)) + .044 * smoothstep(.25, 1., cos(a - .55));
        float ridgeFar = tallFar * (.58 + .88 * fbm(vec2(cos(a), sin(a)) * 3.1 + 4.));
        vec3 farCol = mix(low, low * vec3(.68, .78, .82), .48 - rain * .28);
        c = mix(c, farCol, smoothstep(.005, -.002, v.y - ridgeFar));

        float tallNear = .022 + .034 * smoothstep(0., 1., -sin(a + .35)) + .03 * smoothstep(.2, 1., cos(a - .8));
        float ridgeNear = tallNear * (.55 + .85 * fbm(vec2(cos(a), sin(a)) * 5.2 + 11.3));
        vec3 nearCol = mix(low, low * vec3(.54, .66, .64), .68 - rain * .38);
        c = mix(c, nearCol, smoothstep(.0035, -.002, v.y - ridgeNear));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  // 天空的著色最花時間，等建物畫完再補空隙。地面不寫入深度，所以天空只畫地平線以上，
  // 以下用最先畫的單色半球墊底
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  const under = new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }));
  under.renderOrder = -100;
  under.frustumCulled = false;
  mesh.add(under);
  const c = new THREE.Color();
  return {
    mesh,
    update({ day, rain, cloud = 0, dusk, sun, fog, time }) {
      u.top.value.set('#3f86cf').lerp(c.set('#7fabd6'), cloud).lerp(c.set('#7f8c96'), rain).lerp(c.set('#5a6aa5'), dusk * 0.7).lerp(c.set('#070b18'), 1 - day);
      u.low.value.copy(fog);
      const k = 0.62 - rain * 0.35; // 與著色器裡的山腳同色
      under.material.color.setRGB(fog.r * (1 - 0.38 * k), fog.g * (1 - 0.26 * k), fog.b * (1 - 0.26 * k));
      u.sun.value.copy(sun);
      u.glow.value.set('#ffe2ae').lerp(c.set('#ff8a3c'), dusk).multiplyScalar(day);
      u.day.value = day;
      u.rain.value = rain;
      u.cloudy.value = cloud;
      u.time.value = time;
    }
  };
}
