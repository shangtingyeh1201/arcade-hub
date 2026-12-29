import * as THREE from '../../../vendor/three.module.min.js';

/**
 * 大量重複物件（樹、草、柱子、樓房）。全部位置先存好，每隔幾公尺只挑出鏡頭看得到的，
 * 近的用精細模型、遠的用簡化模型，所以上萬棵樹也只需要兩次繪製。
 */
const CELL = 60;
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const E = new THREE.Euler();
const DIR = new THREE.Vector3();

export class Scatter {
  /**
   * items：{x, y, z, ry, s 或 [sx, sy, sz], tint 顏色陣列, rx, rz}
   * near / far：{geometry, material, range, cast}
   */
  constructor(scene, items, { near, far = null, data = null, dataSize = 0 }) {
    this.count = items.length;
    this.mats = new Float32Array(items.length * 16);
    this.tints = items.some((i) => i.tint) ? new Float32Array(items.length * 3).fill(1) : null;
    this.data = data;
    this.dataSize = dataSize;
    const cells = new Map();
    items.forEach((it, i) => {
      E.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ');
      Q.setFromEuler(E);
      const s = it.s ?? 1;
      if (Array.isArray(s)) S.fromArray(s);
      else S.setScalar(s);
      M.compose(P.set(it.x, it.y, it.z), Q, S).toArray(this.mats, i * 16);
      if (it.tint) this.tints.set(it.tint, i * 3);
      const key = `${Math.floor(it.x / CELL)},${Math.floor(it.z / CELL)}`;
      if (!cells.has(key)) cells.set(key, { x: (Math.floor(it.x / CELL) + 0.5) * CELL, z: (Math.floor(it.z / CELL) + 0.5) * CELL, list: [] });
      cells.get(key).list.push(i);
    });
    this.cells = [...cells.values()];
    this.lods = [near, far].filter(Boolean).map((l, k) => {
      const mesh = new THREE.InstancedMesh(l.geometry, l.material, Math.max(1, items.length));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (this.tints) {
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(items.length * 3), 3);
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      if (data) mesh.geometry.setAttribute('data', new THREE.InstancedBufferAttribute(new Float32Array(items.length * dataSize), dataSize).setUsage(THREE.DynamicDrawUsage));
      mesh.castShadow = !!l.cast;
      mesh.receiveShadow = l.receive !== false;
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      return { mesh, n: 0, from: k === 0 ? 0 : near.range, to: l.range };
    });
    this.last = { x: Infinity, z: 0, a: 0 };
    this.force = true;
  }

  /** 慢的電腦：縮短顯示距離並停止投影；看得很遠的樓房與地標不動 */
  thin() {
    if (this.sparse || this.lods[this.lods.length - 1].to > 1000) return;
    this.sparse = true;
    for (const l of this.lods) {
      l.from *= 0.62;
      l.to *= 0.62;
      l.mesh.castShadow = false;
    }
    this.force = true;
  }

  update(camera) {
    const { last, cells, lods } = this;
    const cx = camera.position.x;
    const cz = camera.position.z;
    camera.getWorldDirection(DIR);
    const l = Math.hypot(DIR.x, DIR.z) || 1;
    const fx = DIR.x / l;
    const fz = DIR.z / l;
    const a = Math.atan2(fx, fz);
    const turned = Math.abs(Math.atan2(Math.sin(a - last.a), Math.cos(a - last.a)));
    if (!this.force && Math.hypot(cx - last.x, cz - last.z) < 7 && turned < 0.12) return;
    this.force = false;
    Object.assign(last, { x: cx, z: cz, a });
    for (const lod of lods) lod.n = 0;
    const max = lods[lods.length - 1].to + CELL;
    for (const c of cells) {
      const dx = c.x - cx;
      const dz = c.z - cz;
      const d = Math.hypot(dx, dz);
      if (d > max) continue;
      // 視野外的整格略過；附近的保留，影子才不會突然消失
      if (d > 95 && (dx * fx + dz * fz) / d < 0.42) continue;
      for (const i of c.list) {
        const ex = this.mats[i * 16 + 12] - cx;
        const ez = this.mats[i * 16 + 14] - cz;
        const e = ex * ex + ez * ez;
        for (const lod of lods) {
          if (e < lod.from * lod.from || e >= lod.to * lod.to) continue;
          const k = lod.n++;
          const dst = lod.mesh.instanceMatrix.array;
          for (let q = 0; q < 16; q++) dst[k * 16 + q] = this.mats[i * 16 + q];
          if (this.tints) for (let q = 0; q < 3; q++) lod.mesh.instanceColor.array[k * 3 + q] = this.tints[i * 3 + q];
          if (this.data) {
            const n = this.dataSize;
            const to = lod.mesh.geometry.attributes.data.array;
            for (let q = 0; q < n; q++) to[k * n + q] = this.data[i * n + q];
          }
          break;
        }
      }
    }
    for (const lod of lods) {
      const { mesh, n } = lod;
      mesh.count = n;
      mesh.visible = n > 0;
      const send = (attr, size) => {
        if (!attr) return;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, n * size);
        attr.needsUpdate = true;
      };
      send(mesh.instanceMatrix, 16);
      send(mesh.instanceColor, 3);
      if (this.data) send(mesh.geometry.attributes.data, this.dataSize);
    }
  }
}
