import { SCORE, TARGET_SPEED, DEADLINE_MIN, GIVEUP_MIN } from '../config.js';
import { clamp, wrap, along, nearestOn, makeRng, hash } from '../map/geom.js';
import { matchEdge } from '../map/graph.js';
import { findPath, makeRoute, spanAt, jamAt } from '../map/pathfind.js';
import { Signals } from './signals.js';
import { Scooter, BIKE } from './scooter.js';
import { Traffic } from './traffic.js';
import { overlap } from './collision.js';
import { RuleBook } from './rules.js';

/** 相對速度低於約 7 km/h 只算輕碰，不記擦撞 */
const HIT_FORCE = 2;
const HIT_LABEL = { bus: '擦撞公車', taxi: '擦撞計程車', scooter: '擦撞機車' };

/**
 * 一局遊戲的完整模擬，不碰 DOM，因此測試腳本可以在 Node 直接跑完整條路線。
 * 對外用 emit(事件名, 資料) 通知畫面與音效。
 */
export class World {
  constructor({ graph, route, diff, length, conf = {}, weather = 'sunny', seed = 1, emit = () => {}, trafficScale = 1 }) {
    this.graph = graph;
    this.route = route;
    this.diff = diff;
    this.length = length;
    this.conf = { bus: 1, taxi: 1, scooter: 1, parked: 1, pace: 1, ...conf };
    this.emit = emit;
    this.rng = makeRng(seed);
    this.trafficScale = trafficScale;
    this.time = 0;
    this.state = 'riding';
    this.progress = 0;
    this.baseLen = route.len;
    this.doneLen = 0;

    // 遊戲時鐘：路線長度決定要加速幾倍
    this.clock = length.startMin;
    this.clockRate = (DEADLINE_MIN - length.startMin) / ((route.len / TARGET_SPEED) * this.conf.pace * diff.time);

    this.signals = new Signals(graph, route);
    const first = route.spans[0];
    const e = first.e;
    this.player = new Scooter(graph, e, first.s0, clamp(e.hw - 2.2, e.lane0 + 0.8, e.hw - 1));
    this.playerBody = { isPlayer: true, len: BIKE.len, wid: BIKE.wid, v: 0, blink: 0 };
    this.blink = 0;
    this.syncBody();

    this.weather = weather;
    this.rainTo = weather === 'rain' ? 1 : 0;
    this.rain = this.rainTo;
    this.weatherTimer = 25 + this.rng() * 50;

    this.crashes = 0;
    this.squeezes = 0;
    this.hardBrakes = 0;
    this.crashCool = 0;
    this.squeezeCool = 0;
    this.brakeHold = 0;
    this.offRoute = 0;
    this.avg = (route.len * this.clockRate) / (DEADLINE_MIN - 1 - length.startMin); // 開局先假設能提早一分鐘到
    this.peds = [];
    this.parked = [];
    this.pedCheck = new Map();
    this.makeRoadside();
    this.rules = new RuleBook(this);
    this.traffic = new Traffic(this);
    this.traffic.fill();
  }

  get remaining() { return Math.max(0, this.route.len - this.progress); }
  /** 遲到幾分鐘，以打卡鐘顯示的分鐘計 */
  get late() { return Math.max(0, Math.floor(this.clock) - DEADLINE_MIN); }
  /** 預估到達的遊戲時間（分） */
  get eta() { return this.clock + (this.remaining / clamp(this.avg, 3.2, 14)) * this.clockRate; }
  get grip() { return 1 - 0.3 * this.rain - (this.inPuddle ? 0.22 : 0); }
  /** 0 順暢、1 車多、2 壅塞 */
  get jam() { return jamAt(this.route, this.progress + 40); }
  get mult() { return this.diff.score * this.length.score; }

  jamNear(v) {
    const p = this.player;
    return jamAt(this.route, this.progress + (v.x - p.x) * Math.cos(p.h) + (v.y - p.y) * Math.sin(p.h));
  }

  syncBody() {
    const b = this.playerBody;
    const p = this.player;
    b.x = p.x;
    b.y = p.y;
    b.hx = Math.cos(p.h);
    b.hy = Math.sin(p.h);
    b.v = p.v;
    b.blink = this.blink;
  }

