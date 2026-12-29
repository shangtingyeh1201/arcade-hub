import { G, clamp, wrapAngle } from '../config.js';

/**
 * 車輛動力：前後軸各自計算側滑角與抓地，含重心轉移、下壓力、摩擦圓、換檔、手煞車甩尾與氮氣。
 * 單位質量，力即加速度。車身座標：u 向前、w 向右、yaw 向右轉為正。
 * heading 是車頭方向：0 朝北（-z），順時針增加。
 */
const PEAK = 0.12; // 抓地力最大時的側滑角（弧度）
const tyre = (a) => Math.sin(1.6 * Math.atan((a / PEAK) * 1.5));
export const NITRO_TOP = 1.16;

/** @returns {any} */
export function createCar(spec, extra = {}) {
  return {
    spec, x: 0, y: 0, z: 0, heading: 0, u: 0, w: 0, yaw: 0, steer: 0, gear: 1, rpm: 900, shift: 0,
    nitro: 0.35, boosting: false, burst: 0, burstsLeft: spec.nitro.bursts, nitroHeld: false, kick: 0,
    drifting: false, driftTime: 0, driftScore: 0, slip: 0, spin: 0, ax: 0, ay: 0,
    slide: 0, slideDir: 0, slideAng: 0, slideRate: 0, slideSteer: 0, slideInto: 0, slideOff: 0,
    s: 0, d: 0, grade: 0, bank: 0, pitch: 0, roll: 0, power: 1, gripScale: 1,
    wheel: 0, brakeOn: false, gasOn: 0, reverse: false,
    ...extra
  };
}

/** 這個速度下方向盤打到底的角度：剛好接近前輪抓地極限，鍵盤全打也不會整台推出去 */
export function steerLimit(k, u, grip = 1) {
  const v = Math.max(1, u * u);
  return Math.min(0.62, (k.base * k.mu * grip * G * 1.12) / v + PEAK * 0.92);
}

/** 各檔的最高速度 */
export const gearTop = (k, gear) => k.vmax * 1.05 * (gear / k.gears) ** 0.86;

function gearbox(c, k, dt) {
  const u = Math.abs(c.u);
  c.shift = Math.max(0, c.shift - dt);
  if (c.reverse) c.gear = 0;
  else {
    if (c.gear < 1) c.gear = 1;
    if (c.shift <= 0) {
      if (c.gear < k.gears && u > gearTop(k, c.gear) * 0.97) {
        c.gear++;
        c.shift = 0.11;
        c.shifted = 1;
      } else if (c.gear > 1 && u < gearTop(k, c.gear - 1) * 0.72) {
        c.gear--;
        c.shift = 0.05;
        c.shifted = -1;
      }
    }
  }
  const top = gearTop(k, Math.max(1, c.gear));
  const idle = 1000;
  const free = c.gasOn * (1 - Math.min(1, u / 9)) * 0.42; // 起步時離合器打滑，轉速先上去
  const want = Math.max(idle, (idle + (k.redline - idle) * clamp(Math.max(u / top, free) + c.spin * 0.12, 0, 1.03)) * (c.shift > 0.03 ? 0.86 : 1));
  c.rpm += (want - c.rpm) * Math.min(1, dt * 14);
}

function nitroStep(c, k, input, dt) {
  c.kick = Math.max(0, c.kick - dt);
  c.burst = Math.max(0, c.burst - dt);
  const pressed = input.nitro && !c.nitroHeld;
  if (!input.nitro) c.cool = (c.cool || 0) + dt;
  if (pressed) {
    if ((c.cool || 0) > 1.6) c.burstsLeft = k.nitro.bursts;
    if (c.nitro > 0.06 && c.burstsLeft > 0) {
      c.burst = 0.55; // 剛按下的一小段推力特別大
      c.burstsLeft--;
      c.kick = 0.4;
    }
    c.cool = 0;
  }
  c.nitroHeld = !!input.nitro;
  c.boosting = !!input.nitro && c.nitro > 0 && !c.reverse;
  if (!c.boosting) {
    c.nitro = Math.min(1, c.nitro + dt * 0.017); // 慢慢自動回充
    return 0;
  }
  c.nitro = Math.max(0, c.nitro - dt / k.nitro.last);
  if (c.nitro === 0) c.boosting = false;
  return k.nitro.thrust * (c.burst > 0 ? 1.55 : 1);
}

