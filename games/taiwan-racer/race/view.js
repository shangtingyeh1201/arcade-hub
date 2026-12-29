import * as THREE from '../../../vendor/three.module.min.js';
import { clamp, wrapAngle } from '../config.js';
import { World } from '../world/world.js';
import { Post, Streaks } from '../world/post.js';
import { Particles, Skids, Decals, NameTag } from '../world/effects.js';
import { CarMaterials } from '../vehicles/materials.js';
import { CarView, wheelWidth } from '../vehicles/view.js';
import { Flames } from '../vehicles/exhaust.js';
import { CameraRig } from '../camera/rig.js';
import { Cockpit } from '../camera/cockpit.js';

/** 把比賽狀態畫出來：車輛姿態、尾焰、煙塵、鏡頭與後製 */
const POSE = {};

export class RaceView {
  /**
   * @param {any} gl
   * @param {any} track
   * @param {any} [options]
   */
  constructor(gl, track, { lite = false, wet = false, detail } = {}) {
    this.gl = gl;
    this.track = track;
    this.lite = lite;
    this.world = new World(gl, track, { lite, wet, detail });
    this.wet = wet;
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.3, 27000);
    this.cam.rotation.order = 'YXZ';
    this.rig = new CameraRig();
    this.time = 0;
    this.tunnel = 0;
    this.boost = 0;
  }

  async build(step) {
    await this.world.build(step);
    const { scene, mood } = this.world;
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.mats = new CarMaterials({ lite: this.lite });
    this.flames = new Flames();
    this.smoke = new Particles(this.lite ? 60 : 150);
    this.sparks = new Particles(this.lite ? 40 : 90, { glow: true });
    this.skids = new Skids(this.lite ? 260 : 700);
    this.shade = new Decals(6, true);
    this.glow = new Decals(20, false);
    scene.add(this.flames.mesh, this.smoke.mesh, this.sparks.mesh, this.skids.mesh, this.shade.mesh, this.glow.mesh);
    if (this.lite) this.streaks = new Streaks(this.gl);
    else this.post = new Post(this.gl, mood);
    if (mood.night > 0.5 && !this.lite) {
      // 玩家的頭燈與最近的兩盞路燈是真的光源，車漆上才有流動的亮點
      this.head = new THREE.SpotLight('#fff1d8', 900, 90, 0.42, 0.7, 1.6);
      this.head.target.position.set(0, 0, -20);
      this.lamps = [0, 1].map(() => new THREE.PointLight('#ffbf7a', 130, 26, 1.7));
      scene.add(this.head, this.head.target, ...this.lamps);
    }
    return this;
  }

  /** 換一場比賽：車輛重建，場景沿用 */
  enter(race) {
    this.leave();
    this.race = race;
    this.gl.toneMappingExposure = this.world.mood.exposure;
    const { scene, mood, env, sun } = this.world;
    this.cars = race.cars.map((c) => {
      const mine = c.isPlayer;
      const near = new CarView(this.mats, c.setup, mine ? (this.lite ? 1 : 2) : 1, !mine);
      const far = mine ? null : new CarView(this.mats, c.setup, 0, true);
      near.proxyShadow();
      scene.add(near.group);
      if (far) {
        far.setShadow(false);
        scene.add(far.group);
      }
      for (const v of [near, far]) if (v) v.group.rotation.order = 'YXZ';
      const tag = mine ? null : new NameTag(c.name);
      if (tag) scene.add(tag.sprite);
      return { car: c, near, far, tag, lift: 0, flash: 0, gear: 1, pitch: 0, lean: 0 };
    });
    this.mine = this.cars[this.cars.length - 1];
    this.cockpit = new Cockpit(race.player.setup, this.mats, { env: env.texture, mood, sun });
    this.rig.reset = true;
    this.world.signal('off');
    for (const s of this.world.scatter) s.force = true;
  }

  /** 先把會用到的著色器全部編譯好，比賽中第一次冒煙、噴火花才不會頓 */
  async warm() {
    const { gl, world, cam } = this;
    const old = gl.getRenderTarget();
    gl.setRenderTarget(this.post ? this.post.main : null);
    const jobs = [gl.compileAsync(world.scene, cam), gl.compileAsync(this.cockpit.scene, this.cockpit.cam)];
    gl.setRenderTarget(old);
    await Promise.all(jobs);
  }

  leave() {
    if (!this.cars) return;
    for (const v of this.cars) {
      v.near.dispose();
      v.far?.dispose();
      if (v.tag) {
        v.tag.sprite.removeFromParent();
        v.tag.dispose();
      }
    }
    this.cars = null;
    this.cockpit.dispose();
    this.smoke.list.length = 0;
    this.sparks.list.length = 0;
  }

  resize(w, h, ratio, samples = 4, sparse = false) {
    if (sparse && !this.sparse) {
      this.sparse = true;
      for (const s of this.world.scatter) s.thin();
    }
    this.w = w;
    this.h = h;
    this.ratio = ratio;
    this.gl.setPixelRatio(1);
    this.gl.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    this.cam.aspect = w / h;
    this.post?.resize(Math.round(w * ratio), Math.round(h * ratio), samples);
  }

  setMode(mode) {
    this.rig.setMode(mode);
  }

  /** 比賽事件帶來的特效 */
  event(type, e) {
    if (type === 'wall') {
      this.burst(e.car, Math.sign(e.car.d), e.force);
      if (e.car.isPlayer) this.rig.hit(e.force);
    } else if (type === 'bump') {
      const c = e.a.isPlayer ? e.a : e.b;
      if (e.force > 1.6) this.burst(c, Math.sign((e.a === c ? e.b : e.a).d - c.d) || 1, e.force * 0.7);
      if (c.isPlayer) this.rig.hit(e.force);
    } else if (type === 'count') this.world.signal(3 - e);
    else if (type === 'go') {
      this.world.signal('go');
      setTimeout(() => this.world?.signal?.('off'), 3500);
    }
  }

  burst(c, side, force) {
    const n = Math.min(16, 3 + force * 1.6);
    const s = Math.sin(c.heading);
    const k = Math.cos(c.heading);
    for (let i = 0; i < n; i++) {
      const f = (Math.random() - 0.3) * 3.6;
      this.sparks.add({
        x: c.x + s * f + k * side * 0.98, y: c.y + 0.25 + Math.random() * 0.4, z: c.z - k * f + s * side * 0.98,
        vx: s * c.u * 0.75 + (Math.random() - 0.5) * 5 - k * side * 2.5, vy: 1 + Math.random() * 3.4, vz: -k * c.u * 0.75 + (Math.random() - 0.5) * 5 - s * side * 2.5,
        g: -14, size: 0.16 + Math.random() * 0.14, life: 0.3 + Math.random() * 0.4, floor: c.y + 0.02, a: 1, r: 9, gr: 4.6, b: 1.3
      });
    }
  }

  puff(c, p, wx, wz, amount, color) {
    this.smoke.add({
      x: p.x + wx, y: p.y + 0.16, z: p.z + wz,
      vx: Math.sin(c.heading) * c.u * 0.28 + (Math.random() - 0.5) * 1.6, vy: 0.5 + Math.random() * 0.8, vz: -Math.cos(c.heading) * c.u * 0.28 + (Math.random() - 0.5) * 1.6,
      drag: 1.4, size: 0.7, grow: 3.1, life: 0.75 + Math.random() * 0.6, a: 0.42 * amount, r: color[0], gr: color[1], b: color[2]
    });
  }

  /** 車身姿態與跟車特效 */
  pose(v, dt) {
    const { car: c } = v;
    const race = this.race;
    race.pose(c, POSE);
    const rel = wrapAngle(POSE.heading - (c.roadHeading ?? POSE.heading));
    const bank = c.bank || 0;
    const slope = v.slope = { pitch: (c.grade || 0) * Math.cos(rel) - bank * Math.sin(rel), bank: bank * Math.cos(rel) + (c.grade || 0) * Math.sin(rel) };
    const dx = POSE.x - this.cam.position.x;
    const dz = POSE.z - this.cam.position.z;
    const far = Math.hypot(dx, dz);
    const use = v.far && far > (this.lite || this.sparse ? 24 : 34) ? v.far : v.near;
    const mode = this.rig.mode;
    v.near.group.visible = use === v.near && !(c.isPlayer && mode !== 'chase');
    if (v.far) v.far.group.visible = use === v.far;
    const g = use.group;
    g.position.set(POSE.x, POSE.y, POSE.z);
    g.rotation.set(Math.atan(slope.pitch), -POSE.heading, -Math.atan(slope.bank));
    v.pitch += (clamp(c.ax * 0.0035, -0.045, 0.03) - v.pitch) * Math.min(1, dt * 9);
    v.lean += (clamp(c.ay * 0.0035, -0.06, 0.06) - v.lean) * Math.min(1, dt * 8);
    const idle = race.phase === 'ready' || race.phase === 'count' ? 0.0012 : 0;
    const buzz = (Math.sin(this.time * 61 + c.id) * (0.0009 + clamp(c.u / 90, 0, 1) * 0.0035)) + Math.sin(this.time * 90) * idle;
    use.animate({ steer: c.steer, wheel: c.wheel, pitch: v.pitch, lean: v.lean, brake: c.brakeOn && race.phase !== 'ready', night: this.world.mood.night, lift: buzz });
    g.updateMatrixWorld(true);
    const m = use.body.matrixWorld;
    const base = g.matrixWorld;
    const car = c.spec.car;

    // 陰影與燈光光斑
    this.shade.add(base, 0, 0, car.wid * 1.28, car.len * 1.16, BLACK, 0.62);
    const night = this.world.mood.night;
    if (night > 0.5) {
      const own = c.isPlayer && this.head;
      this.glow.add(base, 0, -car.len / 2 - 7.6, 7.5, 15, own ? [0.12, 0.11, 0.1] : [0.3, 0.28, 0.24], 2);
      this.glow.add(base, 0, car.len / 2 + 0.9, 2.6, 2.6, c.brakeOn ? [0.5, 0.016, 0.01] : [0.12, 0.004, 0.003], 1);
    } else if (this.wet && c.brakeOn) this.glow.add(base, 0, car.len / 2 + 1.1, 2.2, 3.2, [0.22, 0.007, 0.005], 1);

    // 尾焰與換檔回火
    if (c.gear !== v.gear) {
      if (c.gear > v.gear && c.gasOn > 0.5 && race.phase === 'run') v.flash = 0.16;
      v.gear = c.gear;
    }
    v.flash = Math.max(0, v.flash - dt);
    const power = c.boosting ? (c.burst > 0 ? 1.3 : 1) * (0.92 + 0.08 * Math.sin(this.time * 50)) : v.flash > 0 ? v.flash * 2.6 : 0;
    if (power > 0 && far < 260) for (const jet of use.jets) this.flames.add(m, jet, c.setup.nitro, power);
    if (c.boosting && night > 0.3 && this.glow.n < 18) this.glow.add(base, 0, car.len / 2 + 1.4, 3.4, 4.2, HEAT[c.setup.nitro], 1);

    // 輪胎煙與胎痕
    if (far > 120 || race.phase === 'ready') return;
    const skid = c.slip > 0.16 && c.u > 6;
    const spin = c.spin > 0.12 && c.u < 26 && c.gasOn > 0.3;
    const lock = c.brakeOn && c.u > 16 && c.ax < -13;
    const sin = Math.sin(POSE.heading);
    const cos = Math.cos(POSE.heading);
    const wide = car.track / 2 - wheelWidth(car, false) * 0.1;
    const rearF = -car.base * 0.5;
    for (const side of [1, -1]) {
      const wx = cos * side * wide + sin * rearF;
      const wz = sin * side * wide - cos * rearF;
      const y = POSE.y + slope.pitch * rearF - slope.bank * side * wide + 0.018;
      this.skids.mark(`${c.id}${side}`, (skid || spin || lock) && (c.isPlayer || far < 60), POSE.x + wx, y, POSE.z + wz, cos, sin, this.wet ? 0.28 : clamp((c.slip + c.spin * 0.5) * 1.6, 0.25, 0.62));
      if ((skid || spin) && Math.random() < dt * (c.isPlayer ? 34 : 14)) this.puff(c, POSE, wx, wz, skid ? clamp(c.slip * 2.4, 0.3, 1) : c.spin, this.wet ? MIST : night > 0.5 ? DIM : WHITE);
      if (this.wet && c.u > 17 && Math.random() < dt * (c.isPlayer ? 16 : 8)) this.puff(c, POSE, wx, wz, clamp(c.u / 110, 0.15, 0.5), MIST);
    }
  }

  render(dt, info) {
    const { race, world, cam, rig, gl } = this;
    if (!race) return;
    this.time += dt;
    const p = race.player;
    this.shade.begin();
    this.glow.begin();
    this.flames.begin(this.time);
    for (const v of this.cars) this.pose(v, dt);
    this.shade.end();
    this.glow.end();
    this.flames.end();
    this.smoke.update(dt);
    this.sparks.update(dt);

    race.pose(p, POSE);
    rig.intro = race.phase === 'ready';
    const view = rig.update(dt, { car: p, pose: POSE, track: this.track, eye: this.cockpit.eye, hood: this.cockpit.hoodEye, aspect: cam.aspect, slope: this.mine.slope });
    cam.position.set(view.x, view.y, view.z);
    cam.rotation.set(view.pitch, -view.yaw, view.roll);
    cam.fov = view.fov;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    for (const v of this.cars) {
      if (!v.tag) continue;
      const s = v.tag.sprite;
      race.pose(v.car, POSE);
      const d = Math.hypot(POSE.x - cam.position.x, POSE.z - cam.position.z);
      s.visible = d < 170 && d > 5;
      if (!s.visible) continue;
      v.tag.set(v.car.place);
      const size = clamp(d * 0.036, 0.42, 3.4);
      s.position.set(POSE.x, POSE.y + 1.55 + size * 0.5, POSE.z);
      s.scale.set(size * 2.3, size * 0.65, 1);
      s.material.opacity = clamp((170 - d) / 40, 0, 1) * clamp((d - 5) / 4, 0, 1);
    }

    // 隧道內變暗
    const inside = this.track.roofAt(p.s) ? 1 : 0;
    this.tunnel += (inside - this.tunnel) * Math.min(1, dt * 3.2);
    world.hemi.intensity = world.mood.hemi[2] * (1 - this.tunnel * 0.45);
    world.scene.environmentIntensity = (world.mood.night > 0.5 ? 0.42 : 0.62) * (1 - this.tunnel * 0.5);

    race.pose(p, POSE);
    world.update(this.time, cam, { x: POSE.x, y: POSE.y, z: POSE.z, heading: POSE.heading });
    if (this.head) {
      const s = Math.sin(POSE.heading);
      const c = Math.cos(POSE.heading);
      this.head.position.set(POSE.x + s * 1.9, POSE.y + 0.75, POSE.z - c * 1.9);
      this.head.target.position.set(POSE.x + s * 24, POSE.y + 0.1 + (p.grade || 0) * 20, POSE.z - c * 24);
      this.head.target.updateMatrixWorld();
      const gap = world.lampGap;
      this.lamps.forEach((l, i) => {
        const o = i ? 0 : 0.5;
        const at = this.track.place((Math.round(p.s / gap - o) + o) * gap, (i ? 1 : -1) * (p.roadHalf || 7) * 0.8, {});
        l.position.set(at.x, at.y + 8, at.z);
      });
    }
    this.boost += ((p.boosting ? 1 : 0) - this.boost) * Math.min(1, dt * 7);

    const inner = rig.mode !== 'chase';
    if (inner) {
      this.cockpit.update(p, {
        kmh: Math.round(race.speed()), gear: info.gear, rpm: p.rpm, nitro: p.nitro, boost: p.boosting, place: p.place, count: race.cars.length,
        heading: POSE.heading, sun: world.sun, sunPower: world.mood.sunPower, shade: 1 - this.tunnel * 0.85
      }, { mode: rig.mode, fov: view.fov, aspect: cam.aspect, look: wrapAngle(view.yaw - POSE.heading), pitch: view.pitch - Math.atan(this.mine.slope.pitch), roll: view.roll + Math.atan(this.mine.slope.bank), night: world.mood.night > 0.5 });
    }
    gl.info.autoReset = false;
    gl.info.reset();
    const paint = () => {
      gl.autoClear = true;
      gl.render(world.scene, cam);
      if (inner) {
        gl.autoClear = false;
        gl.clearDepth();
        gl.render(this.cockpit.scene, this.cockpit.cam);
        gl.autoClear = true;
      }
    };
    if (this.post) this.post.render(paint, { time: this.time, boost: this.boost, speed: clamp(p.u / 90, 0, 1) });
    else {
      gl.setRenderTarget(null);
      paint();
      gl.autoClear = false;
      this.streaks.render(this.time, this.boost, cam.aspect);
      gl.autoClear = true;
    }
    this.skids.flush();
  }

  /** 顯示卡重新啟動後，把 2D 畫布做的貼圖重新畫過 */
  restore() {
    this.world.relight();
    if (this.cockpit) this.cockpit.scene.environment = this.world.env.texture;
    for (const v of this.cars || []) v.tag?.redraw();
    if (this.cockpit) this.cockpit.dash.key = '';
    for (const s of this.world.scatter || []) s.force = true;
  }

  dispose() {
    this.leave();
    this.race = null;
    this.flames?.dispose();
    this.smoke?.dispose();
    this.sparks?.dispose();
    this.skids?.dispose();
    this.shade?.dispose();
    this.glow?.dispose();
    this.post?.dispose();
    this.streaks?.dispose();
    this.mats?.dispose();
    this.world.dispose();
    this.world = null;
  }
}
const BLACK = [0, 0, 0];
const WHITE = [0.82, 0.83, 0.85];
const DIM = [0.2, 0.19, 0.24];
const MIST = [0.62, 0.62, 0.66];
const HEAT = { single: [0.05, 0.17, 0.6], twin: [0.62, 0.24, 0.05], quad: [0.32, 0.11, 0.6] };
