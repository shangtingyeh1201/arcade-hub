import * as THREE from '../../../vendor/three.module.min.js';
import { carOf } from './specs.js';
import { buildBody } from './body.js';
import { rimGeometry, tyreGeometry, caliper } from './wheels.js';
import { pipeGeometry, pipeSpots } from './exhaust.js';
import { merge } from '../world/sweep.js';

/**
 * 把一組改裝設定組成看得到的車。車庫與比賽都用這個類別，外觀因此一定相同。
 * 幾何依「車款＋細緻度」快取，換塗裝或輪胎不必重做車身。
 */
const shells = new Map();
const parts = new Map();
const cached = (map, key, make) => {
  if (!map.has(key)) map.set(key, make());
  return map.get(key);
};

export const wheelWidth = (car, front) => (car.id === 'hyper' || car.id === 'proto' ? (front ? 0.27 : 0.33) : front ? 0.255 : 0.285);
const CALIPERS = { gt: '#d3121b', hyper: '#ffb300', jdm: '#e6e8ea', proto: '#2f7bff' };

/** 只留下要合併的欄位；沒有顏色的補上單一顏色 */
function plain(geo, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position);
  g.setAttribute('normal', geo.attributes.normal);
  if (geo.index) g.setIndex(geo.index);
  if (color) {
    const own = geo.attributes.color;
    const c = new THREE.Color(color);
    const a = own ? own.array : new Float32Array(geo.attributes.position.count * 3);
    if (!own) for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  return g;
}

/** 影子用的簡化車殼：整台合成一塊 */
const shadowShell = (car) => cached(parts, `shade-${car.id}`, () => {
  const { geo } = shell(car, 0);
  return merge(['paint', 'glass', 'trim'].map((k) => plain(geo[k])));
});

/** 對手的輪胎與輪框合成一塊，五台車可以少畫幾十次 */
const wholeWheel = (rim, tyre, key) => cached(parts, key, () => merge([plain(rim, '#ffffff'), plain(tyre, '#1a1b1d')]));

function shell(car, detail, compact = false) {
  return cached(shells, `${car.id}-${detail}-${compact}`, () => {
    const { out, shape, wheels } = buildBody(car, detail);
    if (compact) {
      // 碳纖件併進深色件
      const { carbon, trim } = out;
      trim.p = trim.p.concat(carbon.p);
      trim.n = trim.n.concat(carbon.n);
      trim.c = trim.c.concat(carbon.c.map((v) => v * 0.028));
      trim.t = trim.t.concat(carbon.t);
      delete out.carbon;
    }
    if (detail > 0) {
      for (const w of wheels) for (const s of [1, -1]) caliper(out.trim, s * (car.track / 2 - 0.01), car.wheel, w.f, car.wheel, s, CALIPERS[car.id]);
    }
    const geo = {};
    for (const [k, b] of Object.entries(out)) if (!b.empty) geo[k] = b.build({ colors: k === 'trim', uv: k === 'paint' || k === 'carbon' });
    return { geo, shape, wheels };
  });
}

export class CarView {
  /** compact 給對手用：零件合併成較少的塊數，外觀差異在比賽距離看不出來 */
  constructor(materials, setup, detail = 2, compact = false) {
    this.mats = materials;
    this.compact = compact;
    this.detail = detail;
    this.group = new THREE.Group();
    this.body = new THREE.Group(); // 會隨加減速與過彎傾斜
    this.group.add(this.body);
    this.tail = materials.tail();
    this.wheels = [];
    this.set(setup);
  }

  /** 換成另一組配備；只重建有變的部分 */
  set(setup) {
    const old = this.setup;
    this.setup = setup;
    const car = carOf(setup.car);
    const { mats, detail } = this;
    const small = detail < 2;
    if (!old || old.car !== setup.car) {
      this.body.clear();
      this.car = car;
      const { geo, shape, wheels } = shell(car, detail, this.compact);
      this.shape = shape;
      this.spots = wheels;
      const add = (key, mat, cast = true) => {
        if (!geo[key]) return null;
        const m = new THREE.Mesh(geo[key], mat);
        m.castShadow = cast;
        m.receiveShadow = detail > 1 && key !== 'head' && key !== 'tail';
        this.body.add(m);
        return m;
      };
      this.paint = add('paint', mats.paint(setup, small));
      add('glass', mats.glass, false);
      add('trim', mats.trim);
      add('carbon', detail ? mats.carbon : mats.trim, false);
      add('head', mats.head, false);
      add('tail', this.tail, false);
      this.pipes = null;
    }
    this.paint.material = mats.paint(setup, small);
    if (this.compact && !detail) this.jets = pipeSpots(car, this.shape, setup.nitro); // 遠處看不到排氣管
    else if (!this.pipes || old?.nitro !== setup.nitro || old?.car !== setup.car) {
      const g = cached(parts, `pipe-${car.id}-${setup.nitro}-${detail}`, () => pipeGeometry(car, this.shape, setup.nitro, detail));
      if (!this.pipes) {
        this.pipes = new THREE.Mesh(g, mats.pipe);
        this.body.add(this.pipes);
      } else this.pipes.geometry = g;
      this.jets = pipeSpots(car, this.shape, setup.nitro);
    }
    if (!old || old.car !== setup.car || old.rim !== setup.rim || old.tyre !== setup.tyre) this.fitWheels(setup, car);
  }

