import * as THREE from '../../../vendor/three.module.min.js';
import { MOODS, sunVector } from './moods.js';
import { setAir } from './air.js';
import { makeSky, skyEnvironment } from './sky.js';
import { Ground } from './ground.js';
import { buildTiles, farGeometry, makeSea, makeCloudSea } from './terrain.js';
import { SHOULDER } from '../tracks/spline.js';
import { roadMaterial, groundMaterial, concreteMaterial } from './surfaces.js';
import { roadGeometry, vergeGeometry, endCaps, deckGeometry, addMeshes, lineCodes } from './road.js';
import { buildPaint } from './paint.js';
import { planRails } from './rails.js';
import { dress } from './dress.js';
import { planStands } from './venue.js';

const pause = () => new Promise((r) => setTimeout(r, 0));

/** 一條賽道的完整場景。build() 分段執行，載入畫面才不會凍住。 */
export class World {
  constructor(gl, track, { lite = false, wet = false, detail = lite ? 0.55 : 0.72 } = {}) {
    this.gl = gl;
    this.track = track;
    this.lite = lite;
    this.detail = detail; // 近景植物的距離倍率
    this.wet = wet;
    this.mood = MOODS[track.meta.mood];
    this.scene = new THREE.Scene();
    this.sun = new THREE.Vector3(...sunVector(this.mood.sun)).normalize();
    this.live = []; // 每格要更新的東西
    this.trash = [];
    /** @type {(state: any) => void} 起跑燈號 */
    this.signal = () => {};
    setAir(this.mood, this.sun);
  }

  /** @param {(done: number) => void} [step] 回報進度 0～1 */
  async build(step = () => {}) {
    const { scene, mood, sun, track, lite, wet } = this;
    this.sky = makeSky(mood, sun);
    this.sky.bake(this.gl);
    this.trash.push(this.sky);
    scene.add(this.sky.mesh);
    this.env = skyEnvironment(this.gl, mood, this.sky);
    scene.environment = this.env.texture;
    scene.environmentIntensity = mood.night > 0.5 ? 0.42 : 0.62;
    this.hemi = new THREE.HemisphereLight(mood.hemi[0], mood.hemi[1], mood.hemi[2]);
    scene.add(this.hemi);
    this.lamp = new THREE.DirectionalLight(mood.sunColor, mood.sunPower);
    // 太陽貼近地平線時，影子的方向稍微抬高，畫面才不會全黑
    this.lampDir = sun.clone();
    this.lampDir.y = Math.max(this.lampDir.y, 0.24);
    this.lampDir.normalize();
    this.lamp.castShadow = true;
    const map = lite ? 1024 : 2048;
    this.lamp.shadow.mapSize.set(map, map);
    this.reach = lite ? 34 : 58;
    Object.assign(this.lamp.shadow.camera, { left: -this.reach, right: this.reach, top: this.reach, bottom: -this.reach, near: 1, far: 420 });
    this.lamp.shadow.bias = -0.0005;
    this.lamp.shadow.normalBias = 0.05;
    this.lamp.shadow.radius = 2.5;
    scene.add(this.lamp, this.lamp.target);

    await pause();
    step(0.1);
    this.ground = new Ground(track);
    planStands(this);
    const city = this.ground.flat;
    this.lampGap = city ? track.length / Math.round(track.length / 34) : 0;
    /** 兩側每個取樣點用哪一種護欄 */
    this.plan = planRails(track, (s, side) => this.slope(s, side));
    const ditch = (j) => (this.plan[1][j] === 'hill' ? 1 : 0) + (this.plan[-1][j] === 'hill' ? 2 : 0);
    this.roadMat = roadMaterial({ mood, wet, lampGap: this.lampGap });
    addMeshes(scene, roadGeometry(track, lineCodes(track), ditch), this.roadMat);
    buildPaint(this);
    await pause();
    step(0.2);

    const groundMat = this.groundMat = groundMaterial(mood);
    this.concrete = concreteMaterial(mood);
    for (const q of track.sections) if (q.type === 'bridge') addMeshes(scene, deckGeometry(track, q.from, q.to), this.concrete, { cast: true });
    if (!city) {
      const tunnel = (i) => !!track.sectionAt(i * track.step, 'tunnel');
      addMeshes(scene, vergeGeometry(track, this.ground, { skip: tunnel }), groundMat);
      addMeshes(scene, endCaps(track, this.ground), groundMat);
      await pause();
      step(0.32);
      await buildTiles(this.ground, (g) => {
        addMeshes(scene, [g], groundMat)[0].renderOrder = 4; // 地面在車子與護欄之後畫，減少重複上色
      }, pause, lite);
      step(0.55);
    }
    const far = addMeshes(scene, [farGeometry(this.ground)], groundMat, { receive: false })[0];
    far.frustumCulled = false;
    far.renderOrder = 5;
    if (track.id === 'coast' || track.id === 'beiyi') {
      const sea = makeSea(mood, sun, this.ground);
      scene.add(sea.mesh);
      this.live.push((t) => { sea.time.value = t; });
    }
    if (track.id === 'wuling') {
      const sea = makeCloudSea(mood, sun, 2560);
      scene.add(sea.mesh);
      this.live.push((t) => { sea.time.value = t; });
    }
    await pause();
    step(0.62);
    this.scatter = [];
    await dress(this, { pause, step });
    step(0.97);
    return this;
  }

  /** 顯示卡重新啟動後，天空與環境反光要重畫，否則整個場景會變暗 */
  relight() {
    this.sky.bake(this.gl);
    this.env = skyEnvironment(this.gl, this.mood, this.sky);
    this.scene.environment = this.env.texture;
  }

  /** 路旁 14 公尺處的自然地面比路面高多少：正值是山，負值是谷或海 */
  slope(s, side) {
    const { track, ground } = this;
    const c = track.at(s, {});
    const d = side * (c.half + SHOULDER + 14);
    return ground.natural(c.x - c.tz * d, c.z + c.tx * d) - c.y;
  }

  /** focus 是玩家位置與車頭方向 */
  update(time, camera, focus) {
    const { lamp, lampDir, reach } = this;
    // 陰影範圍跟著玩家，並對齊貼圖格子，影子邊緣才不會閃
    const cx = focus.x + Math.sin(focus.heading) * reach * 0.62;
    const cz = focus.z - Math.cos(focus.heading) * reach * 0.62;
    const texel = (reach * 2) / lamp.shadow.mapSize.x;
    const snap = (v) => Math.round(v / (texel * 8)) * texel * 8;
    lamp.target.position.set(snap(cx), snap(focus.y), snap(cz));
    lamp.position.copy(lampDir).multiplyScalar(200).add(lamp.target.position);
    lamp.target.updateMatrixWorld();
    this.sky.mesh.position.copy(camera.position);
    for (const f of this.live) f(time, camera, focus);
    for (const s of this.scatter) s.update(camera);
  }

  own(...things) {
    this.trash.push(...things);
    return things[0];
  }

  dispose() {
    const seen = new Set();
    this.scene.traverse((/** @type {any} */ o) => {
      if (o.geometry) seen.add(o.geometry);
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => seen.add(m));
      if (o.isInstancedMesh) seen.add(o);
    });
    for (const t of [...seen, ...this.trash]) t.dispose?.();
    this.lamp.shadow.map?.dispose();
    this.lamp.dispose();
    this.env.dispose();
    this.scene.clear();
  }
}
