import { clamp, wrap, hash } from '../../taipei-commute/map/geom.js';
import { beside } from '../city/roads.js';

/**
 * 路人：沿人行道散步，走到街角再挑下一段，過馬路會等綠燈。
 * 看到快車靠近會跳開，被撞到會跌坐在地，過幾秒自己爬起來。
 */
const SHIRTS = ['#f2f2ee', '#22262e', '#3f6ea8', '#b23a3a', '#e0b23c', '#4f8f6a', '#8b6fa8', '#d98b9b', '#7b8794', '#c96f34', '#2c3f63', '#e9dcc3'];
const PANTS = ['#23262d', '#3a4a66', '#6b6f78', '#8a7a62', '#1d2b45', '#4a3c34'];
const SKIN = ['#f0c8a4', '#e6b88f', '#d9a57c', '#f5d3b5'];
const HAIR = ['#17130f', '#241a14', '#3a2619', '#8d8d8d', '#4b2d1c'];
const SHOUT = ['看路啦！', '欸欸欸！', '夭壽喔～', '小心啊！', '有監視器喔！', '開慢一點啦'];
const CHAT = ['借過一下', '不好意思', '要去哪？', '歹勢歹勢', '今天人好多', '公車怎麼還沒來'];
const OUCH = ['唉唷！', '我要報警！', '痛痛痛…'];

const laneOf = (seg, r) => (seg.walk > 1 ? seg.hw + 2.1 + r * (seg.walk - 2.5) : seg.hw - 0.3);

export class Peds {
  constructor(world) {
    this.w = world;
    this.list = [];
    this.id = 1;
    this.timer = 0;
  }

  fill() {
    for (let i = 0; i < 500 && this.list.length < this.w.pedMax; i++) this.spawn(true);
  }

  near() {
    const p = this.w.player;
    if (!this.at || Math.hypot(p.x - this.at[0], p.y - this.at[1]) > 40) {
      this.at = [p.x, p.y];
      // 長路段按長度加權
      this.segs = [...this.w.graph.grid.query(p.x, p.y, 100)]
        .filter((s) => s.walk > 0 && !s.tunnel && s.length > 14)
        .flatMap((s) => Array(Math.min(8, Math.ceil(s.length / 25))).fill(s));
    }
    return this.segs;
  }

