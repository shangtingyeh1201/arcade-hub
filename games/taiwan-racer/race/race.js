import { LEVELS, RIVALS, TICK, RANK_BONUS, STYLE_CAP, clamp, seeded, wrapAngle } from '../config.js';
import { SHOULDER } from '../tracks/spline.js';
import { buildSpec, cleanSetup, CARS, TYRES, RIMS, NITROS, LIVERIES } from '../vehicles/specs.js';
import { createCar, stepCar, speedOf } from '../physics/car.js';
import { keepOnTrack, collide } from '../physics/contact.js';
import { racingLine, estimateTime, speedPlan, sampleLine } from '../ai/line.js';
import { Driver, balance } from '../ai/driver.js';

/**
 * 一場比賽：排位、倒數、起步判定、圈數、名次、計分。完全不碰畫面，測試可以直接跑。
 * phase：ready（等點火）→ count（倒數）→ run → done（玩家完賽）
 */
export const RIVAL_NAMES = ['阿海', '小鹿', '老街王', '晴天', '飛魚'];
const HOLD = 0.55; // 「1」之後多久內踩下油門算完美起步

const lines = new WeakMap();
const lineOf = (track) => {
  if (!lines.has(track)) lines.set(track, racingLine(track));
  return lines.get(track);
};

export class Race {
  /** @param {any} options emit(名稱, 內容) 會收到倒數、碰撞、過圈與完賽 */
  constructor({ track, setup, level = 'mid', wet = false, rubber = true, laps, seed = 1, emit = () => {}, autopilot = false }) {
    this.track = track;
    this.level = LEVELS.find((l) => l.id === level) || LEVELS[1];
    this.wet = wet;
    this.laps = track.closed ? laps || track.meta.laps?.[0] || 1 : 1;
    this.emit = emit;
    this.rubber = rubber;
    this.rng = seeded(seed);
    this.line = lineOf(track);
    this.total = track.closed ? track.length * this.laps : track.finish - track.start;
    this.phase = 'ready';
    this.clock = 0;
    this.count = 3;
    this.timer = 0;
    this.acc = 0;
    this.alpha = 0;
    this.style = 0;
    this.clean = 0;
    this.launch = null;
    this.plan = null;
    this.cars = [];
    this.grid(setup, autopilot);
    this.rank();
  }

  grid(setup, autopilot) {
    const { rng, level } = this;
    const fits = this.rivalSetups(cleanSetup(setup));
    const slots = RIVALS + 1;
    // 以玩家的車和標準車款的平均當基準：選好車有優勢，但對手不會差太遠
    const { line, track, wet } = this;
    const pace = { grip: level.grip, power: level.power };
    const base = [cleanSetup(setup), cleanSetup({ car: 'gt', tyre: wet ? 'rain' : 'semi' })];
    const goal = base.reduce((sum, f) => sum + estimateTime(track, line, buildSpec(f, { wet }), pace), 0) / base.length;
    for (let i = 0; i < slots; i++) {
      const isPlayer = i === slots - 1; // 玩家從最後一位出發
      const fit = isPlayer ? cleanSetup(setup) : fits[i];
      const car = createCar(buildSpec(fit, { wet: this.wet }), {
        id: i, isPlayer, name: isPlayer ? '你' : RIVAL_NAMES[i], setup: fit,
        lap: 0, progress: 0, best: null, lapStart: 0, finished: null, place: i + 1, hits: 0, off: 0
      });
      const row = Math.floor(i / 2);
      const side = i % 2 ? 1 : -1;
      const spot = this.track.wrap(this.track.start - 7 - row * 8.5 - (i % 2) * 4);
      this.put(car, spot, side * Math.min(2.7, this.track.at(spot, {}).half - 1.15));
      car.travel = -(7 + row * 8.5 + (i % 2) * 4);
      car.prev = { x: car.x, y: car.y, z: car.z, heading: car.heading };
      if (!isPlayer || autopilot) {
        const spread = isPlayer ? 1 : 0.985 + i * 0.011 + (rng() - 0.5) * 0.008; // 前排稍快，隊伍才會慢慢拉開
        const { grip, power } = isPlayer ? pace : balance(track, line, car.spec, goal * spread, pace);
        car.driver = new Driver(track, line, car, {
          grip,
          power,
          slip: level.slip,
          react: level.react[0] + rng() * (level.react[1] - level.react[0]),
          rng,
          name: car.name,
          assist: this.rubber && !isPlayer
        });
      }
      this.cars.push(car);
    }
    this.player = this.cars[slots - 1];
  }

