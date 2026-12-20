import { simplify, slice } from '../map/geom.js';
import { JAM_COLORS } from './renderer.js';

/**
 * 北向上小地圖。點一下在「附近路網」與「完整路線」之間切換，路線依壅塞程度上色。
 */
const LOCAL_R = 420;

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.full = false;
    this.timer = 0;
  }

  resize(size, dpr) {
    this.size = size;
    this.dpr = dpr;
    this.canvas.width = Math.round(size * dpr);
    this.canvas.height = Math.round(size * dpr);
    this.timer = 0;
  }

  setGraph(g) {
    this.graph = g;
    this.lines = new Map();
  }

  toggle() {
    this.full = !this.full;
    this.timer = 0;
  }

  line(seg) {
    let l = this.lines.get(seg);
    if (!l) this.lines.set(seg, (l = simplify(seg.pts, 2)));
    return l;
  }

  draw(w, dt) {
    this.timer -= dt;
    if (this.timer > 0 || !this.size) return;
    this.timer = 0.12;
    const { ctx, size } = this;
    const p = w.player;
    const route = w.route;
    let cx = p.x;
    let cy = p.y;
    let k = size / 2 / LOCAL_R;
    if (this.full) {
      let a = Infinity;
      let b = Infinity;
      let c = -Infinity;
      let d = -Infinity;
      for (const [x, y] of route.pts) {
        a = Math.min(a, x);
        b = Math.min(b, y);
        c = Math.max(c, x);
        d = Math.max(d, y);
      }
      cx = (a + c) / 2;
      cy = (b + d) / 2;
      k = (size * 0.84) / Math.max(c - a, d - b, 300);
    }
    const X = (x) => size / 2 + (x - cx) * k;
    const Y = (y) => size / 2 - (y - cy) * k;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#eceadf';
    ctx.fillRect(0, 0, size, size);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const reach = this.full ? size / 2 / k : LOCAL_R * 1.1;
    const paths = [new Path2D(), new Path2D()];
    for (const s of this.graph.grid.query(cx, cy, reach)) {
      if (this.full && s.rank < 3) continue;
      const t = paths[s.rank >= 3 ? 1 : 0];
      const l = this.line(s);
      t.moveTo(X(l[0][0]), Y(l[0][1]));
      for (let i = 1; i < l.length; i++) t.lineTo(X(l[i][0]), Y(l[i][1]));
    }
    ctx.strokeStyle = '#cbc7b8';
    ctx.lineWidth = 1.4;
    ctx.stroke(paths[0]);
    ctx.strokeStyle = this.full ? '#cfcbbd' : '#fff';
    ctx.lineWidth = this.full ? 1.2 : 4;
    ctx.stroke(paths[1]);

    // 路線與壅塞熱區
    const { step, levels } = route.jams;
    ctx.lineWidth = this.full ? 4 : 5;
    for (let i = 0; i < levels.length; i++) {
      const a = i * step;
      const b = Math.min(route.len, a + step);
      if (b - a < 1) continue;
      if (!this.full && (b < w.progress - LOCAL_R * 1.5 || a > w.progress + LOCAL_R * 2)) continue;
      ctx.globalAlpha = b < w.progress ? 0.3 : 1;
      ctx.strokeStyle = JAM_COLORS[levels[i]];
      ctx.beginPath();
      slice(route.pts, route.cum, a, b).forEach(([x, y], n) => (n ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const end = route.pts[route.pts.length - 1];
    ctx.fillStyle = '#17181a';
    ctx.beginPath();
    ctx.arc(X(end[0]), Y(end[1]), 5.5, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffd21f';
    ctx.beginPath();
    ctx.arc(X(end[0]), Y(end[1]), 3, 0, 7);
    ctx.fill();

    ctx.save();
    ctx.translate(X(p.x), Y(p.y));
    ctx.rotate(Math.PI / 2 - p.h);
    ctx.fillStyle = '#1268ff';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#17181a';
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('北', size / 2, 4);
  }
}
