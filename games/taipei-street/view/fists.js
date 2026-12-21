import * as THREE from '../../../vendor/three.module.min.js';
import { Mesher } from './mesher.js';
import { armShape } from './people.js';
import { ITEMS } from '../sim/fight.js';

const { sin, min, max, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const NEAR = 0.7; // 整組往鏡頭縮近，看起來一樣大，但不會插進對方身體裡
const SKIN = '#e0b08a';
const SLEEVE = '#31415e';

/** 可以丟的小東西，全部以程式建模，原點在物品中心 */
const SHAPES = {
  cup(m) {
    m.add(new THREE.CylinderGeometry(0.045, 0.034, 0.15, 14), '#d99a5b');
    m.add(new THREE.CylinderGeometry(0.047, 0.047, 0.012, 14), '#f7f5ee', new THREE.Matrix4().makeTranslation(0, 0.08, 0));
    m.add(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6), '#e2185d', new THREE.Matrix4().makeRotationZ(0.15).setPosition(0.01, 0.13, 0));
  },
  slipper(m) {
    m.add(new THREE.CylinderGeometry(0.055, 0.05, 0.024, 16).scale(2.4, 1, 1), '#f4f6f8');
    m.add(new THREE.TorusGeometry(0.05, 0.012, 6, 14, PI), '#1f63c8', new THREE.Matrix4().makeRotationY(PI / 2).setPosition(0.045, 0.006, 0));
  },
  bottle(m) {
    m.add(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 12), '#a9d8ea');
    m.add(new THREE.CylinderGeometry(0.0345, 0.0345, 0.05, 12), '#2a7bd1');
    m.add(new THREE.CylinderGeometry(0.014, 0.033, 0.045, 12), '#a9d8ea', new THREE.Matrix4().makeTranslation(0, 0.1, 0));
    m.add(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 10), '#ffffff', new THREE.Matrix4().makeTranslation(0, 0.13, 0));
  },
  bento(m) {
    m.box(0, 0, 0, 0.2, 0.05, 0.14, '#e8d3a8');
    m.box(0, 0.027, 0, 0.206, 0.012, 0.146, '#c9512f');
    m.box(0, 0.001, 0, 0.21, 0.066, 0.012, '#d8322a');
  },
  helmet(m) {
    m.add(new THREE.SphereGeometry(0.14, 18, 10, 0, PI * 2, 0, PI * 0.56).scale(1.1, 1, 0.95), '#f0f0ec');
    m.box(0.13, 0.015, 0, 0.09, 0.012, 0.2, '#22262e');
    m.add(new THREE.TorusGeometry(0.133, 0.01, 6, 20).scale(1.1, 0.95, 1), '#c4392e', new THREE.Matrix4().makeRotationX(PI / 2).setPosition(0, 0.01, 0));
  }
};

/** 第一人稱的雙手、手上的東西，以及丟出去的物品 */
export class Fists {
  constructor(scene, mats, crowd) {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.group.scale.setScalar(NEAR);
    this.arms = [];
    crowd.ready.then(() => { // 手臂取自同一套人體模型
      if (!crowd.parts) return;
      this.arms = armShape(crowd.parts, SKIN, SLEEVE).map((g) => {
        const mesh = new THREE.Mesh(g, mats.plain);
        mesh.frustumCulled = false;
        this.group.add(mesh);
        return mesh;
      });
    });
    this.held = {};
    this.flying = {};
    for (const { id } of ITEMS) {
      const m = new Mesher();
      SHAPES[id](m);
      const geo = m.build();
      const one = new THREE.Mesh(geo, mats.plain);
      one.visible = false;
      one.frustumCulled = false;
      this.group.add(one);
      this.held[id] = one;
      const many = new THREE.InstancedMesh(geo, mats.plain, 40);
      many.frustumCulled = false;
      many.castShadow = true;
      many.count = 0;
      scene.add(many);
      this.flying[id] = many;
    }
    scene.add(this.group);
    this.up = 0;
  }

  update(city, cam, dt) {
    const p = city.player;
    const show = !p.car && !(p.down > 0) && (p.guard > 0 || p.fist || p.toss);
    this.up += ((show ? 1 : 0) - this.up) * min(1, dt * 12);
    this.group.visible = this.up > 0.02 && !p.car;
    if (this.group.visible) {
      this.group.position.copy(cam.position);
      this.group.quaternion.copy(cam.quaternion);
      const narrow = cam.aspect < 1 ? 0.62 : 1; // 直向畫面較窄，雙手往中間靠
      const sway = sin(p.bob * 3.2) * 0.008 * min(1, p.v);
      const idle = sin(city.time * 2.1) * 0.006;
      this.arms.forEach((arm, side) => {
        const s = side ? -1 : 1;
        let [x, y, z] = [s * 0.17 * narrow, -0.19 + idle + s * sway, -0.42 - (side ? 0.05 : 0)];
        let [rx, ry, rz] = [0.85, s * 0.35, s * 0.25];
        const f = p.fist;
        if (f?.side === side) {
          const k = f.t < 0.1 ? ease(f.t / 0.1) : ease(max(0, 1 - (f.t - 0.1) / 0.22));
          x = lerp(x, s * 0.03, k);
          y = lerp(y, -0.1, k);
          z = lerp(z, -0.76, k);
          rx = lerp(rx, 0.42, k);
          ry = lerp(ry, s * 0.42, k);
          rz = lerp(rz, s * 0.95, k);
        }
        if (p.toss && !side) { // 往後拉再往前甩
          const { t } = p.toss;
          const back = t < 0.1 ? ease(t / 0.1) : max(0, 1 - (t - 0.1) / 0.07);
          const out = t < 0.1 ? 0 : t < 0.2 ? ease((t - 0.1) / 0.1) : ease(max(0, 1 - (t - 0.2) / 0.25));
          x = lerp(lerp(x, 0.3 * narrow, back), 0.12, out);
          y = lerp(lerp(y, 0.04, back), -0.06, out);
          z = lerp(lerp(z, -0.32, back), -0.74, out);
          rx = 0.85 + back * 0.5 - out * 0.8;
        }
        arm.position.set(x, y - (1 - this.up) * 0.5, z);
        arm.rotation.set(rx, ry, rz, 'YXZ');
      });
    }
    for (const [id, m] of Object.entries(this.held)) {
      m.visible = Boolean(p.toss && !p.toss.gone && p.toss.item.id === id);
      if (m.visible && this.arms[0]) m.position.copy(this.arms[0].position).add(P.set(0, 0.09, -0.03));
    }
    const n = {};
    for (const o of city.brawl.items) {
      const i = (n[o.id] = (n[o.id] ?? -1) + 1);
      this.flying[o.id].setMatrixAt(i, M.compose(P.set(o.x, o.z, -o.y), Q.setFromEuler(E.set(o.a[0], o.a[1], o.a[2], 'YXZ')), ONE));
    }
    for (const [id, m] of Object.entries(this.flying)) {
      m.count = (n[id] ?? -1) + 1;
      if (m.count) m.instanceMatrix.needsUpdate = true;
    }
  }
}
