import { along, wrap, clamp } from '../../taipei-commute/map/geom.js';
import { overlap } from '../../taipei-commute/sim/collision.js';
import { anyPath } from '../city/roads.js';
import { OFFENSES, STARS } from '../config.js';
import { makeRide, stepRide } from './cars.js';
import { glide } from './shove.js';

/** 關注度與警車。星數越多警車越多；離開視線一段時間就會放棄追查 */
export class Police {
  constructor(world) {
    this.w = world;
    this.heat = 0;
    this.cars = [];
    this.hidden = 0;
    this.arrest = 0;
    this.cool = {};
    this.next = 0;
  }

  get stars() { return STARS.filter((s) => this.heat >= s).length; }

  offend(id, scale = 1) {
    const w = this.w;
    const o = OFFENSES[id];
    if ((this.cool[id] || 0) > w.time) return;
    this.cool[id] = w.time + 3;
    const before = this.stars;
    this.heat = Math.min(STARS[4] + 25, this.heat + o.heat * scale);
    this.hidden = 0;
    const fine = w.pay(o.fine);
    w.stats.tickets++;
    w.emit('offense', { id, label: o.label, fine, stars: this.stars, up: this.stars > before });
  }

  calm() {
    this.heat = 0;
    this.arrest = 0;
    for (const c of this.cars) c.leaving = true;
  }

  update(dt) {
    const w = this.w;
    const p = w.player;
    const { stars } = this;
    this.next -= dt;
    if (stars && this.next <= 0 && this.cars.filter((c) => !c.leaving).length < Math.min(4, stars)) {
      this.next = 2.5;
      this.spawn();
    }
    for (const c of this.cars) this.drive(c, dt);
    this.cars = this.cars.filter((c) => Math.hypot(c.x - p.x, c.y - p.y) < (c.leaving ? 110 : 420));
    const active = this.cars.filter((c) => !c.leaving);
    this.hidden = active.some((c) => c.sees) ? 0 : this.hidden + dt;
    if (!stars) this.heat = Math.max(0, this.heat - dt * 0.8);
    else if (this.hidden > 6) this.heat = Math.max(0, this.heat - dt * (3 + stars * 1.6));
    if (stars && !this.stars) {
      this.calm();
      w.emit('clear');
    }
    const close = stars && active.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 7.5 && Math.abs(c.z - p.z) < 2);
    const slow = !p.car || Math.abs(p.car.v) < 2;
    this.arrest = close && slow ? this.arrest + dt : Math.max(0, this.arrest - dt * 2);
    if (this.arrest > this.arrestAt) w.busted();
  }

  /** 開車停下比步行更快被攔下 */
  get arrestAt() { return this.w.player.car ? 2.4 : 3.2; }

  spawn() {
    const w = this.w;
    const p = w.player;
    const list = [...w.graph.grid.query(p.x, p.y, 220)].filter((s) => s.rank >= 2 && !s.elev && s.len > 20);
    for (let i = 0; i < 40 && list.length; i++) {
      const s = list[Math.floor(w.rng() * list.length)];
      const e = s.edges[Math.floor(w.rng() * s.edges.length)];
      const q = along(e.pts, e.cum, e.len * w.rng());
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      const ahead = (q.x - p.x) * Math.cos(p.h) + (q.y - p.y) * Math.sin(p.h) > d * 0.5;
      if (d < (ahead ? 130 : 70) || d > 230 || !e.from.main || !e.to.main) continue;
      const lat = Math.min(e.hw - 1.8, e.lane0 + 2);
      const c = makeRide('police', q.x + q.hy * lat, q.y - q.hx * lat, 0, Math.atan2(q.hy, q.hx), '#f4f6f8');
      this.cars.push(Object.assign(c, { plan: 0, look: 0, stuck: 0, rev: 0, at: 0, path: null, sees: false, siren: true, leaving: false }));
      w.emit('siren');
      return;
    }
  }

  drive(c, dt) {
    const w = this.w;
    const p = w.player;
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    if (c.slide) { // 被撞開，等車停下來再追
      if (glide(c, dt, w)) {
        c.slide = null;
        c.v = 0;
      }
      return;
    }
    c.look -= dt;
    if (c.look <= 0) {
      c.look = 0.5;
      c.sees = d < 85 && (d < 12 || !w.blocks.blocked(c.x, c.y, p.x, p.y));
    }
    c.plan -= dt;
    if (c.plan <= 0 && !c.leaving) {
      c.plan = 1.6 + w.rng() * 0.6;
      c.path = anyPath(w.graph, c.x, c.y, p.x, p.y); // 執勤中可以逆向
      c.at = 0;
    }
    let tx = p.x;
    let ty = p.y;
    let cap = 33;
    if (c.leaving) {
      tx = c.x + c.hx * 20 + c.hy * 3;
      ty = c.y + c.hy * 20 - c.hx * 3;
      cap = 9;
      c.siren = false;
    } else if (!(c.sees && d < 40) && c.path?.len > 4) {
      const look = 7 + Math.abs(c.v) * 0.55;
      let q = along(c.path.pts, c.path.cum, c.at + look);
      while (c.at < c.path.len - look && Math.hypot(q.x - c.x, q.y - c.y) < look) {
        c.at += 1.5;
        q = along(c.path.pts, c.path.cum, c.at + look);
      }
      tx = q.x + q.hy * 1.8;
      ty = q.y - q.hx * 1.8;
    }
    const want = wrap(Math.atan2(ty - c.y, tx - c.x) - c.h);
    const turn = Math.abs(want);
    cap = Math.min(cap, turn > 1 ? 5 : 34 - turn * 24);
    if (!c.leaving && c.sees && d < 22) cap = Math.min(cap, Math.max(0, Math.abs(p.car?.v || 0) + (d - 6) * 0.7));
    // 前方有車就減速繞過，並請對方讓路
    let dodge = 0;
    for (const o of w.traffic.list) {
      const ox = o.x - c.x;
      const oy = o.y - c.y;
      const f = ox * c.hx + oy * c.hy;
      const l = ox * c.hy - oy * c.hx;
      if (f < 0 || f > 6 + Math.abs(c.v) * 0.9 || Math.abs(l) > 2.4) continue;
      dodge = l > 0 ? 0.35 : -0.35;
      cap = Math.min(cap, 6 + f * 0.6);
      o.yieldT = 2;
    }
    c.stuck = Math.abs(c.v) < 0.8 && cap > 2 ? c.stuck + dt : 0;
    if (c.stuck > 1.5) c.rev = 1.1;
    let input;
    if (c.rev > 0) {
      c.rev -= dt;
      c.stuck = 0;
      input = { brake: 1, steer: want > 0 ? -1 : 1 };
    } else {
      input = {
        gas: c.v < cap ? 1 : 0,
        brake: c.v > cap + 1.5 ? clamp((c.v - cap) / 6, 0.2, 1) : 0,
        steer: clamp((want + dodge) * 2, -1, 1)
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
}
