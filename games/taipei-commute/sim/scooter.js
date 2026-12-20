import { clamp, wrap, nearestOn, insideConvex } from '../map/geom.js';
import { nearestSeg } from '../map/graph.js';

export const BIKE = { len: 1.9, wid: 0.72 };
const VMAX = 19.5; // 約 70 km/h
const EDGE_PAD = 0.42;

/**
 * 玩家機車：自由轉向，放開方向鍵時會順著最接近的道路方向回正。
 * 路面邊界用「目前路段 + 相連路段」的走廊聯集判斷，立體交叉的上下層因此不會互相影響。
 */
export class Scooter {
  constructor(graph, edge, s, lat) {
    this.g = graph;
    this.v = 0;
    this.lean = 0;
    this.yaw = 0;
    this.slip = 0;
    this.scrape = 0;
    this.throttle = 0;
    this.braking = false;
    this.place(edge, s, lat);
  }

  place(edge, s, lat) {
    const p = pointOn(edge, s);
    this.x = p.x + p.hy * lat;
    this.y = p.y - p.hx * lat;
    this.h = Math.atan2(p.hy, p.hx);
    this.v = 0;
    this.yaw = 0;
    this.slip = 0;
    this.seg = edge.seg;
    this.edge = edge;
    this.on = null;
    this.collect();
  }

  /** 沿路網相連關係收集附近路段 */
  collect() {
    const segs = new Set([this.seg]);
    const clusters = new Set();
    const q = [[this.seg.a, 0], [this.seg.b, 0]];
    const seen = new Map();
    while (q.length) {
      const [v, d] = q.pop();
      if ((seen.get(v) ?? Infinity) <= d) continue;
      seen.set(v, d);
      if (v.cluster) clusters.add(v.cluster);
      for (const s of v.segs) {
        segs.add(s);
        const o = s.a === v ? s.b : s.a;
        const far = Math.hypot(o.x - this.x, o.y - this.y);
        if (d + s.len < 110 && far < 90) q.push([o, d + s.len]);
      }
    }
    this.near = [...segs];
    this.clusters = [...clusters];
    this.cx = this.x;
    this.cy = this.y;
  }

  /** 離路面邊界多遠，負值表示在路面內；同時記下最接近的路段 */
  surface(x, y) {
    let val = Infinity;
    let hit = null;
    for (const s of this.near) {
      const p = nearestOn(s.pts, s.cum, x, y);
      const d = p.d - (s.hw - EDGE_PAD);
      if (d < val) {
        val = d;
        hit = { seg: s, p };
      }
    }
    for (const c of this.clusters) {
      const d = -insideConvex(c.hull, x, y) + EDGE_PAD;
      if (d < val) val = d;
    }
    return { val, hit };
  }

