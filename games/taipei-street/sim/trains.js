import { clamp, wrap } from '../../taipei-commute/map/geom.js';

const V = 19; // 巡航速度 m/s
const A = 1; // 加減速
const DWELL = 22;
const HEADWAY = 80;
const JOINT = 0.6;

/** 高架列車時刻表：位置只由時間決定，不需要逐格模擬。去程靠右、回程走另一軌 */
export class Trains {
  constructor(metro) {
    this.metro = metro;
    this.lines = metro.lines.filter((l) => l.cars && l.runs.length);
    this.plans = metro.runs.filter((r) => r.line.cars).flatMap((run) => [1, -1].map((dir) => this.plan(run, dir)));
  }

  plan(run, dir) {
    const { line } = run;
    const long = line.cars * (line.len + JOINT);
    // 以「車頭走過的距離」排班；停靠時整列車置中於月台
    const marks = run.stops.map((st) => (dir > 0 ? st.s : run.len - st.s) + long / 2).sort((a, b) => a - b);
    const legs = [];
    let from = 0;
    let t = 0;
    [...marks, run.len + long].forEach((to, i, l) => {
      const leg = hop(to - from, i ? 0 : V, i === l.length - 1 ? V : 0);
      const stop = i === l.length - 1 ? 0 : DWELL;
      legs.push({ ...leg, from, t0: t, stop });
      t += leg.time + stop;
      from = to;
    });
    const n = Math.ceil(t / HEADWAY);
    return { run, dir, legs, total: t, cycle: n * HEADWAY, n, shift: (run.id * 31 + (dir > 0 ? 0 : 43)) % HEADWAY };
  }

  /** 車頭在時刻 t 走了多遠、多快 */
  head(plan, t) {
    const leg = plan.legs.findLast((l) => l.t0 <= t) || plan.legs[0];
    const u = Math.min(t - leg.t0, leg.time);
    const { v0, up, cruise, vp, down } = leg;
    const a = Math.min(u, up);
    const b = clamp(u - up, 0, cruise);
    const c = clamp(u - up - cruise, 0, down);
    return { d: leg.from + v0 * a + (A * a * a) / 2 + vp * b + vp * c - (A * c * c) / 2, v: u >= leg.time ? 0 : u < up ? v0 + A * u : u < up + cruise ? vp : vp - A * c };
  }

  /** 附近的車廂：位置、方位、俯仰與速度 */
  near(time, x, y, reach) {
    const out = [];
    for (const plan of this.plans) {
      const { run, dir } = plan;
      const { line } = run;
      for (let k = 0; k < plan.n; k++) {
        const t = (time + plan.shift + k * HEADWAY) % plan.cycle;
        if (t >= plan.total) continue;
        const { d, v } = this.head(plan, t);
        const mid = this.at(plan, d - (line.cars * line.len) / 2);
        if (Math.abs(mid.x - x) > reach + 80 || Math.abs(mid.y - y) > reach + 80) continue;
        for (let i = 0; i < line.cars; i++) {
          const c = d - (i + 0.5) * (line.len + JOINT);
          if (c < line.len / 2 || c > run.len - line.len / 2) continue; // 還在隧道裡
          const f = this.at(plan, c + line.len * 0.36);
          const b = this.at(plan, c - line.len * 0.36);
          const p = { x: (f.x + b.x) / 2, y: (f.y + b.y) / 2 };
          if (Math.hypot(p.x - x, p.y - y) > reach) continue;
          out.push({ ...p, line: line.id, z: (f.z + b.z) / 2, h: wrap(Math.atan2(f.y - b.y, f.x - b.x)), pitch: Math.atan2(f.z - b.z, line.len * 0.72), v, dir, train: `${run.id},${dir},${k}` });
        }
      }
    }
    return out;
  }

  /** 行進方向距離 d 處、該側軌道的位置 */
  at({ run, dir }, d) {
    const p = this.metro.point(run, dir > 0 ? d : run.len - d);
    const l = (dir * p.gap) / 2;
    return { x: p.x + p.hy * l, y: p.y - p.hx * l, z: p.z };
  }
}

/** 站間行駛：起點速度 v0、終點速度 v1，中間最高 V */
function hop(dist, v0, v1) {
  const need = (v) => (v * v - v0 * v0) / (2 * A) + (v * v - v1 * v1) / (2 * A);
  let vp = V;
  if (need(V) > dist) vp = Math.max(v0, v1, Math.sqrt(Math.max(0, A * dist + (v0 * v0 + v1 * v1) / 2)));
  const up = (vp - v0) / A;
  const down = (vp - v1) / A;
  const cruise = Math.max(0, dist - need(vp)) / vp;
  return { v0, vp, up, cruise, down, time: up + cruise + down };
}
