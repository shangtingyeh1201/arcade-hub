import { clamp, wrap, makeRng, along, nearestOn } from '../../taipei-commute/map/geom.js';
import { toXY } from '../../taipei-commute/map/projection.js';
import { Signals } from '../../taipei-commute/sim/signals.js';
import { overlap } from '../../taipei-commute/sim/collision.js';
import { cellOf } from '../city/blocks.js';
import { beside } from '../city/roads.js';
import { CHUNK, DAY, RIDES } from '../config.js';
import { CityTraffic, makeRide, stepRide } from './cars.js';
import { Peds } from './peds.js';
import { Police } from './police.js';
import { Jobs } from './jobs.js';
import { wound, touchPoint } from './damage.js';
import { say as lineFor } from './talk.js';
import { open as openTalk, choose as chooseTalk, options as talkOptions, emotion, title, TRAITS } from './talk.js';

/**
 * 整座城市的模擬，不碰 DOM 與 three.js，測試腳本可在 Node 直接執行。
 * 座標：x 向東、y 向北、z 向上，h 為逆時針方位（弧度）。
 * player.h 是視線方向，開車時車頭方向另外存在 player.car.h。
 */
export class City {
  constructor({ graph, roads, blocks, start, mode = 'day', weather = 'sunny', seed = 1, emit = () => {}, lite = false, clock = DAY.start }) {
    Object.assign(this, { graph, roads, blocks, mode, weather, emit, clock });
    this.rng = makeRng(seed);
    this.time = 0;
    this.over = false;
    this.rain = weather === 'rain' ? 1 : 0;
    this.money = 0;
    this.stats = { jobs: 0, tickets: 0, walked: 0, driven: 0, busted: 0, hurt: 0, kills: 0 };
    this.trafficMax = lite ? 26 : 44;
    this.pedMax = lite ? 22 : 46;

    // 車流 AI 需要的欄位
    this.signals = new Signals(graph, null);
    this.diff = { density: 1, events: 0.6 };
    this.route = { edgeSet: new Set(), len: 0 };
    this.progress = 0;
    this.peds = [];

    this.loose = []; // 玩家開過又停下的車
    this.wrongT = 0;
    this.fastT = 0;
    this.walkT = 0;
    this.hurtT = 0;
    this.hornT = 0;
    this.player = { x: 0, y: 0, z: 0, h: 0, pitch: 0, v: 0, vx: 0, vy: 0, vz: 0, hp: 100, car: null, bob: 0 };
    this.playerBody = { isPlayer: true };
    this.place(...toXY(start.lon, start.lat));
    this.refresh();
    this.traffic = new CityTraffic(this);
    this.people = new Peds(this);
    this.police = new Police(this);
    this.jobs = new Jobs(this);
    this.traffic.fill();
    this.people.fill();
    this.peds = this.people.list;
    this.jobs.refill();
  }

  /** 1 是白天，0 是晚上 */
  get daylight() {
    const t = this.clock / 60;
    return clamp(Math.min((t - 5.4) / 1.4, (18.6 - t) / 1.5), 0, 1);
  }

  jamNear() { return 0; }

