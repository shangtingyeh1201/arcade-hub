import { along } from '../../taipei-commute/map/geom.js';
import { matchEdge } from '../../taipei-commute/map/graph.js';
import { findPath, makeRoute } from '../../taipei-commute/map/pathfind.js';
import { JOBS } from '../config.js';
import { anyPath } from '../city/roads.js';

const KINDS = Object.keys(JOBS);
const compass = (h) => 90 - (h * 180) / Math.PI;
const ten = (n) => Math.round(n / 10) * 10;
const REACH = 9; // 開車時離上下車點多近算到達，外側兩個車道都碰得到

/** 任務：附近的真實公車站旁會出現接案點，走進去就接單，限時送到另一站 */
export class Jobs {
  constructor(world) {
    this.w = world;
    this.offers = [];
    this.job = null;
    this.timer = 0;
    this.gps = null;
    this.gpsTo = null;
    this.gpsT = 0;
    this.nag = 0;
    this.spots = world.graph.busStops
      .filter((b) => b.edge.from.main && b.edge.to.main && !b.edge.seg.elev)
      .map((b) => {
        const p = along(b.edge.pts, b.edge.cum, b.s);
        const lat = b.edge.hw + 2.4;
        return { name: b.name || b.edge.name, x: p.x + p.hy * lat, y: p.y - p.hx * lat, edge: b.edge, s: b.s };
      });
  }

  near(min, max, x, y) {
    return this.spots.filter((s) => {
      const d = Math.hypot(s.x - x, s.y - y);
      return d >= min && d <= max;
    });
  }

  pick(list) {
    return list[Math.floor(this.w.rng() * list.length)];
  }

  refill() {
    const w = this.w;
    const p = w.player;
    this.offers = this.offers.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < 1000);
    for (let i = 0; i < 12 && this.offers.length < KINDS.length; i++) {
      const type = KINDS.find((k) => !this.offers.some((o) => o.type === k));
      const conf = JOBS[type];
      const open = (s) => !this.offers.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < 30);
      // 第一個接案點放近一點，開局很快就能找到事做
      const from = this.pick(this.near(25, this.offers.length ? 600 : 260, p.x, p.y).filter(open)) || this.pick(this.near(0, 1000, p.x, p.y).filter(open));
      if (!from) return;
      const other = (s) => s.name !== from.name;
      const to = this.pick(this.near(conf.min, conf.max, from.x, from.y).filter(other)) || this.pick(this.near(conf.min * 0.6, conf.max * 2, from.x, from.y).filter(other));
      const path = to && findPath(w.graph, from.edge, to.edge);
      if (!path) continue;
      const len = conf.foot ? Math.hypot(to.x - from.x, to.y - from.y) * 1.35 : makeRoute(path, from.s, to.s).len;
      this.offers.push({ type, conf, x: from.x, y: from.y, from, to, len, reward: ten(conf.base + len * conf.rate), limit: Math.round(len / conf.pace + conf.slack) });
    }
  }

  update(dt) {
    const w = this.w;
    const p = w.player;
    const slow = p.z < 2 && (!p.car || Math.abs(p.car.v) < 5);
    this.timer -= dt;
    if (this.timer <= 0 && !this.job) {
      this.timer = 4;
      this.refill();
    }
    if (this.job) {
      const j = this.job;
      j.left -= dt;
      if (slow && Math.hypot(j.to.x - p.x, j.to.y - p.y) < (p.car ? REACH : 3.5)) this.finish(true);
      else if (j.left <= 0) this.finish(false, '超過時間了');
    } else if (slow) {
      const o = this.offers.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < (p.car ? REACH : 3));
      if (o) this.accept(o);
    }
    this.gpsT -= dt;
    if (this.gpsTo && this.gpsT <= 0) {
      this.gpsT = 1.5;
      const there = !this.job && Math.hypot(this.gpsTo.x - p.x, this.gpsTo.y - p.y) < 14;
      this.route(there ? null : this.gpsTo);
    }
  }

  accept(o) {
    const w = this.w;
    const { car } = w.player;
    if (o.conf.car && !(car && car.len > 3)) {
      if (this.nag < w.time) w.emit('need-car');
      this.nag = w.time + 6;
      return;
    }
    this.job = { ...o, left: o.limit, hits: 0 };
    this.offers = this.offers.filter((q) => q !== o);
    this.route(o.to);
    w.emit('job', this.job);
  }

  finish(ok, why) {
    const w = this.w;
    const j = this.job;
    this.job = null;
    this.route(null);
    this.timer = 1;
    if (!ok) {
      w.emit('job-fail', { job: j, why });
      return;
    }
    const tip = ten((Math.max(0, j.left) / j.limit) * j.reward * 0.6);
    const cut = Math.min(j.reward * 0.5, j.hits * 80);
    const total = Math.round(j.reward + tip - cut);
    w.earn(total);
    w.stats.jobs++;
    w.emit('job-done', { job: j, total, tip, cut });
  }

  /** GPS 路線；to 為 null 時取消 */
  route(to) {
    this.gpsTo = to;
    this.gps = null;
    if (!to) return;
    const w = this.w;
    const p = w.player;
    if (!p.car) {
      this.gps = anyPath(w.graph, p.x, p.y, to.x, to.y);
      return;
    }
    const a = matchEdge(w.graph, p.x, p.y, p.car.v > 2 ? { head: compass(p.car.h) } : {}, 120);
    const b = to.edge ? to : matchEdge(w.graph, to.x, to.y, {}, 200);
    const path = a && b && findPath(w.graph, a.edge, b.edge);
    if (path) this.gps = makeRoute(path, a.s, b.s);
  }
}
