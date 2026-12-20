/**
 * 車輛、行人與號誌的立體造型。全部用投影後的方塊與圓弧即時繪製，沒有外部圖片。
 */
const shadeCache = new Map();
/** 調亮或調暗色碼 */
export function shade(hex, k) {
  const key = hex + k;
  let v = shadeCache.get(key);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k));
    v = `rgb(${c[0]},${c[1]},${c[2]})`;
    shadeCache.set(key, v);
  }
  return v;
}

const poly = [[0, 0], [0, 0], [0, 0], [0, 0]];
/** 以車身中心為原點的局部座標 → 世界座標。f 向前、r 向右 */
const put = (o, f, r, i) => {
  poly[i][0] = o.x + o.hx * f + o.hy * r;
  poly[i][1] = o.y + o.hy * f - o.hx * r;
};

/** 立體方塊。只畫看得到的側面，光從左前方來 */
export function box(ctx, cam, o, f0, f1, r0, r1, z0, z1, color, taper = 0) {
  const t = taper;
  const c = [[f1, r0], [f1, r1], [f0, r1], [f0, r0]];
  const top = [[f1 - t, r0 + t * 0.3], [f1 - t, r1 - t * 0.3], [f0 + t, r1 - t * 0.3], [f0 + t, r0 + t * 0.3]];
  const pts = c.map(([f, r]) => cam.point(o.x + o.hx * f + o.hy * r, o.y + o.hy * f - o.hx * r, z0));
  const up = top.map(([f, r]) => cam.point(o.x + o.hx * f + o.hy * r, o.y + o.hy * f - o.hx * r, z1));
  if (pts.some((p) => !p) || up.some((p) => !p)) return;
  const light = [0.02, -0.2, -0.3, -0.08]; // 前、右、後、左
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const a = pts[i];
    const b = pts[j];
    const cc = up[j];
    // 只畫朝向鏡頭的面
    if ((b.x - a.x) * (cc.y - a.y) - (b.y - a.y) * (cc.x - a.x) < 0) continue;
    ctx.fillStyle = shade(color, light[i]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(cc.x, cc.y);
    ctx.lineTo(up[i].x, up[i].y);
    ctx.fill();
  }
  ctx.fillStyle = shade(color, 0.14);
  ctx.beginPath();
  ctx.moveTo(up[0].x, up[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(up[i].x, up[i].y);
  ctx.fill();
}

const flat = (ctx, cam, o, f0, f1, r0, r1, z, color) => {
  put(o, f1, r0, 0);
  put(o, f1, r1, 1);
  put(o, f0, r1, 2);
  put(o, f0, r0, 3);
  cam.fill(ctx, poly, color, z);
};

function dot(ctx, cam, o, f, r, z, rad, color, glow = 0) {
  const p = cam.point(o.x + o.hx * f + o.hy * r, o.y + o.hy * f - o.hx * r, z);
  if (!p) return;
  if (glow) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad * glow * p.s, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, rad * p.s, 0, 7);
  ctx.fill();
}

export function shadow(ctx, cam, o) {
  const a = o.wid / 2 + 0.12;
  const b = o.len / 2 + 0.1;
  put(o, b, -a + 0.25, 0);
  put(o, b, a + 0.35, 1);
  put(o, -b, a + 0.35, 2);
  put(o, -b, -a + 0.25, 3);
  cam.fill(ctx, poly, 'rgba(10,14,24,0.3)');
}

const GLASS = '#26323f';
const RED = '#ff3b30';
const AMBER = '#ffab1a';

function lamps(ctx, cam, o, z, w, blinkOn) {
  const b = -o.len / 2 - 0.02;
  const lit = o.brake;
  for (const s of [-1, 1]) dot(ctx, cam, o, b, s * (w - 0.22), z, lit ? 0.17 : 0.11, lit ? RED : '#a3231d', lit ? 2.6 : 0);
  if (o.blink && blinkOn) {
    for (const s of o.blink === 2 ? [-1, 1] : [o.blink]) {
      dot(ctx, cam, o, b, s * (w - 0.05), z + 0.16, 0.16, AMBER, 2.8);
      dot(ctx, cam, o, o.len / 2, s * (w - 0.05), z, 0.14, AMBER, 2.4);
    }
  }
}

export function vehicle(ctx, cam, o, blinkOn, scale) {
  if (o.kind === 'scooter') return rider(ctx, cam, o, blinkOn, scale, o.color, o.helmet || '#eee', '#4b5568');
  const w = o.wid / 2;
  const l = o.len / 2;
  if (scale < 4.5) {
    box(ctx, cam, o, -l, l, -w, w, 0.25, o.kind === 'bus' ? 3 : 1.35, o.color);
    return undefined;
  }
  if (o.kind === 'bus') {
    box(ctx, cam, o, -l, l, -w, w, 0.3, 1.25, o.color);
    box(ctx, cam, o, -l, l, -w, w, 1.25, 2.35, GLASS);
    box(ctx, cam, o, -l, l, -w, w, 2.35, 3.05, o.color);
    flat(ctx, cam, o, -l + 1.2, l - 1.2, -w + 0.35, w - 0.35, 3.06, 'rgba(255,255,255,0.18)');
    box(ctx, cam, o, -1.6, 1.4, -0.75, 0.75, 3.05, 3.3, '#d5dade');
    flat(ctx, cam, o, l - 0.9, l - 0.1, -w + 0.2, w - 0.2, 3.07, '#ffb000');
    lamps(ctx, cam, o, 0.75, w, blinkOn);
    return undefined;
  }
  const van = o.kind === 'van';
  box(ctx, cam, o, -l, l, -w, w, 0.28, 0.86, o.color);
  if (van) {
    box(ctx, cam, o, -l + 0.05, l - 0.9, -w + 0.05, w - 0.05, 0.86, 1.4, GLASS, 0.06);
    box(ctx, cam, o, -l + 0.12, l - 1.05, -w + 0.08, w - 0.08, 1.4, 1.85, o.color);
  } else {
    box(ctx, cam, o, -l + 0.55, l - 1.15, -w + 0.1, w - 0.1, 0.86, 1.32, GLASS, 0.34);
    flat(ctx, cam, o, -l + 1, l - 1.6, -w + 0.26, w - 0.26, 1.35, shade(o.color, 0.1));
  }
  if (o.kind === 'taxi') {
    box(ctx, cam, o, -0.25, 0.05, -0.36, 0.36, 1.36, 1.6, '#fff6d0');
  }
  lamps(ctx, cam, o, 0.66, w, blinkOn);
  return undefined;
}

/** 機車與騎士；玩家與其他通勤族共用 */
export function rider(ctx, cam, o, blinkOn, scale, color, helmet, jacket, lean = 0, rain = 0) {
  const tilt = (z) => lean * z * 0.75;
  const at = (f0, f1, r, z0, z1, c) => box(ctx, cam, { ...o, x: o.x + o.hy * tilt(z0), y: o.y - o.hx * tilt(z0) }, f0, f1, -r, r, z0, z1, c);
  at(0.52, 0.95, 0.07, 0.02, 0.5, '#1c2028');
  at(-0.95, -0.45, 0.08, 0.02, 0.52, '#1c2028');
  at(-0.92, 0.3, 0.2, 0.32, 0.72, color);
  if (scale > 8) {
    at(0.25, 0.62, 0.23, 0.3, 0.98, color);
    at(-0.2, 0.3, 0.2, 0.26, 0.34, '#2b303a');
  }
  at(0.42, 0.5, 0.36, 0.98, 1.06, '#20242c');
  // 騎士
  at(-0.1, 0.34, 0.2, 0.62, 0.8, '#2b3242');
  at(-0.38, 0.02, 0.25, 0.72, 1.32, jacket);
  if (scale > 10) at(0, 0.42, 0.3, 1.02, 1.14, jacket);
  if (rain > 0.3) at(-0.46, 0.06, 0.29, 0.6, 1.3, '#f3d13b');
  const z = 1.5;
  const p = cam.point(o.x - o.hx * 0.14 + o.hy * tilt(z), o.y - o.hy * 0.14 - o.hx * tilt(z), z);
  if (p) {
    ctx.fillStyle = helmet;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 0.19 * p.s, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(p.x - 0.06 * p.s, p.y - 0.07 * p.s, 0.06 * p.s, 0, 7);
    ctx.fill();
  }
  const lit = o.brake;
  dot(ctx, cam, o, -0.97, 0, 0.62, lit ? 0.12 : 0.08, lit ? RED : '#a3231d', lit ? 3 : 0);
  if (o.blink && blinkOn) {
    for (const s of o.blink === 2 ? [-1, 1] : [o.blink]) dot(ctx, cam, o, -0.9, s * 0.24, 0.6, 0.1, AMBER, 3.2);
  }
}

const COATS = ['#d8574a', '#3f6fb5', '#f0c04a', '#5a9a6e', '#7c6aa8', '#e9e6dd', '#39414f'];
export function pedestrian(ctx, cam, q, time, rain) {
  const coat = COATS[q.id % COATS.length];
  const step = Math.sin(time * 9 + q.id) * 0.16;
  box(ctx, cam, q, -0.1 + step, 0.06 + step, -0.14, -0.02, 0, 0.75, '#2b3140');
  box(ctx, cam, q, -0.1 - step, 0.06 - step, 0.02, 0.14, 0, 0.75, '#343b4c');
  box(ctx, cam, q, -0.14, 0.14, -0.22, 0.22, 0.72, 1.36, coat);
  dot(ctx, cam, q, 0, 0, 1.56, 0.16, '#2a2320');
  if (rain > 0.3) {
    const p = cam.point(q.x, q.y, 2.05);
    if (p) {
      ctx.fillStyle = coat;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 0.62 * p.s, 0.44 * p.s, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x - 0.12 * p.s, p.y - 0.12 * p.s, 0.3 * p.s, 0.2 * p.s, 0, 0, 7);
      ctx.fill();
    }
  }
}

