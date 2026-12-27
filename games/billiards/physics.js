/**
 * 撞球物理：滑動與滾動摩擦、旋轉（推桿、拉桿、側旋）、球撞球、庫邊與袋口。
 * 座標是檯面內框，左上角為原點，單位是畫布像素；z 軸朝向玩家。
 */
export const R = 8.2;
export const TABLE_W = 250;
export const TABLE_L = 500;
export const HEAD = { x: TABLE_W / 2, y: 384 }; // 母球的開球點

const STEP = 1 / 300;
const SLIDE = 400; // 滑動時的減速度
const ROLL = 42; // 滾動時的減速度
const DRAG = 0.25;
const BOUNCE_BALL = 0.955;
const BOUNCE_RAIL = 0.84;
const CORNER = 22.5; // 角袋兩側的庫邊往內縮多少
const SIDE = 18.5; // 中袋開口的一半

const W = TABLE_W;
const L = TABLE_L;
const M = L / 2;

export const POCKETS = [
  { x: -4, y: -4, reach: 16 },
  { x: W + 4, y: -4, reach: 16 },
  { x: -9, y: M, reach: 14 },
  { x: W + 9, y: M, reach: 14 },
  { x: -4, y: L + 4, reach: 16 },
  { x: W + 4, y: L + 4, reach: 16 }
];

// 六段庫邊：前兩點是庫緣，後兩點往外縮成袋口的斜角
const D = 10;
export const CUSHIONS = [
  [[CORNER, 0], [W - CORNER, 0], [W - CORNER + D, -D], [CORNER - D, -D]],
  [[CORNER, L], [W - CORNER, L], [W - CORNER + D, L + D], [CORNER - D, L + D]],
  [[0, CORNER], [0, M - SIDE], [-D, M - SIDE + 4], [-D, CORNER - D]],
  [[0, M + SIDE], [0, L - CORNER], [-D, L - CORNER + D], [-D, M + SIDE - 4]],
  [[W, CORNER], [W, M - SIDE], [W + D, M - SIDE + 4], [W + D, CORNER - D]],
  [[W, M + SIDE], [W, L - CORNER], [W + D, L - CORNER + D], [W + D, M + SIDE - 4]]
];
const RAILS = CUSHIONS.flatMap(([a, b, c, d]) => [[...a, ...b], [...b, ...c], [...a, ...d]]);

