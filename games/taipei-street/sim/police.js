import { along, wrap, clamp } from '../../taipei-commute/map/geom.js';
import { overlap } from '../../taipei-commute/sim/collision.js';
import { nearestSeg } from '../../taipei-commute/map/graph.js';
import { anyPath, beside } from '../city/roads.js';
import { OFFENSES, STARS } from '../config.js';
import { makeRide, stepRide } from './cars.js';
import { spec } from './makes.js';
import { glide } from './shove.js';

/** 輕微違規：沒有警察看到時只會被科技執法拍照開單，幾乎不會引來追捕 */
const PETTY = new Set(['red', 'wrongWay', 'speeding', 'sidewalk', 'viaduct']);
/** 各星等的警力：車數、是否包夾、逼停、路障與釘刺帶 */
const FORCE = [
  { cars: 0 },
  { cars: 1 },
  { cars: 2, box: true },
  { cars: 3, box: true, pit: true, block: true },
  { cars: 4, box: true, pit: true, block: true, spikes: true, fast: true },
  { cars: 5, box: true, pit: true, block: true, spikes: true, fast: true }
];
const SEE = 95;
/** 警車趕往最後目擊處的時間上限，超過就算找不到人 */
const ARRIVE = 40;

/**
 * 警察。街上平時有巡邏車，親眼看到違規才會追；一星先要求靠邊停車開單，
 * 星數越高越積極：包夾、撞車尾逼停、前方設路障、鋪釘刺帶。
 * 看不到人時只知道最後目擊的位置，會在附近搜索，躲得夠久就放棄。
 */
export class Police {
  constructor(world) {
    this.w = world;
    this.heat = 0;
    this.cars = [];
    this.strips = []; // 釘刺帶
    this.hidden = 0;
    this.arrest = 0;
    this.cool = {};
    this.next = 0;
    this.last = null; // 最後目擊位置與方向
    this.checked = false; // 是否已有警車趕到最後目擊處
    this.blockT = 6;
    this.patrolT = 2;
    this.told = 0;
  }

  get stars() { return STARS.filter((s) => this.heat >= s).length; }

  /** idle 沒事、stop 要求靠邊、chase 追捕中、search 搜索中 */
  get state() {
    const { stars } = this;
    if (!stars) return 'idle';
    if (this.hidden > 2.5 && (this.checked || stars > 1)) return 'search';
    return stars === 1 && this.w.player.car ? 'stop' : 'chase';
  }

  /** 搜索範圍，看不見越久越大 */
  get radius() { return Math.min(170, 45 + this.hidden * 7); }

  offend(id, scale = 1) {
    const w = this.w;
    const o = OFFENSES[id];
    if ((this.cool[id] || 0) > w.time) return;
    this.cool[id] = w.time + 3;
    const before = this.stars;
    const seen = this.cars.some((c) => !c.leaving && c.sees);
    const petty = PETTY.has(id);
    // 被巡邏車看到輕微違規，至少會被攔一次；沒人看到就只有罰單
    const heat = o.heat * scale * (petty && !seen && !before ? 0.35 : 1);
    this.heat = Math.min(STARS[4] + 25, this.heat + heat);
    if (petty && seen) this.heat = Math.max(this.heat, STARS[0] + 3);
    if (!petty || seen) this.spot();
    const fine = w.pay(o.fine);
    w.stats.tickets++;
    w.emit('offense', { id, label: o.label, fine, stars: this.stars, up: this.stars > before, camera: petty && !seen });
    if (this.stars > before) this.radio(before);
  }

  /** 記下目擊位置 */
  spot() {
    const p = this.w.player;
    const h = p.car ? p.car.h : p.h;
    this.hidden = 0;
    this.checked = false;
    this.last = { x: p.x, y: p.y, h, v: p.car ? p.car.v : p.v };
  }