  /** 對手的車：車款輪流，配備適合路況，外觀盡量不重複 */
  rivalSetups(mine) {
    const { rng } = this;
    const pick = (list) => list[Math.floor(rng() * list.length)];
    const order = ['hyper', 'proto', 'jdm', 'gt', CARS[Math.floor(rng() * CARS.length)].id];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const looks = [];
    for (const l of LIVERIES) l.colors.forEach((_, c) => looks.push([l.id, c]));
    return order.map((car) => {
      let look;
      do look = looks.splice(Math.floor(rng() * looks.length), 1)[0];
      while (look[0] === mine.livery && look[1] === mine.color);
      return cleanSetup({
        car, tyre: this.wet ? pick([TYRES[0], TYRES[3], TYRES[3]]).id : pick([TYRES[0], TYRES[1], TYRES[1], TYRES[2]]).id,
        rim: pick(RIMS).id, nitro: pick(NITROS).id, livery: look[0], color: look[1]
      });
    });
  }

  /** 把車放在賽道的某個位置，車頭朝前 */
  put(car, s, d) {
    const p = this.track.place(s, d);
    car.x = p.x;
    car.y = p.y;
    car.z = p.z;
    car.s = s;
    car.d = d;
    car.heading = Math.atan2(p.tx, -p.tz);
    car.roadHeading = car.heading;
    car.roadHalf = p.half;
    car.u = 0;
    car.w = 0;
    car.yaw = 0;
    car.steer = 0;
    car.drifting = false;
    car.slide = car.slideDir = car.slideAng = car.slideRate = car.slideSteer = car.slideInto = 0;
    car.driftTime = 0;
    car.boosting = false;
    car.reverse = false;
    if (car.driver) {
      car.driver.offset = d;
      car.driver.lane = null;
      car.driver.stuck = 0;
    }
  }

  /** 按下點火 */
  ignite() {
    if (this.phase !== 'ready') return;
    this.phase = 'count';
    this.count = 3;
    this.timer = 0;
    this.emit('ignite');
  }

  /** R 鍵：放回附近的賽道中央，速度歸零再給一點起步速度 */
  respawn(car = this.player) {
    if (this.phase !== 'run' && this.phase !== 'done') return;
    let d = clamp(car.d * 0.3, -2, 2);
    // 旁邊剛好有車就換一邊
    for (const o of this.cars) if (o !== car && Math.abs(this.track.delta(car.s, o.s)) < 6 && Math.abs(o.d - d) < 2.3) d = o.d > 0 ? -2.6 : 2.6;
    this.put(car, car.s, clamp(d, -car.roadHalf + 1.2, car.roadHalf - 1.2));
    car.u = 7;
    car.ghost = 1.6; // 剛復位時不和別人碰撞
    car.prev = { x: car.x, y: car.y, z: car.z, heading: car.heading };
    this.emit('respawn', car);
  }