  spawn(initial) {
    const w = this.w;
    const p = w.player;
    const segs = this.near();
    const seg = segs[Math.floor(w.rng() * segs.length)];
    if (!seg) return;
    const side = w.rng() < 0.5 ? 1 : -1;
    const lat = laneOf(seg, w.rng());
    const s = 4 + w.rng() * (seg.length - 8);
    const q = beside(seg, s, side * lat);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy);
    const ahead = dx * Math.cos(p.h) + dy * Math.sin(p.h) > d * 0.55;
    if (d > 125 || d < (initial ? 5 : ahead ? 75 : 25)) return;
    if (w.roads.onRoad(q.x, q.y, seg) || w.blocks.areaAt(q.x, q.y, 'water')) return;
    const id = this.id++;
    const r = (n) => hash(id * 31 + n);
    const of = (a, n) => a[Math.floor(r(n) * a.length)];
    this.list.push({
      id, isPed: true, x: q.x, y: q.y, z: seg.walk > 1 ? 0.13 : 0, h: r(13) * 6, hx: 1, hy: 0, len: 0.5, wid: 0.5, v: 0,
      seg, side, lat, s, dir: w.rng() < 0.5 ? 1 : -1, speed: 1 + r(1) * 0.55, idle: r(12) < 0.14,
      goal: null, down: 0, jump: 0, px: 0, py: 0, face: null, phase: r(2) * 6, say: '', sayT: 0, onRoad: false,
      shirt: of(SHIRTS, 3), pants: of(PANTS, 4), skin: of(SKIN, 5), hair: of(HAIR, 6), brolly: of(SHIRTS, 11),
      tall: 0.9 + r(7) * 0.16, bag: r(8) < 0.35, long: r(9) < 0.4, umbrella: r(10) < 0.75
    });
  }

  update(dt) {
    const w = this.w;
    const p = w.player;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.15;
      for (let i = 0; i < 5 && this.list.length < w.pedMax; i++) this.spawn(false);
    }
    for (const q of this.list) this.step(q, dt);
    this.list = this.list.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 150);
  }

  step(q, dt) {
    const w = this.w;
    if (q.sayT > 0) q.sayT -= dt;
    if (q.down > 0) {
      q.down -= dt;
      q.v *= Math.max(0, 1 - dt * 4);
      const x = q.x + q.px * q.v * dt;
      const y = q.y + q.py * q.v * dt;
      const o = w.blocks.resolve(x, y, 0.3);
      q.x = o ? o.x : x;
      q.y = o ? o.y : y;
      if (q.down <= 0) {
        q.v = 0;
        q.goal = this.back(q);
      }
      return;
    }
    const p = w.player;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy);
    const level = Math.abs(q.z - p.z) < 1.5;
    if (p.car && level && d < 18) this.dodge(q, p.car, dx, dy);

    let vx = 0;
    let vy = 0;
    if (q.jump > 0) {
      q.jump -= dt;
      vx = q.px * 4.6;
      vy = q.py * 4.6;
      if (q.jump <= 0) q.goal = this.back(q);
    } else if (q.goal) [vx, vy] = this.toGoal(q, dt);
    else if (!q.idle) {
      const s = q.s + q.dir * q.speed * dt;
      const ahead = beside(q.seg, clamp(s + q.dir * 1.2, 0, q.seg.length), q.side * q.lat);
      if (s < 1 || s > q.seg.length - 1 || w.roads.onRoad(ahead.x, ahead.y, q.seg)) this.corner(q);
      else {
        q.s = s;
        const n = beside(q.seg, s, q.side * q.lat);
        vx = clamp((n.x - q.x) / dt, -2, 2);
        vy = clamp((n.y - q.y) / dt, -2, 2);
      }
    }
    // 與步行的玩家擦身而過
    if (!p.car && d < 0.75 && level) {
      const k = (0.75 - d) / (d || 1);
      q.x += dx * k;
      q.y += dy * k;
      if (p.v > 1 && q.sayT <= 0) this.say(q, CHAT);
    }
    q.x += vx * dt;
    q.y += vy * dt;
    const v = Math.hypot(vx, vy);
    q.v += (v - q.v) * Math.min(1, dt * 8);
    if (v > 0.2) q.face = Math.atan2(vy, vx);
    if (q.face != null) q.h = wrap(q.h + wrap(q.face - q.h) * Math.min(1, dt * 7));
    q.hx = Math.cos(q.h);
    q.hy = Math.sin(q.h);
    q.phase += q.v * dt * 3.6;
    q.onRoad = Boolean(q.goal?.cross && q.goal.go && w.roads.onRoad(q.x, q.y));
    q.z += clamp((q.onRoad || q.seg.walk <= 1 ? 0 : 0.13) - q.z, -dt, dt);
  }

  dodge(q, c, dx, dy) {
    if (Math.abs(c.v) < 5 || q.jump > 0) return;
    const f = (dx * c.hx + dy * c.hy) * Math.sign(c.v);
    const l = dx * c.hy - dy * c.hx;
    if (f < 0 || f > Math.abs(c.v) * 0.75 || Math.abs(l) > 1.7) return;
    const s = l >= 0 ? 1 : -1;
    q.jump = 0.75;
    q.px = c.hy * s;
    q.py = -c.hx * s;
    this.say(q, SHOUT);
  }

  toGoal(q, dt) {
    const g = q.goal;
    const gx = g.x - q.x;
    const gy = g.y - q.y;
    const L = Math.hypot(gx, gy);
    if (g.cross && !g.go) {
      g.wait = (g.wait || 0) + dt;
      if (this.safe(q)) g.go = true;
      else if (g.wait > 45) q.goal = this.back(q);
      else q.face = Math.atan2(gy, gx);
      return [0, 0];
    }
    if (L < 0.35) {
      Object.assign(q, { seg: g.seg, side: g.side, lat: g.lat, s: g.s, dir: g.dir, goal: null });
      return [0, 0];
    }
    const sp = g.cross ? 1.75 : q.speed;
    return [(gx / L) * sp, (gy / L) * sp];
  }

  say(q, list) {
    q.say = list[Math.floor(this.w.rng() * list.length)];
    q.sayT = 2;
  }

  /** 回到原本的人行道，往反方向走 */
  back(q) {
    const s = clamp(q.s, 3, q.seg.length - 3);
    const n = beside(q.seg, s, q.side * q.lat);
    return { x: n.x, y: n.y, seg: q.seg, side: q.side, lat: q.lat, s, dir: -q.dir, cross: null };
  }

  /** 走到街角：從相鄰路段挑一個去處，不用過馬路的優先 */
  corner(q) {
    const w = this.w;
    const v = q.dir > 0 ? q.seg.b : q.seg.a;
    const segs = new Set(v.segs);
    if (v.cluster) for (const u of v.cluster.verts) for (const s of u.segs) segs.add(s);
    const opts = [[0.25, this.back(q)]];
    for (const s of segs) {
      if (!s.walk || s.tunnel || s.length < 14) continue;
      const end = s.pts[s.pts.length - 1];
      const atA = Math.hypot(s.pts[0][0] - q.x, s.pts[0][1] - q.y) < Math.hypot(end[0] - q.x, end[1] - q.y);
      for (const side of [1, -1]) {
        if (s === q.seg && side === q.side) continue;
        const lat = laneOf(s, w.rng());
        for (let t = 1.5; t < Math.min(40, s.length - 3); t += 2.5) {
          const at = atA ? t : s.length - t;
          const n = beside(s, at, side * lat);
          if (w.roads.onRoad(n.x, n.y, s)) continue;
          const L = Math.hypot(n.x - q.x, n.y - q.y);
          if (L < 60) {
            const cross = this.crossing(q, n, L);
            opts.push([cross > 3 ? 0.15 : cross ? 1.1 : 3, { x: n.x, y: n.y, seg: s, side, lat, s: at, dir: atA ? 1 : -1, cross, cluster: v.cluster }]);
          }
          break;
        }
      }
    }
    let r = w.rng() * opts.reduce((a, o) => a + o[0], 0);
    q.goal = (opts.find((o) => (r -= o[0]) <= 0) || opts[0])[1];
  }

  /** 直線走過去會穿越幾條馬路 */
  crossing(q, n, L) {
    const hit = new Set();
    for (let d = 0.5; d < L; d += 1) {
      const s = this.w.roads.onRoad(q.x + ((n.x - q.x) * d) / L, q.y + ((n.y - q.y) * d) / L);
      if (s) hit.add(s);
    }
    return hit.size;
  }

  safe(q) {
    const w = this.w;
    const g = q.goal;
    const gx = g.x - q.x;
    const gy = g.y - q.y;
    const L = Math.hypot(gx, gy) || 1;
    if (g.cluster) {
      for (const a of g.cluster.approaches) {
        if (Math.abs(a.hx * gx + a.hy * gy) / L > 0.7) continue; // 同方向的車流不衝突
        const st = w.signals.state(a);
        if (st.color !== 'r' || st.left < Math.min(9, L / 1.9)) return false;
      }
      return true;
    }
    for (const v of [...w.traffic.list, w.playerBody]) {
      if (Math.abs(v.v) < 1.5) continue;
      const dx = q.x + gx / 2 - v.x;
      const dy = q.y + gy / 2 - v.y;
      const f = dx * v.hx + dy * v.hy;
      if (f > -3 && f < 12 + v.v * 2.5 && Math.abs(dx * v.hy - dy * v.hx) < L / 2 + 2) return false;
    }
    return true;
  }

  /** 被車撞到：往外彈開並跌倒 */
  knock(q, nx, ny, speed) {
    q.down = 4.5 + this.w.rng() * 2;
    q.px = nx;
    q.py = ny;
    q.v = Math.min(9, 2 + speed * 0.5);
    q.goal = null;
    q.jump = 0;
    q.onRoad = false;
    this.say(q, OUCH);
  }
}
