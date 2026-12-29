import * as THREE from '../../../vendor/three.module.min.js';

/** 天空球：漸層、太陽、雲、星星。也拿來產生車漆反射用的環境貼圖。 */
export function makeSky(mood, sun) {
  const c = (h) => ({ value: new THREE.Color(h) });
  const uniforms = {
    top: c(mood.sky[0]), low: c(mood.sky[1]), glow: c(mood.sky[2]), haze: c(mood.fog.color), lit: c(mood.cloudLit), dark: c(mood.cloudDark),
    sun: { value: sun }, sunColor: c(mood.sunColor), info: { value: new THREE.Vector4(mood.clouds, mood.stars, mood.night, 0) }, time: { value: 0 }
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `
      varying vec3 d; uniform vec3 top, low, glow, haze, lit, dark, sun, sunColor; uniform vec4 info; uniform float time;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0., w = .5; for (int i = 0; i < 5; i++) { a += w * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; w *= .5; } return a; }
      void main(){
        vec3 v = normalize(d);
        float y = max(v.y, 0.);
        float s = max(dot(v, sun), 0.);
        vec3 col = mix(low, top, pow(clamp(y * 1.5, 0., 1.), .55));
        col = mix(col, glow, pow(s, 5.) * .45 * (1. - y * .6) * (1. - info.z));
        col = mix(col, haze, smoothstep(.12, 0., v.y) * .55);
        // 太陽或月亮
        float disc = smoothstep(.99965, .9998, s);
        col += sunColor * (pow(s, 420.) * .9 + pow(s, 60.) * .16) * (1. - info.z * .8) + sunColor * disc * mix(26., 3.2, info.z);
        if (v.y > .012) {
          vec2 q = v.xz / (v.y + .13);
          float a = fbm(q * .9 + time * .004);
          float b = fbm(q * 2.3 - time * .003 + 3.);
          float k = smoothstep(.62 - info.x * .32, .95 - info.x * .22, a * .78 + b * .32);
          float shade = smoothstep(.25, .8, fbm(q * 1.4 + sun.xz * .35 + time * .004));
          vec3 cloud = mix(lit, dark, shade * .85) + sunColor * pow(s, 9.) * .5 * (1. - info.z);
          float st = step(.9972, h(floor(v.xz / (v.y + .35) * 210.)));
          col += st * info.y * (1. - k) * .9 * smoothstep(.05, .3, v.y);
          col = mix(col, cloud, k * smoothstep(.015, .16, v.y) * .92);
        }
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  // 雲層的計算很重，先畫成一張環景圖；星星與太陽圓盤另外算，才會清楚
  const dome = new THREE.SphereGeometry(1, 40, 24);
  const show = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { map: { value: null }, sun: uniforms.sun, sunColor: uniforms.sunColor, info: uniforms.info },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform sampler2D map; uniform vec3 sun, sunColor; uniform vec4 info;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){ vec3 v = normalize(d);
        vec2 q = vec2(atan(v.z, v.x) * .15915494 + .5, asin(clamp(v.y, -1., 1.)) * .31830989 + .5);
        vec4 c = textureLod(map, q, 0.); vec3 col = c.rgb;
        float s = max(dot(v, sun), 0.);
        col += sunColor * smoothstep(.99965, .9998, s) * mix(26., 3.2, info.z) * c.a;
        if (info.y > .5 && v.y > .03) {
          vec2 g = v.xz / (v.y + .35) * 170.; vec2 i = floor(g), f = fract(g) - .5; float r = h(i);
          col += step(.9955, r) * smoothstep(.42, .05, length(f)) * c.a * (.4 + 1.6 * fract(r * 991.)) * smoothstep(.03, .3, v.y);
        }
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(dome, show);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10; // 最後才畫天空：被山和樹擋住的部分就不必計算
  let rt = null;
  /** 畫出環景圖；顯示卡重新啟動後也要再畫一次 */
  const bake = (gl) => {
    rt ??= new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false });
    rt.texture.wrapS = THREE.RepeatWrapping;
    const flat = new THREE.ShaderMaterial({
      uniforms, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: mat.fragmentShader.replace('varying vec3 d;', 'varying vec2 q;')
        .replace('vec3 v = normalize(d);', 'float lon = (q.x - .5) * 6.2831853, lat = (q.y - .5) * 3.14159265; vec3 v = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon)); float open = 1.;')
        .replace('float disc = smoothstep(.99965, .9998, s);', 'float disc = 0.;')
        .replace('vec2 q = v.xz / (v.y + .13);', 'vec2 w = v.xz / (v.y + .13);').replace(/q \* (\.9|2\.3|1\.4)/g, 'w * $1')
        .replace(/float st = step[\s\S]*?smoothstep\(\.05, \.3, v\.y\);/, 'open = 1. - k;')
        .replace('gl_FragColor = vec4(col, 1.);', 'gl_FragColor = vec4(col, open);')
        .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '')
    });
    const stage = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flat);
    quad.frustumCulled = false;
    stage.add(quad);
    const old = gl.getRenderTarget();
    gl.setRenderTarget(rt);
    gl.render(stage, new THREE.Camera());
    gl.setRenderTarget(old);
    quad.geometry.dispose();
    flat.dispose();
    show.uniforms.map.value = rt.texture;
  };
  return { mesh, dome, full: mat, bake, dispose: () => { dome.dispose(); mat.dispose(); show.dispose(); rt?.dispose(); } };
}

/** 由天空加上一片地面，做出反射用的環境貼圖 */
export function skyEnvironment(gl, mood, sky) {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(sky.dome, sky.full);
  dome.scale.setScalar(40);
  scene.add(dome);
  const ground = new THREE.Color(mood.hemi[1]).multiplyScalar(mood.night > 0.5 ? 0.5 : 1.1);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(38, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ground }));
  floor.position.y = -1.2;
  scene.add(floor);
  const extra = [];
  if (mood.lamps) {
    // 夜晚的車漆要有路燈與霓虹可以反射
    const tint = ['#ffc27a', '#ff5fa8', '#59d0ff', '#ffd9a0', '#9d7bff', '#ffe9c4'];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const lamp = i % 2 === 0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(lamp ? 1.6 : 2.4, lamp ? 0.35 : 3.4, lamp ? 5 : 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint[i % 6]).multiplyScalar(lamp ? 7 : 1.7) }));
      m.position.set(Math.cos(a) * (lamp ? 7 : 16), lamp ? 6.5 : 2.4, Math.sin(a) * (lamp ? 12 : 16));
      m.lookAt(0, lamp ? 6.5 : 2.4, 0);
      scene.add(m);
      extra.push(m);
    }
  }
  const pm = new THREE.PMREMGenerator(gl);
  const rt = pm.fromScene(scene, 0.01, 0.1, 100);
  pm.dispose();
  floor.geometry.dispose();
  floor.material.dispose();
  for (const m of extra) {
    m.geometry.dispose();
    m.material.dispose();
  }
  return rt;
}
