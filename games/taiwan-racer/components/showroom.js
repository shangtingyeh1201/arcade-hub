import * as THREE from '../../../vendor/three.module.min.js';
import { CarMaterials } from '../vehicles/materials.js';
import { CarView } from '../vehicles/view.js';
import { Flames } from '../vehicles/exhaust.js';
import { Post } from '../world/post.js';
import { Decals } from '../world/effects.js';
import { canvasTexture } from '../world/textures.js';
import { clamp, wrapAngle } from '../config.js';

/** 車庫的 3D 展示間：可以拖曳 360 度看車，換零件時鏡頭會移到對應的位置 */
const SHOTS = {
  car: { yaw: 0.62, pitch: 0.16, dist: 7.4, aim: [0, 0.5, 0] },
  tyre: { yaw: 1.12, pitch: 0.07, dist: 3.9, aim: [0.55, 0.42, -1.3] },
  rim: { yaw: 1.28, pitch: 0.05, dist: 3.5, aim: [0.6, 0.4, -1.3] },
  nitro: { yaw: 2.72, pitch: 0.13, dist: 4.9, aim: [0, 0.45, 1.6] },
  livery: { yaw: 0.86, pitch: 0.36, dist: 7.2, aim: [0, 0.5, 0] }
};

const boxAt = (scene, w, h, d, x, y, z, v) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v * 1.03) }));
  m.position.set(x, y, z);
  scene.add(m);
  return m;
};

export class Showroom {
  constructor(gl, { lite = false } = {}) {
    this.gl = gl;
    this.lite = lite;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c0f12');
    this.fog = new THREE.Fog('#0c0f12', 11, 26);
    this.scene.fog = this.fog;
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    this.mats = new CarMaterials({ lite });
    this.flames = new Flames();
    this.shade = new Decals(2, true);
    this.scene.add(this.flames.mesh, this.shade.mesh);
    this.at = { yaw: 2.2, pitch: 0.22, dist: 9.5, aim: [0, 0.5, 0] };
    this.shot = 'car';
    this.turn = 0; // 玩家拖曳的額外角度
    this.tilt = 0;
    this.idle = 9;
    this.time = 0;
    this.fire = 0;
    this.offset = [0, 0];
    this.build();
    if (!lite) this.post = new Post(gl, { night: 0.35, tint: [1, 1, 1] });
  }