  radio(before) {
    const text = ['', '前方車輛，靠邊停車受檢！', '嫌犯拒檢，呼叫支援包夾', '准許逼停，前方準備設路障', '出動追緝車，鋪設釘刺帶', '全面圍捕！'][this.stars];
    if (this.stars === 1 && !this.w.player.car) this.w.emit('radio', { text: '那邊的，站住！' });
    else if (text && before < this.stars) this.w.emit('radio', { text });
  }

  calm() {
    this.heat = 0;
    this.arrest = 0;
    this.last = null;
    this.blockT = 6;
    this.strips = [];
    for (const c of this.cars) {
      c.leaving = true;
      c.post = null;
      c.path = null;
      c.beat = null;
      c.plan = 0;
      c.leftT = 0;
    }
  }

  update(dt) {
    const w = this.w;
    const p = w.player;
    const { stars } = this;
    const force = FORCE[stars];
    this.next -= dt;
    if (stars && !this.last) this.spot();
    const chasing = this.cars.filter((c) => !c.leaving && !c.post);
    if (stars) for (const c of chasing) this.alert(c);
    // 一星時趕來的警車都要繞遠路，就從附近再派一台
    const far = stars === 1 && chasing.length === 1 && chasing[0].path?.len > 260 && this.hidden > 0;
    if (stars && this.next <= 0 && (chasing.length < force.cars || far)) {
      this.next = far ? 8 : 2.5;
      this.spawn(force.fast ? 'chaser' : 'patrol', false);
    } else if (!stars && w.trafficMax) {
      this.patrolT -= dt;
      if (this.patrolT <= 0) {
        this.patrolT = 9;
        if (!chasing.length) this.spawn('patrol', true);
      }
    }
    this.assign(chasing, force);
    for (const c of this.cars) this.drive(c, dt, force);
    this.cars = this.cars.filter((c) => Math.hypot(c.x - p.x, c.y - p.y) < (c.leaving ? 110 : c.patrol ? 260 : c.post ? 300 : 420));
    const active = this.cars.filter((c) => !c.leaving);
    if (active.some((c) => c.sees)) {
      if (stars) this.spot();
      this.hidden = 0;
    } else this.hidden += dt;
    if (stars && this.last && chasing.some((c) => Math.hypot(c.x - this.last.x, c.y - this.last.y) < 30)) this.checked = true;

    if (!stars) this.heat = Math.max(0, this.heat - dt * 0.8);
    else if (this.hidden > (this.checked ? 6 : chasing.length ? ARRIVE : 16)) this.heat = Math.max(0, this.heat - dt * (3 + stars * 1.6));
    if (stars && !this.stars) {
      this.calm();
      w.emit('clear');
    }
    if (force.block) this.roadblocks(dt, force);
    this.spikes();
    this.capture(dt, stars, active);
  }

