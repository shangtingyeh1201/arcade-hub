import { PICKER_BOUNDS, SNAPSHOT_REGIONS } from '../config.js';
import { toXY, toLonLat } from '../map/projection.js';
import { clamp, simplify, bounds } from '../map/geom.js';
import { pill } from './renderer.js';

/** 選單左側的台北路網圖：預覽路線，也用來自選起終點。可拖曳、滾輪或雙指縮放 */
const PLACES = [
  ['台北車站', 121.517, 25.0478], ['市政府', 121.5645, 25.0375], ['大稻埕', 121.509, 25.056], ['士林', 121.5255, 25.0933],
  ['內科', 121.575, 25.0795], ['松山機場', 121.552, 25.0635], ['公館', 121.534, 25.0148], ['西門町', 121.507, 25.0422],
  ['南港', 121.607, 25.0521], ['東區', 121.5455, 25.0415]
];
const [S, W, N, E] = PICKER_BOUNDS;
const MIN = toXY(W, S);
const MAX = toXY(E, N);

export class Picker {
  constructor(canvas, { onPick }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onPick = onPick;
    this.k = 0.08;
    this.cx = 0;
    this.cy = 0;
    this.route = null;
    this.marks = [];
    this.pointers = new Map();
    // 路網圖平常不會一直重畫：顯示卡重新啟動把它清空後，要自己補畫
    canvas.addEventListener('contextrestored', () => this.draw());
    this.regions = SNAPSHOT_REGIONS.map(([s, w, n, e]) => [...toXY(w, s), ...toXY(e, n)]);
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => this.up(e));
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, this.local(e));
    }, { passive: false });
  }

  local(e) {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  world([px, py]) {
    return [this.cx + (px - this.w / 2) / this.k, this.cy - (py - this.h / 2) / this.k];
  }

  down(e) {
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* 合成事件沒有指標可鎖定 */ }
    this.pointers.set(e.pointerId, this.local(e));
    this.moved = this.pointers.size > 1 ? 99 : 0;
  }

  move(e) {
    const last = this.pointers.get(e.pointerId);
    if (!last) return;
    const now = this.local(e);
    if (this.pointers.size === 1) {
      this.moved += Math.abs(now[0] - last[0]) + Math.abs(now[1] - last[1]);
      if (this.moved > 8) {
        this.cx -= (now[0] - last[0]) / this.k;
        this.cy += (now[1] - last[1]) / this.k;
        this.hold();
      }
    } else {
      const other = [...this.pointers].find(([id]) => id !== e.pointerId)[1];
      const a = Math.hypot(last[0] - other[0], last[1] - other[1]);
      const b = Math.hypot(now[0] - other[0], now[1] - other[1]);
      if (a > 5) this.zoom(b / a, [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2]);
    }
    this.pointers.set(e.pointerId, now);
  }

  up(e) {
    const had = this.pointers.delete(e.pointerId);
    if (had && e.type === 'pointerup' && this.moved <= 8 && !this.pointers.size) {
      const [x, y] = this.world(this.local(e));
      const [lon, lat] = toLonLat(clamp(x, MIN[0], MAX[0]), clamp(y, MIN[1], MAX[1]));
      this.onPick(lon, lat);
    }
  }

  zoom(f, at = [this.w / 2, this.h / 2]) {
    const before = this.world(at);
    this.k = clamp(this.k * f, 0.018, 0.9);
    const after = this.world(at);
    this.cx += before[0] - after[0];
    this.cy += before[1] - after[1];
    this.hold();
  }

  hold() {
    this.cx = clamp(this.cx, MIN[0], MAX[0]);
    this.cy = clamp(this.cy, MIN[1], MAX[1]);
    this.draw();
  }

  resize(w, h, dpr) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.fit();
  }

  setGraph(g) {
    const build = (test) => {
      const p = new Path2D();
      for (const s of g.segs) {
        if (!test(s)) continue;
        const l = simplify(s.pts, 4);
        p.moveTo(l[0][0], -l[0][1]);
        for (let i = 1; i < l.length; i++) p.lineTo(l[i][0], -l[i][1]);
      }
      return p;
    };
    this.roads = [build((s) => s.rank >= 3), build((s) => s.rank === 2), build((s) => s.rank < 2)];
    this.draw();
  }

  show(route, marks, color) {
    this.route = route;
    this.marks = marks;
    this.color = color;
    this.fit();
  }

  fit() {
    if (!this.w) return;
    const pts = this.route ? this.route.pts : this.marks.length ? this.marks.map((m) => toXY(m.lon, m.lat)) : null;
    const b = pts && pts.length > 1 ? bounds(pts, 250) : [-4600, -3100, 4000, 3100];
    this.cx = (b[0] + b[2]) / 2;
    this.cy = (b[1] + b[3]) / 2;
    // 上方留給說明文字
    this.k = Math.min((this.w - 60) / (b[2] - b[0]), (this.h - 96) / (b[3] - b[1]), 0.5);
    this.cy += 14 / this.k;
    this.draw();
  }

  draw() {
    if (!this.w || !this.roads) return;
    const { ctx, k, w, h } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#e9bd12';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2 - this.cx * k, h / 2 + this.cy * k);
    ctx.scale(k, k);
    ctx.fillStyle = '#ffd21f';
    for (const r of this.regions) ctx.fillRect(r[0], -r[3], r[2] - r[0], r[3] - r[1]);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const stroke = (p, color, px) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = px / k;
      ctx.stroke(p);
    };
    if (k > 0.12) stroke(this.roads[2], 'rgba(255,246,207,.7)', 1);
    stroke(this.roads[1], '#fff0b0', k > 0.12 ? 2 : 1);
    stroke(this.roads[0], '#fffbe9', k > 0.12 ? 4 : 2.4);
    if (this.route) {
      const p = new Path2D();
      this.route.pts.forEach(([x, y], i) => (i ? p.lineTo(x, -y) : p.moveTo(x, -y)));
      stroke(p, '#17181a', 9);
      stroke(p, this.color || '#1268ff', 5);
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const at = (x, y) => [w / 2 + (x - this.cx) * k, h / 2 - (y - this.cy) * k];
    const used = this.marks.map((m) => at(...toXY(m.lon, m.lat)));
    const onRoute = (x, y) => this.route?.pts.some((p) => { const q = at(...p); return Math.abs(q[0] - x) < 40 && Math.abs(q[1] - y) < 16; });
    ctx.font = '700 13px "PingFang TC","Microsoft JhengHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [name, lon, lat] of PLACES) {
      const [x, y] = at(...toXY(lon, lat));
      if (x < 34 || x > w - 34 || y < 62 || y > h - 30 || used.some((u) => Math.abs(u[0] - x) < 78 && Math.abs(u[1] - y) < 34) || onRoute(x, y)) continue;
      used.push([x, y]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffd21f';
      ctx.strokeText(name, x, y);
      ctx.fillStyle = '#6b5600';
      ctx.fillText(name, x, y);
    }
    this.marks.forEach((m, i) => {
      const [x, y] = used[i];
      ctx.fillStyle = '#17181a';
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, 7);
      ctx.fill();
      ctx.fillStyle = i ? '#ffd21f' : '#fff';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, 7);
      ctx.fill();
      const half = (m.label.length * 14) / 2 + 12;
      pill(ctx, clamp(x, half, w - half), y > h - 60 ? y - 24 : y + 24, m.label, 14, '#17181a', '#fff');
    });
  }
}
