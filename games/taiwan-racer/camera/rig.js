import { clamp, lerp, wrapAngle } from '../config.js';
import { SHOULDER } from '../tracks/spline.js';

/**
 * 鏡頭：第三人稱彈簧跟車、駕駛艙、引擎蓋。只計算位置與角度，不碰畫面，所以測試也能跑。
 * 座艙與引擎蓋本身由 cockpit.js 另外畫一層，不會和場景互相穿插。
 */
const BASE_FOV = 62;
const BOOST_FOV = 78;
const LOC = {};

export class CameraRig {
  constructor() {
    this.mode = 'chase';
    this.intro = false; // 點火前的環繞鏡頭
    this.fov = BASE_FOV;
    this.shake = 0;
    this.time = 0;
    this.reset = true;
  }

  setMode(mode) {
    this.mode = mode;
    this.reset = true;
  }

  /** 碰撞時震一下 */
  hit(force) {
    this.shake = Math.min(1, this.shake + force * 0.05);
  }

  /**
   * car：物理狀態；pose：內插後的位置；eye：駕駛眼睛在車上的位置 [x, y, 前後]。
   * 回傳 {x, y, z, yaw, pitch, roll, fov}
   */
  update(dt, { car, pose, track, eye, hood, aspect, slope }) {
    this.time += dt;
    const boost = car.boosting ? 1 : 0;
    const v = Math.max(0, car.u);
    const speed = clamp(v / 85, 0, 1.15);
    const target = BASE_FOV + speed * 5 + boost * (BOOST_FOV - BASE_FOV - 5) + (car.burst > 0 ? 2 : 0);
    this.fov += (target - this.fov) * Math.min(1, dt * (boost ? 5.5 : 2.8));
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const rough = this.shake * 0.05 + boost * 0.008 + speed * speed * 0.0022;
    const t = this.time;
    const jx = (Math.sin(t * 47) + Math.sin(t * 71.3)) * rough * 0.5;
    const jy = (Math.sin(t * 53.7) + Math.sin(t * 83.1)) * rough * 0.5;
    const out = this.intro ? this.orbit(car, pose) : this.mode === 'chase' ? this.chase(dt, { car, pose, track, speed, boost }) : this.inside(dt, { car, pose, eye: this.mode === 'hood' ? hood : eye, slope });
    out.x += jx * Math.cos(out.yaw);
    out.z += jx * Math.sin(out.yaw);
    out.y += jy;
    out.roll += jx * 0.25;
    // 直式畫面太窄，改用水平視角換算，左右才看得到護欄
    const across = 2 * Math.atan(Math.tan((this.fov * Math.PI) / 360) * aspect);
    const least = ((this.mode === 'chase' ? 50 : 58) + (this.fov - BASE_FOV) * 0.7) * (Math.PI / 180);
    out.fov = across < least ? (2 * Math.atan(Math.tan(least / 2) / aspect) * 180) / Math.PI : this.fov;
    this.reset = !!this.intro;
    return out;
  }

  /** 點火前繞著車尾慢慢看一圈 */
  orbit(car, pose) {
    this.reset = true;
    const a = pose.heading + Math.sin(this.time * 0.32 + 0.5) * 0.95;
    const sx = Math.sin(a);
    const cz = -Math.cos(a);
    const yaw = Math.atan2(sx, -cz);
    return { x: pose.x - sx * 5.7, y: pose.y + 1.5, z: pose.z - cz * 5.7, yaw, pitch: -0.13, roll: 0, fov: this.fov };
  }

  chase(dt, { car, pose, track, speed, boost }) {
    // 方向介於車頭與實際行進方向之間，甩尾時才看得到車側
    const beta = car.u > 5 ? Math.atan2(car.w, car.u) : 0;
    const want = wrapAngle(pose.heading + clamp(beta, -0.5, 0.5) * 0.62);
    if (this.reset) {
      this.yaw = want;
      this.rate = 0;
      this.back = 5.6;
      this.roll = 0;
      this.lift = pose.y;
    }
    // 臨界阻尼彈簧：轉得快又不會晃過頭
    const k = 70;
    const d = 2 * Math.sqrt(k) * 0.92;
    const err = wrapAngle(want - this.yaw);
    this.rate += (err * k - this.rate * d) * dt;
    this.yaw = wrapAngle(this.yaw + this.rate * dt);
    const back = 5.5 + speed * 0.75 + boost * 0.55 - clamp(car.ax * 0.03, -0.4, 0.4) * -1;
    this.back += (back - this.back) * Math.min(1, dt * 4.5);
    this.lift += (pose.y - this.lift) * Math.min(1, dt * 14);
    this.roll += (clamp(-car.ay * 0.0021, -0.055, 0.055) - this.roll) * Math.min(1, dt * 4);
    const sx = Math.sin(this.yaw);
    const cz = -Math.cos(this.yaw);
    let x = pose.x - sx * this.back;
    let z = pose.z - cz * this.back;
    // 髮夾彎時鏡頭不可以跑到護欄外
    let ground = this.lift;
    if (track) {
      const p = track.locate(x, z, car.s, LOC);
      const lim = p.half + SHOULDER - 0.45;
      if (Math.abs(p.d) > lim) {
        const over = Math.abs(p.d) - lim;
        const s = Math.sign(p.d);
        x += p.tz * s * over;
        z -= p.tx * s * over;
      }
      ground = lerp(this.lift, p.y, 0.75);
    }
    const y = ground + 1.82 + speed * 0.1;
    // 看向車子前方
    const ahead = 7 + speed * 7;
    const ax = pose.x + sx * ahead;
    const az = pose.z + cz * ahead;
    const rise = this.lift + 0.95 + ahead * car.grade * 0.55;
    const flat = Math.hypot(ax - x, az - z);
    return { x, y, z, yaw: Math.atan2(ax - x, -(az - z)), pitch: Math.atan2(rise - y, flat), roll: this.roll, fov: this.fov };
  }

  inside(dt, { car, pose, eye, slope }) {
    if (this.reset) {
      this.lean = 0;
      this.dive = 0;
      this.look = 0;
    }
    const f = Math.min(1, dt * 7);
    this.lean += (clamp(-car.ay * 0.0012, -0.035, 0.035) - this.lean) * f;
    this.dive += (clamp(car.ax * 0.0011, -0.03, 0.02) - this.dive) * f;
    // 眼睛先看向彎內
    this.look += (clamp(car.steer * 0.42, -0.2, 0.2) - this.look) * Math.min(1, dt * 5);
    const s = Math.sin(pose.heading);
    const c = Math.cos(pose.heading);
    const [ex, ey, ef] = eye;
    const pitch = Math.atan(slope.pitch) ;
    return {
      x: pose.x + c * ex + s * ef,
      y: pose.y + ey + slope.pitch * ef - slope.bank * ex + this.dive * 0.2,
      z: pose.z + s * ex - c * ef,
      yaw: pose.heading + this.look,
      pitch: pitch + this.dive - 0.035,
      roll: -Math.atan(slope.bank) + this.lean,
      fov: this.fov
    };
  }
}