  /** 放到最近的人行道上 */
  place(x, y) {
    const p = this.player;
    let best = null;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) this.blocks.force(...cellOf(x + i * CHUNK, y + j * CHUNK));
    for (const seg of this.graph.grid.query(x, y, 160)) {
      if (!(seg.walk > 1) || seg.tunnel || seg.length < 30) continue;
      const q = nearestOn(seg.pts, seg.cum, x, y);
      for (const side of [1, -1]) {
        for (const k of [0, 8, -8, 16, -16]) {
          const n = beside(seg, clamp(q.s + k, 8, seg.length - 8), side * (seg.hw + 2.7));
          const d = Math.hypot(n.x - x, n.y - y);
          if ((best && d >= best.d) || this.roads.onRoad(n.x, n.y) || this.blocks.resolve(n.x, n.y, 0.5)) continue;
          best = { ...n, d, side };
        }
      }
    }
    best ||= { x, y, hx: 1, hy: 0, side: 1 };
    Object.assign(p, { x: best.x, y: best.y, z: 0.13, v: 0, vx: 0, vy: 0, vz: 0, pitch: 0, car: null, h: Math.atan2(best.hy * best.side, best.hx * best.side) });
    this.sync();
  }

  /** 玩家換區塊時，更新附近街廓與路邊停車 */
  refresh() {
    const p = this.player;
    const [cx, cy] = cellOf(p.x, p.y);
    const k = `${cx},${cy}`;
    if (k === this.cell) return;
    this.cell = k;
    this.near = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) this.near.push(this.blocks.force(cx + i, cy + j));
    this.loose = this.loose.filter((c) => Math.hypot(c.x - p.x, c.y - p.y) < 500);
    this.listParked();
  }

  listParked() {
    this.still = [...this.near.flatMap((c) => c.parked), ...this.loose];
    this.parked = this.parkedAll = this.still.filter((c) => c.len > 3 || this.roads.onRoad(c.x, c.y));
    this.stillRev = (this.stillRev || 0) + 1; // 畫面據此重建停放車輛
  }

  sync() {
    const p = this.player;
    const c = p.car;
    const h = c ? c.h : p.h;
    Object.assign(this.playerBody, {
      x: p.x, y: p.y, z: p.z, hx: Math.cos(h), hy: Math.sin(h), v: c ? Math.abs(c.v) : p.v, len: c ? c.len : 0.5, wid: c ? c.wid : 0.5, isPed: !c, blink: 0
    });
  }

  earn(n) {
    this.money += n;
  }

  /** 罰款，錢不夠就扣到 0。回傳實際扣款 */
  pay(n) {
    const k = Math.min(this.money, n);
    this.money -= k;
    return k;
  }

  /** input：fwd/side/run/jump 步行，gas/brake/steer/hand 駕駛 */
  update(dt, input) {
    if (!(dt > 0)) return;
    if (this.over) return;
    this.time += dt;
    if (this.mode === 'day') {
      this.clock += (dt * (DAY.end - DAY.start)) / DAY.seconds;
      if (this.clock >= DAY.end) {
        this.clock = DAY.end;
        this.over = true;
        this.emit('over');
        return;
      }
    }
    const p = this.player;
    this.signals.update(dt);
    if (p.car) this.ride(dt, input);
    else this.walk(dt, input);
    this.sync();
    this.refresh();
    this.traffic.update(dt);
    this.people.update(dt);
    this.peds = this.people.list;
    this.watchTalk(dt);
    this.contact();
    this.police.update(dt);
    this.jobs.update(dt);
    if (this.hurtT > 0) this.hurtT -= dt;
    else p.hp = Math.min(100, p.hp + dt * 4);
  }

  walk(dt, input) {
    const p = this.player;
    const f = clamp(input.fwd || 0, -1, 1);
    const s = clamp(input.side || 0, -1, 1);
    const top = (input.run ? 6.4 : 3.1) / Math.max(1, Math.hypot(f, s));
    const ch = Math.cos(p.h);
    const sh = Math.sin(p.h);
    const k = Math.min(1, dt * (p.vz ? 2 : 11));
    p.vx += ((ch * f + sh * s) * top - p.vx) * k;
    p.vy += ((sh * f - ch * s) * top - p.vy) * k;
    let x = p.x + p.vx * dt;
    let y = p.y + p.vy * dt;
    for (const c of this.still) {
      if (Math.abs(c.x - x) + Math.abs(c.y - y) > 6 || Math.abs(c.z - p.z) > 1.2) continue;
      const o = overlap({ x, y, hx: 1, hy: 0, len: 0.5, wid: 0.5 }, c);
      if (!o) continue;
      x += o.nx * o.pen;
      y += o.ny * o.pen;
    }
    const wall = p.z < 3 && this.blocks.resolve(x, y, 0.34);
    if (wall) ({ x, y } = wall);
    let g = this.roads.surface(x, y, p.z);
    if ((g.rail && g.p.d > g.seg.hw - 0.5) || (!g.road && this.blocks.areaAt(x, y, 'water'))) {
      ({ x, y } = p);
      g = this.roads.surface(x, y, p.z);
    }
    p.v = dt > 0 ? Math.hypot(x - p.x, y - p.y) / dt : 0;
    p.x = x;
    p.y = y;
    p.ground = g;
    p.bob += p.v * dt;
    this.stats.walked += p.v * dt;

    const air = p.z > g.z + 0.35 || p.vz !== 0;
    if (input.jump && !air) p.vz = 4.2;
    else if (!air) {
      p.z = g.z;
      return;
    }
    p.vz -= 11 * dt;
    p.z += p.vz * dt;
    if (p.z > g.z) return;
    const fall = -p.vz;
    p.z = g.z;
    p.vz = 0;
    if (fall > 8) this.hurt(fall * 4, '摔傷');
  }

  ride(dt, input) {
    const p = this.player;
    const c = p.car;
    const before = { x: c.x, y: c.y, h: c.h };
    const force = stepRide(c, input, dt, this);
    this.stats.driven += Math.hypot(c.x - before.x, c.y - before.y);
    if (force > 2.5) {
      const at = c.hitAt;
      if (at) wound(c, at.x, at.y, at.nx, at.ny, force);
      this.impact(force, '撞到障礙物', at);
    }
    if (p.car !== c) return; // 已經摔車
    Object.assign(p, { x: c.x, y: c.y, z: c.z, h: wrap(p.h + c.h - before.h), v: Math.abs(c.v), ground: c.ground });
    this.laws(dt, before);
  }

  /** 交通規則：闖紅燈、逆向、超速、機車上高架、騎上人行道 */
  laws(dt, before) {
    const c = this.player.car;
    const g = c.ground;
    if (Math.abs(c.v) < 3) {
      this.wrongT = 0;
      return;
    }
    if (!g.road) {
      this.walkT += dt;
      if (this.walkT > 1.6 && !this.blocks.areaAt(c.x, c.y, 'park')) {
        this.walkT = -4;
        this.police.offend('sidewalk');
      }
      return;
    }
    this.walkT = Math.min(0, this.walkT + dt);
    const { seg, p } = g;
    if (seg.banned) {
      if (c.kind === 'scooter' && g.rail) this.police.offend('viaduct');
    } else {
      // 逆向：單行道反著走，或整台車在對向車道
      const dot = (p.hx * c.hx + p.hy * c.hy) * Math.sign(c.v);
      const inner = seg.a.cluster && seg.a.cluster === seg.b.cluster;
      const wrong = !inner && seg.rank >= 2 && Math.abs(dot) > 0.8 && (seg.oneway ? dot < 0 : p.lat * Math.sign(dot) < -1.2);
      this.wrongT = wrong ? this.wrongT + dt : Math.min(0, this.wrongT + dt);
      if (this.wrongT > 2.2) {
        this.wrongT = -3;
        this.police.offend('wrongWay');
      }
      // 路口邊緣可能同時踩在兩條路上，因此檢查附近所有同方向的停止線
      const red = [...this.graph.grid.query(c.x, c.y, 2)].some((q) => !q.elev === !g.rail && q.edges.some((e) => this.ranRed(e, before)));
      if (red) this.police.offend('red');
    }
    const limit = (seg.banned ? 80 : seg.rank >= 3 ? 60 : 50) / 3.6;
    this.fastT = c.v > limit * 1.3 ? this.fastT + dt : Math.min(0, this.fastT + dt);
    if (this.fastT > 1.5) {
      this.fastT = -5;
      this.police.offend('speeding');
    }
  }

  ranRed(e, before) {
    const a = e.stop;
    const { car: c } = this.player;
    if (!a || a.hx * c.hx + a.hy * c.hy < 0.6) return false;
    const past = (q) => (q.x - a.x) * a.hx + (q.y - a.y) * a.hy;
    const lat = (c.x - a.x) * a.hy - (c.y - a.y) * a.hx;
    return past(before) < 0 && past(c) >= 0 && lat > e.lane0 - 0.5 && lat < e.hw + 0.5 && this.signals.state(a).color === 'r';
  }

  /** 玩家與車流、停放車輛、行人的接觸 */
  contact() {
    const p = this.player;
    const c = p.car;
    const moving = [...this.traffic.list, ...this.police.cars];
    if (!c) {
      const body = this.playerBody;
      for (const v of moving) {
        if (Math.abs(v.x - p.x) + Math.abs(v.y - p.y) > 10 || Math.abs((v.z || 0) - p.z) > 1.5) continue;
        const o = overlap(body, v);
        if (!o) continue;
        p.x += o.nx * o.pen;
        p.y += o.ny * o.pen;
        const into = v.v * (v.hx * o.nx + v.hy * o.ny);
        if (into < 2.5 || this.hurtT > 4) continue;
        Object.assign(p, { vx: o.nx * into, vy: o.ny * into, vz: 2 });
        this.hurt(into * 6, '被車撞到');
      }
      return;
    }
    for (const v of [...moving, ...this.still]) {
      if (Math.abs(v.x - c.x) + Math.abs(v.y - c.y) > 16 || Math.abs((v.z || 0) - c.z) > 1.5) continue;
      const o = overlap(c, v);
      if (!o) continue;
      const at = touchPoint(c, v);
      const light = v.len < 3 && c.len > 3;
      const rel = -((c.v * c.hx - v.v * v.hx) * o.nx + (c.v * c.hy - v.v * v.hy) * o.ny);
      const into = -c.v * (c.hx * o.nx + c.hy * o.ny);
      // 停放的車會被推開一些，機車更容易被推動
      const share = v.static ? (light ? 0.25 : 0.7) : 1;
      c.x += o.nx * o.pen * share;
      c.y += o.ny * o.pen * share;
      if (v.static) {
        v.x -= o.nx * o.pen * (1 - share);
        v.y -= o.ny * o.pen * (1 - share);
        this.stillRev++;
      }
      if (into > 0) c.v *= 1 - Math.min(1, into / Math.max(0.1, Math.abs(c.v))) * (light ? 0.35 : 0.85);
      if (rel < 2) continue;
      if (!v.static && v.kind !== 'police') v.hitT = 3.5;
      if (!v.static || rel > 5) this.police.offend('hitCar', v.kind === 'police' ? 1.6 : 1);
      wound(c, at.x, at.y, o.nx, o.ny, rel * (light ? 0.6 : 1));
      wound(v, at.x, at.y, -o.nx, -o.ny, rel * (light ? 1.3 : 1));
      if (v.static) this.stillRev++;
      else if (v.kind === 'scooter' && rel > 5) this.unseat(v, o, rel);
      else if (v.kind !== 'police') Object.assign(v, { say: lineFor('driver', v, this.rng()), sayT: 2.8 });
      if (rel > 3.5) this.people.gawk(at.x, at.y);
      this.impact(rel * (light ? 0.5 : 1), '擦撞', { ...at, nx: o.nx, ny: o.ny, color: v.color });
      if (p.car !== c) return;
    }
    for (const q of this.peds) {
      if (q.down > 0 || Math.abs(q.x - c.x) + Math.abs(q.y - c.y) > 6 || Math.abs(q.z - c.z) > 1.5) continue;
      const o = overlap(c, q);
      if (!o) continue;
      const speed = Math.abs(c.v);
      if (speed < 2.2) {
        q.x -= o.nx * o.pen;
        q.y -= o.ny * o.pen;
        continue;
      }
      const k = 0.5 * Math.sign(c.v);
      this.people.knock(q, c.hx * k - o.nx * 0.7, c.hy * k - o.ny * 0.7, speed);
      c.v *= 0.72;
      if (speed > 6) wound(c, q.x - o.nx * -0.25, q.y - o.ny * -0.25, o.nx, o.ny, 2 + speed * 0.12);
      this.blame(q, speed);
      this.emit('bump', { force: speed * 0.5, at: { x: q.x, y: q.y, z: q.z } });
    }
    Object.assign(p, { x: c.x, y: c.y });
  }

  /** 撞到人的責任：依輕重引來警方關注 */
  blame(q, speed) {
    if (q.dead) {
      this.stats.kills++;
      this.police.offend('killPed');
    } else this.police.offend('hitPed', clamp(speed / 8, 0.55, 1.4));
  }

  /** 車流中的機車被撞翻：騎士摔出去，車倒在路上 */
  unseat(v, o, rel) {
    const k = 0.4 * Math.sign(this.player.car.v || 1);
    const q = this.people.thrown(v);
    this.traffic.list = this.traffic.list.filter((t) => t !== v);
    this.loose.push({ ...makeRide('scooter', v.x, v.y, v.z || 0, v.h, v.color), dents: v.dents, wear: v.wear, hp: 45, static: true, fallen: true });
    this.listParked();
    if (!q) return;
    const { car } = this.player;
    this.people.knock(q, car.hx * k - o.nx * 0.7, car.hy * k - o.ny * 0.7, rel * 0.85); // 有戴安全帽，傷勢輕一些
    this.peds = this.people.list;
    this.blame(q, rel);
  }

  impact(force, what, at = null) {
    const p = this.player;
    const c = p.car;
    if (this.jobs.job) this.jobs.job.hits++;
    c.hp -= Math.max(0, force - 2) * 2.2;
    this.emit('crash', { force, what, at: at && { ...at, z: c.z }, own: c.color, len: c.len });
    if (c.hp <= 0 && !c.dead) {
      c.dead = true;
      this.emit('broken');
    }
    if (c.kind === 'scooter' && force > 8) {
      const fly = { vx: c.hx * c.v, vy: c.hy * c.v, vz: 2.4 };
      this.leave();
      Object.assign(p, fly);
      this.emit('fall');
      this.hurt(force * 3, '摔車');
    } else if (force > 11) this.hurt((force - 9) * 2.5, '撞車');
  }

  hurt(n, why) {
    const p = this.player;
    p.hp -= n;
    this.hurtT = 5;
    this.emit('hurt', { n, why });
    if (p.hp > 0) return;
    this.stats.hurt++;
    const cost = this.pay(Math.max(500, Math.round(this.money * 0.1)));
    this.reset();
    this.emit('hospital', { cost });
  }

  busted() {
    this.stats.busted++;
    const cost = this.pay(Math.max(800, Math.round(this.money * 0.2)));
    this.reset();
    this.emit('busted', { cost });
  }

  /** 換到附近的街道重新開始 */
  reset() {
    const p = this.player;
    if (this.jobs.job) this.jobs.finish(false, '任務中斷');
    if (p.car) this.leave();
    p.hp = 100;
    this.police.calm();
    const s = this.jobs.pick(this.jobs.near(120, 500, p.x, p.y)) || p;
    this.place(s.x, s.y);
    this.refresh();
    this.traffic.list = this.traffic.list.filter((v) => Math.hypot(v.x - p.x, v.y - p.y) > 25);
  }

  // ==================== 上下車 ====================
  /** 身旁可以上的車，優先選正在看的那一台 */
  reachable() {
    const p = this.player;
    if (p.car) return null;
    let best = null;
    let bd = 2.6;
    for (const c of this.still) {
      const dx = c.x - p.x;
      const dy = c.y - p.y;
      if (c.dead || Math.abs(dx) + Math.abs(dy) > 7 || Math.abs(c.z - p.z) > 1) continue;
      const f = Math.max(0, Math.abs(dx * c.hx + dy * c.hy) - c.len / 2);
      const l = Math.max(0, Math.abs(dx * c.hy - dy * c.hx) - c.wid / 2);
      const facing = (Math.cos(p.h) * dx + Math.sin(p.h) * dy) / (Math.hypot(dx, dy) || 1);
      const d = Math.hypot(f, l) + (1 - facing) * 0.6;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  interact() {
    const p = this.player;
    if (p.car) {
      if (Math.abs(p.car.v) > 4) {
        this.emit('too-fast');
        return;
      }
      this.leave();
      this.emit('exit');
      return;
    }
    const c = this.reachable();
    if (!c) return;
    this.endTalk('leave');
    for (const cell of this.near) cell.parked = cell.parked.filter((o) => o !== c);
    this.loose = this.loose.filter((o) => o !== c);
    const r = makeRide(c.kind, c.x, c.y, c.z, c.h, c.color);
    Object.assign(r, { hp: c.hp ?? 100, dents: c.dents, wear: c.wear });
    Object.assign(p, { car: r, x: r.x, y: r.y, z: r.z, h: r.h, pitch: 0, vz: 0 });
    this.listParked();
    this.emit('enter', { name: RIDES[c.kind].name, kind: c.kind });
  }

  leave() {
    const p = this.player;
    const c = p.car;
    this.loose.push({ ...c, v: 0, static: true, blink: 0, lean: 0, brake: false });
    p.car = null;
    p.vx = p.vy = 0;
    // 從左側下車，被擋住就改右側
    for (const side of [-1, 1, -1.6, 1.6]) {
      const l = side * (c.wid / 2 + 0.55);
      const x = c.x + c.hy * l;
      const y = c.y - c.hx * l;
      if (c.z < 3 && this.blocks.resolve(x, y, 0.36)) continue;
      p.x = x;
      p.y = y;
      break;
    }
    p.z = this.roads.surface(p.x, p.y, c.z).z;
    this.listParked();
  }

  horn() {
    if (this.hornT > this.time) return;
    this.hornT = this.time + 0.4;
    const p = this.player;
    this.emit('horn');
    this.traffic.horn({ x: p.x, y: p.y, h: p.car ? p.car.h : p.h });
    this.people.horn(p.x, p.y, p.car ? p.car.h : p.h);
  }

  // ==================== 跟路人說話 ====================
  /** 面前可以搭話的路人 */
  talkable() {
    const p = this.player;
    if (p.car || this.chat) return null;
    let best = null;
    let bd = 2.4;
    for (const q of this.peds) {
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 2.4 || q.down > 0 || q.act === 'flee' || Math.abs(q.z - p.z) > 1) continue;
      const facing = (Math.cos(p.h) * dx + Math.sin(p.h) * dy) / (d || 1);
      if (facing < 0.3) continue;
      const score = d + (1 - facing) * 1.5;
      if (score < bd) {
        bd = score;
        best = q;
      }
    }
    return best;
  }

  /** 開始對話；tilt 是看著對方的臉時再壓低多少，讓臉落在對話框上方 */
  talk(tilt = 0.05) {
    const q = this.talkable();
    if (!q) return null;
    this.chat = { q, tilt, turn: 0.8 }; // turn：還有幾秒自動轉向對方，之後交還玩家自由轉頭
    this.people.act(q, 'talk', 0, this.player);
    const v = openTalk(this, q, this.rng());
    this.emit('talk', this.talkView(q, v.line, v.options));
    return this.chat;
  }

  talkView(q, line, options, end = false) {
    const e = emotion(q);
    return { who: title(q), trait: TRAITS[q.trait].name, mood: e.label, color: e.color, line, options, end };
  }

  /** 選一個對話選項 */
  answer(id) {
    const c = this.chat;
    if (!c) return;
    const q = c.q;
    const opt = talkOptions(q, this).find((o) => o.id === id);
    if (!opt || opt.off) return;
    const res = chooseTalk(this, q, id, this.rng());
    if (res.money) this.money += res.money;
    if (res.route) this.jobs.route(res.route);
    const line = res.tail ? `${res.line}${res.tail}` : res.line;
    this.people.line(q, line, 3);
    this.emit('talk', this.talkView(q, line, res.end ? [] : talkOptions(q, this), res.end));
    if (res.end) this.endTalk(res.act, false);
    else if (res.route) this.emit('route');
  }

  /** 結束對話；act 讓路人接著做事（走開、逃跑、追罵） */
  endTalk(act = 'leave', notify = true) {
    const c = this.chat;
    if (!c) return;
    this.chat = null;
    const q = c.q;
    if (q.act === 'talk') {
      if (act) this.people.act(q, act, act === 'angry' ? 7 : act === 'flee' ? 5 : 3, this.player);
      else this.people.settle(q);
    }
    if (notify) this.emit('talk-end');
  }

  /** 剛開口時把視線轉向對方；走遠、上車或對方倒地時自動結束 */
  watchTalk(dt = 0) {
    const c = this.chat;
    if (!c) return;
    const p = this.player;
    const q = c.q;
    if (p.car || q.down > 0 || q.act !== 'talk' || !this.peds.includes(q) || Math.hypot(q.x - p.x, q.y - p.y) > 3.6) {
      this.endTalk(q.act === 'talk' ? 'leave' : null);
      return;
    }
    if (c.turn > 0) {
      c.turn -= dt;
      const k = 1 - Math.exp(-dt * 9);
      p.h = wrap(p.h + wrap(Math.atan2(q.y - p.y, q.x - p.x) - p.h) * k);
      const face = Math.atan2(q.z - p.z + 1.6 * ((q.tall || 1) - 1), Math.max(0.8, Math.hypot(q.x - p.x, q.y - p.y)));
      p.pitch += (face - c.tilt - p.pitch) * k;
    }
  }

  /** 駕駛時前方號誌，供畫面提示 */
  lightAhead() {
    const c = this.player.car;
    const seg = c?.ground?.seg;
    if (!seg || seg.banned) return null;
    const e = seg.edges.find((q) => {
      const t = along(q.pts, q.cum, q.len / 2);
      return t.hx * c.hx + t.hy * c.hy > 0.5;
    });
    return e?.stop ? this.signals.state(e.stop) : null;
  }
}
