import * as THREE from '../../../vendor/three.module.min.js';
import { carbonTexture } from '../world/textures.js';
import { liveryTexture } from './liveries.js';
import { liveryOf } from './specs.js';
import { rimLook, tyreTexture } from './wheels.js';

/** 車輛材質。同樣的配備共用同一份，六台車也不會多出一堆材質。 */
export class CarMaterials {
  constructor({ lite = false } = {}) {
    this.lite = lite;
    this.cache = new Map();
  }

  get(key, make) {
    if (!this.cache.has(key)) this.cache.set(key, make());
    return this.cache.get(key);
  }

  paint(setup, small = false) {
    return this.get(`paint-${setup.livery}-${setup.color}-${small}`, () => {
      const map = liveryTexture(setup, small);
      const color = setup.livery === 'solid' ? liveryOf('solid').colors[setup.color] : '#ffffff';
      const flat = setup.livery === 'wrap';
      if (this.lite) return new THREE.MeshStandardMaterial({ color, map, metalness: flat ? 0.1 : 0.35, roughness: 0.24, envMapIntensity: 1.1 });
      return new THREE.MeshPhysicalMaterial({
        color, map, metalness: flat ? 0.12 : 0.45, roughness: flat ? 0.36 : 0.34,
        clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.15
      });
    });
  }

  get glass() {
    return this.get('glass', () => new THREE.MeshStandardMaterial({ color: '#0a0d12', metalness: 0.2, roughness: 0.04, envMapIntensity: 1.5 }));
  }

  get trim() {
    return this.get('trim', () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.15, roughness: 0.55 }));
  }

  get carbon() {
    return this.get('carbon', () => {
      const map = carbonTexture().clone();
      map.repeat.set(9, 9);
      map.needsUpdate = true;
      return new THREE.MeshStandardMaterial({ map, metalness: 0.35, roughness: 0.32 });
    });
  }

  get head() {
    return this.get('head', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 5.8, 6.4), toneMapped: true }));
  }

  /** 每台車一份，煞車時才能各自變亮 */
  tail() {
    return new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.05, 0.05) });
  }

  rim(id) {
    return this.get(`rim-${id}`, () => {
      const l = rimLook(id);
      return new THREE.MeshStandardMaterial({ vertexColors: true, metalness: l.metal, roughness: l.rough, envMapIntensity: 1.25 });
    });
  }

  tyre(id) {
    return this.get(`tyre-${id}`, () => new THREE.MeshStandardMaterial({ map: tyreTexture(id), color: '#d5d5d5', metalness: 0, roughness: id === 'semi' ? 0.62 : 0.82 }));
  }

  get pipe() {
    return this.get('pipe', () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.22, side: THREE.DoubleSide }));
  }

  dispose() {
    for (const m of this.cache.values()) m.dispose();
    this.cache.clear();
  }
}