/** 橫式三色號誌，附倒數秒數 */
export function trafficLight(ctx, cam, stop, st) {
  const e = stop.edge;
  const lat = e.hw + 1;
  const x = stop.x + stop.hy * lat + stop.hx * 1;
  const y = stop.y - stop.hx * lat + stop.hy * 1;
  const base = cam.point(x, y, 0);
  const top = cam.point(x, y, 5);
  if (!base || !top || top.s < 2) return;
  const k = Math.max(top.s, 9);
  ctx.strokeStyle = '#59616d';
  ctx.lineWidth = Math.max(1.5, 0.16 * top.s);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.lineTo(top.x - 0.9 * k, top.y);
  ctx.stroke();
  const w = 3 * k;
  const h = 1.05 * k;
  const X = top.x - 0.5 * k - w;
  const Y = top.y - h / 2;
  ctx.fillStyle = '#151a22';
  ctx.beginPath();
  ctx.roundRect(X, Y, w, h, h * 0.3);
  ctx.fill();
  const on = { r: 0, y: 1, g: 2 }[st.color];
  const col = ['#ff4136', '#ffc02e', '#2ee27b'];
  for (let i = 0; i < 3; i++) {
    const cx = X + w * (0.18 + i * 0.32);
    const cy = Y + h / 2;
    if (i === on) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = col[i];
      ctx.beginPath();
      ctx.arc(cx, cy, h * 0.75, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = i === on ? col[i] : '#39414d';
    ctx.beginPath();
    ctx.arc(cx, cy, h * 0.34, 0, 7);
    ctx.fill();
  }
  if (k > 10 && st.color !== 'y') {
    ctx.fillStyle = '#151a22';
    ctx.beginPath();
    ctx.roundRect(X + w * 0.3, Y - h * 1.02, w * 0.4, h * 0.94, h * 0.2);
    ctx.fill();
    ctx.fillStyle = col[on];
    ctx.font = `700 ${Math.round(h * 0.78)}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(st.left)), X + w / 2, Y - h * 0.52);
  }
}
