import { hash } from '../map/geom.js';

/**
 * 路口號誌。OSM 沒有時制資料，週期為模擬值：
 * 路線上的路口依距離錯開成綠燈帶，其餘路口用固定雜湊錯開。
 */
const YELLOW = 3;
const ALL_RED = 1.6;
const WAVE_SPEED = 10.5;

export class Signals {
  constructor(graph, route) {
    this.time = 0;
    this.plan = new Map();
    for (const c of graph.clusters) {
      const main = c.two ? 21 : 24;
      const side = c.two ? 13 : 9; // 沒有支道的路口，支道時段留給行人
      this.plan.set(c, { main, side, cycle: main + side + 2 * (YELLOW + ALL_RED), offset: hash(c.id + 11) * 40, flip: 0 });
    }
    if (route) this.alignTo(route);
  }

  /** 讓路線方向拿到主幹道時段，並依行進距離錯開 */
  alignTo(route) {
    for (const s of route.spans) {
      const stop = s.e.stop;
      if (!stop) continue;
      const p = this.plan.get(stop.cluster);
      if (p.aligned) continue;
      p.aligned = true;
      p.flip = stop.phase;
      p.offset = -(s.d1 / WAVE_SPEED) + 4 + hash(stop.cluster.id) * 7;
    }
  }

  update(dt) {
    this.time += dt;
  }

  /** 回傳 { color: 'g'|'y'|'r', left: 剩餘秒數 } */
  state(stop) {
    const p = this.plan.get(stop.cluster);
    const t = (((this.time + p.offset) % p.cycle) + p.cycle) % p.cycle;
    const phase = stop.phase ^ p.flip;
    const start = phase === 0 ? 0 : p.main + YELLOW + ALL_RED;
    const green = phase === 0 ? p.main : p.side;
    const rel = (t - start + p.cycle) % p.cycle;
    if (rel < green) return { color: 'g', left: green - rel };
    if (rel < green + YELLOW) return { color: 'y', left: green + YELLOW - rel };
    return { color: 'r', left: p.cycle - rel };
  }
}
