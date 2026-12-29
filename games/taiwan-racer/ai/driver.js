import { clamp, wrapAngle, RUBBER } from '../config.js';
import { SHOULDER } from '../tracks/spline.js';
import { steerLimit } from '../physics/car.js';
import { sampleLine, speedPlan, estimateTime } from './line.js';

/** AI 賽車手：跟著走線開，前面有車就換到比較空的位置超過去。 */
const LANES = [-0.86, -0.43, 0, 0.43, 0.86];
const P = {};

/**
 * 替不同車款找出能跑出相近時間的抓地力與油門比例，比賽才不會一開始就被某一台甩開。
 * 只會少用車子的能力，不會給 AI 額外的馬力。
 */
export function balance(track, line, spec, goal, start) {
  let { grip, power } = start;
  for (let k = 0; k < 7; k++) {
    const t = estimateTime(track, line, spec, { grip, power });
    const f = t / goal;
    if (Math.abs(f - 1) < 0.004) break;
    grip = clamp(grip * f ** 1.1, 0.5, 0.97);
    power = clamp(power * f ** 1.3, 0.5, 1);
  }
  return { grip, power };
}

export class Driver {
  constructor(track, line, car, { grip = 0.9, power = 1, slip = 0, react = 0.2, rng = Math.random, name = '', assist = true } = {}) {
    this.track = track;
    this.line = line;
    this.car = car;
    this.grip = grip;
    this.power = power;
    this.slip = slip;
    this.react = react;
    this.rng = rng;
    this.name = name;
    this.rubber = assist;
    this.plan = speedPlan(track, line, car.spec, this.grip);
    this.offset = car.d; // 目前打算走的左右位置
    this.want = car.d;
    this.lane = null; // null 表示走標準走線
    this.think = rng() * 0.15;
    this.stuck = 0;
    this.error = 0; // 失誤剩餘時間
    this.pace = 1;
    this.input = { gas: 0, brake: 0, steer: 0, hand: false, nitro: false };
  }

  /** 前方一段距離內最急的彎 */
  bendAhead(from, to) {
    let most = 0;
    for (let q = from; q <= to; q += 8) most = Math.max(most, Math.abs(sampleLine(this.line, this.line.k, this.track.wrap(this.car.s + q))));
    return most;
  }

  chooseLane(cars) {
    const { car, track, line } = this;
    const u = Math.max(5, car.u);
    const ahead = clamp(u * 0.9, 14, 55);
    const at = track.wrap(car.s + ahead * 0.6);
    const ideal = sampleLine(line, line.d, at);
    const half = track.at(at, P).half - 0.55;
    const bend = this.bendAhead(0, ahead);
    const cost = (d) => {
      // 離走線越遠、彎越急，代價越高
      let sum = Math.abs(d - ideal) * (0.11 + bend * 9) + Math.abs(d - this.offset) * 0.05;
      for (const o of cars) {
        if (o === car) continue;
        const gap = track.delta(car.s, o.s);
        if (gap < -7 || gap > ahead + 12) continue;
        const side = Math.abs(o.d - d);
        const width = (car.spec.car.wid + o.spec.car.wid) / 2 + 0.55;
        if (side > width + 0.6) continue;
        const block = clamp((width + 0.6 - side) / 0.9, 0, 1);
        if (gap < 5.4) sum += block * 9; // 旁邊有車，不能擠過去
        else {
          const closing = u - o.u;
          const eta = closing > 0.3 ? (gap - 5) / closing : 99;
          sum += block * (eta < 4 ? 4.5 - eta * 0.8 : 0.9 * clamp(1 - gap / (ahead + 12), 0, 1));
        }
      }
      return sum;
    };
    let best = cost(clamp(ideal, -half, half)) - 0.12;
    let pick = null;
    for (const l of LANES) {
      const c = cost(l * half) + 0.18;
      if (c < best) {
        best = c;
        pick = l;
      }
    }
    // 差不多就維持原本的選擇，不要左右搖擺
    if (this.lane !== null && pick !== this.lane && cost(this.lane * half) < best + 0.35) pick = this.lane;
    this.lane = pick;
  }