/**
 * 甩尾：按手煞車並轉向就開始，之後踩著油門、方向盤朝彎內就會繼續。
 * 車身角度用臨界阻尼彈簧平順地進出，方向盤控制彎的大小；直接交給輪胎公式會先甩過頭再彈回來。
 * slide 是介入程度 0～1，slideAng 是車頭比行進方向多轉的角度（右為正）。
 */
function slideStep(c, { gas, brake, steer, hand, speed }, dt) {
  c.slideSteer += (steer - c.slideSteer) * Math.min(1, dt * 9);
  if (hand && speed > 6 && !c.reverse && Math.abs(steer) > 0.15) {
    // 按著手煞車往另一邊打，就順勢換邊甩
    c.slideDir = Math.sign(steer);
    c.slideOff = 0;
  } else if (c.slideDir) {
    const keep = hand || (gas > 0.2 && steer * c.slideDir > 0.1);
    c.slideOff = keep ? 0 : c.slideOff + dt;
    // 用鍵盤修方向一定是點點放放，短暫鬆開不算結束；反打或踩煞車就提早收
    const wait = steer * c.slideDir < -0.1 || brake > 0.3 ? 0.08 : 0.22;
    if (c.slideOff > wait || speed < 5) c.slideDir = 0;
  }
  // 車身角度跟得比方向盤慢，點放方向鍵時車頭才不會跟著晃
  c.slideInto += (clamp(steer * c.slideDir, 0, 1) - c.slideInto) * Math.min(1, dt * 3);
  const into = c.slideInto;
  const loose = (0.92 + 0.08 * c.spec.drift) * (1.5 - 0.5 * c.spec.rear);
  const goal = c.slideDir * (hand ? 0.3 + 0.17 * into : 0.2 + 0.2 * into) * loose * clamp(speed / 14, 0.55, 1);
  const f = c.slideDir ? 7.5 : 6.5;
  c.slideRate += ((goal - c.slideAng) * f * f - c.slideRate * 2 * f) * dt;
  c.slideAng += c.slideRate * dt;
  const on = c.slideDir || Math.abs(c.slideAng) > 0.035;
  c.slide = clamp(c.slide + (on ? dt / 0.1 : -dt / 0.2), 0, 1);
  if (!c.slide) c.slideAng = c.slideRate = 0;
}