  /** 沿路線預先擺違停車與水窪，位置固定可重現 */
  makeRoadside() {
    this.parkedAll = [];
    this.puddles = [];
    for (let d = 60; d < this.route.len - 40; d += 46) {
      const sp = spanAt(this.route, d);
      const e = sp.e;
      const s = sp.s0 + d - sp.d0;
      if (s < 12 || s > (e.stop ? e.stop.s - 22 : e.len - 12)) continue;
      const r = hash(e.id * 31 + Math.round(d));
      const p = along(e.pts, e.cum, s);
      const atStop = (e.busStops || []).some((b) => Math.abs(b.s - s) < 28);
      if (r < 0.2 * this.conf.parked * this.diff.events && !atStop && e.seg.layer === 0 && e.hw - e.lane0 > 5.2) { // 窄路擺違停車會整條塞死
        const lat = e.hw - 0.85;
        this.parkedAll.push({
          id: 100000 + d, static: true, kind: r < 0.07 ? 'taxi' : r < 0.12 ? 'van' : 'car', len: 4.4, wid: 1.7, v: 0, blink: 2,
          x: p.x + p.hy * lat, y: p.y - p.hx * lat, h: Math.atan2(p.hy, p.hx), hx: p.hx, hy: p.hy,
          color: r < 0.07 ? '#ffc400' : r < 0.12 ? '#eceae4' : '#5d6670'
        });
      }
      const wet = hash(e.id * 17 + Math.round(d) + 5);
      if (wet < 0.34) {
        const lat = e.lane0 + 1 + (wet / 0.34) * (e.hw - e.lane0 - 2);
        this.puddles.push({ x: p.x + p.hy * lat, y: p.y - p.hx * lat, hx: p.hx, hy: p.hy, rx: 1.6 + r * 2.2, ry: 0.8 + r });
      }
    }
  }

  update(dt, input) {
    if (this.state !== 'riding') return;
    this.time += dt;
    this.clock += dt * this.clockRate;
    this.signals.update(dt);
    this.updateWeather(dt);

    const p = this.player;
    this.parked = this.parkedAll.filter((c) => Math.abs(c.x - p.x) + Math.abs(c.y - p.y) < 260);
    this.updatePeds(dt);
    this.traffic.update(dt);

    this.inPuddle = this.rain > 0.3 && this.puddles.some((q) => {
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      return Math.abs(dx) < 6 && ((dx * q.hx + dy * q.hy) / q.rx) ** 2 + ((dx * q.hy - dy * q.hx) / q.ry) ** 2 < 1;
    });
    const before = [p.x, p.y];
    p.update(dt, input, this);
    this.crashCool -= dt;
    if (p.scrape > 2.5 && this.crashCool <= 0) this.crash('擦撞路緣', p.scrape);
    this.collide();
    this.rules.update(dt, before);
    this.trackRoute(dt);
    this.trackSmooth(dt, input);
    this.trackSqueeze(dt);
    if (this.blink && Math.abs(wrap(p.h - this.blinkHead)) > 1.1) this.setBlink(0);

    if (this.crashes >= SCORE.maxCrash) this.finish('crash');
    else if (this.clock >= GIVEUP_MIN) this.finish('giveup');
    else if (this.remaining < 14 && !this.offRoute) this.finish('arrived');
  }