  /** 每個物理步驟呼叫一次，回傳駕駛輸入 */
  drive(dt, cars, playerGap = 0) {
    const { car, track, line, input } = this;
    const k = car.spec;
    const u = Math.max(0, car.u);

    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.15;
      this.chooseLane(cars);
      this.pace = this.rubber ? 1 + clamp((playerGap / 130) * RUBBER, -RUBBER, RUBBER) : 1;
      if (this.error <= 0 && this.rng() < this.slip * 0.15) this.error = 0.5 + this.rng() * 0.7;
      const straight = this.bendAhead(4, clamp(u * 2.4, 50, 170)) < 0.0052;
      if (!this.boost) this.boost = straight && car.nitro > 0.42 + this.rng() * 0.3 && u > 14;
      else if (!straight || car.nitro < 0.05) this.boost = false;
    }
    this.error -= dt;

    // ---------- 方向 ----------
    const look = clamp(u * 0.36 + 4.5, 7, 32);
    const at = track.wrap(car.s + look);
    const spot = track.at(at, P);
    const half = spot.half - 0.55;
    const ideal = this.lane === null ? sampleLine(line, line.d, at) : this.lane * half;
    this.want = clamp(ideal, -half, half);
    const move = (2.2 + u * 0.1) * dt;
    this.offset = this.lane === null && Math.abs(this.want - this.offset) < 1.2
      ? this.want
      : this.offset + clamp(this.want - this.offset, -move, move);
    const tx = spot.x - spot.tz * this.offset - car.x;
    const tz = spot.z + spot.tx * this.offset - car.z;
    const dist = Math.max(3, Math.hypot(tx, tz));
    const aim = wrapAngle(Math.atan2(tx, -tz) - car.heading);
    const bend = (2 * Math.sin(aim)) / dist;
    const lat = Math.abs(bend) * u * u;
    const angle = bend * k.base + Math.sign(bend) * Math.min(0.05, lat * 0.0016) + (bend * u - car.yaw) * 0.045;
    input.steer = clamp(angle / steerLimit(k, u, car.gripScale), -1, 1);

    // ---------- 速度 ----------
    const ahead = track.wrap(car.s + u * 0.1 + 1);
    let target = sampleLine(line, this.plan, ahead) * this.pace;
    // 不在標準走線上時，彎會變急，速度跟著降
    const off = Math.abs(car.d - sampleLine(line, line.d, car.s));
    target *= 1 - clamp(off * Math.min(1, this.bendAhead(0, 26) * 26) * 0.032, 0, 0.26);
    if (this.error > 0) target *= 0.86;
    // 前車太近又沒有地方超，就跟著它的速度
    for (const o of cars) {
      if (o === car) continue;
      const gap = track.delta(car.s, o.s);
      if (gap < 1 || gap > 6 + u * 0.4) continue;
      const wide = (k.car.wid + o.spec.car.wid) / 2;
      if (Math.abs(o.d - car.d) > wide + 0.1) continue;
      const room = gap - (k.car.len + o.spec.car.len) / 2;
      target = Math.min(target, Math.max(3, o.u + Math.max(-4, room * 1.1 - 0.6)));
    }
    const diff = target - u;
    input.gas = diff > 0.2 ? clamp(0.35 + diff * 0.5, 0, 1) * this.power * (this.pace > 1 ? 1 : 0.985) : 0;
    input.brake = diff < -0.7 ? clamp(-diff * 0.3, 0.12, 1) : 0;
    if (Math.abs(car.slip) > 0.3) input.gas *= 0.45;
    input.hand = false;
    input.nitro = !!this.boost && diff > -0.5;
    if (input.nitro) input.gas = 1;

    // ---------- 卡住 ----------
    const facing = Math.abs(wrapAngle(car.heading - (car.roadHeading ?? car.heading)));
    if (u < 2.2 || facing > 1.9) this.stuck += dt;
    else this.stuck = Math.max(0, this.stuck - dt * 2);
    return input;
  }

  /** 目前位置是否貼著護欄（除錯與測試用） */
  get scraping() {
    return Math.abs(this.car.d) > (this.car.roadHalf ?? 9) + SHOULDER - this.car.spec.car.wid * 0.55;
  }
}
