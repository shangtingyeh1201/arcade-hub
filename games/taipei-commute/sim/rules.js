import { SCORE } from '../config.js';
import { wrap, segCross } from '../map/geom.js';

/** 交通規則狀態機：紅燈、兩段式左轉、逆向、禮讓行人 */
export class RuleBook {
  constructor(world) {
    this.w = world;
    this.tickets = [];
    this.points = 0;
    this.cool = {};
    this.clear();
  }

  clear() {
    this.cross = null;
    this.wrong = 0;
  }

  fine(type) {
    const w = this.w;
    if ((this.cool[type] ?? -99) > w.time - 5) return;
    this.cool[type] = w.time;
    const f = SCORE.fines[type];
    this.points += f.points;
    const t = { type, label: f.label, points: f.points, clock: w.clock, road: w.player.edge.name || '無名巷道' };
    this.tickets.push(t);
    w.emit('ticket', t);
  }

  update(dt, before) {
    const w = this.w;
    const p = w.player;
    const hx = Math.cos(p.h);
    const hy = Math.sin(p.h);
    // 以車頭位置判斷有沒有越線
    const a = [before[0] + hx * 0.95, before[1] + hy * 0.95];
    const b = [p.x + hx * 0.95, p.y + hy * 0.95];

    for (const c of p.clusters) {
      if (Math.abs(c.x - p.x) > c.r + 20 || Math.abs(c.y - p.y) > c.r + 20) continue;
      for (const s of c.approaches) {
        if (s.hx * hx + s.hy * hy < 0.5) continue;
        const lo = s.edge.lane0 - (s.edge.seg.oneway ? 0.6 : 0.2);
        const hi = s.edge.hw + 0.6;
        const L = [s.x + s.hy * lo, s.y - s.hx * lo];
        const R = [s.x + s.hy * hi, s.y - s.hx * hi];
        if ((b[0] - a[0]) * s.hx + (b[1] - a[1]) * s.hy <= 0 || !segCross(a, b, L, R)) continue;
        const hooked = this.cross && this.cross.parked && this.cross.stop.cluster === c;
        if (!hooked) {
          if (w.signals.state(s).color === 'r') this.fine('red');
          if (!this.cross || this.cross.stop.cluster !== c) this.cross = { stop: s, h: s.heading, parked: false };
        }
        w.emit('crossline', s);
      }
    }
    this.hookTurn(p);

    // 斑馬線上有行人走近時不可搶過
    for (const cw of w.graph.crosswalkGrid.query(p.x, p.y, 20)) {
      const L = [cw.x + cw.hy * cw.hw, cw.y - cw.hx * cw.hw];
      const R = [cw.x - cw.hy * cw.hw, cw.y + cw.hx * cw.hw];
      if (p.v < 1.5 || !segCross(a, b, L, R)) continue;
      const lat = (p.x - cw.x) * cw.hy - (p.y - cw.y) * cw.hx;
      if (w.peds.some((q) => q.cw === cw && q.onRoad && Math.abs(q.lat - lat) < 3.2 && (lat - q.lat) * q.dir > -0.8)) this.fine('pedestrian');
    }

    // 逆向：單行道反騎，或雙向道騎到對向車道
    const inCluster = p.clusters.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < c.r + 3);
    const wrong = !inCluster && p.v > 2 && p.edge.len > 20 && !p.legalHere();
    this.wrong = wrong ? this.wrong + dt : 0;
    if (this.wrong > 1.5) {
      this.wrong = -6;
      this.fine('wrongWay');
    }
  }

  /** 兩段式左轉：直行進待轉區停妥，等橫向綠燈再走 */
  hookTurn(p) {
    const k = this.cross;
    if (!k) return;
    const w = this.w;
    const { hook, cluster: c } = k.stop;
    if (hook) {
      const dx = p.x - hook.x;
      const dy = p.y - hook.y;
      const f = dx * hook.hx + dy * hook.hy;
      const l = dx * hook.hy - dy * hook.hx;
      if (!k.parked && p.v < 0.9 && Math.abs(f) < hook.l / 2 + 1.4 && Math.abs(l) < hook.w / 2 + 1.2) {
        k.parked = true;
        w.emit('hooked');
      }
      if (k.parked && !k.left && f > hook.l / 2 + 2) {
        k.left = true;
        if (w.signals.state(hook.gate).color === 'r') this.fine('red');
      }
    }
    if (Math.hypot(p.x - c.x, p.y - c.y) < c.r + 5) return;
    const turn = wrap(p.h - k.h);
    if (turn > 0.9 && turn < 2.3 && hook) {
      if (k.parked) w.emit('hookdone');
      else this.fine('leftTurn');
    }
    this.cross = null;
  }
}