  /** 停在警車旁：一星開單放行，兩星以上逮捕 */
  capture(dt, stars, active) {
    const w = this.w;
    const p = w.player;
    // 警車被車流或路緣擋在幾公尺外停下時，員警下車走過來，不會隔空僵持
    const reach = (c) => (stars === 1 ? 13 : Math.abs(c.v) < 0.5 ? 11 : 7.5);
    const close = stars && active.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < reach(c) && Math.abs(c.z - p.z) < 2);
    const slow = !p.car || Math.abs(p.car.v) < 2;
    this.arrest = close && slow ? this.arrest + dt : Math.max(0, this.arrest - dt * 2);
    if (this.arrest <= this.arrestAt) return;
    if (stars === 1 && p.car) {
      const cost = w.pay(400);
      this.calm();
      w.emit('ticketed', { cost });
    } else w.busted();
  }

  /** 開車停下比步行更快被攔下 */
  get arrestAt() { return this.w.player.car ? 2.4 : 3.2; }

  alert(c) {
    if (!c.patrol) return;
    c.patrol = false;
    c.siren = true;
    c.path = null;
    c.plan = 0;
    this.w.emit('siren');
  }

  // ==================== 出動 ====================
  spawn(make = 'patrol', patrol = false) {
    const w = this.w;
    const p = w.player;
    const list = [...w.graph.grid.query(p.x, p.y, 220)].filter((s) => s.rank >= (patrol ? 3 : 2) && !s.elev && s.len > 20);
    let pick = null;
    let tries = 0;
    for (let i = 0; i < 40 && list.length; i++) {
      const s = list[Math.floor(w.rng() * list.length)];
      const e = s.edges[Math.floor(w.rng() * s.edges.length)];
      const q = along(e.pts, e.cum, e.len * w.rng());
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      const ahead = (q.x - p.x) * Math.cos(p.h) + (q.y - p.y) * Math.sin(p.h) > d * 0.5;
      const near = !patrol && this.stars === 1; // 一星攔檢從附近派車，不必等太久
      if (d < (ahead ? (near ? 80 : 130) : near ? 50 : 70) || d > (near ? 170 : 230) || !e.from.main || !e.to.main) continue;
      const lat = Math.min(e.hw - 1.8, e.lane0 + 2);
      const at = { x: q.x + q.hy * lat, y: q.y - q.hx * lat, h: Math.atan2(q.hy, q.hx), len: 0 };
      if (patrol) {
        pick = at;
        break;
      }
      // 追捕：直線近不代表路近，挑實際路程最短、不必大繞路的位置
      at.len = anyPath(w.graph, at.x, at.y, p.x, p.y)?.len ?? Infinity;
      if (!pick || at.len < pick.len) pick = at;
      if (at.len < d * 1.35 + 30 || ++tries >= 6) break;
    }
    if (!pick || pick.len === Infinity) return;
    this.add(make, pick.x, pick.y, pick.h, { patrol, siren: !patrol });
    if (!patrol) w.emit('siren');
  }

  add(make, x, y, h, o = {}) {
    const c = makeRide('police', x, y, 0, h, '#f4f6f8', make);
    Object.assign(c, { plan: 0, look: 0, stuck: 0, rev: 0, at: 0, path: null, sees: false, siren: true, leaving: false, patrol: false, role: 'lead', post: null, pitT: 0, ...o });
    this.cars.push(c);
    return c;
  }

  /** 分工：最近的咬住車尾，其餘左右包夾，另派一台從前方攔截 */
  assign(cars, force) {
    const p = this.w.player;
    const list = cars.filter((c) => !c.slide).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    list.forEach((c, i) => { c.role = !force.box || i === 0 ? 'lead' : i === 3 || (i === 2 && force.pit) ? 'cut' : i % 2 ? 'left' : 'right'; });
  }

  // ==================== 路障與釘刺帶 ====================
  roadblocks(dt, force) {
    const w = this.w;
    const p = w.player;
    this.blockT -= dt;
    for (const c of this.cars) { // 已經開過去的路障撤掉，改為追車
      if (!c.post) continue;
      const past = (p.x - c.post.x) * c.post.hx + (p.y - c.post.y) * c.post.hy;
      c.post.t += dt;
      if (past > 9 || c.post.t > 45) c.post = null;
    }
    if (this.blockT > 0 || !p.car || p.car.v < 9 || p.z > 2 || this.hidden > 1 || this.cars.some((c) => c.post)) return;
    this.blockT = 3;
    const at = this.ahead(150);
    if (!at) return;
    this.blockT = 24;
    const { q, seg } = at;
    const post = { x: q.x, y: q.y, hx: q.hx, hy: q.hy, t: 0 };
    // 兩台橫停，靠其中一側留一道車寬的縫
    const gap = w.rng() < 0.5 ? 1 : -1;
    const span = 4.7;
    const n = clamp(Math.floor((seg.hw * 2 - 3.2) / (span + 0.5)), 1, 3);
    for (let i = 0; i < n; i++) {
      const lat = gap * (seg.hw - span / 2 - i * (span + 0.5));
      if (Math.abs(lat) > seg.hw) continue;
      this.add('patrol', q.x + q.hy * lat, q.y - q.hx * lat, Math.atan2(q.hy, q.hx) + Math.PI / 2 + (i % 2 ? 0.16 : -0.12), { post });
    }
    if (force.spikes) {
      this.strips = [{ x: q.x - q.hx * 16, y: q.y - q.hy * 16, hx: q.hx, hy: q.hy, hw: Math.min(5.4, seg.hw * 0.7), lat: -gap * Math.max(0, seg.hw - Math.min(5.4, seg.hw * 0.7)), t: w.time + 60 }];
    }
    w.traffic.list = w.traffic.list.filter((v) => Math.hypot(v.x - q.x, v.y - q.y) > 14);
    w.emit('radio', { text: force.spikes ? '前方路障與釘刺帶就位' : '前方路障就位' });
  }

  /** 沿著玩家目前的路往前找一個適合設路障的地方 */
  ahead(dist) {
    const w = this.w;
    const c = w.player.car;
    const m = nearestSeg(w.graph, c.x, c.y, 14);
    if (!m) return null;
    let e = m.seg.edges.find((k) => (along(k.pts, k.cum, k.len / 2).hx * c.hx + along(k.pts, k.cum, k.len / 2).hy * c.hy) > 0) || m.seg.edges[0];
    let s = e.pts === m.seg.pts ? m.p.s : e.len - m.p.s;
    let left = dist;
    for (let i = 0; i < 24; i++) {
      if (s + left < e.len - 12) {
        const q = along(e.seg.pts, e.seg.cum, e.pts === e.seg.pts ? s + left : e.len - s - left);
        const t = along(e.pts, e.cum, s + left);
        if (e.seg.rank < 2 || e.seg.elev || e.seg.tunnel || e.seg.hw < 4) return null;
        return { q: { x: q.x, y: q.y, hx: t.hx, hy: t.hy }, seg: e.seg };
      }
      left = Math.max(6, left - (e.len - s));
      const end = along(e.pts, e.cum, e.len);
      const next = e.to.out.filter((k) => k.seg !== e.seg).map((k) => {
        const a = along(k.pts, k.cum, 0);
        return [a.hx * end.hx + a.hy * end.hy, k];
      }).sort((a, b) => b[0] - a[0])[0];
      if (!next || next[0] < 0.8) return null;
      e = next[1];
      s = 0;
    }
    return null;
  }

  /** 壓過釘刺帶會爆胎 */
  spikes() {
    const w = this.w;
    const c = w.player.car;
    this.strips = this.strips.filter((s) => s.t > w.time);
    if (!c || c.flat || c.z > 1) return;
    for (const s of this.strips) {
      const dx = c.x - s.x;
      const dy = c.y - s.y;
      const f = dx * s.hx + dy * s.hy;
      const l = dx * s.hy - dy * s.hx;
      if (Math.abs(f) > c.len / 2 + 0.3 || Math.abs(l - s.lat) > s.hw + c.wid / 2) continue;
      c.flat = true;
      w.emit('burst', { at: { x: c.x, y: c.y, z: c.z } });
      return;
    }
  }

  // ==================== 駕駛 ====================
  drive(c, dt, force) {
    const w = this.w;
    const p = w.player;
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    c.ramT = Math.max(0, (c.ramT || 0) - dt);
    if (c.slide) { // 被撞開，等車停下來再追
      if (glide(c, dt, w)) {
        c.slide = null;
        c.v = c.w = c.yaw = 0;
      }
      c.sees = false;
      return;
    }
    c.look -= dt;
    if (c.look <= 0) {
      c.look = 0.4;
      // 巡邏中只看前方，追捕時四周都會留意；躲在建物後面就看不到
      const facing = ((p.x - c.x) * c.hx + (p.y - c.y) * c.hy) / (d || 1);
      c.sees = d < (c.patrol ? 60 : SEE) && (d < 12 || ((!c.patrol || facing > -0.2) && !w.blocks.blocked(c.x, c.y, p.x, p.y)));
    }
    if (c.post) { // 路障：原地不動
      c.v = c.w = 0;
      return;
    }
    if (c.leaving) {
      c.siren = false;
      c.leftT = (c.leftT || 0) + dt;
      if (c.leftT < 3 && d < 25) { // 開完單先停一下再走
        stepRide(c, { brake: c.v > 0.3 ? 1 : 0 }, dt, w);
        if (Math.abs(c.v) < 0.4) c.v = 0;
        c.mark = null; // 停車不算卡住，起步後重新計時
        c.stuck = 0;
        c.rev = 0;
        return;
      }
      if (c.leftT > 12) { // 恢復巡邏
        c.leaving = false;
        c.patrol = true;
      }
    }
    const calm = c.leaving || c.patrol;
    const goal = this.goal(c, d, force);
    c.plan -= dt;
    if (c.plan <= 0) {
      c.plan = 1.6 + w.rng() * 0.6;
      c.path = anyPath(w.graph, c.x, c.y, goal.x, goal.y); // 執勤中可以逆向
      for (let i = 0; i < 4 && calm && this.behind(c); i++) { // 巡邏與收隊時順著車頭方向走，不在車陣裡迴轉
        c.beat = this.wander(c.x + c.hx * 90, c.y + c.hy * 90, 130);
        c.path = anyPath(w.graph, c.x, c.y, c.beat.x, c.beat.y);
      }
      c.at = 0;
    }
    let tx = goal.x;
    let ty = goal.y;
    const top = spec(c).vmax;
    let cap = goal.cap;
    if (!goal.direct && c.path?.len > 4) {
      const look = 7 + Math.abs(c.v) * 0.55;
      let q = along(c.path.pts, c.path.cum, c.at + look);
      while (c.at < c.path.len - look && Math.hypot(q.x - c.x, q.y - c.y) < look) {
        c.at += 1.5;
        q = along(c.path.pts, c.path.cum, c.at + look);
      }
      tx = q.x + q.hy * 1.8;
      ty = q.y - q.hx * 1.8;
      // 提早看見前方的彎道，先煞車再轉
      const far = along(c.path.pts, c.path.cum, c.at + look + 8 + Math.abs(c.v) * 1.1);
      const bend = Math.abs(wrap(Math.atan2(far.hy, far.hx) - c.h));
      if (bend > 0.5) cap = Math.min(cap, 17 - Math.min(1.6, bend) * 5);
    }
    // 切彎太內側撞到牆：先回到路線上最近的一點，再繼續沿路開
    if (c.rejoin && c.rejoin.t > w.time && !goal.direct) {
      if (Math.hypot(c.rejoin.x - c.x, c.rejoin.y - c.y) < 2.5) c.rejoin = null;
      else {
        tx = c.rejoin.x;
        ty = c.rejoin.y;
        cap = Math.min(cap, 6);
      }
    }
    // 收隊或巡邏時，從左邊繞過停著的玩家車輛；左邊有車就等
    const wait = calm && p.car && this.pass(c, p.car);
    if (wait) {
      tx += -c.hy * 2.8;
      ty += c.hx * 2.8;
      cap = Math.min(cap, wait === 'go' ? 5 : 0);
    }
    let want = wrap(Math.atan2(ty - c.y, tx - c.x) - c.h);
    const turn = Math.abs(want);
    cap = Math.min(cap, turn > 1 ? 6 : top - turn * (top - 10));
    if (calm) cap = Math.min(cap, goal.cap);
    // 前方有車就減速繞過，並請對方讓路
    let dodge = 0;
    for (const o of w.traffic.list) {
      const ox = o.x - c.x;
      const oy = o.y - c.y;
      const f = ox * c.hx + oy * c.hy;
      const l = ox * c.hy - oy * c.hx;
      if (f < 0 || f > 6 + Math.abs(c.v) * 0.9 || Math.abs(l) > 2.4) continue;
      // 收隊時跟在同向車後面排隊；對向或橫向停住的車、或排太久，就慢慢繞過去，免得互相卡死
      if (calm && o.hx * c.hx + o.hy * c.hy > 0.3 && (c.waitT || 0) < 6) {
        cap = Math.min(cap, Math.max(0, (f - 7) * 0.8));
        continue;
      }
      if (calm) {
        dodge = l > 0 ? 0.5 : -0.5;
        cap = Math.min(cap, 4);
        continue;
      }
      dodge = l > 0 ? 0.35 : -0.35;
      cap = Math.min(cap, 7 + f * 0.6);
      o.yieldT = 2;
    }
    c.waitT = calm && cap < 1 ? (c.waitT || 0) + dt : 0;
    c.stuck = Math.abs(c.v) < 0.8 && cap > 2 ? c.stuck + dt : 0;
    if (c.stuck > 1.5) c.rev = 1.1;
    c.wallT = c.hitAt && Math.abs(c.v) < 2.5 ? (c.wallT || 0) + dt : Math.max(0, (c.wallT || 0) - dt);
    if (c.wallT > 0.5 && c.rev <= 0) { // 頂著牆：倒車，並把目標改成路線上最近的點
      c.wallT = 0;
      c.rev = 1.2;
      c.rejoin = this.nearest(c);
    }
    // 收隊時頂著東西原地抖動也算卡住：兩秒內沒有真的移動就倒車，一次比一次久
    if (!calm || !c.mark || cap <= 2 || Math.hypot(c.x - c.mark.x, c.y - c.mark.y) > 3) c.mark = { x: c.x, y: c.y, t: w.time, n: cap > 2 && c.mark && w.time - c.mark.t < 4 ? c.mark.n : 0 };
    else if (w.time - c.mark.t > 2 && c.rev <= 0) {
      c.mark.n = Math.min(3, c.mark.n + 1);
      c.mark.t = w.time + 1;
      c.rev = 0.9 + c.mark.n * 0.5;
      c.plan = 0;
      c.beat = null;
    }
    if (c.rev > 0 && c.rejoin) { // 倒車時讓車頭轉向要回去的地方
      want = wrap(Math.atan2(c.rejoin.y - c.y, c.rejoin.x - c.x) - c.h);
    }
    let input;
    if (c.rev > 0) {
      c.rev -= dt;
      c.stuck = 0;
      input = { brake: 1, steer: want > 0 ? -1 : 1 };
    } else {
      input = {
        gas: c.v < cap ? 1 : 0,
        brake: c.v > cap + 1.5 ? clamp((c.v - cap) / 6, 0.2, 1) : 0,
        steer: clamp((want + dodge) * 2.4, -1, 1)
      };
    }
    stepRide(c, input, dt, w);
    for (const o of [...w.traffic.list, ...this.cars]) {
      if (o === c || Math.abs(o.x - c.x) + Math.abs(o.y - c.y) > 16) continue;
      const hit = overlap(c, o);
      if (!hit) continue;
      c.x += hit.nx * hit.pen;
      c.y += hit.ny * hit.pen;
      c.v *= 0.9;
    }
  }

  /** 這台車現在該往哪裡去：{ x, y, cap 速限, direct 不沿路直接衝 } */
  goal(c, d, force) {
    const w = this.w;
    const p = w.player;
    if (c.patrol || c.leaving) { // 巡邏與收隊：到附近的路口繞繞
      if (!c.beat || Math.hypot(c.beat.x - c.x, c.beat.y - c.y) < 18) c.beat = this.wander(p.x, p.y, 190);
      return { ...c.beat, cap: c.leaving ? 12 : 9 };
    }
    const { last } = this;
    const know = this.hidden < 1.2; // 有人看得到，全隊共享位置
    if (!know && last) {
      if (!this.checked) { // 先趕到最後目擊的地方
        c.hunt = null;
        return { x: last.x, y: last.y, cap: 24 };
      }
      if (!c.hunt || Math.hypot(c.hunt.x - c.x, c.hunt.y - c.y) < 14 || c.huntT < w.time) {
        c.huntT = w.time + 14;
        c.hunt = !c.hunt ? { x: last.x + Math.cos(last.h) * last.v * 1.5, y: last.y + Math.sin(last.h) * last.v * 1.5 } : this.wander(last.x, last.y, this.radius);
      }
      return { ...c.hunt, cap: 15 };
    }
    c.hunt = null;
    const me = p.car;
    const v = me ? Math.abs(me.v) : p.v;
    const hx = me ? me.hx : Math.cos(p.h);
    const hy = me ? me.hy : Math.sin(p.h);
    const direct = c.sees && d < 42;
    if (!direct) {
      const lead = c.role === 'cut' ? Math.min(110, v * 5) : Math.min(30, v * 1.2); // 攔截車開往前方
      return { x: p.x + hx * lead, y: p.y + hy * lead, cap: 70 };
    }
    let f = -7.5;
    let l = 0;
    let cap = Math.max(0, v + (d - 7) * 0.8);
    const back = (c.x - p.x) * hx + (c.y - p.y) * hy; // 在玩家後方為負
    if (me && c.role !== 'lead' && force.box && v < 30) { // 貼到側前方，把車夾住
      f = c.role === 'cut' ? 8 : 2.5;
      l = c.role === 'left' ? -3 : c.role === 'right' ? 3 : 0;
      cap = v + clamp(f - back, -6, 12) * 0.9 + 0.5;
    } else if (me && force.pit && v > 7 && back > -8 && back < -0.5) { // 頂車尾側邊讓車打轉
      const side = (c.x - p.x) * hy - (c.y - p.y) * hx > 0 ? 1 : -1;
      f = -1.6;
      l = side * 0.4;
      cap = v + 5;
      c.ramT = 1;
    } else if (this.stars === 1 && me) { // 只是攔檢：保持距離跟在後面
      f = -10;
      cap = Math.max(0, v + (d - 10) * 0.6);
    }
    if (v < 1.5 && d < 9) cap = 0;
    // 左右以玩家右側為正
    return { x: p.x + hx * f + hy * l + hx * v * 0.35, y: p.y + hy * f - hx * l + hy * v * 0.35, cap, direct: true };
  }

  /** 路線上離車子最近、稍微往前一點的車道位置 */
  nearest(c) {
    const path = c.path;
    if (!(path?.len > 4)) return null;
    let best = null;
    for (let s = Math.max(0, c.at - 15); s < Math.min(path.len, c.at + 30); s += 2) {
      const q = along(path.pts, path.cum, s);
      const d = Math.hypot(q.x - c.x, q.y - c.y);
      if (!best || d < best.d) best = { d, s };
    }
    const q = along(path.pts, path.cum, Math.min(path.len, best.s + 3));
    return { x: q.x + q.hy * 1.8, y: q.y - q.hx * 1.8, t: this.w.time + 3 };
  }

  /** 規劃的路線是不是要往回走 */
  behind(c) {
    if (!(c.path?.len > 8)) return true;
    const q = along(c.path.pts, c.path.cum, 6);
    return q.hx * c.hx + q.hy * c.hy < 0;
  }

  /** 前方有停著的車 o：左邊有空位回傳 go，沒有則回傳 wait；不擋路時回傳 null */
  pass(c, o) {
    const at = (v) => [(v.x - c.x) * c.hx + (v.y - c.y) * c.hy, (v.x - c.x) * c.hy - (v.y - c.y) * c.hx];
    const [f, l] = at(o);
    if (f < -3 || f > 14 || Math.abs(l) > 3 || Math.abs(o.v) > 1.5) return null;
    const full = this.w.traffic.list.some((v) => {
      const [a, b] = at(v);
      return a > -7 && a < 12 && b < l - 0.8 && b > l - 4.5;
    });
    return full && l > -2.2 && l < 2.2 ? 'wait' : 'go';
  }

  /** 附近隨機一個路口方向 */
  wander(x, y, r) {
    const w = this.w;
    const list = [...w.graph.grid.query(x, y, r)].filter((s) => s.rank >= 1 && !s.elev && s.a.main);
    const s = list[Math.floor(w.rng() * list.length)];
    if (!s) return { x, y };
    const q = beside(s, s.len * w.rng(), 0);
    return { x: q.x, y: q.y };
  }
}