/** 前進一小步；input: gas、brake 0–1，steer -1–1（右為正），hand、nitro 布林 */
export function stepCar(c, input, dt) {
  const k = c.spec;
  const gas = clamp(input.gas || 0, 0, 1);
  const brake = clamp(input.brake || 0, 0, 1);
  const steerIn = clamp(input.steer || 0, -1, 1);
  const hand = !!input.hand;
  c.gasOn = gas;
  c.brakeOn = brake > 0.05 || hand;

  const speed = Math.hypot(c.u, c.w);
  const beta = speed > 4 ? Math.atan2(c.w, Math.max(0.5, Math.abs(c.u))) : 0;
  const mu = k.mu * c.gripScale;
  const load = G + k.aero * c.u * c.u * G;

  // ---------- 方向盤 ----------
  slideStep(c, { gas, brake, steer: steerIn, hand, speed }, dt);
  const lim = steerLimit(k, c.u, c.gripScale);
  const sliding = Math.abs(beta) > 0.14;
  // 車尾甩出去時自動反打一部分，鍵盤也救得回來；甩尾車反打得更準
  const assist = beta * (0.5 + 0.16 * k.drift) * clamp((speed - 5) / 8, 0, 1);
  const damp = sliding ? c.yaw * 0.1 * (1 - Math.abs(steerIn) * 0.7) : 0;
  const want = clamp(steerIn * lim + assist - damp, -0.66, 0.66);
  const rate = (3.4 + 9 / (1 + speed * 0.12)) * k.agility;
  c.steer += clamp(want - c.steer, -rate * dt, rate * dt);

  // ---------- 前後向力 ----------
  gearbox(c, k, dt);
  const push = nitroStep(c, k, input, dt);
  const u = c.u;
  let drive = 0;
  let stop = 0;
  c.reverse = c.reverse && u < 1 && !(gas > 0);
  if (gas > 0) {
    if (u < -0.3) stop = k.brake * gas;
    else if (c.shift <= 0.03 || c.gear < 1) {
      const top = k.vmax * (c.boosting ? NITRO_TOP : 1);
      drive = Math.min(k.launch, k.power / Math.max(u, 1)) * gas * c.power;
      if (u > top * 0.985) drive *= clamp((top * 1.01 - u) / (top * 0.025), 0, 1);
    }
  }
  if (brake > 0) {
    if (u > 0.5) stop = k.brake * brake;
    else {
      c.reverse = true;
      drive = u > -8 ? -4.5 * brake : 0;
    }
  }
  const dragK = c.boosting ? k.drag / NITRO_TOP ** 3 : k.drag;
  const drag = dragK * u * Math.abs(u) + 0.12 * clamp(u, -1, 1) + (gas < 0.05 && !c.reverse ? 0.9 * clamp(u / 8, -1, 1) : 0);
  const slope = -G * 0.75 * c.grade * Math.cos(wrapAngle(c.heading - (c.roadHeading ?? c.heading)));

  // ---------- 重心轉移與輪胎 ----------
  const move = clamp((c.ax / G) * 0.13, -0.17, 0.13);
  const muF = mu * 0.985;
  const muR = mu * k.rear * (hand && speed > 4 ? 0.52 : 1) * 1.04;
  const nf = muF * load * (k.lr / k.base - move);
  const nr = muR * load * (k.lf / k.base + move);
  let rx = drive - stop * 0.4 * Math.sign(u || 1);
  const fx = -stop * 0.6 * Math.sign(u || 1);
  // 穩定控制：甩太大時收一點油
  if (rx > 0 && Math.abs(beta) > 0.5) rx *= clamp(1.9 - Math.abs(beta) * 1.8, 0.2, 1);
  c.spin = 0;
  const rearMax = nr * 0.97;
  if (Math.abs(rx) > rearMax) {
    c.spin = clamp(Math.abs(rx) / rearMax - 1, 0, 1);
    rx = Math.sign(rx) * rearMax;
  }
  if (hand && speed > 1 && !c.slideDir) rx -= Math.sign(u) * nr * 0.45;
  const circle = (f, n) => Math.sqrt(Math.max(0.12, 1 - Math.min(1, (f / n) ** 2) * 0.86));

  const slow = clamp((speed - 1.2) / 3.2, 0, 1); // 很慢時改用純幾何轉向，避免側滑角公式發散
  const den = Math.max(2.2, Math.abs(u));
  const dir = u < -0.3 ? -1 : 1;
  const af = Math.atan2(c.w + k.lf * c.yaw, den) - c.steer * dir;
  const ar = Math.atan2(c.w - k.lr * c.yaw, den);
  const fy = -nf * tyre(af) * circle(fx, nf);
  const ry = -nr * tyre(ar) * circle(rx, nr);

  const cs = Math.cos(c.steer);
  const sn = Math.sin(c.steer);
  let ax = fx * cs - fy * sn + rx - drag + slope + push;
  let ay = fy * cs + fx * sn + ry;
  if (c.slide > 0 && speed > 2) {
    const ux = c.u / speed;
    const wx = c.w / speed;
    // 方向盤決定往彎內拉的力，車身角度只多給一點；斜著滑會稍微掉速，按著手煞車掉得多一點
    const pull = clamp(0.62 * c.slideSteer + 0.75 * c.slideAng, -0.96, 0.96) * mu * load;
    let lat = clamp(pull, -1.7 * speed, 1.7 * speed);
    // 順著路的彎度輕輕帶一把：山路很窄，全靠鍵盤修正會一直擦到護欄
    if (c.slideDir && c.roadHeading !== undefined) {
      const off = wrapAngle(c.heading + beta - c.roadHeading);
      const room = c.roadHalf ? clamp(c.d / c.roadHalf, -1, 1) : 0;
      const need = speed * speed * (c.roadK || 0) - speed * (off * 2.4 + room * 0.5);
      if (Math.abs(off) < 1) lat += (clamp(need, -mu * load, mu * load) - lat) * 0.45;
    }
    const scrub = Math.abs(c.slideAng) * (hand ? 12 : 9) * (1.25 - 0.3 * k.keep);
    const along = rx + fx - drag + slope + push - scrub;
    ax += (along * ux - lat * wx - ax) * c.slide;
    ay += (along * wx + lat * ux - ay) * c.slide;
  }

  const inertia = k.lf * k.lr * (1.18 - 0.16 * k.agility);
  const torque = k.lf * (fy * cs + fx * sn) - k.lr * ry;
  c.u += (ax + c.w * c.yaw) * dt;
  c.w += (ay - c.u * c.yaw) * dt;
  c.yaw += (torque / inertia) * dt;
  // 側滑角的上限：不會打轉到完全失控
  if (speed > 6) {
    const over = Math.abs(beta) - 0.56;
    if (over > 0) {
      c.yaw += Math.sign(beta) * Math.min(over, 0.3) * 60 * dt;
      c.w *= 1 - Math.min(0.5, over * 5) * 3 * dt;
    }
  }
  c.yaw *= 1 - clamp((sliding ? 0.5 : 0.9) + (Math.abs(c.yaw) > 2.4 ? 5 : 0), 0, 8) * dt;
  if (c.slide > 0 && speed > 2) {
    // 車頭轉速 = 行進方向的轉速 + 車身角度的變化
    const path = (ay * c.u - ax * c.w) / (speed * speed);
    const want = path + c.slideRate + 6 * (c.slideAng + beta);
    c.yaw += (want - c.yaw) * Math.min(1, 26 * dt) * c.slide;
  }
  if (slow < 1) {
    const kin = (c.u * Math.tan(c.steer)) / k.base;
    c.yaw = c.yaw * slow + kin * (1 - slow);
    c.w = c.w * (slow + (1 - slow) * (1 - Math.min(1, dt * 12)));
  }
  if (stop > 0 && Math.abs(c.u) < 0.4 && brake + gas < 1.5 && !c.reverse && gas < 0.05) c.u = 0;

  // ---------- 位置 ----------
  c.heading = wrapAngle(c.heading + c.yaw * dt);
  const sh = Math.sin(c.heading);
  const ch = Math.cos(c.heading);
  c.x += (sh * c.u + ch * c.w) * dt;
  c.z += (-ch * c.u + sh * c.w) * dt;
  c.wheel += (c.u / k.car.wheel) * dt;

  // ---------- 甩尾判定與集氣 ----------
  c.slip = Math.abs(beta);
  const deep = c.slip > 0.17 && c.u > 7;
  if (deep) {
    c.driftTime += dt;
    if (c.driftTime > 0.12) {
      c.drifting = true;
      const gain = clamp((c.slip - 0.1) * 2.2, 0.15, 1) * clamp(c.u / 24, 0.4, 1.4);
      c.nitro = Math.min(1, c.nitro + dt * 0.15 * gain * k.charge / k.tank);
      c.driftScore += dt * gain * 40;
    }
  } else {
    c.driftTime = Math.max(0, c.driftTime - dt * 3);
    if (c.driftTime === 0 || c.slip < 0.09) {
      c.drifting = false;
      c.driftTime = 0;
    }
  }
  const e = Math.min(1, dt * 12);
  c.ax += (ax - c.ax) * e;
  c.ay += (ay - c.ay) * e;
}

export const speedOf = (c) => Math.hypot(c.u, c.w);
/** 世界座標的速度 */
export function velocity(c, out) {
  const sh = Math.sin(c.heading);
  const ch = Math.cos(c.heading);
  out.x = sh * c.u + ch * c.w;
  out.z = -ch * c.u + sh * c.w;
  return out;
}
export function setVelocity(c, vx, vz) {
  const sh = Math.sin(c.heading);
  const ch = Math.cos(c.heading);
  c.u = sh * vx - ch * vz;
  c.w = ch * vx + sh * vz;
}