  update(dt, input, env) {
    const grip = env.grip;
    const gas = input.up ? 1 : 0;
    this.throttle += (gas - this.throttle) * Math.min(1, dt * 7);
    this.braking = Boolean(input.down) && this.v > 0.1;

    // 縱向
    const before = this.v;
    if (input.down) {
      if (this.v > 0.05) this.v = Math.max(0, this.v - 7.6 * grip * dt);
      else this.v = Math.max(-1.3, this.v - 1.6 * dt);
    } else if (gas) {
      const a = 4.1 * (1 - Math.max(0, this.v) / VMAX) + 0.15;
      this.v = Math.min(VMAX, this.v + (this.v < 0 ? 5 : a) * dt);
    } else {
      const drag = 0.55 + Math.abs(this.v) * 0.055;
      this.v = Math.abs(this.v) <= drag * dt ? 0 : this.v - Math.sign(this.v) * drag * dt;
    }
    this.accel = (this.v - before) / dt;

    // 轉向：速度越快半徑越大
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const speed = Math.abs(this.v);
    const rateMax = speed < 0.3 ? (gas || input.down ? 0.5 : 0) : Math.min(1.75, 7.2 / Math.max(2.4, speed)) * (0.55 + 0.45 * Math.min(1, speed / 3));
    let want = steer * rateMax;
    if (!steer && speed > 0.4) want = clamp(this.alignError() * 2.6, -0.9, 0.9);
    this.yaw += (want - this.yaw) * Math.min(1, dt * (steer ? 6.5 : 8));
    this.h = wrap(this.h + this.yaw * dt * (this.v < 0 ? -1 : 1));

    // 雨天過彎側滑
    const lateral = this.yaw * this.v;
    const over = Math.max(0, Math.abs(lateral) - 5.6 * grip);
    const slipTo = -Math.sign(lateral) * Math.min(2.2, over * 1.1);
    this.slip += (slipTo - this.slip) * Math.min(1, dt * 4);
    this.sliding = Math.abs(this.slip) > 0.5;

    const hx = Math.cos(this.h);
    const hy = Math.sin(this.h);
    let nx = this.x + (hx * this.v - hy * this.slip) * dt;
    let ny = this.y + (hy * this.v + hx * this.slip) * dt;

    // 路緣：推回路面內並削減撞向路緣的速度
    this.scrape = 0;
    let surf = this.surface(nx, ny);
    if (surf.val > 0 && this.slide(nx - this.x, ny - this.y, dt)) {
      [nx, ny] = this.slideTo;
    } else if (surf.val > 0) {
      const { p, seg } = surf.hit;
      const keep = seg.hw - EDGE_PAD - 0.01;
      const ux = (nx - p.x) / (p.d || 1);
      const uy = (ny - p.y) / (p.d || 1);
      nx = p.x + ux * keep;
      ny = p.y + uy * keep;
      const into = Math.max(0, hx * ux + hy * uy) * Math.sign(this.v || 1);
      this.scrape = Math.max(0, into) * speed;
      this.v *= 1 - clamp(into * into * 5 * dt + into * dt * 1.5, 0, 0.6);
      // 沿著路緣把車頭帶回來
      const tangent = Math.atan2(p.hy, p.hx);
      const e = undirected(tangent, this.h);
      this.h = wrap(this.h + clamp(e, -1.6 * dt, 1.6 * dt));
      surf = this.surface(nx, ny);
    }
    this.x = nx;
    this.y = ny;
    this.match();
    if (Math.hypot(this.x - this.cx, this.y - this.cy) > 12 || this.seg !== this.lastSeg) {
      this.lastSeg = this.seg;
      this.collect();
    }

    const leanTo = clamp(lateral * 0.075, -0.6, 0.6);
    this.lean += (leanTo - this.lean) * Math.min(1, dt * 7);
  }

  /** 順著路緣滑行：找出偏離最小又仍在路面內的方向，不會把人往回拉 */
  slide(mx, my, dt) {
    if (this.surface(this.x, this.y).val > 0) return false;
    for (let a = 0.12; a < 1.45; a += 0.12) {
      for (const t of [a, -a]) {
        const k = Math.cos(t);
        const x = this.x + (mx * Math.cos(t) - my * Math.sin(t)) * k;
        const y = this.y + (mx * Math.sin(t) + my * Math.cos(t)) * k;
        if (this.surface(x, y).val > 0) continue;
        const into = Math.sin(a);
        this.scrape = into * Math.abs(this.v);
        this.v *= 1 - clamp(into * into * 5 * dt + into * dt * 1.5, 0, 0.6);
        this.h = wrap(this.h + Math.sign(t) * Math.min(a, 1.8 * dt));
        this.slideTo = [x, y];
        return true;
      }
    }
    return false;
  }