  fitWheels(setup, car) {
    const { mats, detail } = this;
    for (const w of this.wheels) this.group.remove(w.pivot);
    this.wheels = [];
    const still = []; // 遠處的車輪不必轉動，四顆合成一塊
    /** @returns {[number, number, number]} */
    const place = (spot, side) => [side * (car.track / 2 + (spot.front ? 0 : 0.012) + (this.shape.flare ? 0.03 : 0)), car.wheel, -spot.f];
    for (const spot of this.spots) {
      const width = wheelWidth(car, spot.front);
      const rim = cached(parts, `rim-${setup.rim}-${car.wheel}-${width}-${detail}`, () => rimGeometry(setup.rim, car.wheel, width, detail));
      const tyre = cached(parts, `tyre-${car.wheel}-${width}-${detail}`, () => tyreGeometry(car.wheel, width, detail));
      for (const side of [1, -1]) {
        const whole = this.compact && wholeWheel(rim, tyre, `wheel-${setup.rim}-${car.wheel}-${width}-${detail}`);
        if (whole && !detail) {
          const m = new THREE.Matrix4().makeRotationY(side < 0 ? Math.PI : 0).setPosition(...place(spot, side));
          still.push(whole.clone().applyMatrix4(m));
          continue;
        }
        const pivot = new THREE.Group(); // 轉向
        const spin = new THREE.Group(); // 滾動
        const face = new THREE.Group();
        if (side < 0) face.rotation.y = Math.PI;
        if (whole) face.add(new THREE.Mesh(whole, mats.rim(setup.rim)));
        else {
          const r = new THREE.Mesh(rim, mats.rim(setup.rim));
          const t = new THREE.Mesh(tyre, mats.tyre(setup.tyre));
          t.castShadow = true;
          r.castShadow = detail > 1;
          face.add(r, t);
        }
        spin.add(face);
        pivot.add(spin);
        pivot.position.set(...place(spot, side));
        this.group.add(pivot);
        this.wheels.push({ pivot, spin, front: spot.front, side });
      }
    }
    if (still.length) {
      this.fixed?.geometry.dispose();
      this.fixed?.removeFromParent();
      this.fixed = new THREE.Mesh(merge(still), mats.rim(setup.rim));
      this.group.add(this.fixed);
    }
  }

  /** steer 向右為正（弧度）、roll 是輪子累計轉角 */
  animate({ steer = 0, wheel = 0, pitch = 0, lean = 0, brake = false, night = 0, lift = 0 }) {
    for (const w of this.wheels) {
      if (w.front) w.pivot.rotation.y = -steer;
      w.spin.rotation.x = -wheel;
    }
    this.body.rotation.x = pitch;
    this.body.rotation.z = lean;
    this.body.position.y = lift;
    const b = brake ? 4.6 : 0.9 + night * 0.9;
    this.tail.color.setRGB(b, b * 0.03, b * 0.035);
  }

  /** 比賽中改用簡化車殼投影：影子看起來一樣，但省下大量計算 */
  proxyShadow() {
    this.group.traverse((/** @type {any} */ o) => { if (o.isMesh) o.castShadow = false; });
    const mat = this.mats.get('proxy', () => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    const m = new THREE.Mesh(shadowShell(this.car), mat);
    m.scale.setScalar(0.985);
    m.castShadow = true;
    m.renderOrder = -5;
    this.body.add(m);
  }

  setShadow(on) {
    this.group.traverse((/** @type {any} */ o) => {
      if (o.isMesh && o.userData.cast === undefined) o.userData.cast = o.castShadow;
      if (o.isMesh) o.castShadow = on && o.userData.cast;
    });
  }

  dispose() {
    this.tail.dispose();
    this.fixed?.geometry.dispose();
    this.group.removeFromParent();
  }
}

export function disposeCarParts() {
  for (const { geo } of shells.values()) for (const g of Object.values(geo)) g.dispose();
  for (const g of parts.values()) g.dispose();
  shells.clear();
  parts.clear();
}

/** 最精細的車身幾何（依材質分開）；座艙用它剪出引擎蓋 */
export const shellParts = (car) => shell(car, 2).geo;
