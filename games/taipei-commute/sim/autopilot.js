import { clamp, wrap, along } from '../map/geom.js';

/**
 * 守法的自動騎士。只用在測試腳本，確認每條路線真的騎得完；
 * 它只會送出玩家也能按的按鍵，不會直接改座標。
 */
export class Autopilot {
  constructor(world) {
    this.w = world;
    this.lat = 0;
    this.stuck = 0;
    this.hookDone = new Set();
  }

  /** 路線上 d 處的目標點，右移 lat 公尺 */
  point(d, lat) {
    const r = this.w.route;
    const p = along(r.pts, r.cum, clamp(d, 0, r.len));
    return { x: p.x + p.hy * lat, y: p.y - p.hx * lat, h: Math.atan2(p.hy, p.hx) };
  }

  input(dt) {
    const w = this.w;
    const p = w.player;
    const r = w.route;
    const hx = Math.cos(p.h);
    const hy = Math.sin(p.h);
    const out = { up: false, down: false, left: false, right: false };
    let vmax = 13;
    let limit = Infinity; // 前方必須停下的距離

    // 下一個轉彎與兩段式左轉
    const turn = r.turns.find((t) => t.d > w.progress - 12);
    const toTurn = turn ? turn.d - w.progress : Infinity;
    if (toTurn < 55) vmax = Math.min(vmax, 4.6 + Math.max(0, toTurn - 12) * 0.17);
    let target = null;
    const hook = turn && turn.hook && toTurn < 60 && !this.hookDone.has(turn) ? turn.hook : null;
    if (hook) {
      const gate = turn.gate;
      const past = (p.x - gate.x) * gate.hx + (p.y - gate.y) * gate.hy;
      const dist = Math.hypot(p.x - hook.x, p.y - hook.y);
      if (past > -6) {
        target = { x: hook.x, y: hook.y };
        vmax = Math.min(vmax, 1 + dist * 0.42);
        if (dist < 1.7) {
          limit = 0;
          if (p.v < 0.3 && w.rules.cross?.parked && w.signals.state(hook.gate).color === 'g') this.hookDone.add(turn);
        }
      }
    }

    // 停止線
    if (!hook || !target) {
      for (const c of p.clusters) {
        for (const s of c.approaches) {
          if (!r.edgeSet.has(s.edge) || s.hx * hx + s.hy * hy < 0.6) continue;
          const f = (s.x - p.x) * s.hx + (s.y - p.y) * s.hy - 0.95;
          const l = Math.abs((s.x - p.x) * s.hy - (s.y - p.y) * s.hx);
          if (f < -0.2 || f > 60 || l > s.edge.hw + 3) continue;
          const st = w.signals.state(s);
          if (st.color === 'r' || (st.color === 'y' && f > (p.v * p.v) / 9)) limit = Math.min(limit, f - 0.7);
        }
      }
    }

    // 行人
    for (const q of w.peds) {
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const f = dx * hx + dy * hy;
      const l = dx * hy - dy * hx;
      if (f > 0 && f < 30 && Math.abs(l) < 5 && Math.abs(q.lat) < q.cw.hw + 1.5) limit = Math.min(limit, f - 4);
    }

    // 選一條最空的橫向位置
    const e = p.edge;
    const lo = e.lane0 + 0.9;
    const hi = e.hw - 0.9;
    const base = clamp(toTurn < 70 && !hook ? (turn.kind === 'left' ? lo + 0.6 : hi - 0.8) : hi - 1.4, lo, hi);
    let best = null;
    const scan = (lat) => {
      let free = 45;
      let lead = 13;
      for (const o of [...w.traffic.list, ...w.parked]) {
        const dx = o.x - p.x;
        const dy = o.y - p.y;
        const f = dx * hx + dy * hy;
        if (f < -3 || f > 45) continue;
        const l = dx * hy - dy * hx + (p.lat || 0);
        const par = Math.abs(hx * o.hx + hy * o.hy);
        const half = (o.wid * par + o.len * (1 - par)) / 2 + 0.36 + 0.32;
        if (Math.abs(l - lat) > half) continue;
        const g = f - (o.len * par + o.wid * (1 - par)) / 2 - 0.95;
        if (g < free) {
          free = Math.max(0, g);
          lead = o.v || 0;
        }
      }
      return { lat, free, lead };
    };
    for (let lat = lo; lat <= hi + 0.01; lat += 0.4) {
      const { free, lead } = scan(lat);
      const cost = -Math.min(free, 30) * 0.5 + Math.abs(lat - this.lat) * 0.9 + Math.abs(lat - base) * 0.35;
      if (!best || cost < best.cost) best = { cost, lat, free, lead };
    }
    if (best) {
      this.lat += clamp(best.lat - this.lat, -2.2 * dt, 2.2 * dt);
      for (const k of [best, scan(p.lat || 0)]) vmax = Math.min(vmax, Math.max(0, k.lead + (k.free - 1.4 - p.v * 0.55) * 0.7));
    }

    if (!target) {
      const look = 4 + p.v * 0.75;
      target = this.point(w.progress + look, toTurn < 22 ? this.lat * 0.4 : this.lat);
    }
    const err = wrap(Math.atan2(target.y - p.y, target.x - p.x) - p.h);
    if (err > 0.05) out.left = true;
    else if (err < -0.05) out.right = true;
    if (Math.abs(err) > 0.7) vmax = Math.min(vmax, 3.2);

    vmax = Math.min(vmax, Math.sqrt(Math.max(0, 2 * 3.6 * limit)));
    if (limit <= 0.1) vmax = 0;
    if (p.v > vmax + 0.5 || (vmax === 0 && p.v > 0)) out.down = p.v > 0.05;
    else if (p.v < vmax - 0.3) out.up = true;

    // 長時間動彈不得就按重置，和玩家一樣
    const waiting = limit < 6;
    this.stuck = p.v < 0.3 && !waiting ? this.stuck + dt : 0;
    if (this.stuck > 14) {
      this.stuck = 0;
      this.resets = (this.resets || 0) + 1;
      w.reset();
    }
    return out;
  }
}
