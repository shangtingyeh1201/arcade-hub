import * as THREE from '../../../vendor/three.module.min.js';
import { clamp, lerp, hash, nearestOn } from '../../taipei-commute/map/geom.js';
import { CHUNK, JOBS } from '../config.js';
import { spec } from '../sim/makes.js';
import { makeRide } from '../sim/cars.js';
import { BODIES } from './rides.js';
import { steerHands } from './cockpit.js';
import { RoadDetail } from './road.js';
import { cellOf } from '../city/blocks.js';
import { SITES } from '../city/sites.js';
import { SOFT, facades, signAtlas, asphalt, pavement, halo, badge, underShade } from './textures.js';
import { ChunkBuilder, areaGeometry, routeDots } from './chunks.js';
import { vehicleGeometries, cockpit } from './models.js';
import { Crowd } from './crowd.js';
import { Mesher, rgb } from './mesher.js';
import { Post } from './post.js';
import { noiseTexture, weathered } from './grime.js';
import { trunk, crown, foliage } from './trees.js';
import { Fists } from './fists.js';
import { lift } from '../sim/shove.js';
import { makeSky } from './sky.js';
import { TrainView } from './metro.js';
import { wreckable, dentable, setDents, Wreckage, crackedGlass, hood } from './wreck.js';

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const U = new THREE.Vector3();
const E = new THREE.Euler();
const C = new THREE.Color();
const ONE = new THREE.Vector3(1, 1, 1);
/** 這台車用哪一組模型 */
const shapeOf = (v) => (v.kind === 'car' ? spec(v).body : v.kind);
/** 車底影子的位置與大小 */
const FOOT = new THREE.Matrix4();
const footprint = (v) => FOOT.makeRotationY(v.h).scale(S.set(v.len, 1, v.wid)).setPosition(v.x, (v.z || 0) + 0.02, -v.y);
/** 依車款實際長度微調模型比例 */
const sized = (v, k) => (LONG[k] ? S.set(v.len / LONG[k], 1, 1) : ONE);
const KINDS = [...Object.keys(BODIES), 'taxi', 'van', 'bus', 'truck', 'scooter', 'police'];
const LONG = { ...Object.fromEntries(Object.entries(BODIES).map(([k, b]) => [k, b.L])), taxi: 4.45, police: 4.45, van: 4.9 };
const STILL_R = 130;
const HI_R = 70; // 這個距離內用精細車輛模型
const STILL_HI_R = 42;

/** 依模擬狀態繪製整個 3D 場景 */
export class Scene {
  constructor(canvas, { roads, blocks, graph, lite, hq = !lite }) {
    this.lite = lite;
    this.roads = roads;
    this.blocks = blocks;
    this.graph = graph;
    const r = (this.gl = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' }));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = !lite;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false; // 隔一格重畫一次，見 render
    this.ratio = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 1.5);
    this.view = lite ? 1 : 2; // 可視區塊半徑
    this.scene = new THREE.Scene();
    this.envMap = this.makeEnvMap(r);
    this.scene.environment = this.envMap;
    this.scene.fog = new THREE.Fog('#b9cbd8', 60, lite ? 210 : 330);
    this.cam = new THREE.PerspectiveCamera(70, 1, 0.12, 6000);
    this.cam.rotation.order = 'YXZ';
    this.scene.add(this.cam);
    this.chunks = new Map();
    this.trash = [];
    this.builder = new ChunkBuilder(roads, blocks, graph, lite);
    this.shake = 0;
    this.odd = true; // 第一格先畫影子
    this.frameMs = 16;
    this.makeMaterials();
    this.makeWorld();
    this.makeMovers();
    this.quality(hq);
  }

  /** 顯示卡重新啟動後，貼圖和模型會自動重傳，只有現場算出來的環境反光要重做 */
  relight() {
    this.envMap = this.makeEnvMap(this.gl);
    this.scene.environment = this.envMap;
    this.gl.shadowMap.needsUpdate = true;
  }

  /** 高畫質：接觸陰影、光暈與相機色調。隨時可以切換 */
  quality(hq) {
    if (Boolean(this.post) === hq || (hq && this.tired)) return;
    if (hq) this.post = new Post(this.gl);
    else {
      this.post.dispose();
      this.post = null;
    }
  }