  /** 與最接近的道路方向差多少；差太多（正在轉彎）就不硬拉 */
  alignError() {
    let best = 0;
    let bs = Infinity;
    const ahead = clamp(this.v * 0.45, 0, 8);
    const px = this.x + Math.cos(this.h) * ahead;
    const py = this.y + Math.sin(this.h) * ahead;
    for (const s of this.near) {
      const p = nearestOn(s.pts, s.cum, px, py);
      if (p.d > s.hw + 5) continue;
      const e = undirected(Math.atan2(p.hy, p.hx), this.h);
      if (Math.abs(e) > 0.85) continue;
      const score = Math.abs(e) * 14 + p.d * 0.5 + (s === this.seg ? -1.5 : 0) + (s.len < 10 ? 4 : 0);
      if (score < bs) {
        bs = score;
        best = e;
      }
    }
    return best;
  }

  /** 車頭與該路段合法方向的夾角餘弦；單行道有正負之分 */
  facing(s, p) {
    const d = p.hx * Math.cos(this.h) + p.hy * Math.sin(this.h);
    return s.oneway && s.edges[0].pts !== s.pts ? -d : d;
  }

  /** 目前位置是否屬於任何一條可以往車頭方向騎的車道 */
  legalHere() {
    return this.near.some((s) => {
      const p = nearestOn(s.pts, s.cum, this.x, this.y);
      if (p.d > s.hw) return false;
      const d = this.facing(s, p);
      if (Math.abs(d) < 0.6) return true;
      return s.oneway ? d > 0 : p.lat * Math.sign(d) > -1 || s.rank < 2;
    });
  }

  /** 把機車對應到路段與有向邊 */
  match() {
    let best = null;
    let bc = Infinity;
    for (const s of this.near) {
      const p = nearestOn(s.pts, s.cum, this.x, this.y);
      if (p.d > s.hw + 4) continue;
      const a = Math.abs(undirected(Math.atan2(p.hy, p.hx), this.h));
      // 對向車道緊鄰時，優先認定為與車頭同向的那一側
      const against = s.oneway && this.facing(s, p) < 0 ? 0.6 : 0;
      const c = p.d / s.hw + a * 1.3 + against + (s === this.seg ? -0.25 : 0);
      if (c < bc) {
        bc = c;
        best = { seg: s, p };
      }
    }
    if (!best) return;
    this.seg = best.seg;
    const along = best.p.hx * Math.cos(this.h) + best.p.hy * Math.sin(this.h);
    const same = along >= 0;
    const e = best.seg.edges.find((k) => (k.pts === best.seg.pts) === same) || best.seg.edges[0];
    this.edge = e;
    const fwd = e.pts === best.seg.pts;
    this.s = fwd ? best.p.s : best.seg.len - best.p.s;
    this.lat = fwd ? best.p.lat : -best.p.lat;
    this.dirDot = fwd ? along : -along;
  }

  reset(edgeHint) {
    const m = edgeHint || nearestSeg(this.g, this.x, this.y, 60);
    const e = edgeHint ? edgeHint.edge : this.edge || m.seg.edges[0];
    const s = edgeHint ? edgeHint.s : this.s;
    this.place(e, clamp(s, 0.5, e.len - 0.5), (e.lane0 + e.hw - 1.5) / 2);
  }
}

function pointOn(e, s) {
  const pts = e.pts;
  let i = 1;
  while (i < pts.length - 1 && e.cum[i] < s) i++;
  const L = e.cum[i] - e.cum[i - 1] || 1;
  const t = clamp((s - e.cum[i - 1]) / L, 0, 1);
  const hx = (pts[i][0] - pts[i - 1][0]) / L;
  const hy = (pts[i][1] - pts[i - 1][1]) / L;
  return { x: pts[i - 1][0] + hx * L * t, y: pts[i - 1][1] + hy * L * t, hx, hy };
}

/** 道路沒有方向性時的夾角，範圍 ±90° */
function undirected(road, h) {
  let e = wrap(road - h);
  if (e > Math.PI / 2) e -= Math.PI;
  if (e < -Math.PI / 2) e += Math.PI;
  return e;
}
