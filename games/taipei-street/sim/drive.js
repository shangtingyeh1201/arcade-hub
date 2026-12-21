import { clamp } from '../../taipei-commute/map/geom.js';
import { spec, gearbox } from './makes.js';

/**
 * 四輪車的賽車式動態：前後軸各自的輪胎側滑角、重心轉移、摩擦圓與換檔。
 * c.v 是車頭方向的速度，c.w 是往左的側向速度，c.yaw 是轉向角速度。單位質量，力即加速度。
 */
const G = 9.8;
const STEP = 1 / 120;
const PEAK = 0.13; // 抓地力最大時的側滑角（弧度）

/** 輪胎側向力：先線性增加，過了 PEAK 緩緩下降 */
const tyre = (a) => Math.sin(1.62 * Math.atan((a / PEAK) * 1.45));

export function dynamics(c, input, dt, wet) {
  const k = spec(c);
  const { gas = 0, brake = 0, steer = 0, hand = false } = input;
  const flat = c.flat ? 0.62 : 1; // 爆胎
  const mu = k.grip * wet * flat;
  const top = k.vmax * (c.hp <= 0 ? 0.25 : 1) * (c.flat ? 0.45 : 1);
  const front = k.base * 0.48;
  const rear = k.base - front;
  const u0 = c.v;

  // 方向盤：高速時縮小角度，並順著車子滑動的方向自動反打一點
  const sp = Math.abs(c.v);
  const beta = sp > 5 ? Math.atan2(c.w, sp) : 0;
  const lim = Math.min(k.steer, (k.base * mu * 1.1) / Math.max(1, sp * sp) + PEAK * 0.75);
  const free = 1 - Math.abs(steer) * 0.6; // 放開方向盤時，反打與消除轉動的力道最強
  const want = clamp(steer * lim + beta * (0.72 + 0.3 * free) - (sp > 5 && Math.abs(beta) > 0.12 ? c.yaw * 0.14 * free : 0), -0.72, 0.72);
  c.steer += clamp(want - c.steer, -dt * 3, dt * 3);
  if (c.flat) c.steer += Math.sin(c.x * 0.7 + c.y * 0.9) * dt * 0.25 * Math.min(1, sp / 8);

  // 換檔：短暫斷油
  const box = gearbox(k, sp, c.gear || 1);
  if (box.gear !== (c.gear || 1)) {
    c.shift = box.gear > (c.gear || 1) ? (k.vmax > 60 ? 0.09 : 0.2) : 0;
    c.gear = box.gear;
  }
  c.shift = Math.max(0, (c.shift || 0) - dt);

  const n = Math.max(1, Math.ceil(dt / STEP));
  const h = dt / n;
  let skid = 0;
  let spin = 0;
  for (let i = 0; i < n; i++) {
    const u = c.v;
    const au = Math.abs(u);
    // 縱向：引擎、煞車與阻力
    let drive = 0;
    let stop = 0;
    if (gas > 0) {
      if (u < -0.2) stop = k.brake * gas;
      else if (!(c.shift > 0)) drive = k.acc * (1 - Math.max(0, u / top) ** 1.7) * gas;
    }
    if (brake > 0) {
      if (u > 0.3) stop = k.brake * brake;
      else drive = u > -5 ? -2.6 * brake : 0;
    }
    // 加速時重心後移，煞車時前移
    const move = clamp(((drive - stop * Math.sign(u)) / G) * 0.2, -0.24, 0.16);
    const nf = mu * 0.94 * (rear / k.base - move); // 前輪略弱，先推頭再甩尾，比較好開
    const nr = mu * (front / k.base + move);
    let df = k.drive === 'F' ? drive : k.drive === 'A' ? drive * 0.4 : 0;
    let dr = drive - df;
    // 穩定控制：車尾甩出太多時自動收油，鍵盤操作也救得回來
    if (drive > 0 && au > 4) dr *= clamp(1.35 - Math.abs(c.w / au) * 2.6, 0.12, 1);
    // 驅動輪打滑
    if (Math.abs(dr) > nr * 0.96) {
      spin = Math.max(spin, Math.abs(dr) / nr - 0.9);
      dr = Math.sign(dr) * nr * 0.92;
    }
    if (Math.abs(df) > nf * 0.96) {
      spin = Math.max(spin, Math.abs(df) / nf - 0.9);
      df = Math.sign(df) * nf * 0.92;
    }
    const s = -Math.sign(u) * stop * wet * flat;
    let fx = df + s * 0.64;
    let rx = dr + s * 0.36;
    if (hand && au > 0.3) rx = -Math.sign(u) * nr * 0.62;
    fx = clamp(fx, -nf, nf);
    rx = clamp(rx, -nr, nr);

    let ax = fx + rx;
    if (!gas && !brake) ax -= Math.sign(u) * (0.35 + 0.05 * Math.min(8, au));
    ax -= Math.sign(u) * 0.0009 * u * u;
    if (au > 4) {
      const af = c.steer - Math.atan2(c.w + front * c.yaw, au);
      const ar = -Math.atan2(c.w - rear * c.yaw, au);
      // 摩擦圓：縱向用掉越多，側向剩越少；煞車時 ABS 至少保留三成五
      const yf = tyre(af) * nf * Math.max(0.35, Math.sqrt(Math.max(0, 1 - (fx / nf) ** 2)));
      const yr = tyre(ar) * nr * (hand ? 0.42 : Math.max(0.62, Math.sqrt(Math.max(0, 1 - (rx / nr) ** 2))));
      c.w += (yf * Math.cos(c.steer) + yr - u * c.yaw) * h;
      c.yaw += ((front * yf - rear * yr) / (front * rear * 1.12)) * h;
      ax += c.w * c.yaw - yf * Math.sin(c.steer);
      skid = Math.max(skid, Math.abs(ar) / PEAK - 1.1, Math.abs(af) / PEAK - 1.7);
    } else { // 低速用單純的幾何轉向，避免數值抖動
      const t = 1 - Math.exp(-h * 14);
      c.yaw += ((u / k.base) * Math.tan(c.steer) - c.yaw) * t;
      c.w -= c.w * t;
    }
    c.yaw = clamp(c.yaw, -3, 3);
    const u1 = c.v + ax * h;
    // 煞停或滑行到停，不會倒著走
    c.v = u !== 0 && Math.sign(u1) !== Math.sign(u) && !drive ? 0 : u1;
    c.v = Math.max(-5.5, c.v);
    c.h += c.yaw * h;
    const hx = Math.cos(c.h);
    const hy = Math.sin(c.h);
    c.x += (hx * c.v - hy * c.w) * h;
    c.y += (hy * c.v + hx * c.w) * h;
  }
  const speed = Math.hypot(c.v, c.w);
  c.slip = speed > 1 ? -Math.atan2(c.w, Math.max(0.5, Math.abs(c.v))) : 0;
  const lock = brake > 0.85 && speed > 9 ? 0.3 : 0;
  c.skid = speed > 2 || spin > 0 ? clamp(Math.max(skid, spin * 1.4, lock, hand && speed > 4 ? 0.7 : 0), 0, 1) : 0;
  c.rpm = Math.max(gearbox(k, Math.abs(c.v), c.gear).rpm, gas && sp < 6 && k.gears ? 0.3 + spin * 0.6 : 0);
  const acc = dt > 0 ? (c.v - u0) / dt : 0;
  c.dive = (c.dive || 0) + (clamp(-acc * 0.0042, -0.035, 0.05) - (c.dive || 0)) * Math.min(1, dt * 6);
  c.lean += (clamp((c.yaw * c.v) / 9.8, -0.9, 0.9) - c.lean) * Math.min(1, dt * 7);
}