  /** 現場生成台北天空與城市地平線環境反射貼圖（零外部圖片，供車漆烤漆、玻璃帷幕與雨天路面反光） */
  makeEnvMap(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(20, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `
          varying vec3 vPos;
          void main() {
            float y = vPos.y;
            vec3 sky = mix(vec3(0.84, 0.9, 0.96), vec3(0.24, 0.52, 0.85), pow(clamp(y, 0.0, 1.0), 0.55));
            vec3 ground = mix(vec3(0.38, 0.37, 0.35), vec3(0.14, 0.15, 0.17), clamp(-y * 2.2, 0.0, 1.0));
            vec3 col = y >= 0.0 ? sky : ground;
            // 地平線城市建築反光亮帶與暖色太陽高光點
            float horizon = exp(-abs(y) * 14.0);
            col += vec3(0.28, 0.27, 0.25) * horizon;
            vec3 sunDir = normalize(vec3(0.55, 0.62, 0.45));
            float sunDot = max(dot(vPos, sunDir), 0.0);
            col += vec3(1.0, 0.93, 0.8) * (pow(sunDot, 42.0) * 2.4 + pow(sunDot, 6.0) * 0.22);
            gl_FragColor = vec4(col, 1.0);
          }
        `
      })
    );
    envScene.add(dome);
    const rt = pmrem.fromScene(envScene, 0.04);
    dome.geometry.dispose();
    dome.material.dispose();
    pmrem.dispose();
    return rt.texture;
  }

  makeMaterials() {
    const tex = { road: asphalt(), pave: pavement(), sign: signAtlas(), halo: halo() };
    const lam = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
    const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
    const bumpK = this.lite ? 0 : 1;
    this.halo = tex.halo;
    const noise = (this.noise = noiseTexture());
    const worn = (m, look) => weathered(m, look, noise);
    this.mats = {
      ground: lam({ color: '#8d8b84', vertexColors: false, depthWrite: false }),
      area: lam({ depthWrite: false }),
      road: worn(std({
        map: tex.road.map,
        bumpMap: tex.road.bumpMap,
        bumpScale: 0.028 * bumpK,
        roughnessMap: tex.road.roughnessMap,
        roughness: 0.9,
        metalness: 0.05,
        envMapIntensity: 0.45,
        depthWrite: false
      }), 'road'),
      mark: worn(lam({ depthWrite: false }), 'mark'),
      deck: worn(std({
        map: tex.road.map,
        bumpMap: tex.road.bumpMap,
        bumpScale: 0.024 * bumpK,
        roughnessMap: tex.road.roughnessMap,
        roughness: 0.9,
        metalness: 0.05,
        envMapIntensity: 0.45
      }), 'road'),
      pave: worn(std({
        map: tex.pave.map,
        bumpMap: tex.pave.bumpMap,
        bumpScale: 0.02 * bumpK,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.35
      }), 'pave'),
      plain: lam({}),
      stone: worn(lam({}), 'stone'), // 街廓裡不會動的混凝土與鋼構
      leaf: foliage(),
      lit: lam({ emissive: '#fff1d8', emissiveIntensity: 0 }), // 車站：晚上開燈
      sign: lam({ map: tex.sign.map, emissiveMap: tex.sign.glow, emissive: '#ffffff' }),
      walls: facades().map((f) => worn(std({
        map: f.map,
        emissiveMap: f.glow,
        emissive: '#ffffff',
        bumpMap: f.bumpMap,
        bumpScale: 0.032 * bumpK,
        roughnessMap: f.roughnessMap,
        roughness: 1.0,
        metalness: 0.16,
        envMapIntensity: 0.88
      }), 'wall')),
      paint: wreckable(new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        metalness: 0.36,
        roughness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.32
      })),
      trim: wreckable(new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.42,
        roughness: 0.26,
        envMapIntensity: 1.15
      })),
      needle: new THREE.MeshBasicMaterial({ color: '#ff4a2e' }),
      cabin: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 38, specular: '#3a3d42' }),
      mirror: new THREE.MeshBasicMaterial({ color: '#53636f', fog: false }),
      glow: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      pool: new THREE.MeshBasicMaterial({ map: tex.halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    };
    this.mats.lit.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;');
    };
    // 地面各層依序繪製且不寫入深度，避免遠處閃爍
    this.layers = { ground: -20, area: -19, road: -18, mark: -17 };
  }

  makeWorld() {
    const { scene, mats } = this;
    this.sky = makeSky();
    scene.add(this.sky.mesh);
    this.hemi = new THREE.HemisphereLight('#dcecff', '#8a8272', 1.6);
    this.sun = new THREE.DirectionalLight('#fff3dc', 3);
    scene.add(this.hemi, this.sun, this.sun.target);
    if (!this.lite) {
      const s = this.sun.shadow;
      this.sun.castShadow = true;
      s.mapSize.set(2048, 2048);
      Object.assign(s.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 });
      s.bias = -0.0006;
      s.normalBias = 0.06;
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), mats.ground);
    ground.renderOrder = this.layers.ground;
    ground.receiveShadow = true;
    this.ground = ground;
    scene.add(ground);
    // 地面各層都不寫深度，最後補一張看不見的平面，接觸陰影才算得到路面
    this.floor = new THREE.Mesh(ground.geometry, new THREE.MeshBasicMaterial({ colorWrite: false }));
    this.floor.renderOrder = this.layers.mark + 1;
    scene.add(this.floor);
    for (const [list, color] of [[this.blocks.parks, '#5d7f3f'], [this.blocks.water, '#4c6c74']]) {
      const m = new THREE.Mesh(areaGeometry(list, color), mats.area);
      m.renderOrder = this.layers.area;
      m.receiveShadow = true;
      scene.add(m);
    }
    this.make101();

    // 行道樹、路燈、號誌：依玩家位置重填的 instance
    const lamp = new Mesher();
    lamp.add(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 8), '#545b60', new THREE.Matrix4().makeTranslation(0, 0.21, 0));
    lamp.add(new THREE.CylinderGeometry(0.06, 0.105, 7, 8), '#6d7478', new THREE.Matrix4().makeTranslation(0, 3.5, 0));
    lamp.box(0.85, 7.02, 0, 1.85, 0.08, 0.08, '#6d7478');
    lamp.box(1.82, 6.96, 0, 0.66, 0.11, 0.28, '#545b60');
    lamp.box(1.82, 6.9, 0, 0.54, 0.04, 0.22, '#e2e8ec');
    const pole = new Mesher();
    pole.add(new THREE.CylinderGeometry(0.18, 0.22, 0.45, 8), '#4d5b52', new THREE.Matrix4().makeTranslation(0, 0.22, 0));
    pole.add(new THREE.CylinderGeometry(0.1, 0.145, 6.1, 8), '#5b6a5f', new THREE.Matrix4().makeTranslation(0, 3.05, 0));
    pole.box(0, 5.9, -2.4, 0.1, 0.1, 4.8, '#5b6a5f');
    pole.box(0, 5.9, -4.1, 0.18, 0.5, 1.36, '#17191b');
    pole.box(-0.18, 6.17, -4.1, 0.34, 0.045, 1.36, '#17191b');
    // 三燈罩獨立遮光檐（台灣橫式紅綠燈經典外觀）
    for (const dz of [-0.42, 0, 0.42]) {
      pole.box(-0.18, 6.08, -4.1 + dz, 0.24, 0.03, 0.34, '#111315');
    }
    this.trees = this.inst(trunk(), mats.plain, 260, true);
    this.leaves = this.inst(crown(), mats.leaf, 260, true);
    this.lamps = this.inst(lamp.build(), mats.plain, 160, true);
    this.poles = this.inst(pole.build(), mats.plain, 120, true);
    this.bulbs = this.inst(new THREE.CircleGeometry(0.17, 14).rotateY(-Math.PI / 2), mats.glow, 360);
    const disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.pools = this.inst(disc, mats.pool, 420);
    this.pools.renderOrder = 4;
    this.heads = this.inst(new THREE.BoxGeometry(0.5, 0.06, 0.22), mats.glow, 160);
    const shade = new THREE.MeshBasicMaterial({ map: underShade(), color: '#000000', transparent: true, opacity: 0.8, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const mat = new THREE.PlaneGeometry(1.75, 1.3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2); // 比車身大一圈，留給柔邊
    this.under = this.inst(mat, shade, 140);
    this.underStill = this.inst(mat, shade, 260);
    this.under.renderOrder = this.underStill.renderOrder = 2;

    // 任務地標與導航箭頭
    this.beams = {};
    for (const [k, j] of Object.entries({ ...JOBS, goal: { icon: '★', color: '#ff3d6e' } })) {
      const g = new THREE.Group();
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 7, 28, 1, true), new THREE.MeshBasicMaterial({ color: j.color, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, alphaMap: this.fade(), fog: false }));
      tube.position.y = 3.5;
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.6, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: j.color, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      ring.position.y = 0.16;
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: badge(j.icon, j.color), fog: false, depthTest: false, toneMapped: false }));
      icon.position.y = 4.4;
      icon.renderOrder = 8;
      g.add(tube, ring, icon);
      g.visible = false;
      g.userData.icon = icon;
      this.beams[k] = g;
      scene.add(g);
    }
    const arrow = new THREE.Shape([[-0.5, -0.8], [0.35, 0], [-0.5, 0.8], [0.05, 0.8], [0.9, 0], [0.05, -0.8]].map((p) => new THREE.Vector2(...p)));
    this.arrows = this.inst(new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#25d98a', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false }), 24);
    this.arrows.renderOrder = 3;

    // 玩家車頭燈
    this.beam = new THREE.SpotLight('#fff2d6', 0, 70, 0.62, 0.7, 1);
    this.beam.position.set(0, -0.4, -2.2); // 在車頭，才不會照亮自己的方向盤
    this.beam.target.position.set(0, -4, -22);
    this.cam.add(this.beam, this.beam.target);
    this.makeRain();
    const lit = new Mesher(); // 先編譯車站的著色器，走近車站時才不會卡一下
    lit.box(0, -9, 0, 0.1, 0.1, 0.1, '#ffffff');
    const seed = new THREE.Mesh(lit.build(), mats.lit);
    seed.receiveShadow = true;
    seed.visible = false;
    scene.add(seed);
  }

  fade() {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 64;
    const g = c.getContext('2d', SOFT);
    const l = g.createLinearGradient(0, 0, 0, 64);
    l.addColorStop(0, '#000');
    l.addColorStop(1, '#fff');
    g.fillStyle = l;
    g.fillRect(0, 0, 4, 64);
    return new THREE.CanvasTexture(c);
  }

  /** 台北 101：任何地方都看得到的地標，依距離融入霧色 */
  make101() {
    const m = new Mesher();
    const tier = (y0, y1, r0, r1, c) => {
      const p = (y, r, i) => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]][i % 4];
      for (let i = 0; i < 4; i++) m.quad(p(y0, r0, i), p(y0, r0, i + 1), p(y1, r1, i + 1), p(y1, r1, i), c);
      m.quad(p(y1, r1, 0), p(y1, r1, 1), p(y1, r1, 2), p(y1, r1, 3), '#6d8f88');
    };
    tier(0, 28, 32, 32, '#8f9c94');
    tier(28, 120, 30, 23, '#5f8f86');
    for (let i = 0; i < 8; i++) {
      const y = 120 + i * 32;
      tier(y, y + 30, 21, 26.5, i % 2 ? '#5d9488' : '#659c90');
      tier(y + 30, y + 32, 27.5, 27.5, '#a8bdb4');
    }
    tier(376, 400, 17, 17, '#5f8f86');
    tier(400, 428, 11, 10, '#6a9a90');
    tier(428, 450, 6, 5, '#7ba79d');
    tier(450, 508, 1.6, 0.5, '#c9d4cf');
    const { x, y } = this.blocks.tower;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
    this.tower = new THREE.Mesh(m.build(), mat);
    this.tower.position.set(x, 0, -y);
    // 夜間燈帶
    const rings = new Mesher();
    for (let i = 0; i < 8; i++) rings.box(0, 151 + i * 32, 0, 55.6, 1.4, 55.6, '#ffffff');
    this.towerGlow = new THREE.Mesh(rings.build(), new THREE.MeshBasicMaterial({ color: '#ffb84a', fog: false }));
    this.tower.add(this.towerGlow);
    this.scene.add(this.tower);
  }

  makeRain() {
    const n = this.lite ? 900 : 2200;
    const pos = new Float32Array(n * 6);
    const end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const p = [hash(i) * 36, hash(i + 9e4) * 18, hash(i + 5e5) * 36];
      pos.set([...p, ...p], i * 6);
      end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('tip', new THREE.BufferAttribute(end, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, tone: { value: new THREE.Color('#c8d8e4') } },
      vertexShader: `attribute float tip; uniform float t; uniform vec3 eye; varying float a;
        void main(){ vec3 b = vec3(36., 18., 36.); vec3 p = position; p.y -= t * 15.;
          p = mod(p - eye, b) - b * .5; p.y += tip * .42; a = (1. - tip) * .34 * smoothstep(17., 6., length(p.xz));
          gl_Position = projectionMatrix * viewMatrix * vec4(p + eye, 1.); }`,
      fragmentShader: 'varying float a; uniform vec3 tone; void main(){ gl_FragColor = vec4(tone, a); }'
    }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  inst(geo, mat, n, shadow = false) {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.count = 0;
    m.visible = m.frustumCulled = false; // 有東西才畫，見 flush
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    this.scene.add(m);
    return m;
  }

  makeMovers() {
    const geo = vehicleGeometries();
    const set = (k, n) => ({ paint: this.inst(geo[k].paint, this.mats.paint, n, true), trim: this.inst(geo[k].trim, this.mats.trim, n, true) });
    this.cars = Object.fromEntries(KINDS.map((k) => [k, set(k, k === 'police' ? 12 : 60)]));
    this.still = Object.fromEntries(KINDS.filter((k) => k !== 'bus' && k !== 'truck').map((k) => [k, set(k, k === 'scooter' ? 900 : k === 'police' ? 4 : 160)]));
    const hi = (k, n) => ({ paint: this.inst(geo.hi[k].paint, this.mats.paint, n, true), trim: this.inst(geo.hi[k].trim, this.mats.trim, n, true) });
    this.carsHi = Object.fromEntries(Object.keys(geo.hi).map((k) => [k, hi(k, k === 'police' ? 12 : k === 'bus' || k === 'truck' ? (this.lite ? 8 : 16) : this.lite ? 24 : 40)]));
    this.stillHi = Object.fromEntries(Object.keys(geo.hi).filter((k) => k !== 'bus' && k !== 'truck').map((k) => [k, hi(k, k === 'scooter' ? (this.lite ? 50 : 110) : k === 'police' ? 4 : this.lite ? 20 : 44)]));
    for (const group of [this.cars, this.still, this.carsHi, this.stillHi]) for (const s of Object.values(group)) dentable(s);
    this.mats.cabin.onBeforeCompile = (s) => { // 背光依各部位本色與朝向反射，看得出立體感
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * (.55 + .45 * normal.y + .25 * normal.x);');
    };
    this.wreckage = new Wreckage(this.scene);
    this.road = new RoadDetail(this.scene, this.mats);
    if (!this.lite) { // 真的會照出後方的後照鏡
      this.rear = new THREE.WebGLRenderTarget(420, 110, { type: THREE.HalfFloatType });
      this.rearCam = new THREE.PerspectiveCamera(21, 420 / 110, 0.5, 6000);
      this.rearCam.rotation.order = 'YXZ';
      this.mats.mirror.map = this.rear.texture;
      this.mats.mirror.color.set('#ffffff');
    }
    this.riders = set('rider', 60);
    this.lights = this.inst(new THREE.BoxGeometry(1, 1, 1), this.mats.glow, 420);
    this.crowd = new Crowd(this.scene, this.lite, this.lite ? 44 : 84);
    this.fists = new Fists(this.scene, this.mats, this.crowd);
    this.trains = this.blocks.trains ? new TrainView(this.scene, this.blocks.trains, this.mats) : null;
    // 後照鏡很小：行人、停放車輛的精細模型與小零件只在主畫面畫
    this.cam.layers.enable(1);
    const small = [this.heads, this.pools, this.arrows, this.riders.trim, this.bulbs, ...[this.still, this.stillHi].flatMap((g) => Object.values(g).map((s) => s.trim))];
    for (const m of small) m.layers.set(1);
    this.crowd.ready.then(() => { // 小零件的影子和身體疊在一起，看不出來就不畫
      for (const [k, p] of Object.entries(this.crowd.parts || {})) {
        p.mesh.layers.set(1);
        if (/bust|nape|hand|hair|collar|cap|pack|pole/.test(k)) p.mesh.castShadow = false;
      }
    });
    for (const g of [this.cars, this.still]) for (const [k, s] of Object.entries(g)) s.trim.castShadow = k === 'bus' || k === 'truck'; // 這組是遠處的簡化模型
    for (const g of Object.values(this.beams)) g.traverse((o) => o.layers.set(1));
  }

  // ==================== 每格更新 ====================
  resize(w, h) {
    this.w = w;
    this.h = h;
    this.gl.setPixelRatio(this.ratio);
    this.gl.setSize(w, h, false);
    this.canvasW = Math.floor(w * this.ratio);
    this.canvasH = Math.floor(h * this.ratio);
    this.cam.aspect = w / h;
    this.cam.fov = w < h ? 82 : 70;
    this.cam.updateProjectionMatrix();
  }

  /** 進場前先把周圍區塊建好；onStep 回報進度 */
  async preload(city, onStep) {
    // 街上蓋到一半的那塊先蓋完，兩塊同時蓋會互相弄亂
    if (this.task) while (!this.task.next().done);
    this.task = null;
    const todo = this.wanted(city.player);
    for (let i = 0; i < todo.length; i++) {
      const it = this.job(todo[i]);
      while (!it.next().done);
      onStep((i + 1) / todo.length);
      await new Promise((r) => { setTimeout(r, 0); });
      if (this.dead) return;
    }
    this.props(city.player);
    await this.crowd.ready;
  }

  wanted(p) {
    const [cx, cy] = cellOf(p.x, p.y);
    const out = [];
    for (let i = -this.view; i <= this.view; i++) {
      for (let j = -this.view; j <= this.view; j++) {
        if (!this.chunks.has(`${cx + i},${cy + j}`)) out.push([cx + i, cy + j]);
      }
    }
    const d = ([i, j]) => Math.hypot((i + 0.5) * CHUNK - p.x, (j + 0.5) * CHUNK - p.y);
    return out.sort((a, b) => d(a) - d(b));
  }

  * job([cx, cy]) {
    const k = `${cx},${cy}`;
    const { blocks } = this;
    if (!blocks.cells.has(k)) yield* blocks.build(cx, cy);
    const cell = blocks.cells.get(k);
    const parts = yield* this.builder.build(cell);
    const group = new THREE.Group();
    group.position.set(cell.x, 0, -cell.y);
    const put = (mesher, mat, { cast = false, layer = 0 } = {}) => {
      if (mesher.empty) return;
      const m = new THREE.Mesh(mesher.build(), mat);
      m.castShadow = cast;
      m.receiveShadow = true;
      m.renderOrder = layer;
      m.matrixAutoUpdate = false;
      group.add(m);
    };
    put(parts.road, this.mats.road, { layer: this.layers.road });
    put(parts.mark, this.mats.mark, { layer: this.layers.mark });
    put(parts.deck, this.mats.deck, { cast: true });
    put(parts.pave, this.mats.pave);
    yield;
    put(parts.plain, this.mats.stone, { cast: true });
    put(parts.sign, this.mats.sign, { cast: true });
    put(parts.lit, this.mats.lit, { cast: true });
    yield;
    let board = null;
    if (!parts.board.empty) { // 這個街廓的真實店名招牌
      const map = yield* parts.sheet.texture();
      yield;
      this.gl.initTexture(map); // 先上傳貼圖，和網格錯開在不同影格
      board = new THREE.MeshLambertMaterial({ vertexColors: true, map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: this.mats.sign.emissiveIntensity });
      put(parts.board, board, { cast: true });
      yield;
    }
    for (let i = 0; i < parts.walls.length; i++) put(parts.walls[i], this.mats.walls[i], { cast: true });
    this.scene.add(group);
    this.chunks.set(k, { group, cx, cy, board });
    this.propsAt = null;
  }

  stream(p) {
    const [cx, cy] = cellOf(p.x, p.y);
    for (const [k, c] of this.chunks) {
      if (Math.abs(c.cx - cx) <= this.view + 1 && Math.abs(c.cy - cy) <= this.view + 1) continue;
      this.scene.remove(c.group);
      for (const m of c.group.children) this.trash.push(m.geometry);
      if (c.board) this.trash.push(c.board.map, c.board);
      this.chunks.delete(k);
    }
    this.trash.pop()?.dispose(); // 一次釋放整排街廓會卡住，改成每格一件
    const t = performance.now();
    while (performance.now() - t < 3) {
      if (!this.task) {
        const next = this.wanted(p)[0];
        if (!next) return;
        this.task = this.job(next);
      }
      if (this.task.next().done) this.task = null;
    }
  }

  /** 靜態街道家具：移動一段距離才重填 */
  props(p) {
    if (this.propsAt && Math.hypot(p.x - this.propsAt[0], p.y - this.propsAt[1]) < 30) return;
    this.propsAt = [p.x, p.y];
    const near = (q, r) => Math.abs(q.x - p.x) < r && Math.abs(q.y - p.y) < r;
    const cells = [...this.chunks.keys()].map((k) => this.blocks.cells.get(k)).filter(Boolean);
    const masts = Object.values(SITES).map((s) => s.mast).filter(Boolean);
    let n = 0;
    for (const c of cells) {
      for (const t of c.trees) {
        if (n >= 260 || !near(t, 190) || masts.some((q) => Math.hypot(q.x - t.x, q.y - t.y) < 24)) continue;
        M.compose(P.set(t.x, 0.1, -t.y), Q.setFromEuler(E.set(0, t.x * 7, 0)), S.setScalar(t.size));
        this.leaves.setMatrixAt(n, M);
        this.trees.setMatrixAt(n++, M);
      }
    }
    flush(this.trees, n);
    flush(this.leaves, n);
    this.lampList = cells.flatMap((c) => c.lamps).filter((q) => near(q, 190)).slice(0, 160);
    this.lampList.forEach((q, i) => {
      const a = Math.atan2(-q.hx * q.side, q.hy * q.side) + Math.PI; // 燈臂朝向車道
      q.dx = Math.cos(a);
      q.dy = Math.sin(a);
      this.lamps.setMatrixAt(i, M.compose(P.set(q.x, (q.z || 0) + 0.1, -q.y), Q.setFromEuler(E.set(0, a, 0)), ONE));
      this.heads.setMatrixAt(i, M.compose(P.set(q.x + q.dx * 1.8, (q.z || 0) + 6.92, -(q.y + q.dy * 1.8)), Q, ONE));
    });
    flush(this.lamps, this.lampList.length);
    flush(this.heads, this.lampList.length);

    // 號誌立在路口遠端，駕駛停在停止線後仍看得到
    this.sigs = [];
    for (const c of this.graph.clusters) {
      if (!near(c, 190)) continue;
      for (const a of c.approaches) {
        if (this.sigs.length >= 120 || a.edge.seg.elev || a.edge.seg.rank < 2) continue;
        const spot = (a.pole ??= this.findPole(a, c));
        const own = masts.find((q) => Math.hypot(q.x - a.x, q.y - a.y) < 12 && Math.cos(q.h - Math.atan2(a.hy, a.hx)) > 0.9); // 停止線旁再立一座
        for (const s of [spot, own]) {
          if (!s) continue;
          const h = Math.atan2(a.hy, a.hx);
          Q.setFromEuler(E.set(0, h, 0));
          this.poles.setMatrixAt(this.sigs.length, M.compose(P.set(s.x, 0.1, -s.y), Q, ONE));
          const l = -4.1;
          for (let i = 0; i < 3; i++) {
            const lat = l + (i - 1) * 0.4;
            this.bulbs.setMatrixAt(this.sigs.length * 3 + i, M.compose(P.set(s.x + a.hy * lat - a.hx * 0.1, 6, -(s.y - a.hx * lat - a.hy * 0.1)), Q, ONE));
          }
          this.sigs.push(a);
        }
      }
    }
    flush(this.poles, this.sigs.length);
    flush(this.bulbs, this.sigs.length * 3);
    this.sigT = 0;
  }

  findPole(a, c) {
    const mid = (c.x - a.x) * a.hx + (c.y - a.y) * a.hy;
    for (const t of [clamp(mid * 2, 10, 44), 1]) {
      for (let l = a.edge.hw + 0.7; l < a.edge.hw + 9; l += 1) {
        const x = a.x + a.hx * t + a.hy * l;
        const y = a.y + a.hy * t - a.hx * l;
        if (!this.roads.onRoad(x, y) && !this.blocks.resolve(x, y, 0.3)) return { x, y };
      }
    }
    return false;
  }

  /** 第一次進場前先在背景編譯著色器與駕駛艙，畫面才不會卡在第一格 */
  async warm(city) {
    if (this.warmed) return;
    this.warmed = true;
    this.pose(city, 0.016, { orbit: 0 });
    const cabs = ['car', 'scooter'].map((kind) => cockpit(makeRide(kind, 0, 0, 0, 0, '#ffffff'), this.mats));
    this.glass ||= crackedGlass();
    cabs[0].group.add(this.glass);
    for (const c of cabs) this.scene.add(c.group);
    try {
      this.gl.setRenderTarget(this.post?.main || null); // 著色器會依輸出目標不同
      await this.gl.compileAsync(this.scene, this.cam);
    } catch (err) {
      console.warn('著色器預先編譯失敗，改在第一格編譯', err);
    }
    this.gl.setRenderTarget(null);
    cabs[0].group.remove(this.glass);
    for (const c of cabs) {
      this.scene.remove(c.group);
      c.cluster?.dispose();
      c.group.traverse((o) => o.geometry?.dispose());
    }
  }

  render(city, dt, look) {
    this.pose(city, dt, look);
    this.odd = !this.odd;
    if (this.odd) this.reflect(city.player.car);
    else this.gl.shadowMap.needsUpdate = true; // 影子與後照鏡輪流更新，每格的負擔較平均
    if (!this.post) this.gl.render(this.scene, this.cam);
    else {
      this.post.resize(this.canvasW, this.canvasH);
      this.post.render(this.scene, this.cam, { time: city.time, night: this.night });
    }
  }

  /** 依模擬狀態擺好場景裡的所有東西 */
  pose(city, dt, look) {
    const p = city.player;
    this.stream(p);
    this.props(p);
    this.daylight(city);
    this.camera(city, dt, look);
    this.vehicles(city);
    this.trains?.update(city.time, p, this.night, this.lite ? 200 : 320);
    this.crowd.update(city, this.cam, this.bikers);
    this.fists.update(city, this.cam, dt);
    this.wreckage.update(city, (this.h * this.ratio) / (2 * Math.tan((this.cam.fov * Math.PI) / 360)), lerp(0.25, 1, city.daylight));
    this.details(city, dt);
    this.signals(city, dt);
    this.guides(city);
  }

  /** 胎痕、煙、釘刺帶與車尾字樣 */
  details(city, dt) {
    const p = city.player;
    const r = () => Math.random() - 0.5;
    this.road.skid([p.car, ...city.police.cars], dt, (at, k) => this.wreckage.puff({ p: [at.x, at.z + 0.15, -at.y], v: [r() * 0.9, 0.6 + r() * 0.5, r() * 0.9], life: 1 + r() * 0.8, size: 0.35 + k * 0.5, kind: 'dust' }));
    this.road.strips(city.police.strips);
    this.road.label([...city.traffic.list, ...city.still, ...city.police.cars], p, lerp(0.35, 1, city.daylight));
  }

  /** 後照鏡：隔一格重畫一次車後的景象 */
  reflect(c) {
    if (!this.mats.mirror.map || !c || c.kind === 'scooter' || !this.cab) return;
    const cam = this.rearCam;
    cam.position.set(c.x - c.hx * 1.9, this.cam.position.y + 0.12, -(c.y - c.hy * 1.9));
    cam.rotation.set(-0.03, c.h + Math.PI / 2, 0);
    const rain = this.rain.visible;
    this.cab.group.visible = this.rain.visible = false;
    this.gl.setRenderTarget(this.rear);
    this.gl.render(this.scene, cam);
    this.gl.setRenderTarget(null);
    this.cab.group.visible = true;
    this.rain.visible = rain;
  }

  /** 畫面跟不上時：先關接觸陰影，再降到原生解析度，再關後照鏡、縮小影子，最後才讓畫面變糊 */
  adapt(dt) {
    this.frameMs += (Math.min(dt * 1000, this.frameMs * 2.5) - this.frameMs) * 0.03; // 偶發的卡頓不算數
    this.hold = (this.hold || 0) + dt;
    if (this.hold < 3 || this.frameMs < 24) return;
    this.hold = 0;
    this.frameMs = 18;
    const { shadow } = this.sun;
    if (this.post?.level > 1) this.post.level = 1;
    else if (this.ratio > 1) this.ratio = Math.max(1, this.ratio * 0.82);
    else if (this.post) {
      this.tired = true; // 這次開啟期間不再自動打開
      this.quality(false);
    } else if (this.mats.mirror.map) {
      this.mats.mirror.map = null;
      this.mats.mirror.color.set('#53636f');
      this.mats.mirror.needsUpdate = true;
    } else if (this.sun.castShadow && shadow.mapSize.x > 1024) {
      shadow.mapSize.set(1024, 1024);
      shadow.map?.dispose();
      shadow.map = null;
    } else if (this.ratio > 0.75) this.ratio = Math.max(0.7, this.ratio * 0.82);
    else if (this.sun.castShadow) {
      this.gl.shadowMap.enabled = false;
      this.sun.castShadow = false;
    } else return;
    this.resize(this.w, this.h);
  }

  daylight(city) {
    const day = city.daylight;
    const { rain, cloud = 0 } = city;
    const t = city.clock / 60;
    const dusk = clamp(1 - Math.abs(t - 17.9) / 1.3, 0, 1);
    const k = clamp((t - 6) / 12, 0, 1);
    const el = Math.sin(k * Math.PI) * 1.02 + 0.16;
    const az = lerp(0.25, Math.PI - 0.25, k);
    const sun = P.set(Math.cos(az) * Math.cos(el), Math.max(0.16, Math.sin(el)), 0.42 * Math.cos(el)).normalize();
    const p = city.player;
    // 影子貼圖對齊像素格，走動時邊緣才不會閃爍
    const at = this.sun.target.position.set(p.x, p.z, -p.y);
    if (this.sun.castShadow) {
      const texel = 150 / this.sun.shadow.mapSize.x;
      const right = S.set(sun.z, 0, -sun.x).normalize();
      const up = U.crossVectors(sun, right);
      const [a, b] = [at.dot(right), at.dot(up)];
      at.addScaledVector(right, Math.round(a / texel) * texel - a).addScaledVector(up, Math.round(b / texel) * texel - b);
    }
    this.sun.position.copy(at).addScaledVector(sun, 220);
    this.sun.color.set('#fff1d8').lerp(C.set('#ff9a52'), dusk).lerp(C.set('#7f9cd8'), 1 - day);
    this.sun.intensity = lerp(0.25, 3.1, day) * (1 - rain * 0.72) * (1 - cloud * 0.66);
    this.hemi.intensity = lerp(0.56, 1.7, day) * (1 - rain * 0.12) * (1 - cloud * 0.16);
    this.hemi.color.set('#cfe2f7').lerp(C.set('#e6ecf2'), cloud).lerp(C.set('#46587e'), 1 - day);
    this.hemi.groundColor.set('#7d7568').lerp(C.set('#59554f'), Math.max(cloud, rain * 0.6)).lerp(C.set('#3a3436'), 1 - day);
    const fog = this.scene.fog;
    fog.color.set('#bccfdc').lerp(C.set('#d6dfe6'), cloud).lerp(C.set('#a9b3ba'), rain).lerp(C.set('#e5a77c'), dusk * (1 - rain) * 0.8).lerp(C.set('#1b2436'), 1 - day);
    fog.near = rain ? 30 : 110;
    fog.far = (this.lite ? 210 : 330) * (1 - rain * 0.25);
    this.night = 1 - day;
    this.sky.update({ day, rain, cloud, dusk, sun, fog: fog.color, time: city.time });
    this.sky.mesh.position.copy(this.cam.position);
    this.ground.position.set(p.x, 0, -p.y);
    this.floor.position.set(p.x, -0.02, -p.y);
    this.floor.visible = Boolean(this.post);
    const glow = this.night;
    this.mats.sign.emissiveIntensity = lerp(0.06, 0.95, Math.max(glow, rain * 0.35));
    for (const c of this.chunks.values()) if (c.board) c.board.emissiveIntensity = this.mats.sign.emissiveIntensity;
    this.mats.lit.emissiveIntensity = glow * 0.42;
    for (const w of this.mats.walls) w.emissiveIntensity = glow * 1.05;
    const wet = 1 - rain * 0.4;
    this.mats.road.color.setScalar(wet);
    this.mats.deck.color.setScalar(wet);
    this.mats.pave.color.setScalar(1 - rain * 0.28);
    // 雨天柏油路面變得濕滑反光，夜晚調降環境反射避免死亮
    const envDay = lerp(0.28, 1.0, day);
    this.mats.road.roughness = lerp(0.92, 0.24, rain);
    this.mats.deck.roughness = lerp(0.92, 0.24, rain);
    this.mats.pave.roughness = lerp(0.92, 0.42, rain);
    this.mats.road.envMapIntensity = lerp(0.42, 0.62, rain) * envDay;
    this.mats.deck.envMapIntensity = lerp(0.42, 0.62, rain) * envDay;
    this.mats.pave.envMapIntensity = lerp(0.32, 0.95, rain) * envDay;
    this.mats.paint.envMapIntensity = lerp(1.32, 1.55, rain) * lerp(0.42, 1.0, day);
    this.mats.trim.envMapIntensity = lerp(1.15, 1.35, rain) * lerp(0.4, 1.0, day);
    for (const w of this.mats.walls) w.envMapIntensity = 0.88 * envDay;
    this.mats.pool.opacity = glow * 0.55;
    if (this.headLit !== glow > 0.3) {
      this.headLit = glow > 0.3;
      for (let i = 0; i < 160; i++) this.heads.setColorAt(i, C.set(this.headLit ? '#ffe9bd' : '#c3c9cc'));
      this.heads.instanceColor.needsUpdate = true;
    }
    this.gl.toneMappingExposure = lerp(1.15, 1, day) * (1 - cloud * day * 0.06);
    // 101 依距離混入霧色
    const d = Math.hypot(this.blocks.tower.x - p.x, this.blocks.tower.y - p.y);
    const haze = clamp(d / (rain ? 1600 : 6500), 0.08, rain ? 0.97 : 0.8);
    this.tower.material.color.setScalar(1 - haze);
    this.tower.material.emissive.copy(fog.color).multiplyScalar(haze);
    this.towerGlow.visible = glow > 0.35;
    this.rain.visible = rain > 0;
    if (rain) {
      this.rain.material.uniforms.t.value = city.time;
      this.rain.material.uniforms.eye.value.copy(this.cam.position);
      this.rain.material.uniforms.tone.value.set('#d5e2ea').multiplyScalar(lerp(0.45, 1, day));
    }
    this.beam.intensity = p.car ? glow * 60 : 0;
    this.mats.cabin.emissive.setRGB(0.26, 0.28, 0.32).multiplyScalar(glow); // 夜間儀表背光
  }

  camera(city, dt, look) {
    const p = city.player;
    const { cam } = this;
    const c = p.car;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const j = (k) => (Math.sin(city.time * (37 + k * 11)) * this.shake ** 2) * 0.1;
    this.lag = this.lag == null || Math.abs(this.lag - p.z) > 2 ? p.z : lerp(this.lag, p.z, Math.min(1, dt * 14));
    if (c) {
      const [f, l, h] = spec(c).seat;
      const lean = c.kind === 'scooter' ? c.lean : c.lean * 0.12;
      // 高速、打滑或爆胎時車身震動
      const sp = Math.abs(c.v);
      const rough = Math.min(1, sp / 20) * 0.004 + (c.kind === 'scooter' ? 0 : Math.max(0, sp - 25) * 0.00022 + c.skid * 0.004 + (c.flat ? Math.min(1, sp / 8) * 0.012 : 0));
      const buzz = (Math.sin(city.time * 41) + Math.sin(city.time * 67) * 0.6) * rough;
      cam.position.set(c.x + c.hx * f - c.hy * (l + lean * 0.5), this.lag + h + buzz + j(0) - Math.abs(lean) * 0.12, -(c.y + c.hy * f + c.hx * (l + lean * 0.5)));
      cam.rotation.set(p.pitch + c.pitch * 0.8 - (c.dive || 0) + j(1), p.h - Math.PI / 2 + j(2), lean * 0.75);
    } else {
      const bob = Math.min(1, p.v / 3);
      const a = p.bob * 2.05;
      // 被撞倒：視線貼近地面並歪向一邊，再慢慢爬起來
      this.fell = lerp(this.fell || 0, p.down > 0.35 ? 1 : 0, Math.min(1, dt * (p.down > 0.35 ? 9 : 5)));
      cam.position.set(p.x, this.lag + 1.66 - this.fell * 1.2 + Math.sin(a * 2) * 0.026 * bob + j(0), -p.y);
      cam.rotation.set(p.pitch + this.fell * 0.25 + j(1), p.h - Math.PI / 2 + Math.cos(a) * 0.003 * bob + j(2), Math.sin(a) * 0.004 * bob + this.fell * 0.75);
    }
    // 速度越快視野越寬，增加速度感
    const fov = (this.w < this.h ? 82 : 70) + (c && !look?.orbit ? clamp(Math.abs(c.v) - 6, 0, 45) * 0.36 : 0);
    if (Math.abs(cam.fov - fov) > 0.02) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 3);
      cam.updateProjectionMatrix();
    }
    cam.rotation.y += look?.glance || 0;
    if (look?.orbit != null) { // 選單背景：從二樓高度緩緩掃視街道
      const q = this.lookout(city); // 在路中央，不會貼到招牌
      const a = q.h - Math.PI / 2 + Math.sin(look.orbit * 0.09) * 0.55;
      cam.position.set(q.x, 5.2, -q.y);
      cam.rotation.set(0.02, a, 0);
    }
    this.cabin(c);
    cam.updateMatrixWorld();
  }

  /** 選單鏡頭的位置：離起點最近的平面道路中央，朝向與玩家相同 */
  lookout(city) {
    if (this.spot?.city === city) return this.spot;
    const { player: p } = city;
    let best = null;
    for (const s of city.graph.grid.query(p.x, p.y, 60)) {
      if (s.elev || s.tunnel || s.rank < 2) continue;
      const q = nearestOn(s.pts, s.cum, p.x, p.y);
      if (!best || q.d < best.d) best = q;
    }
    const along = best && best.hx * Math.cos(p.h) + best.hy * Math.sin(p.h) < 0 ? -1 : 1;
    this.spot = best ? { city, x: best.x, y: best.y, h: Math.atan2(best.hy * along, best.hx * along) } : { city, x: p.x, y: p.y, h: p.h };
    return this.spot;
  }

  /** 駕駛座跟著車身，不跟著頭轉 */
  cabin(c) {
    if (c !== this.cabinFor) {
      if (this.cab) {
        this.scene.remove(this.cab.group);
        if (this.glass) this.cab.group.remove(this.glass);
        this.cab.cluster?.dispose();
        this.cab.group.traverse((o) => o.geometry?.dispose());
        this.cab = null;
      }
      this.cabinFor = c;
      if (c) {
        this.cab = cockpit(c, this.mats);
        this.odd = false; // 後照鏡馬上畫第一張
        this.scene.add(this.cab.group);
        if (c.kind !== 'scooter') this.cab.group.add(this.glass ||= crackedGlass());
        this.crush = null;
      }
    }
    if (!this.cab) return;
    this.wear(c);
    const { group, spin, needle, kind, cluster, accent } = this.cab;
    group.position.copy(this.cam.position);
    const lean = kind === 'scooter' ? c.lean : c.lean * 0.12;
    group.rotation.set(c.pitch * 0.8 - (c.dive || 0), c.h - Math.PI / 2, lean * 0.75, 'YXZ');
    if (kind === 'scooter') {
      spin.rotation.y = c.steer * 0.8;
      needle.rotation.set(-Math.PI / 2 + 0.3, 0, 2 - Math.min(1.05, Math.abs(c.v) / spec(c).vmax) * 4);
      return;
    }
    steerHands(this.cab, c.steer * 4.6);
    cluster.draw(c, accent);
  }

  /** 從駕駛座看得到的損傷：引擎蓋拱起、擋風玻璃龜裂 */
  wear(c) {
    if (c.kind === 'scooter') return;
    this.glass.material.opacity = clamp((66 - c.hp) / 40, 0, 1) * 0.9;
    this.glass.visible = c.hp < 66;
    if (!this.cab.hood) return;
    const crush = clamp((c.dents || []).reduce((s, d) => s + (d.f > c.len * 0.3 ? d.d : 0), 0) * 2.2, 0, 1);
    if (crush === this.crush) return;
    this.crush = crush;
    this.cab.hood.geometry.dispose();
    this.cab.hood.geometry = hood(c.color, crush);
  }

  vehicles(city) {
    const night = this.night > 0.25 || city.rain > 0;
    const n = Object.fromEntries(KINDS.map((k) => [k, 0]));
    let riders = 0;
    this.bikers = [];
    let lamps = 0;
    let pools = 0;
    let unders = 0;
    const lamp = (v, f, l, z, sx, sy, sz, color) => {
      if (lamps >= 420) return;
      P.set(v.x + v.hx * f + v.hy * l, (v.z || 0) + z, -(v.y + v.hy * f - v.hx * l));
      this.lights.setMatrixAt(lamps, M.compose(P, Q, S.set(sx, sy, sz)));
      this.lights.setColorAt(lamps++, C.setRGB(...color));
    };
    const pool = (x, y, z, r, color) => {
      if (pools >= 420) return;
      this.pools.setMatrixAt(pools, M.compose(P.set(x, z, -y), Q.identity(), S.set(r, 1, r)));
      this.pools.setColorAt(pools++, C.setRGB(...color));
    };
    const flash = city.time % 0.8 < 0.4;
    const nh = Object.fromEntries(Object.keys(this.carsHi).map((k) => [k, 0]));
    const me = city.player;
    for (const v of [...city.traffic.list, ...city.police.cars, ...city.sliding]) {
      const kind = shapeOf(v);
      const fine = this.carsHi[kind];
      const near = fine && nh[kind] < fine.paint.instanceMatrix.count && Math.abs(v.x - me.x) + Math.abs(v.y - me.y) < HI_R;
      const set = near ? fine : this.cars[kind];
      const i = near ? nh[kind]++ : n[kind]++;
      if (i >= set.paint.instanceMatrix.count) continue;
      const bike = v.kind === 'scooter';
      const roll = bike ? clamp((v.lastH == null ? 0 : Math.sin(v.h - v.lastH)) * -9, -0.35, 0.35) : 0;
      v.lastH = v.h;
      v.roll = lerp(v.roll || 0, bike ? roll : clamp((v.lean || 0) * 0.07, -0.06, 0.06), 0.12); // 汽車過彎車身側傾
      Q.setFromEuler(E.set(v.tip || v.roll, v.h, (v.pitch || 0) - (v.dive || 0), 'YZX'));
      M.compose(P.set(v.x, (v.z || 0) + (v.tip ? lift(v) : 0), -v.y), Q, sized(v, kind));
      set.paint.setMatrixAt(i, M);
      set.trim.setMatrixAt(i, M);
      set.paint.setColorAt(i, C.setRGB(...rgb(v.color)));
      setDents(set, i, v);
      if (!v.tip && unders < 140) this.under.setMatrixAt(unders++, footprint(v));
      if (v.slide && v.kind !== 'police') continue; // 失控的車：騎士已摔落，燈也不畫
      if (bike && this.crowd.parts && this.bikers.length < (this.lite ? 8 : 20) && Math.abs(v.x - me.x) + Math.abs(v.y - me.y) < HI_R) this.bikers.push(v);
      else if (bike) {
        this.riders.paint.setMatrixAt(riders, M);
        this.riders.trim.setMatrixAt(riders, M);
        this.riders.paint.setColorAt(riders++, C.setRGB(...rgb(v.helmet)));
      }
      const back = -v.len / 2 - 0.02;
      const nose = bike ? 0.6 : v.len / 2 + 0.01; // 機車的燈在車頭上，不是前輪前緣
      const wide = bike ? 0 : v.wid / 2 - 0.3;
      const shape = BODIES[kind];
      const tz = bike ? 0.72 : v.kind === 'bus' ? 1.2 : v.kind === 'truck' ? 0.86 : shape ? shape.tl + 0.08 : 0.78;
      const sides = bike ? [0] : [1, -1];
      if (v.brake || night) for (const s of sides) lamp(v, back, s * wide, tz, 0.08, 0.14, bike ? 0.18 : 0.3, v.brake ? [3, 0.12, 0.08] : [0.8, 0.03, 0.02]);
      if (night) {
        for (const s of sides) lamp(v, nose, s * wide, bike ? 1.06 : shape ? shape.lamp + 0.07 : 0.66, 0.06, 0.12, bike ? 0.16 : 0.32, [3, 2.8, 2.2]);
        pool(v.x + v.hx * (v.len / 2 + 5), v.y + v.hy * (v.len / 2 + 5), (v.z || 0) + 0.06, bike ? 3 : 4.6, [0.75 * this.night, 0.68 * this.night, 0.5 * this.night]);
        Q.setFromEuler(E.set(0, v.h, 0));
      }
      if (v.blink && flash) {
        for (const s of v.blink === 2 ? [1, -1] : [v.blink]) {
          const l = s * (v.wid / 2 - (bike ? 0.12 : 0.1));
          lamp(v, back, l, tz + 0.02, 0.1, 0.13, 0.12, [3, 1.1, 0.05]);
          lamp(v, nose, l, bike ? 0.86 : tz, 0.1, 0.13, 0.12, [3, 1.1, 0.05]);
        }
      }
      if (v.siren) {
        const red = city.time % 0.36 < 0.18;
        lamp(v, -0.35, 0.3, 1.58, 0.28, 0.14, 0.46, red ? [5, 0.1, 0.1] : [0.3, 0, 0]);
        lamp(v, -0.35, -0.3, 1.58, 0.28, 0.14, 0.46, red ? [0, 0, 0.3] : [0.2, 0.4, 6]);
        pool(v.x, v.y, (v.z || 0) + 0.07, 9, red ? [0.7, 0.05, 0.05] : [0.05, 0.12, 0.9]);
      }
    }
    for (const k of KINDS) for (const part of ['paint', 'trim']) flush(this.cars[k][part], Math.min(n[k], this.cars[k][part].instanceMatrix.count));
    for (const k of Object.keys(nh)) for (const part of ['paint', 'trim']) flush(this.carsHi[k][part], nh[k]);
    flush(this.riders.paint, riders);
    flush(this.riders.trim, riders);
    if (this.night > 0.05) for (const q of this.lampList || []) pool(q.x + q.dx * 2, q.y + q.dy * 2, (q.z || 0.66) - 0.5, q.z ? 5 : 7.5, [1, 0.8, 0.5]);
    flush(this.lights, lamps);
    flush(this.under, unders);
    flush(this.pools, pools);
    this.parked(city);
  }

  parked(city) {
    const p = city.player;
    if (this.stillRev === city.stillRev && this.stillAt && Math.hypot(p.x - this.stillAt[0], p.y - this.stillAt[1]) < 18) return;
    this.stillRev = city.stillRev;
    this.stillAt = [p.x, p.y];
    let unders = 0;
    const n = {};
    const nh = {};
    for (const k of Object.keys(this.still)) n[k] = 0;
    for (const k of Object.keys(this.stillHi)) nh[k] = 0;
    for (const v of city.still) {
      const d = Math.hypot(v.x - p.x, v.y - p.y);
      const kind = shapeOf(v);
      const fine = this.stillHi[kind];
      const near = fine && d < STILL_HI_R && nh[kind] < fine.paint.instanceMatrix.count;
      const set = near ? fine : this.still[kind];
      if (d > STILL_R || (!near && n[kind] >= set.paint.instanceMatrix.count)) continue;
      const i = near ? nh[kind]++ : n[kind]++;
      const bike = v.kind === 'scooter';
      Q.setFromEuler(E.set(v.tip || (bike ? 0.16 : 0), v.h, 0, 'YZX')); // 側柱停車；被撞翻的倒在地上
      M.compose(P.set(v.x, (v.z || 0) + (v.tip ? lift(v) : 0), -v.y), Q, sized(v, kind));
      set.paint.setMatrixAt(i, M);
      set.trim.setMatrixAt(i, M);
      set.paint.setColorAt(i, C.setRGB(...rgb(v.color)));
      setDents(set, i, v);
      if (!v.tip && d < 90 && unders < 260) this.underStill.setMatrixAt(unders++, footprint(v));
    }
    flush(this.underStill, unders);
    for (const k of Object.keys(this.still)) for (const part of ['paint', 'trim']) flush(this.still[k][part], n[k]);
    for (const k of Object.keys(this.stillHi)) for (const part of ['paint', 'trim']) flush(this.stillHi[k][part], nh[k]);
  }

  signals(city, dt) {
    this.sigT -= dt;
    if (this.sigT > 0 || !this.sigs) return;
    this.sigT = 0.15;
    const on = { r: [3.2, 0.12, 0.08], y: [3, 1.5, 0.05], g: [0.1, 2.6, 1.1] };
    this.sigs.forEach((a, i) => {
      const { color } = city.signals.state(a);
      // 台灣號誌由左到右是紅、黃、綠
      ['r', 'y', 'g'].forEach((k, j) => this.bulbs.setColorAt(i * 3 + j, C.setRGB(...(k === color ? on[k] : [0.04, 0.04, 0.04]))));
    });
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
  }

  guides(city) {
    const { jobs, player: p } = city;
    for (const b of Object.values(this.beams)) b.visible = false;
    const show = (b, q) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      b.visible = true;
      b.position.set(q.x, 0, -q.y);
      const { icon } = b.userData;
      icon.scale.setScalar(clamp(d * 0.055, 1.1, 60));
      icon.position.y = 4.2 + d * 0.035 + Math.sin(city.time * 2.4) * 0.15;
      icon.material.opacity = d < 4 ? 0.2 : 1;
    };
    if (jobs.job) show(this.beams.goal, jobs.job.to);
    else {
      for (const o of jobs.offers) if (Math.hypot(o.x - p.x, o.y - p.y) < 420) show(this.beams[o.type], o);
      if (jobs.gpsTo) show(this.beams.goal, jobs.gpsTo);
    }
    let n = 0;
    if (jobs.gps) {
      const at = nearestOn(jobs.gps.pts, jobs.gps.cum, p.x, p.y).s;
      const gap = 5.5;
      const run = (city.time * 5) % gap;
      for (const q of routeDots(jobs.gps, Math.ceil((at + 4) / gap) * gap + run, 20, gap, this.roads)) {
        Q.setFromEuler(E.set(0, Math.atan2(q.hy, q.hx), 0));
        this.arrows.setMatrixAt(n++, M.compose(P.set(q.x, q.z + 0.05, -q.y), Q, ONE));
      }
    }
    flush(this.arrows, n);
  }

  /** 世界座標 → 畫面像素；在鏡頭後方時回傳 null */
  project(x, y, z) {
    P.set(x, z, -y).project(this.cam);
    return P.z > 1 ? null : { x: ((P.x + 1) / 2) * this.w, y: ((1 - P.y) / 2) * this.h };
  }

  destroy() {
    this.dead = true;
    for (const o of this.trash) o.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        if (!m) continue;
        for (const k of ['map', 'emissiveMap', 'alphaMap']) m[k]?.dispose();
        m.dispose();
      }
    });
    this.rear?.dispose();
    this.post?.dispose();
    this.noise.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}

function flush(mesh, n) {
  mesh.count = n;
  mesh.visible = n > 0;
  if (!n) return;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}
