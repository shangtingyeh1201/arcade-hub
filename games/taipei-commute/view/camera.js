import { clamp, wrap, lerp } from '../map/geom.js';

/**
 * 車頭向上的跟車鏡頭。世界座標（公尺）→ 透視投影 → 畫面像素。
 * pitch 是俯角，車速越快鏡頭拉得越高越遠。
 */
const PITCH = (32 * Math.PI) / 180;
const FOV = (52 * Math.PI) / 180;
const NEAR = 4;

export class Camera {
  constructor() {
    this.cos = Math.cos(PITCH);
    this.sin = Math.sin(PITCH);
    this.h = null;
    this.zoom = 0;
    this.shake = 0;
    this.buf = new Float64Array(512);
    this.out = new Float64Array(1024);
  }

  resize(w, h) {
    this.w = w;
    this.hgt = h;
    this.portrait = h > w * 1.1;
    this.foc = (Math.min(h, w * 1.75) / 2) / Math.tan(FOV / 2);
    this.cx = w / 2;
    // 手機下方有按鍵，視野中心上移
    this.cy = h * (this.portrait ? 0.43 : 0.47);
  }

  follow(p, dt, snap = false) {
    if (this.h == null || snap) {
      this.h = p.h;
      this.zoom = 0;
    }
    this.h = wrap(this.h + wrap(p.h - this.h) * Math.min(1, dt * 4.2));
    this.zoom += (clamp(p.v / 18, 0, 1) - this.zoom) * Math.min(1, dt * 1.3);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.H = lerp(15, 23, this.zoom);
    const back = this.H * 1.02 - this.zoom * 2.5;
    this.fx = Math.cos(this.h);
    this.fy = Math.sin(this.h);
    this.x = p.x - this.fx * back;
    this.y = p.y - this.fy * back;
    this.far = this.range();
    this.sx = (Math.random() - 0.5) * this.shake * 16;
    this.sy = (Math.random() - 0.5) * this.shake * 16;
  }

  /** 世界點 → 畫面；在鏡頭後方回傳 null */
  point(x, y, z = 0) {
    const dx = x - this.x;
    const dy = y - this.y;
    const f = dx * this.fx + dy * this.fy;
    const r = dx * this.fy - dy * this.fx;
    const k = z - this.H;
    const depth = f * this.cos - k * this.sin;
    if (depth < NEAR) return null;
    const s = this.foc / depth;
    return { x: this.cx + r * s + this.sx, y: this.cy - (f * this.sin + k * this.cos) * s + this.sy, s, depth };
  }

  /** 把多邊形加進目前路徑，含近平面裁切。pts 可為 [[x,y]…] 或攤平陣列 */
  trace(ctx, pts, z = 0, close = true) {
    const flat = typeof pts[0] === 'number';
    const n = flat ? pts.length / 2 : pts.length;
    if (this.buf.length < n * 3) {
      this.buf = new Float64Array(n * 3 + 64);
      this.out = new Float64Array(n * 4 + 128);
    }
    const { buf, out, cos, sin, foc } = this;
    const k = z - this.H;
    let behind = 0;
    for (let i = 0; i < n; i++) {
      const dx = (flat ? pts[i * 2] : pts[i][0]) - this.x;
      const dy = (flat ? pts[i * 2 + 1] : pts[i][1]) - this.y;
      const f = dx * this.fx + dy * this.fy;
      buf[i * 3] = dx * this.fy - dy * this.fx;
      buf[i * 3 + 1] = f * sin + k * cos;
      const d = f * cos - k * sin;
      buf[i * 3 + 2] = d;
      if (d < NEAR) behind++;
    }
    if (behind === n) return false;
    const ox = this.cx + this.sx;
    const oy = this.cy + this.sy;
    let m = 0;
    if (!behind) {
      for (let i = 0; i < n; i++) {
        const s = foc / buf[i * 3 + 2];
        out[m++] = ox + buf[i * 3] * s;
        out[m++] = oy - buf[i * 3 + 1] * s;
      }
    } else {
      const last = close ? n : n - 1;
      for (let i = 0; i < n; i++) {
        const a = i * 3;
        const da = buf[a + 2] - NEAR;
        if (da >= 0) {
          const s = foc / buf[a + 2];
          out[m++] = ox + buf[a] * s;
          out[m++] = oy - buf[a + 1] * s;
        }
        if (i >= last) continue;
        const b = ((i + 1) % n) * 3;
        const db = buf[b + 2] - NEAR;
        if (da >= 0 !== db >= 0) {
          const t = da / (da - db);
          const s = foc / NEAR;
          out[m++] = ox + (buf[a] + (buf[b] - buf[a]) * t) * s;
          out[m++] = oy - (buf[a + 1] + (buf[b + 1] - buf[a + 1]) * t) * s;
        }
      }
    }
    if (m < 4) return false;
    ctx.moveTo(out[0], out[1]);
    for (let i = 2; i < m; i += 2) ctx.lineTo(out[i], out[i + 1]);
    if (close) ctx.closePath();
    return true;
  }

  fill(ctx, pts, color, z = 0) {
    ctx.beginPath();
    if (!this.trace(ctx, pts, z)) return;
    ctx.fillStyle = color;
    ctx.fill();
  }

  /** 是否落在可見範圍附近（粗略） */
  sees(x, y, pad) {
    const dx = x - this.x;
    const dy = y - this.y;
    const f = dx * this.fx + dy * this.fy;
    if (f < -pad - 6 || f > this.far + pad) return false;
    const r = Math.abs(dx * this.fy - dy * this.fx);
    return r - pad < (f + 30) * (this.w / 2 / this.foc) * 1.5 + 12;
  }

  /** 畫面頂端能看到多遠 */
  range() {
    const up = Math.atan2(this.cy, this.foc);
    const a = PITCH - up;
    return a > 0.06 ? Math.min(230, this.H / Math.tan(a)) : 230;
  }

  /** 在地面某點貼一張平面圖：回傳 false 表示太遠或在後方 */
  decal(ctx, x, y, hx, hy, draw, minScale = 2.2) {
    const o = this.point(x, y);
    if (!o || o.s < minScale) return false;
    const a = this.point(x + hy, y - hx);
    const b = this.point(x - hx, y - hy);
    if (!a || !b) return false;
    ctx.save();
    ctx.transform(a.x - o.x, a.y - o.y, b.x - o.x, b.y - o.y, o.x, o.y);
    draw(ctx); // 局部座標：x 向右、y 向後，單位公尺
    ctx.restore();
    return true;
  }
}
