import { LANE_W } from '../config.js';
import { along, nearestOn, offsetLine, slice, cumulative, hash, clamp, lerp, Grid, bounds } from '../map/geom.js';
import { spanAt } from '../map/pathfind.js';
import { nearestSeg } from '../map/graph.js';
import { Camera } from './camera.js';
import { vehicle, rider, pedestrian, shadow, trafficLight, shade } from './sprites.js';

export const JAM_COLORS = ['#19c37d', '#ffb020', '#ff4d4f'];
const C = {
  ground: '#e7e3d8', park: '#b4d3a0', water: '#8fc1dc', walk: '#cdc9bf', major: '#555b66', minor: '#6c727c',
  white: '#f4f4ee', yellow: '#f5c330', lot: '#d8d3c6'
};
const WALLS = ['#d9cbb4', '#c9cdd2', '#d6b9a3', '#bfc9c4', '#e2d9c8', '#c4b7a9', '#b9c4d1'];
const SIGNS = ['#e0483e', '#2f7fd1', '#f2b632', '#3aa06b', '#e57a2e', '#f3f0e6'];
const RIBBON_STEP = 4;

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.cam = new Camera();
    this.meshes = new Map();
    this.decks = new Map();
    this.cluster = new Map();
    this.particles = [];
    this.rainDrops = Array.from({ length: 110 }, () => [Math.random(), Math.random(), 0.6 + Math.random() * 0.6]);
  }

  resize(w, h, dpr) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.cam.resize(w, h);
  }

  setScenery(s) {
    this.scenery = s;
    const load = (list, off) => {
      const grid = new Grid(80);
      for (const raw of list) {
        const pts = [];
        for (let i = off; i < raw.length; i += 2) pts.push([raw[i], raw[i + 1]]);
        let area = 0;
        pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
        if (area < 0) pts.reverse();
        const b = bounds(pts);
        const item = { pts, h: off ? raw[0] : 0, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, r: Math.hypot(b[2] - b[0], b[3] - b[1]) / 2, area: Math.abs(area) / 2 };
        grid.insert(item, ...b);
      }
      return grid;
    };
    this.buildings = load(s.buildings, 1);
    this.parks = load(s.parks, 0);
    this.water = load(s.water, 0);
  }

  setGraph(g) {
    this.graph = g;
    this.meshes.clear();
    this.cluster.clear();
    this.decoGrid = new Grid(80);
    for (const d of g.deco) if (d.layer > 0 && !d.tunnel) this.decoGrid.insert(d, ...bounds(d.pts, d.hw));
  }

  // ==================== 路面網格（第一次看到才建立） ====================
  mesh(seg) {
    let m = this.meshes.get(seg);
    if (m) return m;
    const strip = (pts, r) => [...offsetLine(pts, r), ...offsetLine(pts, -r).reverse()].flat();
    m = { road: strip(seg.pts, seg.hw), walk: strip(seg.pts, seg.hw + (seg.rank > 1 ? 2.2 : 1.1)), dashes: [], lines: [], boxes: [], trees: [] };
    const same = seg.a.cluster && seg.a.cluster === seg.b.cluster;
    if (!same && !seg.link) this.markings(seg, m);
    this.meshes.set(seg, m);
    return m;
  }

  markings(seg, m) {
    const f = seg.edges[0];
    const r = seg.edges[1];
    const trim = (v, stop, out) => {
      if (stop) return seg.len - stop.s;
      if (v.cluster) return v.cluster.exits.find((x) => x.edge === out)?.s ?? 8;
      return v.segs.length > 2 ? Math.min(8, seg.len * 0.3) : 0;
    };
    const s0 = trim(seg.a, r?.stop, f);
    const s1 = seg.len - trim(seg.b, f.stop, r);
    if (s1 - s0 > 5) {
      const line = (lat, color, w) => m.lines.push({ pts: offsetLine(slice(seg.pts, seg.cum, s0, s1), lat), color, w });
      const dash = (lat) => {
        for (let s = Math.ceil(s0 / 9) * 9; s + 4 < s1; s += 9) {
          const a = along(seg.pts, seg.cum, s);
          const b = along(seg.pts, seg.cum, s + 4);
          m.dashes.push([a.x + a.hy * lat, a.y - a.hx * lat, b.x + b.hy * lat, b.y - b.hx * lat]);
        }
      };
      for (const e of seg.edges) {
        const sign = e.pts === seg.pts ? 1 : -1;
        for (let i = 1; i < e.lanes; i++) dash(sign * (e.lane0 + i * LANE_W));
      }
      if (seg.rank >= 2) {
        line(seg.hw - 0.35, C.white, 0.14);
        if (seg.oneway) line(-seg.hw + 0.2, C.yellow, 0.14);
        else line(-seg.hw + 0.35, C.white, 0.14);
      }
      if (!seg.oneway && seg.rank >= 2) {
        line(0.14, C.yellow, 0.12);
        line(-0.14, C.yellow, 0.12);
      }
    }
    // 幹道兩側的行道樹，避開路口與會蓋到其他道路的位置
    if (seg.rank >= 3 && seg.layer === 0) {
      for (let s = s0 + 12; s < s1 - 10; s += 15) {
        const p = along(seg.pts, seg.cum, s);
        for (const side of [1, -1]) {
          const k = hash(seg.id * 13 + Math.round(s) * side);
          const lat = side * (seg.hw + 1.5);
          const x = p.x + p.hy * lat;
          const y = p.y - p.hx * lat;
          if (k < 0.25 || [...this.graph.grid.query(x, y, 12)].some((o) => o !== seg && !o.tunnel && nearestOn(o.pts, o.cum, x, y).d < o.hw + 1.2)) continue;
          m.trees.push({ x, y, r: 1.1 + k * 0.8, tone: k });
        }
      }
    }
    for (const e of seg.edges) if (e.stop && e.len > 12) m.boxes.push(e.stop);
  }

  // ==================== 一格畫面 ====================
  draw(w, dt, snap) {
    const { ctx, cam } = this;
    const p = w.player;
    cam.follow(p, dt, snap);
    const rain = w.rain;
    this.rain = rain;
    this.blinkOn = (w.time * 2.6) % 1 < 0.55;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = C.ground;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.lineJoin = 'round';

    const R = cam.far + 24;
    const qx = cam.x + cam.fx * R * 0.5;
    const qy = cam.y + cam.fy * R * 0.5;
    const reach = R * 0.5 + 34;
    if (this.scenery) {
      for (const [g, color] of [[this.parks, C.park], [this.water, C.water]]) {
        for (const a of g.query(qx, qy, reach)) cam.fill(ctx, a.pts, color);
      }
    }

    const segs = [];
    const over = [];
    const connected = new Set(p.near);
    for (const s of this.graph.grid.query(qx, qy, reach)) {
      if (s.tunnel && s !== p.seg) continue;
      const above = s.layer > p.seg.layer && !connected.has(s) && !s.edges.some((e) => w.route.edgeSet.has(e));
      (above ? over : segs).push(s);
    }
    segs.sort((a, b) => a.layer - b.layer);
    const houses = this.collectHouses(qx, qy, reach);
    for (const b of houses.flat) cam.fill(ctx, b.pts, C.lot);

    this.drawRoads(segs, w);
    this.drawPuddles(w);
    this.drawRibbon(w);
    this.drawHook(w);
    this.drawHouses(houses.tall);
    this.drawActors(w, segs);
    this.drawDecks(over, qx, qy, reach);
    this.drawLabels(w);
    this.drawParticles(dt);
    this.drawSky(w, dt);
  }

  drawRoads(segs, w) {
    const { ctx, cam } = this;
    const clusters = new Set();
    for (let i = 0; i < segs.length;) {
      let j = i;
      while (j < segs.length && segs[j].layer === segs[i].layer) j++;
      const group = segs.slice(i, j);
      i = j;
      ctx.beginPath();
      for (const s of group) cam.trace(ctx, this.mesh(s).walk);
      ctx.fillStyle = group[0].layer > 0 ? '#aeb4bc' : C.walk;
      ctx.fill('nonzero');
      for (const major of [false, true]) {
        ctx.beginPath();
        for (const s of group) if (s.rank > 1 === major) cam.trace(ctx, this.mesh(s).road);
        ctx.fillStyle = major ? C.major : C.minor;
        ctx.fill('nonzero');
      }
      for (const s of group) {
        for (const v of [s.a, s.b]) {
          if (v.cluster) clusters.add(v.cluster);
          else if (v.segs.length > 2 && s.hw >= Math.max(...v.segs.map((k) => k.hw))) this.disc(v.x, v.y, s.hw * 0.98, s.rank > 1 ? C.major : C.minor);
        }
      }
    }
    for (const c of clusters) cam.fill(ctx, c.hull.flat(), C.major);

    // 標線依遠近分三批畫，線寬才會跟著透視變化
    const bins = [[], [], []];
    for (const s of segs) {
      const m = this.mesh(s);
      for (const d of m.dashes) {
        const a = cam.point(d[0], d[1]);
        const b = cam.point(d[2], d[3]);
        if (!a || !b || a.s < 3) continue;
        bins[a.s > 18 ? 0 : a.s > 9 ? 1 : 2].push(a, b);
      }
    }
    ctx.strokeStyle = C.white;
    ctx.lineCap = 'butt';
    [3, 1.8, 0.9].forEach((width, k) => {
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i < bins[k].length; i += 2) {
        ctx.moveTo(bins[k][i].x, bins[k][i].y);
        ctx.lineTo(bins[k][i + 1].x, bins[k][i + 1].y);
      }
      ctx.stroke();
    });
    for (const s of segs) {
      for (const l of this.mesh(s).lines) {
        const mid = cam.point(...l.pts[l.pts.length >> 1]);
        ctx.lineWidth = clamp((mid ? mid.s : 14) * l.w, 0.8, 3);
        ctx.strokeStyle = l.color;
        ctx.beginPath();
        if (cam.trace(ctx, l.pts.flat(), 0, false)) ctx.stroke();
      }
    }
    for (const s of segs) for (const b of this.mesh(s).boxes) this.drawStop(b, w);
    for (const cw of this.graph.crosswalkGrid.query(cam.x + cam.fx * 55, cam.y + cam.fy * 55, 75)) this.drawZebra(cw);
    for (const c of clusters) {
      const seen = new Set();
      for (const a of c.approaches) {
        if (!a.hook || seen.has(a.hook.gate)) continue;
        seen.add(a.hook.gate);
        this.drawHookBox(a.hook, false);
      }
    }
  }

  disc(x, y, r, color) {
    const pts = [];
    for (let i = 0; i < 12; i++) pts.push(x + Math.cos((i * Math.PI) / 6) * r, y + Math.sin((i * Math.PI) / 6) * r);
    this.cam.fill(this.ctx, pts, color);
  }

  quad(o, f0, f1, r0, r1) {
    const q = (f, r) => [o.x + o.hx * f + o.hy * r, o.y + o.hy * f - o.hx * r];
    return [...q(f1, r0), ...q(f1, r1), ...q(f0, r1), ...q(f0, r0)];
  }

  /** 停止線與機車停等區 */
  drawStop(s, w) {
    const { ctx, cam } = this;
    if (!cam.sees(s.x, s.y, 12)) return;
    const o = cam.point(s.x, s.y);
    if (!o || o.s < 3.2) return;
    const e = s.edge;
    const lo = e.lane0 + 0.1;
    const hi = e.hw - 0.4;
    cam.fill(ctx, this.quad(s, -0.4, 0, lo, hi), C.white);
    if (e.lanes < 2) return;
    cam.fill(ctx, this.quad(s, -5.1, -4.75, lo, hi), C.white);
    cam.fill(ctx, this.quad(s, -4.75, -0.4, lo, hi), 'rgba(90,140,210,0.28)');
    if (o.s > 9) {
      const n = Math.min(e.lanes, 4);
      for (let i = 0; i < n; i++) {
        const lat = e.lane0 + (i + 0.5) * LANE_W;
        cam.decal(ctx, s.x + s.hy * lat - s.hx * 2.6, s.y - s.hx * lat - s.hy * 2.6, s.hx, s.hy, bikeIcon);
      }
    }
    // 主要方向的停止線染上燈色，遠處也看得清楚
    if (w.route.edgeSet.has(e)) {
      const st = w.signals.state(s);
      ctx.globalAlpha = 0.6;
      cam.fill(ctx, this.quad(s, 0.05, 0.75, lo, hi), { r: '#ff3b30', y: '#ffb020', g: '#2ee27b' }[st.color]);
      ctx.globalAlpha = 1;
    }
  }

  drawZebra(cw) {
    const { ctx, cam } = this;
    const o = cam.point(cw.x, cw.y);
    if (!o || o.s < 3) return;
    ctx.beginPath();
    const step = o.s > 7 ? 1.1 : 2.2;
    for (let r = -cw.hw + 0.4; r + 0.5 < cw.hw; r += step) cam.trace(ctx, this.quad(cw, -1.5, 1.5, r, r + step * 0.5));
    ctx.fillStyle = C.white;
    ctx.fill();
  }

  drawHookBox(h, active) {
    const { ctx, cam } = this;
    const o = cam.point(h.x, h.y);
    if (!o || o.s < 5) return;
    const a = h.w / 2;
    const b = h.l / 2;
    if (active) {
      const t = 0.5 + 0.5 * Math.sin(performance.now() / 180);
      cam.fill(ctx, this.quad(h, -b - 0.5, b + 0.5, -a - 0.5, a + 0.5), `rgba(0,200,255,${0.35 + t * 0.3})`);
    }
    for (const q of [[b - 0.18, b, -a, a], [-b, -b + 0.18, -a, a], [-b, b, -a, -a + 0.18], [-b, b, a - 0.18, a]]) cam.fill(ctx, this.quad(h, ...q), C.white);
    if (o.s > 9) {
      cam.decal(ctx, h.x, h.y, h.hx, h.hy, (c) => {
        c.fillStyle = C.white;
        c.font = '700 1.05px "Microsoft JhengHei","PingFang TC",sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('待轉區', 0, 0.1);
      });
    }
  }

  drawHook(w) {
    const t = w.route.turns.find((k) => k.d > w.progress - 15);
    if (t?.hook && t.d - w.progress < 90 && !w.rules.cross?.left) this.drawHookBox(t.hook, true);
  }

  drawPuddles(w) {
    if (w.rain < 0.15) return;
    const { ctx, cam } = this;
    for (const q of w.puddles) {
      if (!cam.sees(q.x, q.y, 4)) continue;
      ctx.globalAlpha = Math.min(1, w.rain * 1.2);
      cam.decal(ctx, q.x, q.y, q.hx, q.hy, (c) => {
        c.fillStyle = '#8fa9bf';
        c.beginPath();
        c.ellipse(0, 0, q.ry, q.rx, 0, 0, 7);
        c.fill();
        c.fillStyle = 'rgba(235,244,250,0.55)';
        c.beginPath();
        c.ellipse(-q.ry * 0.2, -q.rx * 0.2, q.ry * 0.45, q.rx * 0.4, 0.4, 0, 7);
        c.fill();
      }, 5);
      ctx.globalAlpha = 1;
    }
  }

  // ==================== 導航光帶 ====================
  ribbon(route) {
    if (route.ribbon) return route.ribbon;
    const raw = [];
    for (let d = 0; d <= route.len; d += RIBBON_STEP) {
      const sp = spanAt(route, d);
      const e = sp.e;
      const p = along(e.pts, e.cum, sp.s0 + d - sp.d0);
      const lat = (e.lane0 + e.hw - 1.5) / 2;
      raw.push([p.x + p.hy * lat, p.y - p.hx * lat]);
    }
    const smooth = raw.map((_, i) => {
      let x = 0;
      let y = 0;
      let n = 0;
      for (let k = Math.max(0, i - 2); k <= Math.min(raw.length - 1, i + 2); k++) {
        x += raw[k][0];
        y += raw[k][1];
        n++;
      }
      return [x / n, y / n];
    });
    // 兩段式左轉改走待轉區，光帶也跟著繞
    for (const t of route.turns) {
      if (!t.hook) continue;
      const sp = route.spans.find((s) => s.e.stop === t.gate);
      if (!sp) continue;
      const g = t.gate;
      const a = Math.ceil((sp.d0 + g.s - sp.s0) / RIBBON_STEP);
      const b = Math.min(smooth.length - 1, Math.ceil((t.d + g.cluster.r + 6) / RIBBON_STEP));
      const lat = g.edge.hw - 2.2;
      const P = [[g.x + g.hy * lat, g.y - g.hx * lat], [t.hook.x, t.hook.y], smooth[b]];
      const n = b - a;
      for (let k = 0; k < n; k++) {
        const u = (k / n) * 2;
        const i = Math.min(1, Math.floor(u));
        smooth[a + k] = [lerp(P[i][0], P[i + 1][0], u - i), lerp(P[i][1], P[i + 1][1], u - i)];
      }
    }
    route.ribbon = smooth;
    return smooth;
  }

  drawRibbon(w) {
    const { ctx, cam } = this;
    const line = this.ribbon(w.route);
    const i0 = Math.max(0, Math.floor((w.progress - 2) / RIBBON_STEP));
    const i1 = Math.min(line.length - 1, Math.ceil((w.progress + cam.far + 10) / RIBBON_STEP));
    const { step, levels } = w.route.jams;
    const jam = (i) => levels[Math.min(levels.length - 1, Math.floor((i * RIBBON_STEP) / step))] || 0;
    for (let i = i0; i < i1;) {
      const k = jam(i);
      let j = i + 1;
      while (j < i1 && jam(j) === k) j++;
      const part = line.slice(i, j + 1);
      i = j;
      for (const [r, a] of [[1.5, 0.22], [0.75, 0.62]]) {
        ctx.globalAlpha = a;
        cam.fill(ctx, [...offsetLine(part, r), ...offsetLine(part, -r).reverse()].flat(), JAM_COLORS[k]);
      }
    }
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#fff';
    const flow = (w.time * 7) % 14;
    const cum = line.cum || (line.cum = cumulative(line));
    ctx.beginPath();
    for (let d = Math.ceil(cum[i0] / 14) * 14 + flow; d < cum[i1]; d += 14) {
      const p = along(line, cum, d);
      const q = (f, r) => [p.x + p.hx * f + p.hy * r, p.y + p.hy * f - p.hx * r];
      cam.trace(ctx, [q(0.8, 0), q(-0.3, 0.6), q(-0.7, 0.6), q(0.4, 0), q(-0.7, -0.6), q(-0.3, -0.6)].flat());
    }
    ctx.fill();
    ctx.globalAlpha = 1;

    // 終點打卡門
    const left = w.route.len - w.progress;
    if (left < cam.far + 20) {
      const g = along(w.route.pts, w.route.cum, w.route.len);
      const t = (performance.now() / 900) % 1;
      ctx.globalAlpha = 0.55;
      this.disc(g.x, g.y, 5 + t * 2, '#ffd21f');
      ctx.globalAlpha = 1;
      const o = cam.point(g.x, g.y, 4.5);
      const base = cam.point(g.x, g.y, 0);
      if (o && base) {
        const k = Math.max(16, o.s);
        ctx.strokeStyle = '#17181a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(o.x, o.y);
        ctx.stroke();
        pill(ctx, o.x, o.y, '打卡', k * 1.1, '#ffd21f', '#17181a');
      }
    }
  }

  // ==================== 建物 ====================
  collectHouses(x, y, r) {
    const flat = [];
    const tall = [];
    if (!this.buildings) return { flat, tall };
    const { cam } = this;
    for (const b of this.buildings.query(x, y, r)) {
      if (!cam.sees(b.x, b.y, b.r)) continue;
      if (b.look == null) {
        // OSM 沒有路寬，估計的路面若壓到建物就只畫基地，避免擋住可騎的路
        const onRoad = b.pts.some((p, i) => {
          const q = b.pts[(i + 1) % b.pts.length];
          for (const t of [0, 0.33, 0.67]) {
            const m = nearestSeg(this.graph, lerp(p[0], q[0], t), lerp(p[1], q[1], t), 20);
            if (m && m.p.d < m.seg.hw + 0.2) return true;
          }
          return false;
        });
        const k = hash(Math.round(b.x * 7 + b.y * 13));
        b.look = onRoad ? 0 : clamp(b.h ? 3.5 + b.h * 0.26 : 4.5 + k * 4.5, 3.5, 12);
        b.color = WALLS[Math.floor(k * WALLS.length)];
        b.sign = SIGNS[Math.floor(hash(Math.round(b.x) * 3 + 1) * SIGNS.length)];
      }
      if (b.look) {
        b.depth = (b.x - cam.x) * cam.fx + (b.y - cam.y) * cam.fy;
        tall.push(b);
      } else flat.push(b);
    }
    tall.sort((a, b) => b.depth - a.depth);
    return { flat, tall };
  }

  drawHouses(list) {
    const { ctx, cam } = this;
    for (const b of list) {
      const n = b.pts.length;
      const z = b.look;
      const lo = [];
      const hi = [];
      for (const p of b.pts) {
        lo.push(cam.point(p[0], p[1], 0));
        hi.push(cam.point(p[0], p[1], z));
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const p = b.pts[i];
        const q = b.pts[j];
        const nx = q[1] - p[1];
        const ny = p[0] - q[0];
        if (nx * (cam.x - p[0]) + ny * (cam.y - p[1]) <= 0 || !lo[i] || !lo[j] || !hi[i] || !hi[j]) continue;
        const L = Math.hypot(nx, ny) || 1;
        // 晨光固定從東南方來
        const light = clamp((nx * 0.75 - ny * 0.45) / L, -1, 1) * 0.14 - 0.12;
        ctx.fillStyle = shade(b.color, Math.round(light * 20) / 20);
        ctx.beginPath();
        ctx.moveTo(lo[i].x, lo[i].y);
        ctx.lineTo(lo[j].x, lo[j].y);
        ctx.lineTo(hi[j].x, hi[j].y);
        ctx.lineTo(hi[i].x, hi[i].y);
        ctx.fill();
        if (L < 5 || lo[i].s < 5) continue;
        // 騎樓招牌與樓層線
        const at = (a, c, t) => [a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t];
        const band = (t0, t1, color) => {
          const a = at(lo[i], hi[i], t0);
          const c = at(lo[j], hi[j], t0);
          const d = at(lo[j], hi[j], t1);
          const e = at(lo[i], hi[i], t1);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(...a);
          ctx.lineTo(...c);
          ctx.lineTo(...d);
          ctx.lineTo(...e);
          ctx.fill();
        };
        band(0, 2.1 / z, 'rgba(40,44,54,0.55)');
        band(2.1 / z, 2.9 / z, b.sign);
        for (let f = 4; f < z - 0.8; f += 2) band(f / z, (f + 0.8) / z, 'rgba(60,78,98,0.38)');
      }
      ctx.beginPath();
      if (cam.trace(ctx, b.pts, z)) {
        ctx.fillStyle = shade(b.color, 0.22);
        ctx.fill();
        ctx.strokeStyle = 'rgba(90,84,72,0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // ==================== 會動的東西 ====================
  drawActors(w, segs) {
    const { ctx, cam } = this;
    const p = w.player;
    const list = [];
    const push = (o, kind) => {
      if (!cam.sees(o.x, o.y, 8)) return;
      list.push({ o, kind, d: (o.x - cam.x) * cam.fx + (o.y - cam.y) * cam.fy });
    };
    for (const v of w.traffic.list) push(v, 'car');
    for (const v of w.parked) push(v, 'car');
    for (const q of w.peds) push(q, 'ped');
    for (const s of segs) for (const t of this.mesh(s).trees) push(t, 'tree');
    for (const c of p.clusters) for (const a of c.approaches) if (a.hx * cam.fx + a.hy * cam.fy > 0.35 && a.edge.len > 10) push(a, 'light');
    for (const b of this.graph.busStops) if (Math.abs(b.edge.from.x - p.x) < 400 && w.route.edgeSet.has(b.edge)) {
      const s = along(b.edge.pts, b.edge.cum, b.s);
      push({ x: s.x + s.hy * (b.edge.hw + 0.8), y: s.y - s.hx * (b.edge.hw + 0.8), name: b.name }, 'stop');
    }
    const me = { x: p.x, y: p.y, hx: Math.cos(p.h), hy: Math.sin(p.h), len: 1.9, wid: 0.72, blink: w.blink, brake: p.braking };
    list.push({ o: me, kind: 'me', d: (p.x - cam.x) * cam.fx + (p.y - cam.y) * cam.fy });
    list.sort((a, b) => b.d - a.d);
    for (const i of list) if (i.kind === 'car' || i.kind === 'me') shadow(ctx, cam, i.o);
    for (const { o, kind } of list) {
      const c = cam.point(o.x, o.y, 0.8);
      if (!c) continue;
      if (kind === 'car') {
        vehicle(ctx, cam, o, this.blinkOn, c.s);
        if (o.event?.type === 'busstop' && o.event.phase !== 'out' && c.s > 10) this.tag(o, '靠站', '#2f8f5b');
        else if (o.event?.type === 'taxi' && o.event.phase !== 'out' && c.s > 10) this.tag(o, '靠邊', '#c98a00');
      } else if (kind === 'tree') this.tree(o);
      else if (kind === 'ped') pedestrian(ctx, cam, o, w.time, w.rain);
      else if (kind === 'light') {
        const st = w.signals.state(o);
        if (w.rain > 0.3) this.glow(o, { r: '#ff3b30', y: '#ffb020', g: '#2ee27b' }[st.color], w.rain);
        trafficLight(ctx, cam, o, st);
      } else if (kind === 'stop') this.busSign(o);
      else {
        if (w.crashCool > 0 && Math.floor(w.crashCool * 12) % 2) ctx.globalAlpha = 0.45;
        rider(ctx, cam, o, this.blinkOn, c.s, '#ff5a1f', '#ffd21f', '#2b6cff', p.lean, w.rain);
        ctx.globalAlpha = 1;
      }
    }
  }

  tag(o, text, color) {
    const p = this.cam.point(o.x, o.y, o.kind === 'bus' ? 4.4 : 2.8);
    if (p) pill(this.ctx, p.x, p.y, text, 12, color, '#fff');
  }

  /** 雨天路面倒影 */
  glow(s, color, rain) {
    const lat = s.edge.hw - 1.5;
    const { ctx } = this;
    ctx.globalAlpha = 0.3 * rain;
    this.cam.decal(ctx, s.x + s.hy * lat - s.hx * 4, s.y - s.hx * lat - s.hy * 4, s.hx, s.hy, (c) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(0, 0, 1.1, 6, 0, 0, 7);
      c.fill();
    });
    ctx.globalAlpha = 1;
  }

  tree(t) {
    const { ctx, cam } = this;
    const a = cam.point(t.x, t.y, 0);
    const b = cam.point(t.x, t.y, 3.2);
    if (!a || !b || b.s < 3) return;
    const r = t.r * b.s;
    ctx.strokeStyle = '#7b5c3e';
    ctx.lineWidth = Math.max(1, b.s * 0.22);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    for (const [dx, dy, k, c] of [[0, 0.1, 1, t.tone > 0.6 ? '#4f8f4d' : '#5c9c52'], [-0.22, -0.2, 0.68, t.tone > 0.6 ? '#6aa95f' : '#78b566']]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(b.x + dx * r, b.y + dy * r, r * k, 0, 7);
      ctx.fill();
    }
  }

  busSign(o) {
    const { ctx, cam } = this;
    const a = cam.point(o.x, o.y, 0);
    const b = cam.point(o.x, o.y, 2.9);
    if (!a || !b || b.s < 5) return;
    ctx.strokeStyle = '#6a7078';
    ctx.lineWidth = Math.max(1, b.s * 0.1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    const r = 0.55 * b.s;
    ctx.fillStyle = '#1d74c4';
    ctx.fillRect(b.x - r, b.y - r * 1.3, r * 2, r * 2.2);
    ctx.fillStyle = '#fff';
    ctx.fillRect(b.x - r * 0.62, b.y - r * 0.9, r * 1.24, r * 0.8);
    ctx.fillRect(b.x - r * 0.62, b.y + r * 0.1, r * 1.24, r * 0.3);
  }

  /** 高架橋面：半透明覆蓋，底下的路仍看得見 */
  drawDecks(over, x, y, r) {
    const { ctx, cam } = this;
    const list = [...this.decoGrid.query(x, y, r), ...over];
    if (!list.length) return;
    ctx.globalAlpha = 0.34;
    for (const d of list) {
      let m = this.decks.get(d);
      if (!m) {
        m = [...offsetLine(d.pts, d.hw), ...offsetLine(d.pts, -d.hw).reverse()].flat();
        this.decks.set(d, m);
      }
      cam.fill(ctx, m, '#8b93a0', Math.min(9, 5 + d.layer * 2));
    }
    ctx.globalAlpha = 1;
  }

  // ==================== 路名 ====================
  drawLabels(w) {
    const { ctx, cam } = this;
    const here = w.player.edge.name;
    const placed = [];
    const names = new Set([here]);
    const list = [];
    for (const c of this.graph.clusters) {
      const f = (c.x - cam.x) * cam.fx + (c.y - cam.y) * cam.fy;
      if (f < 24 || f > cam.far || !cam.sees(c.x, c.y, 20)) continue;
      for (const x of c.exits) if (x.edge.name && x.edge.len > 18) list.push({ f, x });
    }
    list.sort((a, b) => a.f - b.f);
    for (const { x } of list) {
      const e = x.edge;
      if (names.has(e.name) || placed.length > 4) continue;
      const q = along(e.pts, e.cum, Math.min(e.len, x.s + 9));
      const p = cam.point(q.x, q.y, 3);
      if (!p || p.x < 46 || p.x > this.w - 46 || p.y < 20) continue;
      const size = clamp(p.s * 1.05, 11, 17);
      const half = (e.name.length * size) / 2 + 8;
      if (placed.some((o) => Math.abs(o.x - p.x) < o.half + half && Math.abs(o.y - p.y) < 26)) continue;
      names.add(e.name);
      placed.push({ x: p.x, y: p.y, half });
      pill(ctx, p.x, p.y, e.name, size, 'rgba(22,82,64,0.92)', '#fff');
    }
  }

  // ==================== 特效 ====================
  burst(w, n, colors, speed = 120) {
    const o = this.cam.point(w.player.x, w.player.y, 0.6);
    if (!o) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7;
      const v = speed * (0.3 + Math.random());
      this.particles.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.5 + Math.random() * 0.3, c: colors[i % colors.length], r: 2 + Math.random() * 3 });
    }
  }

  drawParticles(dt) {
    const { ctx } = this;
    for (const q of this.particles) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vy += 260 * dt;
      q.life -= dt;
      ctx.globalAlpha = clamp(q.life * 2, 0, 1);
      ctx.fillStyle = q.c;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.r, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter((q) => q.life > 0);
  }

  drawSky(w, dt) {
    const { ctx } = this;
    const rain = w.rain;
    if (rain > 0.02) {
      ctx.fillStyle = `rgba(38,54,82,${0.26 * rain})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    const g = ctx.createLinearGradient(0, 0, 0, this.h * 0.24);
    const tone = rain > 0.4 ? '176,190,205' : '255,240,214';
    g.addColorStop(0, `rgba(${tone},${0.85 - 0.1 * rain})`);
    g.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h * 0.24);
    if (rain > 0.05) {
      const slant = 0.1 + w.player.v * 0.006;
      ctx.strokeStyle = 'rgba(222,234,246,0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const n = Math.round(this.rainDrops.length * rain);
      for (let i = 0; i < n; i++) {
        const d = this.rainDrops[i];
        d[1] += dt * 1.9 * d[2];
        if (d[1] > 1) {
          d[1] = -0.05;
          d[0] = Math.random();
        }
        const x = d[0] * this.w;
        const y = d[1] * this.h;
        ctx.moveTo(x, y);
        ctx.lineTo(x - slant * 20, y + 20 * d[2]);
      }
      ctx.stroke();
    }
    if (this.flash > 0) {
      this.flash -= dt * 2.6;
      ctx.fillStyle = `rgba(255,50,40,${clamp(this.flash, 0, 1) * 0.38})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
  }
}

function bikeIcon(c) {
  c.strokeStyle = C.white;
  c.lineWidth = 0.16;
  c.beginPath();
  c.arc(0, -0.95, 0.34, 0, 7);
  c.moveTo(0.34, 0.95);
  c.arc(0, 0.95, 0.34, 0, 7);
  c.moveTo(0, -0.6);
  c.lineTo(0, 0.6);
  c.moveTo(-0.55, -0.45);
  c.lineTo(0.55, -0.45);
  c.stroke();
}

export function pill(ctx, x, y, text, size, bg, fg) {
  ctx.font = `700 ${Math.round(size)}px "PingFang TC","Microsoft JhengHei",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + size * 0.9;
  const h = size * 1.6;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h * 0.28);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.fillText(text, x, y + size * 0.05);
}