  /** 每格畫面呼叫一次；內部固定以 1/120 秒前進 */
  update(dt, input) {
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      this.tick(TICK, input);
    }
    this.alpha = this.acc / TICK;
  }

  tick(dt, input) {
    if (this.phase === 'ready') {
      this.idle(dt, input);
      return;
    }
    if (this.phase === 'count') {
      this.idle(dt, input);
      this.timer += dt;
      const gasOn = (input?.gas || 0) > 0.5;
      if (gasOn && this.gasAt === undefined) this.gasAt = this.timer;
      if (!gasOn) this.gasAt = undefined;
      const left = 3 - Math.floor(this.timer);
      if (left !== this.count) {
        this.count = left;
        if (left > 0) this.emit('count', left);
      }
      if (this.timer === dt) this.emit('count', 3);
      if (this.timer >= 3) this.go();
      return;
    }

    this.clock += dt;
    this.odd = !this.odd;
    const { cars, track, player } = this;
    for (const c of cars) {
      const p = c.prev;
      p.x = c.x;
      p.y = c.y;
      p.z = c.z;
      p.heading = c.heading;
      if (c.ghost > 0) c.ghost -= dt;
    }
    for (const c of cars) {
      let use = input;
      if (c.driver) {
        c.driver.car = c;
        // 駕駛判斷每秒 60 次就夠，物理仍是 120 次
        use = this.odd || !c.driver.input.ready ? c.driver.drive(dt * 2, cars, player.travel - c.travel) : c.driver.input;
        c.driver.input.ready = true;
        if (!c.isPlayer && this.clock < c.driver.react) use = IDLE;
        if (c.driver.stuck > 2.5) {
          c.driver.stuck = 0;
          this.respawn(c);
        }
        if (c.finished !== null) {
          use = c.driver.input;
          this.coast(c, use);
        }
      }
      if (c === player && this.launch && this.launch.time > 0) {
        this.launch.time -= dt;
        c.gripScale = this.launch.grade === 'early' ? 0.62 : 1;
        if (this.launch.grade === 'perfect') c.u += 5.5 * dt * (use.gas || 0);
        else if (this.launch.grade === 'good') c.u += 2.4 * dt * (use.gas || 0);
        if (this.launch.grade === 'early') c.spin = 1;
        if (this.launch.time <= 0) c.gripScale = 1;
      }
      // 緊跟在前車後面會吃到尾流
      c.draft = this.drafting(c);
      if (c.draft > 0) {
        c.u += c.draft * 1.5 * dt;
        c.nitro = Math.min(1, c.nitro + c.draft * 0.035 * dt);
      }
      stepCar(c, use || IDLE, dt);
    }
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        if (cars[i].ghost > 0 || cars[j].ghost > 0) continue;
        const f = collide(cars[i], cars[j]);
        if (f > 0.8) this.emit('bump', { force: f, a: cars[i], b: cars[j] });
        if (f > 2.5 && (cars[i] === player || cars[j] === player)) player.hits++;
      }
    }
    for (const c of cars) {
      const before = c.s;
      const hit = keepOnTrack(c, track);
      if (hit > 0.6) {
        this.emit('wall', { force: hit, car: c });
        if (hit > 2.5 && c === player) player.hits++;
      }
      this.advance(c, track.delta(before, c.s), dt);
    }
    if (player.finished === null) this.style = Math.min(STYLE_CAP, player.driftScore / 6);
    this.rank();
  }

  idle(dt, input) {
    // 起跑前只有引擎會動
    for (const c of this.cars) {
      const gas = c.isPlayer ? input?.gas || 0 : 0.25 + 0.2 * Math.sin(this.timer * 7 + c.id * 2);
      c.gasOn = gas;
      c.rpm += ((this.phase === 'ready' ? 900 : 1000 + (c.spec.redline - 1000) * gas * 0.8) - c.rpm) * Math.min(1, dt * 6);
      c.brakeOn = true;
    }
  }

  go() {
    this.phase = 'run';
    this.clock = 0;
    // 倒數快結束時踩油門最準；太早踩輪胎會空轉
    let grade = 'normal';
    if (this.gasAt !== undefined) {
      const held = 3 - this.gasAt;
      grade = held <= HOLD ? 'perfect' : held <= 1.15 ? 'good' : 'early';
    }
    this.launch = { grade, time: grade === 'perfect' ? 1.3 : grade === 'good' ? 1 : grade === 'early' ? 0.9 : 0 };
    this.emit('go', grade);
  }

  drafting(c) {
    if (c.u < 25) return 0;
    let best = 0;
    for (const o of this.cars) {
      if (o === c) continue;
      const gap = this.track.delta(c.s, o.s);
      if (gap > 4.5 && gap < 22 && Math.abs(o.d - c.d) < 1.2) best = Math.max(best, 1 - gap / 24);
    }
    return best;
  }

  /** 累計里程並判定過線 */
  advance(c, moved, dt) {
    if (Math.abs(moved) < 30) c.travel += moved;
    const going = moved / dt;
    c.wrong = going < -3 ? (c.wrong || 0) + dt : 0;
    if (c.finished !== null) return;
    const lap = this.track.closed ? Math.floor(c.travel / this.track.length) : 0;
    if (this.track.closed && lap > c.lap && lap < this.laps) {
      const time = this.clock - c.lapStart;
      c.lap = lap;
      c.lapStart = this.clock;
      if (c.best === null || time < c.best) c.best = time;
      this.emit('lap', { car: c, lap, time });
    }
    if (c.travel >= this.total) {
      // 換算到剛好過線的瞬間，成績才準到千分之一秒
      c.finished = this.clock - (going > 1 ? (c.travel - this.total) / going : 0);
      if (this.track.closed) {
        const time = c.finished - c.lapStart;
        if (c.best === null || time < c.best) c.best = time;
      }
      c.lap = this.laps;
      if (c === this.player) this.finish();
    }
  }

  finish() {
    this.phase = 'done';
    const c = this.player;
    if (!c.driver) {
      c.driver = new Driver(this.track, this.line, c, { grip: 0.7, rng: this.rng, assist: false });
    }
    this.rank();
    this.emit('finish', this.result());
  }

  /** 完賽後慢慢減速滑行 */
  coast(c, use) {
    use.nitro = false;
    const left = this.track.closed ? 999 : this.track.length - 14 - c.s;
    const max = this.track.closed ? 28 : Math.sqrt(Math.max(0, 2 * 9 * (left - 6 - c.id * 6)));
    if (c.u > max) {
      use.gas = 0;
      use.brake = clamp((c.u - max) * 0.25, 0.1, 1);
    }
    if (left < 40 && max < 1) {
      use.gas = 0;
      use.brake = c.u > 0.3 ? 0.6 : 0;
    }
    if (c.driver) c.driver.stuck = 0;
  }

  rank() {
    this.order = [...this.cars].sort((a, b) => {
      if (a.finished !== null || b.finished !== null) return (a.finished ?? Infinity) - (b.finished ?? Infinity) || b.travel - a.travel;
      return b.travel - a.travel;
    });
    this.order.forEach((c, i) => { c.place = i + 1; });
  }

  get percent() {
    return clamp(this.player.travel / this.total, 0, 1);
  }

  /** 成績單；還沒到終點的對手用目前的平均速度估算完賽時間 */
  result() {
    const p = this.player;
    const rows = this.order.map((c) => {
      if (c.finished !== null) return { name: c.name, isPlayer: c.isPlayer, time: c.finished, car: c.spec.car.name, sure: true };
      const pace = Math.max(8, c.travel / Math.max(1, this.clock));
      return { name: c.name, isPlayer: c.isPlayer, time: this.clock + (this.total - c.travel) / pace, car: c.spec.car.name, sure: false };
    });
    const place = p.place;
    const par = (this.track.meta.par || 180) * this.laps;
    const score = scoreFor({ time: p.finished, par, level: this.level, place, style: this.style });
    return { place, time: p.finished, bestLap: this.track.closed ? p.best : null, style: Math.round(this.style), score, rows, hits: p.hits, launch: this.launch?.grade };
  }

  /** 前方急彎提醒：side 為方向，brake 表示照現在的速度會來不及 */
  warning() {
    const { player: p, track, line } = this;
    this.plan ??= speedPlan(track, line, p.spec, 0.92);
    if (p.u < 12) return null;
    let most = 0;
    let at = 0;
    for (let q = 6; q < 16 + p.u * 1.9; q += 6) {
      const k = sampleLine(line, line.k, track.wrap(p.s + q));
      if (Math.abs(k) > Math.abs(most)) {
        most = k;
        at = q;
      }
    }
    const brake = p.u > sampleLine(line, this.plan, track.wrap(p.s + p.u * 0.25)) * 1.06;
    if (Math.abs(most) < (brake ? 0.008 : 0.024) || (!brake && at < 8)) return null;
    return { side: Math.sign(most), brake };
  }

  speed(c = this.player) {
    return speedOf(c) * 3.6;
  }

  /** 內插後的車身姿態，給畫面用 */
  pose(c, out) {
    const t = this.phase === 'run' || this.phase === 'done' ? this.alpha : 1;
    const p = c.prev;
    out.x = p.x + (c.x - p.x) * t;
    out.y = p.y + (c.y - p.y) * t;
    out.z = p.z + (c.z - p.z) * t;
    out.heading = p.heading + wrapAngle(c.heading - p.heading) * t;
    return out;
  }

  /** 車子離護欄的距離（測試用） */
  clearance(c) {
    return c.roadHalf + SHOULDER - Math.abs(c.d);
  }
}

const IDLE = { gas: 0, brake: 0, steer: 0, hand: false, nitro: false };

/** 分數 = 標準時間 ÷ 你的時間 × 難度倍率，再加名次與甩尾獎勵 */
export function scoreFor({ time, par, level, place, style }) {
  if (!(time > 0)) return 0;
  return Math.max(0, Math.round((10000 * par * level.mult) / time) + (RANK_BONUS[place - 1] || 0) + Math.round(Math.min(STYLE_CAP, style)));
}