  build() {
    const { scene, lite } = this;
    this.relight();
    const key = new THREE.DirectionalLight('#fff4e4', 2.1);
    key.position.set(4, 7.5, -3.5);
    key.castShadow = true;
    key.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#9fc0ff', 0.5);
    rim.position.set(-6, 4, 6);
    scene.add(key, rim);
    this.key = key;

    // 地面畫成一段真的馬路：柏油、雙黃線與路緣，車子就停在上面
    const map = canvasTexture('garage-floor', 1024, 1024, (g, w) => {
      g.fillStyle = '#26292d';
      g.fillRect(0, 0, w, w);
      let s = 9;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 26000; i++) {
        const v = 26 + r() * 40;
        g.fillStyle = `rgba(${v},${v + 1},${v + 3},.5)`;
        g.fillRect(r() * w, r() * w, 1 + r() * 2, 1 + r() * 2);
      }
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.07})`;
        g.beginPath();
        g.ellipse(r() * w, r() * w, 60 + r() * 140, 30 + r() * 60, r() * 3, 0, 7);
        g.fill();
      }
      g.fillStyle = '#d9a514';
      g.fillRect(w * 0.7, 0, 12, w);
      g.fillRect(w * 0.7 + 24, 0, 12, w);
    }, { repeat: true });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 44).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: map.clone(), roughness: 0.62, metalness: 0.05, envMapIntensity: 0.3 }));
    floor.material.map.repeat.set(4, 4);
    floor.material.map.needsUpdate = true;
    floor.receiveShadow = true;
    scene.add(floor);
    this.floor = floor;

    // 頭頂燈條：看得到，也會映在烤漆上
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3.5, 3.7), fog: false });
    for (const [x, len] of [[-2.6, 9], [0, 9], [2.6, 9]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, len), glow);
      bar.position.set(x, 4.3, 0);
      scene.add(bar);
    }
    // 牆上的導向標誌
    const wall = canvasTexture('garage-wall', 1024, 256, (g, w, h) => {
      g.fillStyle = '#14181c';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const x = i * 128;
        g.fillStyle = '#e8b213';
        g.beginPath();
        g.moveTo(x + 14, 40);
        g.lineTo(x + 58, 40);
        g.lineTo(x + 104, 128);
        g.lineTo(x + 58, 216);
        g.lineTo(x + 14, 216);
        g.lineTo(x + 60, 128);
        g.closePath();
        g.fill();
      }
    });
    for (const [x, z, r, len] of [[0, -9.5, 0, 26], [0, 9.5, Math.PI, 26], [-11, 0, Math.PI / 2, 22], [11, 0, -Math.PI / 2, 22]]) {
      const t = wall.clone();
      t.repeat.set(len / 5.2, 1);
      t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.25), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.16 }));
      m.position.set(x, 0.63, z);
      m.rotation.y = r;
      scene.add(m);
    }
  }

  /** 環境反光；顯示卡重新啟動後要重做 */
  relight() {
    const room = new THREE.Scene();
    room.background = new THREE.Color('#1b1f25');
    boxAt(room, 1.3, 0.1, 10, -3.4, 5, 0, 9);
    boxAt(room, 1.6, 0.1, 10, 0, 6, 0, 11);
    boxAt(room, 1.3, 0.1, 10, 3.4, 5, 0, 9);
    boxAt(room, 18, 0.7, 0.1, 0, 1.7, -12, 2.6);
    boxAt(room, 18, 0.7, 0.1, 0, 1.7, 12, 2.2);
    boxAt(room, 40, 0.1, 40, 0, -1, 0, 0.06);
    const maker = new THREE.PMREMGenerator(this.gl);
    this.env = maker.fromScene(room, 0.015);
    maker.dispose();
    room.traverse((/** @type {any} */ o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.85;
  }

  set(setup) {
    if (!this.view) {
      this.view = new CarView(this.mats, setup, this.lite ? 1 : 2);
      this.scene.add(this.view.group);
    } else {
      if (setup.nitro !== this.view.setup.nitro) this.fire = 1.5;
      this.view.set(setup);
    }
  }

  /** 切換分頁時把鏡頭移到那個零件 */
  look(name) {
    this.shot = name;
    this.turn = 0;
    this.tilt = 0;
    this.idle = 0;
    if (name === 'nitro') this.fire = 1.5;
  }

  drag(dx, dy) {
    this.turn = wrapAngle(this.turn - dx * 0.0085);
    this.tilt = clamp(this.tilt + dy * 0.005, -0.3, 0.75);
    this.idle = 0;
  }

  resize(w, h, ratio) {
    this.w = w;
    this.h = h;
    this.gl.setPixelRatio(1);
    this.gl.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    this.post?.resize(Math.round(w * ratio), Math.round(h * ratio));
  }

  /** 介面沒有蓋到的範圍（比例），車子會放在這塊的正中央 */
  frame(left, top, right, bottom) {
    this.free = [left, top, right, bottom];
  }

  render(dt) {
    const { cam, gl, at } = this;
    this.time += dt;
    this.idle += dt;
    const to = SHOTS[this.shot];
    if (this.idle > 4 && this.shot === 'car') this.turn = wrapAngle(this.turn + dt * 0.22);
    const e = 1 - Math.exp(-dt * 5);
    const yaw = to.yaw + this.turn;
    at.yaw += wrapAngle(yaw - at.yaw) * e;
    at.pitch += (clamp(to.pitch + this.tilt, 0.02, 1.1) - at.pitch) * e;
    const [l, t, r, b] = this.free || [0, 0, 1, 1];
    // 以可見區域的寬高決定距離，手機直式也看得到整台車
    const wide = ((r - l) * this.w) / ((b - t) * this.h);
    const need = to.dist * Math.max(1, 1.42 / wide) * (1 / Math.max(0.35, b - t));
    at.dist += (need * 1.02 - at.dist) * e;
    for (let i = 0; i < 3; i++) at.aim[i] += (to.aim[i] - at.aim[i]) * e;
    const [ax, ay, az] = at.aim;
    const cp = Math.cos(at.pitch);
    cam.position.set(ax + Math.sin(at.yaw) * cp * at.dist, Math.max(0.18, ay + Math.sin(at.pitch) * at.dist), az - Math.cos(at.yaw) * cp * at.dist);
    cam.lookAt(ax, ay, az);
    cam.aspect = this.w / this.h;
    cam.setViewOffset(this.w, this.h, (0.5 - (l + r) / 2) * this.w, (0.5 - (t + b) / 2) * this.h, this.w, this.h);
    this.fog.near = at.dist + 5;
    this.fog.far = at.dist + 17;

    const v = this.view;
    v.animate({ steer: this.shot === 'tyre' || this.shot === 'rim' ? 0.42 : 0.2, brake: this.fire > 0, night: 0.5 });
    v.group.updateMatrixWorld(true);
    this.shade.begin();
    const { wid, len } = v.car;
    this.shade.add(v.group.matrixWorld, 0, 0, wid * 1.34, len * 1.2, [0, 0, 0], 0.85);
    this.shade.add(v.group.matrixWorld, 0, 0, wid * 2.1, len * 1.6, [0, 0, 0], 0.4);
    this.shade.end();
    this.fire = Math.max(0, this.fire - dt);
    this.flames.begin(this.time);
    if (this.fire > 0) for (const jet of v.jets) this.flames.add(v.body.matrixWorld, jet, v.setup.nitro, Math.min(1, this.fire * 2.4) * (0.94 + 0.06 * Math.sin(this.time * 60)));
    this.flames.end();

    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.92;
    const paint = () => gl.render(this.scene, cam);
    if (this.post) this.post.render(paint, { time: this.time, boost: 0, speed: 0 });
    else {
      gl.setRenderTarget(null);
      paint();
    }
  }

  dispose() {
    this.view?.dispose();
    this.scene.traverse((/** @type {any} */ o) => {
      if (o === this.flames.mesh || o === this.shade.mesh) return;
      o.geometry?.dispose();
      if (o.material) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    this.key.shadow.map?.dispose();
    this.flames.dispose();
    this.shade.dispose();
    this.mats.dispose();
    this.post?.dispose();
    this.env.dispose();
  }
}
