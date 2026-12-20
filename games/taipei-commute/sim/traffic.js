import { clamp, wrap, along, cumulative } from '../map/geom.js';
import { laneLat } from '../map/graph.js';
import { jamAt, spanAt } from '../map/pathfind.js';
import { LANE_W } from '../config.js';

/**
 * 車流 AI。每台車沿有向邊前進，跨越路口時走貝茲曲線連接段。
 * 前車判斷直接用車頭座標系掃描周圍所有物件，玩家、違停車與行人都一視同仁。
 */
export const KINDS = {
  car: { len: 4.4, wid: 1.8, v: 12.5, acc: 2.2 },
  van: { len: 4.9, wid: 1.9, v: 11.5, acc: 1.8 },
  taxi: { len: 4.5, wid: 1.8, v: 12.5, acc: 2.4 },
  bus: { len: 11.4, wid: 2.5, v: 10, acc: 0.95 },
  scooter: { len: 1.85, wid: 0.7, v: 13, acc: 3 }
};
const RANGE = 330;
const CAR_COLORS = ['#f4f5f7', '#c9ced6', '#3a3f4a', '#8b1e2d', '#274b7a', '#e6e2d8', '#5d6670', '#1d2229'];
const BIKE_COLORS = ['#e8eaee', '#d8343a', '#2d6cdf', '#222831', '#f0b429', '#3aa17e'];
const BUS_COLORS = ['#2f8f5b', '#3578c4', '#e8e4da'];

/** 車輛離開這條邊的位置：有號誌用停止線，其餘在路口前一點 */
const exitS = (e) => (e.stop ? e.stop.s : e.len - Math.min(e.len * 0.35, e.to.segs.length > 2 ? 7 : 2));

export class Traffic {
  constructor(world) {
    this.w = world;
    this.list = [];
    this.nextId = 1;
    this.spawnTimer = 0;
  }

  get rng() { return this.w.rng; }

  fill() {
    for (let i = 0; i < 260 && this.list.length < this.target(); i++) this.trySpawn(true);
  }

  target() {
    const w = this.w;
    const jam = jamAt(w.route, w.progress + 60);
    return Math.round(38 * w.diff.density * (0.8 + jam * 0.3) * w.trafficScale);
  }

  pickKind(edge) {
    const c = this.w.conf;
    const bus = edge.seg.rank >= 3 ? 0.1 * c.bus : edge.seg.rank === 2 ? 0.03 : 0;
    const table = [['scooter', 0.4 * c.scooter], ['car', 0.33], ['taxi', 0.15 * c.taxi], ['bus', bus], ['van', 0.07]];
    let r = this.rng() * table.reduce((a, t) => a + t[1], 0);
    for (const [k, p] of table) {
      r -= p;
      if (r <= 0) return k;
    }
    return 'car';
  }

  trySpawn(initial = false) {
    const w = this.w;
    const p = w.player;
    let edge;
    let s;
    if (this.rng() < 0.68) {
      const d = w.progress + (initial ? this.rng() * 270 - 30 : 165 + this.rng() * 120);
      if (d < 0 || d > w.route.len) return;
      const sp = spanAt(w.route, d);
      edge = sp.e;
      s = sp.s0 + d - sp.d0;
    } else {
      const segs = [...w.graph.grid.query(p.x, p.y, 260)];
      const seg = segs[Math.floor(this.rng() * segs.length)];
      if (!seg || (seg.rank < 2 && this.rng() < 0.75)) return;
      edge = seg.edges[Math.floor(this.rng() * seg.edges.length)];
      s = this.rng() * edge.len;
    }
    if (!edge.to.main || edge.len < 12 || s > exitS(edge) - 3) return;
    const v = this.make(this.pickKind(edge), edge, clamp(s, 2, edge.len - 2));
    const dx = v.x - p.x;
    const dy = v.y - p.y;
    const dist = Math.hypot(dx, dy);
    const f = dx * Math.cos(p.h) + dy * Math.sin(p.h);
    if (dist > RANGE - 20) return;
    // 開局後只在畫面外生成
    if (initial ? dist < 22 : f > -45 && dist < 150) return;
    for (const o of [...this.list, ...w.parkedAll]) {
      if (Math.abs(o.x - v.x) + Math.abs(o.y - v.y) < (o.len + v.len) / 2 + 4) return;
    }
    this.list.push(v);
  }