  updateWeather(dt) {
    if (this.weather === 'auto') {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.rainTo = this.rainTo ? 0 : 0.6 + this.rng() * 0.4;
        this.weatherTimer = 50 + this.rng() * 60;
        this.emit('weather', this.rainTo);
      }
    }
    this.rain += clamp(this.rainTo - this.rain, -dt / 8, dt / 8);
  }

  setBlink(dir) {
    this.blink = this.blink === dir ? 0 : dir;
    this.blinkHead = this.player.h;
    this.emit('blink', this.blink);
  }

  horn() {
    if (this.state !== 'riding') return;
    this.emit('horn');
    this.traffic.horn(this.player);
    for (const q of this.peds) {
      if (Math.hypot(q.x - this.player.x, q.y - this.player.y) < 22) q.v = Math.max(q.v, 2.1);
    }
  }

  // ==================== 行人 ====================
  updatePeds(dt) {
    const p = this.player;
    const hx = Math.cos(p.h);
    const hy = Math.sin(p.h);
    for (const cw of this.graph.crosswalkGrid.query(p.x, p.y, 110)) {
      const dx = cw.x - p.x;
      const dy = cw.y - p.y;
      const f = dx * hx + dy * hy;
      const last = this.pedCheck.get(cw) ?? -99;
      let n = 0;
      if (cw.approach) {
        if (Math.hypot(dx, dy) > 100 || this.time - last < 6) continue;
        const st = this.signals.state(cw.approach);
        if (st.color !== 'r' || st.left < (cw.hw * 2) / 1.5 + 2) continue;
        n = Math.floor(this.rng() * 3.2);
      } else {
        // 無號誌斑馬線：玩家接近到一定距離時才可能有人走出來，留足反應時間
        if (f < 38 || f > 75 || Math.abs(dx * hy - dy * hx) > 16 || this.time - last < 25) continue;
        if (this.rng() < 0.36 * this.diff.events && p.v > 2) n = 1 + Math.floor(this.rng() * 2);
      }
      this.pedCheck.set(cw, this.time);
      for (let i = 0; i < n; i++) this.addPed(cw, i);
    }
    for (const q of this.peds) {
      const c = q.cw;
      q.t += dt * q.v;
      q.lat = q.dir * (q.t - c.hw - 1.4);
      q.x = c.x + c.hy * q.lat + c.hx * q.off;
      q.y = c.y - c.hx * q.lat + c.hy * q.off;
      q.hx = c.hy * q.dir;
      q.hy = -c.hx * q.dir;
      q.onRoad = Math.abs(q.lat) < c.hw;
    }
    this.peds = this.peds.filter((q) => q.t < q.cw.hw * 2 + 2.8);
  }

  addPed(cw, i) {
    if (this.peds.length > 22) return;
    this.peds.push({
      isPed: true, cw, dir: this.rng() < 0.5 ? 1 : -1, t: -i * 0.9 - this.rng() * 0.8, v: 1.35 + this.rng() * 0.4,
      off: (this.rng() - 0.5) * 2.2, len: 0.5, wid: 0.5, hx: 1, hy: 0, x: cw.x, y: cw.y, lat: 99, onRoad: false,
      id: Math.floor(this.rng() * 1e6)
    });
  }

  // ==================== 碰撞 ====================
  collide() {
    const p = this.player;
    const b = this.playerBody;
    this.syncBody();
    for (const o of [...this.traffic.list, ...this.parked]) {
      if (Math.abs(o.x - b.x) > 9 || Math.abs(o.y - b.y) > 9) continue;
      const hit = overlap(b, o);
      if (!hit) continue;
      p.x += hit.nx * (hit.pen + 0.02);
      p.y += hit.ny * (hit.pen + 0.02);
      const rvx = b.hx * p.v - o.hx * (o.v || 0);
      const rvy = b.hy * p.v - o.hy * (o.v || 0);
      const into = -(rvx * hit.nx + rvy * hit.ny);
      const force = Math.max(0, into) + Math.abs(rvy * hit.nx - rvx * hit.ny) * 0.12;
      if (into > 0) p.v *= clamp(1 - into / (Math.abs(p.v) + 4), 0.25, 1);
      if (force > HIT_FORCE && this.crashCool <= 0) this.crash(o.static ? '擦撞違停車' : HIT_LABEL[o.kind] || '擦撞汽車', force);
      this.syncBody();
    }
    for (const q of this.peds) {
      if (!q.onRoad || q.hitBy) continue;
      const dx = q.x - b.x;
      const dy = q.y - b.y;
      if (Math.abs(dx * b.hx + dy * b.hy) > b.len / 2 + 0.25 || Math.abs(dx * b.hy - dy * b.hx) > b.wid / 2 + 0.28) continue;
      if (p.v < 0.8) continue;
      q.hitBy = true;
      q.v = 2.4;
      p.v *= 0.2;
      this.crash('碰到行人', 4);
      this.rules.fine('pedestrian');
    }
    // 推擠後仍要留在路面上
    const s = p.surface(p.x, p.y);
    if (s.val > 0.01) {
      const k = (s.hit.seg.hw - 0.44) / (s.hit.p.d || 1);
      p.x = s.hit.p.x + (p.x - s.hit.p.x) * k;
      p.y = s.hit.p.y + (p.y - s.hit.p.y) * k;
    }
    this.syncBody();
  }

  crash(what, force) {
    this.crashes++;
    this.crashCool = 1.6;
    this.player.v *= 0.45;
    this.emit('crash', { what, force, count: this.crashes });
  }

  // ==================== 進度 ====================
  trackRoute(dt) {
    const p = this.player;
    let best = null;
    // 只在目前進度附近找，避免路線自己交叉時跳段
    for (const sp of this.route.spans) {
      if (sp.d1 < this.progress - 60 || sp.d0 > this.progress + 160) continue;
      const q = nearestOn(sp.e.pts, sp.e.cum, p.x, p.y);
      const d = clamp(sp.d0 + q.s - sp.s0, sp.d0, sp.d1);
      const cost = q.d + Math.abs(d - this.progress) * 0.03;
      if (!best || cost < best.cost) best = { cost, d, dist: q.d, hw: sp.e.hw };
    }
    if (best && best.dist < best.hw + 10) {
      this.progress = best.d;
      this.offRoute = 0;
      return;
    }
    this.offRoute += dt;
    if (this.offRoute > 1.6) {
      this.offRoute = 0.01;
      this.reroute();
    }
  }

  reroute() {
    const p = this.player;
    const last = this.route.spans[this.route.spans.length - 1];
    const goalS = last.s0 + last.d1 - last.d0;
    const m = p.edge.to.main ? { edge: p.edge, s: p.s } : matchEdge(this.graph, p.x, p.y);
    const path = m && findPath(this.graph, m.edge, last.e);
    if (!path || (path.length === 1 && m.s > goalS)) return;
    this.doneLen += this.progress;
    this.route = makeRoute(path, clamp(m.s || 0, 0, m.edge.len - 0.5), goalS);
    this.signals.alignTo(this.route);
    this.progress = 0;
    this.offRoute = 0;
    this.emit('reroute');
  }

  /** 重置回道路中心。卡住或騎錯時用，會耗一點時間 */
  reset() {
    if (this.state !== 'riding') return;
    let hint = null;
    if (!this.offRoute) {
      const d = clamp(this.progress, 1, this.route.len - 20);
      const sp = spanAt(this.route, d);
      hint = { edge: sp.e, s: sp.s0 + d - sp.d0 };
    }
    this.player.reset(hint);
    this.traffic.list = this.traffic.list.filter((v) => Math.hypot(v.x - this.player.x, v.y - this.player.y) > v.len / 2 + 5);
    this.clock += 0.4;
    this.rules.clear();
    this.syncBody();
    this.emit('reset');
  }

  trackSmooth(dt, input) {
    const p = this.player;
    this.avg += (Math.max(0, p.v) - this.avg) * Math.min(1, dt / 60);
    if (input.down && p.v > 8) {
      this.brakeHold += dt;
      if (this.brakeHold > 0.75 && !this.brakeNoted) {
        this.brakeNoted = true;
        this.hardBrakes++;
      }
    } else if (!input.down) {
      this.brakeHold = 0;
      this.brakeNoted = false;
    }
  }

  /** 鑽車縫：左右近距離同時有車並成功通過 */
  trackSqueeze(dt) {
    const p = this.player;
    this.squeezeCool -= dt;
    if (p.v < 2.5 || this.squeezeCool > 0 || this.crashCool > 0) return;
    const b = this.playerBody;
    let left = false;
    let right = false;
    for (const o of [...this.traffic.list, ...this.parked]) {
      if (o.kind === 'scooter') continue;
      const dx = o.x - b.x;
      const dy = o.y - b.y;
      if (Math.abs(dx * b.hx + dy * b.hy) > o.len / 2) continue;
      const l = dx * b.hy - dy * b.hx;
      const gap = Math.abs(l) - (o.wid + b.wid) / 2;
      if (gap <= 0 || gap > 1.15) continue;
      if (l > 0) right = true;
      else left = true;
    }
    if (left && right) {
      this.squeezes++;
      this.squeezeCool = 2.4;
      this.emit('squeeze', this.squeezes);
    }
  }

  // ==================== 計分 ====================
  parts() {
    const S = SCORE;
    const speed = this.time > 5 ? (this.doneLen + this.progress) / this.time : 5;
    return {
      onTime: Math.max(0, S.onTime - this.late * S.latePerMin),
      safety: Math.max(0, S.safety - this.crashes * S.crash),
      law: Math.max(0, S.law - this.rules.points),
      smooth: Math.round(clamp(S.smooth * (0.65 * Math.min(1, speed / 6.2) + 0.35) - this.hardBrakes * 40 + this.squeezes * 20, 0, S.smooth))
    };
  }

  get ratio() { return clamp(1 - this.remaining / this.baseLen, 0, 1); }

  score() {
    if (this.result) return this.result.score;
    const q = this.parts();
    return Math.round((q.onTime + q.safety + q.law + q.smooth) * this.ratio * this.mult);
  }

  finish(kind) {
    const q = this.parts();
    if (kind !== 'arrived') {
      q.onTime = 0;
      q.smooth = 0;
      q.safety = Math.round(q.safety * this.ratio);
      q.law = Math.round(q.law * this.ratio);
    }
    this.state = kind;
    this.result = {
      kind, parts: q, clock: this.clock, late: this.late, tickets: this.rules.tickets, crashes: this.crashes,
      squeezes: this.squeezes, hardBrakes: this.hardBrakes, mult: this.mult,
      score: Math.round((q.onTime + q.safety + q.law + q.smooth) * this.mult),
      distance: Math.round(this.baseLen * (kind === 'arrived' ? 1 : this.ratio)), seconds: this.time
    };
    this.emit('finish', this.result);
  }
}