export function createTable() {
  const balls = [];
  const events = []; // 這一格發生的事：撞球、碰庫、進袋
  let carry = 0;

  function add(n, x, y) {
    const a = Math.random() * 6.283;
    const s = Math.sin(a);
    const b = { n, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, q: [Math.cos(a), s * 0.6, s * 0.64, s * 0.48], on: true, rails: 0, turn: 1 };
    balls.push(b);
    return b;
  }

  /** 擺好 15 顆球，8 號在正中間，其他隨機 */
  function rack() {
    balls.length = 0;
    carry = 0;
    add(0, HEAD.x, HEAD.y);
    const rest = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    rest.splice(4, 0, 8);
    let k = 0;
    const gap = R * 2 + 0.25;
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i <= row; i++) {
        add(rest[k++], W / 2 + (i - row / 2) * gap + (Math.random() - 0.5) * 0.16, 142 - row * gap * 0.868 + (Math.random() - 0.5) * 0.16);
      }
    }
  }

  const cue = () => balls[0];
  const moving = (b) => b.on && (b.vx !== 0 || b.vy !== 0 || Math.abs(b.wx) + Math.abs(b.wy) > 0.01);
  const busy = () => balls.some(moving);
  const topSpeed = () => balls.reduce((m, b) => (b.on ? Math.max(m, Math.hypot(b.vx, b.vy)) : m), 0);

  /** 出桿：power 0–1；sx、sy 是打在母球上的位置（右、上為正，最多 0.5）；開球另外加力 */
  function shoot(angle, power, sx = 0, sy = 0, boost = 1) {
    const b = cue();
    const v = (70 + 1330 * Math.pow(power, 1.55)) * boost;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    b.vx = dx * v;
    b.vy = dy * v;
    const roll = (2.5 * sy * v) / R;
    b.wx = -dy * roll;
    b.wy = dx * roll;
    b.wz = (2.5 * sx * v) / R;
    for (const o of balls) o.rails = 0;
  }

  function friction(b, dt) {
    const ux = b.vx - R * b.wy;
    const uy = b.vy + R * b.wx;
    const u = Math.hypot(ux, uy);
    if (u > SLIDE * 3.5 * dt) {
      const ax = (-SLIDE * ux) / u;
      const ay = (-SLIDE * uy) / u;
      b.vx += ax * dt;
      b.vy += ay * dt;
      b.wx += (2.5 / R) * ay * dt;
      b.wy -= (2.5 / R) * ax * dt;
    } else {
      const v = Math.hypot(b.vx, b.vy);
      const loss = (ROLL + DRAG * v) * dt;
      const k = v > loss ? 1 - loss / v : 0;
      b.vx *= k;
      b.vy *= k;
      b.wy = b.vx / R;
      b.wx = -b.vy / R;
    }
    const w = Math.abs(b.wz);
    b.wz = w > 30 * dt ? b.wz * (1 - (30 * dt) / w) : 0;
  }

  function spin(b, dt) {
    const [w, x, y, z] = b.q;
    const h = dt / 2;
    const q = [w - h * (b.wx * x + b.wy * y + b.wz * z), x + h * (b.wx * w + b.wy * z - b.wz * y), y + h * (b.wy * w + b.wz * x - b.wx * z), z + h * (b.wz * w + b.wx * y - b.wy * x)];
    const n = Math.hypot(q[0], q[1], q[2], q[3]);
    b.q = q.map((v) => v / n);
    b.turn = 1;
  }

  function hitRail(b, nx, ny) {
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return;
    const tx = -ny;
    const ty = nx;
    let vt = b.vx * tx + b.vy * ty;
    const out = -vn * BOUNCE_RAIL;
    // 側旋會讓反彈角度變開或變窄
    const slip = vt - R * b.wz;
    const cap = 0.22 * (1 + BOUNCE_RAIL) * -vn;
    const dv = -Math.max(-cap, Math.min(cap, slip * 0.24));
    vt += dv;
    b.wz -= (2.5 * dv) / R;
    b.vx = nx * out + tx * vt;
    b.vy = ny * out + ty * vt;
    b.wy = (nx * out * 0.7 + tx * vt) / R;
    b.wx = -(ny * out * 0.7 + ty * vt) / R;
    b.rails++;
    if (-vn > 30) events.push({ type: 'rail', x: b.x, y: b.y, v: -vn });
  }

  function step(dt) {
    for (const b of balls) {
      if (!moving(b)) continue;
      friction(b, dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      spin(b, dt);
    }
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (!a.on) continue;
      const live = moving(a);
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (!b.on || (!live && !moving(b))) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        // 先退回剛好碰到的那一刻再算角度，高速球才不會打歪
        const wx = b.vx - a.vx;
        const wy = b.vy - a.vy;
        const w2 = wx * wx + wy * wy;
        const rw = dx * wx + dy * wy;
        const back = rw < 0 ? Math.min(STEP * 1.5, (rw + Math.sqrt(rw * rw + w2 * (4 * R * R - d2))) / w2) : 0;
        a.x -= a.vx * back;
        a.y -= a.vy * back;
        b.x -= b.vx * back;
        b.y -= b.vy * back;
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const d = Math.hypot(ex, ey);
        const nx = ex / d;
        const ny = ey / d;
        const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (vn > 0) {
          const k = ((1 + BOUNCE_BALL) / 2) * vn;
          a.vx -= k * nx;
          a.vy -= k * ny;
          b.vx += k * nx;
          b.vy += k * ny;
        }
        a.x += a.vx * back;
        a.y += a.vy * back;
        b.x += b.vx * back;
        b.y += b.vy * back;
        const gap = R * 2 - Math.hypot(b.x - a.x, b.y - a.y);
        if (gap > 0) {
          a.x -= (nx * gap) / 2;
          a.y -= (ny * gap) / 2;
          b.x += (nx * gap) / 2;
          b.y += (ny * gap) / 2;
        }
        if (vn > 12) events.push({ type: 'ball', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: vn, a: a.n, b: b.n });
      }
    }
    for (const b of balls) {
      if (!b.on || (b.x > R && b.x < W - R && b.y > R && b.y < L - R)) continue;
      const p = POCKETS.findIndex((o) => Math.hypot(b.x - o.x, b.y - o.y) < o.reach);
      if (p >= 0 || b.x < -14 || b.x > W + 14 || b.y < -14 || b.y > L + 14) {
        b.on = false;
        events.push({ type: 'pot', n: b.n, x: b.x, y: b.y, vx: b.vx, vy: b.vy, rails: b.rails, pocket: Math.max(0, p) });
        b.vx = b.vy = b.wx = b.wy = b.wz = 0;
        continue;
      }
      for (const [ax, ay, bx, by] of RAILS) {
        const ex = bx - ax;
        const ey = by - ay;
        const k = Math.max(0, Math.min(1, ((b.x - ax) * ex + (b.y - ay) * ey) / (ex * ex + ey * ey)));
        const dx = b.x - ax - ex * k;
        const dy = b.y - ay - ey * k;
        const d = Math.hypot(dx, dy);
        if (d >= R || d === 0) continue;
        b.x += (dx / d) * (R - d);
        b.y += (dy / d) * (R - d);
        hitRail(b, dx / d, dy / d);
      }
    }
  }

  function advance(dt) {
    carry = Math.min(0.1, carry + dt);
    while (carry >= STEP) {
      carry -= STEP;
      step(STEP);
    }
  }

  /** 沿著瞄準方向看會先碰到什麼，用來畫輔助線 */
  function look(angle) {
    const c = cue();
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let best = Infinity;
    let ball = null;
    for (const b of balls) {
      if (!b.on || b === c) continue;
      const fx = b.x - c.x;
      const fy = b.y - c.y;
      const along = fx * dx + fy * dy;
      if (along <= 0) continue;
      const off = fx * fx + fy * fy - along * along;
      if (off >= 4 * R * R) continue;
      const t = along - Math.sqrt(4 * R * R - off);
      if (t < best) {
        best = t;
        ball = b;
      }
    }
    let wall = Infinity;
    let nx = 0;
    let ny = 0;
    const tx = dx > 0 ? (W - R - c.x) / dx : dx < 0 ? (R - c.x) / dx : Infinity;
    const ty = dy > 0 ? (L - R - c.y) / dy : dy < 0 ? (R - c.y) / dy : Infinity;
    if (tx < ty) {
      wall = tx;
      nx = -Math.sign(dx);
    } else {
      wall = ty;
      ny = -Math.sign(dy);
    }
    const t = Math.max(0, Math.min(best, wall));
    const x = c.x + dx * t;
    const y = c.y + dy * t;
    if (best <= wall) {
      const ox = (ball.x - x) / (2 * R);
      const oy = (ball.y - y) / (2 * R);
      const full = dx * ox + dy * oy; // 1 = 正面撞上
      return { x, y, t, ball, ox, oy, full, cx: dx - ox * full, cy: dy - oy * full };
    }
    return { x, y, t, ball: null, rx: nx ? -dx : dx, ry: ny ? -dy : dy };
  }

  /** 母球洗袋後放回開球點；有球擋住就往旁邊找空位 */
  function respot() {
    const c = cue();
    const free = (x, y) => balls.every((b) => b === c || !b.on || Math.hypot(b.x - x, b.y - y) > R * 2 + 1);
    let spot = [HEAD.x, HEAD.y];
    for (let i = 0; i < 400; i++) {
      const a = i * 2.4;
      const r = Math.sqrt(i) * 5;
      const x = HEAD.x + Math.cos(a) * r;
      const y = HEAD.y + Math.sin(a) * r;
      if (x > R + 2 && x < W - R - 2 && y > R + 2 && y < L - R - 2 && free(x, y)) {
        spot = [x, y];
        break;
      }
    }
    [c.x, c.y] = spot;
    c.vx = c.vy = c.wx = c.wy = c.wz = 0;
    c.on = true;
    c.turn = 1;
  }

  return { balls, events, rack, shoot, advance, look, respot, cue, busy, topSpeed };
}