  make(kind, edge, s) {
    const k = KINDS[kind];
    const r = this.rng;
    const pick = (a) => a[Math.floor(r() * a.length)];
    const lanes = edge.lanes;
    let lane = Math.floor(r() * lanes);
    if (kind === 'bus') lane = lanes - 1;
    if (kind === 'scooter') lane = Math.max(lanes > 2 ? 1 : 0, lanes - 1 - Math.floor(r() * 2));
    const color = { taxi: '#ffc400', van: '#eceae4', bus: pick(BUS_COLORS), scooter: pick(BIKE_COLORS), car: pick(CAR_COLORS) }[kind];
    const v = {
      id: this.nextId++, kind, len: k.len, wid: k.wid, acc: k.acc, color, helmet: pick(BIKE_COLORS),
      vmax: k.v * (0.86 + r() * 0.26), v: k.v * 0.5, edge, s, lane, conn: null, next: null, nextBlink: 0,
      jitter: r() - 0.5, blink: 0, brake: false, hardBrake: 0, yieldT: 0, weaveT: 0, stuck: 0,
      event: null, cool: 4 + r() * 10, busDone: null, lat: 0, latTo: 0, h: null
    };
    v.lat = v.latTo = this.laneTarget(v);
    this.pose(v);
    return v;
  }

  laneTarget(v) {
    const e = v.edge;
    const base = laneLat(e, clamp(v.lane, 0, e.lanes - 1));
    if (v.kind === 'scooter') {
      return clamp(base + (v.jitter > 0 ? 1 : -1) * (LANE_W / 2) * 0.82 + v.jitter * 0.4, e.lane0 + 0.7, e.hw - 0.6);
    }
    if (v.kind === 'bus') return base - 0.2;
    return base + v.jitter * 0.35;
  }

  pose(v) {
    if (v.conn) {
      const p = along(v.conn.pts, v.conn.cum, v.s);
      v.x = p.x;
      v.y = p.y;
      this.turnTo(v, p.hx, p.hy);
    } else {
      const p = along(v.edge.pts, v.edge.cum, v.s);
      v.x = p.x + p.hy * v.lat;
      v.y = p.y - p.hx * v.lat;
      this.turnTo(v, p.hx, p.hy);
    }
  }

  turnTo(v, hx, hy) {
    const to = Math.atan2(hy, hx);
    v.h = v.h == null ? to : wrap(v.h + wrap(to - v.h) * 0.25);
    v.hx = Math.cos(v.h);
    v.hy = Math.sin(v.h);
  }

  /** 決定下一條邊 */
  plan(v) {
    const e = v.edge;
    const c = e.stop ? e.stop.cluster : null;
    const options = c
      ? c.exits.filter((x) => x.edge.seg !== e.seg).map((x) => ({ edge: x.edge, s: x.s, h: x.heading, x: x.x, y: x.y }))
      : e.to.out.filter((f) => f !== e.rev).map((f) => {
        const s = Math.min(f.len * 0.35, e.to.segs.length > 2 ? 7 : 2);
        const p = along(f.pts, f.cum, s);
        return { edge: f, s, h: Math.atan2(p.hy, p.hx), x: p.x, y: p.y };
      });
    const p0 = along(e.pts, e.cum, exitS(e));
    const h0 = Math.atan2(p0.hy, p0.hx);
    let best = null;
    let total = 0;
    for (const o of options) {
      if (!o.edge.to.main) continue;
      const turn = wrap(o.h - h0);
      const a = Math.abs(turn);
      if (a > 2.2) continue;
      // 出口要在前方，避免在大路口裡斜穿對向
      const f = (o.x - p0.x) * p0.hx + (o.y - p0.y) * p0.hy;
      const side = Math.abs((o.x - p0.x) * p0.hy - (o.y - p0.y) * p0.hx);
      if (c && (f < -1 || (a < 0.6 && side > f * 0.8 + 6))) continue;
      const weight = (a < 0.6 ? 7 : 1) * (1 + o.edge.seg.rank)
        * (this.w.route.edgeSet.has(o.edge) ? 1.6 : 1)
        * (v.kind === 'bus' && o.edge.seg.rank < 2 ? 0.01 : 1);
      total += weight;
      if (this.rng() * total < weight) best = { ...o, a: turn };
    }
    v.next = best;
    v.nextBlink = !best ? 0 : best.a > 0.6 ? -1 : best.a < -0.6 ? 1 : 0;
  }

  /** 進入路口：用貝茲曲線接到下一條邊的車道 */
  enter(v) {
    const n = v.next;
    const e = v.edge;
    const a = along(e.pts, e.cum, v.s);
    const ax = a.x + a.hy * v.lat;
    const ay = a.y - a.hx * v.lat;
    const f = n.edge;
    // 直行時接到最靠近目前位置的車道，避免大家在短短的路口裡互相橫切
    let b = along(f.pts, f.cum, n.s);
    const now = (ax - b.x) * b.hy - (ay - b.y) * b.hx;
    const near = clamp(Math.round((now - f.lane0) / LANE_W - 0.5), 0, f.lanes - 1);
    const turning = Math.abs(n.a) > 0.6;
    v.lane = turning ? (n.a < 0 ? f.lanes - 1 : 0) : near;
    v.edge = f;
    let lat = this.laneTarget(v);
    let outS = n.s;
    if (!turning) {
      if (v.kind === 'scooter') lat = clamp(now, f.lane0 + 0.7, f.hw - 0.6);
      // 橫移越多，銜接距離要越長
      const ahead = (b.x - ax) * b.hx + (b.y - ay) * b.hy;
      const room = (f.stop ? f.stop.s - 8 : f.len * 0.6) - n.s;
      outS += clamp(Math.abs(lat - now) * 3 + 3 - ahead, 0, Math.max(0, room));
      b = along(f.pts, f.cum, outS);
    }
    const bx = b.x + b.hy * lat;
    const by = b.y - b.hx * lat;
    const k = Math.hypot(bx - ax, by - ay) * 0.42;
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const u = 1 - t;
      const c0 = u * u * u;
      const c1 = 3 * u * u * t;
      const c2 = 3 * u * t * t;
      const c3 = t * t * t;
      pts.push([
        c0 * ax + c1 * (ax + a.hx * k) + c2 * (bx - b.hx * k) + c3 * bx,
        c0 * ay + c1 * (ay + a.hy * k) + c2 * (by - b.hy * k) + c3 * by
      ]);
    }
    const cum = cumulative(pts);
    v.conn = { pts, cum, len: cum[10], outS, turn: Math.abs(n.a) };
    v.s = 0;
    v.lat = v.latTo = lat;
    v.next = null;
    v.busDone = null;
    v.event = null;
  }

  update(dt) {
    const w = this.w;
    const p = w.player;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.12;
      for (let i = 0; i < 4 && this.list.length < this.target(); i++) this.trySpawn();
    }
    const things = [...this.list, w.playerBody, ...w.parked, ...w.peds.filter((q) => q.onRoad)];
    for (const v of this.list) this.drive(v, dt, things);
    this.list = this.list.filter((v) => !v.dead && Math.abs(v.x - p.x) < RANGE && Math.abs(v.y - p.y) < RANGE);
  }

  drive(v, dt, things) {
    const w = this.w;
    v.cool -= dt;
    v.brake = false;
    const jam = w.route.edgeSet.has(v.edge) ? w.jamNear(v) : 0;
    let vmax = Math.min(v.vmax, v.edge.speed * 1.02) * (1 - jam * (v.kind === 'scooter' ? 0.1 : 0.24)) * (1 - 0.12 * w.rain);
    if (v.conn) vmax = Math.min(vmax, v.conn.turn > 0.6 ? 5.5 : 11);
    if (!v.conn && !v.next) this.plan(v);

    let gap = Infinity;
    let lead = 0;
    v.by = null; // 目前被誰擋住，供除錯與測試使用
    const see = (g, speed, by = 'rule') => {
      if (g < gap) {
        gap = g;
        lead = speed;
        v.by = by;
      }
    };

    if (!v.conn) this.approach(v, see, (cap) => { vmax = Math.min(vmax, cap); });
    if (v.dead) return;
    this.events(v, dt, see);

    // 掃描前方
    if (v.yieldT > 0) v.yieldT -= dt;
    let side = 0;
    let dodge = null; // 前方違停車的左緣，機車會提早往左繞
    let beside = 0; // 緊鄰左右有車時不往那邊靠
    for (const o of things) {
      if (o === v) continue;
      if (o.by === v && v.stuck > 2 && v.id < o.id) continue; // 互相擋住時由先來的先走
      const dx = o.x - v.x;
      const dy = o.y - v.y;
      const f = dx * v.hx + dy * v.hy;
      if (f < -2 || f > 46) continue;
      const l = dx * v.hy - dy * v.hx; // 右側為正
      const dot = v.hx * o.hx + v.hy * o.hy;
      const par = Math.abs(dot);
      const ol = (o.len * par + o.wid * (1 - par)) / 2;
      const ow = (o.wid * par + o.len * (1 - par)) / 2;
      const g = f - ol - v.len / 2;
      let need = v.wid / 2 + ow + (o.static ? 0.02 : 0.18);
      // 玩家打方向燈切入時，後車會讓
      if (o.isPlayer && o.blink && Math.sign(l) === -o.blink) need += 0.9;
      if (Math.abs(l) < need) {
        if (par < 0.6 && (f > 14 || (!o.isPed && v.stuck > 3.5))) continue;
        if (dot < -0.6 && f > 12) continue;
        if (o.static && g < 24 && (dodge == null || l - need < dodge)) dodge = l - need - 0.25;
        if (g > -o.len * 0.4) see(Math.max(0, g), Math.max(0, (o.v || 0) * dot), o);
      } else if (g < 6 && Math.abs(l) < need + 1.4) {
        side |= l > 0 ? 1 : 2;
        if (!o.static && Math.abs(l) < need + 0.55) beside |= l > 0 ? 1 : 2;
      }
    }
    if (v.kind === 'scooter') {
      if (dodge != null && !v.conn) v.latTo = clamp(v.lat + dodge, v.edge.lane0 + 0.6, v.edge.hw - 0.6);
      else this.weave(v, gap, lead, side, dt);
    } else if (dodge != null && !v.conn && !v.event && v.lane > 0) {
      // 汽車提早往左換一個車道繞過違停車
      v.lane--;
      v.latTo = this.laneTarget(v);
      v.blink = -1;
      v.blinkOff = 2;
    }
    if (v.blinkOff > 0 && (v.blinkOff -= dt) <= 0 && !v.event) v.blink = 0;

    // IDM 跟車模型
    const s0 = v.kind === 'scooter' ? 0.9 : 1.8;
    const want = s0 + Math.max(0, v.v * 1.05 + (v.v * (v.v - lead)) / (2 * Math.sqrt(v.acc * 3)));
    let a = v.acc * (1 - (v.v / Math.max(0.5, vmax)) ** 4 - (gap < 90 ? (want / Math.max(0.3, gap)) ** 2 : 0));
    a = clamp(a, -7.5, v.acc);
    if (v.hardBrake > 0) {
      // 煞車燈先亮，再真的急煞
      v.hardBrake -= dt;
      v.brake = true;
      if (v.hardBrake < 1.1) a = -6;
    }
    v.v = gap < 0.35 ? 0 : Math.max(0, v.v + a * dt);
    if (a < -0.8 || (v.v < 0.4 && gap < 12)) v.brake = true;
    v.stuck = v.v < 0.3 ? v.stuck + dt : 0;
    if (v.stuck > 55 && Math.hypot(v.x - w.player.x, v.y - w.player.y) > 150) v.dead = true;

    v.s += v.v * dt;
    if (v.conn && v.s >= v.conn.len) {
      v.s = v.conn.outS + v.s - v.conn.len;
      v.conn = null;
      v.blink = 0;
    }
    if (!v.conn) {
      const rate = (v.kind === 'scooter' ? 1.5 : 1.15) * dt * clamp(v.v / 2, v.stuck > 1 && v.latTo !== v.lat ? (v.kind === 'scooter' ? 0.35 : 0.2) : 0, 1);
      const shift = clamp(v.latTo - v.lat, -rate, rate);
      if (!(beside & (shift > 0 ? 1 : 2))) v.lat += shift;
      if (!v.event && v.nextBlink && exitS(v.edge) - v.s < 45) v.blink = v.nextBlink;
    }
    this.pose(v);
  }

  /** 接近路口：號誌、轉彎減速、公車站 */
  approach(v, see, cap) {
    const w = this.w;
    const e = v.edge;
    const left = exitS(e) - v.s;
    if (v.next && Math.abs(v.next.a) > 0.6 && left < 28) cap(5 + left * 0.28);
    if (e.stop) {
      const st = w.signals.state(e.stop);
      // 汽車停在機車停等區後面，機車停到最前面
      const line = left - v.len / 2 - (v.kind === 'scooter' ? 0.6 : 5.2);
      const stop = st.color === 'r' || (st.color === 'y' && line > (v.v * v.v) / 7);
      if (stop && line > -3) see(Math.max(0, line), 0);
    }
    if (left <= 0.05) {
      if (v.next) this.enter(v);
      else v.dead = true;
      return;
    }
    if (v.kind === 'bus' && e.busStops && !v.event) {
      for (const b of e.busStops) {
        if (b !== v.busDone && b.s > v.s && b.s - v.s < 45) v.event = { type: 'busstop', stop: b, s: b.s, dwell: 4 + this.rng() * 4, t: 0 };
      }
    }
  }

  /** 機車遇到慢車時往旁邊的縫鑽 */
  weave(v, gap, lead, side, dt) {
    if (v.conn || v.event) return;
    v.weaveT -= dt;
    if (v.weaveT > 0 || gap > 9 || lead > v.vmax * 0.6) return;
    v.weaveT = 1.2 + this.rng();
    const dir = this.rng() < 0.5 ? -1 : 1;
    if (!(side & (dir > 0 ? 1 : 2))) v.latTo = clamp(v.latTo + dir * 1.6, v.edge.lane0 + 0.7, v.edge.hw - 0.6);
  }

  /** 突發事件：一律先亮燈，再動作 */
  events(v, dt, see) {
    if (v.event) {
      this.runEvent(v, dt, see);
      return;
    }
    if (v.cool > 0 || v.conn || v.v < 5) return;
    const w = this.w;
    const e = v.edge;
    const p = w.player;
    const ch = Math.cos(p.h);
    const sh = Math.sin(p.h);
    const f = (v.x - p.x) * ch + (v.y - p.y) * sh;
    if (f < 14 || f > 75 || v.hx * ch + v.hy * sh < 0.7) return;
    v.cool = 7 + this.rng() * 12;
    const room = exitS(e) - v.s;
    const r = this.rng() / (0.5 * w.diff.events);
    if (v.kind === 'taxi' && r < 1.1 && room > 60) {
      v.event = { type: 'taxi', s: v.s + 34 + v.v, dwell: 4 + this.rng() * 5, t: 0 };
    } else if (r < 0.35 && v.kind !== 'scooter') {
      v.hardBrake = 1.7;
    } else if (r < 0.85 && e.lanes > 1 && v.kind !== 'bus' && room > 45) {
      const dir = v.lane <= 0 ? 1 : v.lane >= e.lanes - 1 ? -1 : this.rng() < 0.5 ? -1 : 1;
      v.event = { type: 'cut', dir, t: 0 };
    }
  }

  runEvent(v, dt, see) {
    const ev = v.event;
    const e = v.edge;
    ev.t += dt;
    if (v.conn) {
      this.endEvent(v);
      return;
    }
    if (ev.type === 'cut') {
      v.blink = ev.dir;
      if (ev.t > 1.3 && !ev.moved) {
        ev.moved = true;
        v.lane = clamp(v.lane + ev.dir, 0, e.lanes - 1);
        v.latTo = this.laneTarget(v);
      }
      if (ev.t > 4.2) this.endEvent(v);
      return;
    }
    // 公車靠站、計程車臨停：打右燈靠邊 → 停留 → 打左燈駛離
    if (ev.phase !== 'out') {
      v.blink = 1;
      if (ev.t > 1.2) v.latTo = e.hw - v.wid / 2 - 0.25;
      const dist = Math.max(0, ev.s - v.s);
      see(dist + 1, 0);
      if (dist < 2.4 && v.v < 0.5) {
        ev.dwell -= dt * (v.yieldT > 0 ? 3 : 1);
        if (ev.dwell <= 0) {
          ev.phase = 'out';
          ev.t = 0;
        }
      }
    } else {
      v.blink = -1;
      if (ev.t < 0.9) see(0.3, 0);
      else v.latTo = this.laneTarget(v);
      if (ev.t > 4) {
        v.busDone = ev.stop || null;
        this.endEvent(v);
      }
    }
  }

  endEvent(v) {
    v.event = null;
    v.blink = 0;
    v.cool = 8 + this.rng() * 10;
    if (!v.conn) v.latTo = this.laneTarget(v);
  }

  /** 喇叭：前方機車稍微讓開，臨停車提早離開 */
  horn(p) {
    const hx = Math.cos(p.h);
    const hy = Math.sin(p.h);
    for (const v of this.list) {
      const dx = v.x - p.x;
      const dy = v.y - p.y;
      const f = dx * hx + dy * hy;
      const l = dx * hy - dy * hx;
      if (f < 0 || f > 22 || Math.abs(l) > 2.6) continue;
      v.yieldT = 2.2;
      if (v.kind === 'scooter' && !v.conn) v.latTo = clamp(v.latTo + (l >= 0 ? 1.3 : -1.3), v.edge.lane0 + 0.7, v.edge.hw - 0.6);
    }
  }
}
