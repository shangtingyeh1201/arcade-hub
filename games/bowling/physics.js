/**
 * 保齡球物理：球和 10 支球瓶都是真的剛體（公尺、公斤、秒）
 * - 球在油區會滑、到後段才咬住球道轉彎
 * - 球瓶用一串圓球代表外形，會搖晃、倒下、互相撞倒，也會撞到側板彈回來
 */
export const LANE = { half: 0.527, head: 18.288, deck: 19.2, pit: 19.95, gutter: 0.235, wall: 0.785 };
export const BALL_R = 0.1085;
export const PIN_H = 0.381;
export const COM = 0.1465; // 球瓶重心離地高度
const BALL_M = 5.4; // 12 磅，球館裡最多人拿的公用球
const PIN_M = 1.64;
const G = 9.81;
const STEP = 1 / 720;
const ITER = 4;
const I_SIDE = 1 / 0.0148; // 球瓶的轉動慣量（倒數）：繞長軸比較小
const I_LONG = 1 / 0.0019;
const I_BALL = 1 / (0.4 * BALL_M * BALL_R * BALL_R);
const BASE = 0.032; // 瓶底半徑
const OIL = 12.2; // 前面這一段有油，比較滑
export const START = -0.55; // 球放在犯規線前面

/** 球在球道上走一小步：球底有滑動就有摩擦力，側旋會在後段咬住球道轉彎 */
function glide(b, dt) {
  const sx = b.vx + b.wz * BALL_R;
  const sz = b.vz - b.wx * BALL_R;
  const slip = Math.hypot(sx, sz);
  if (slip > 0.02) {
    const rub = b.z < OIL ? 0.035 : b.z < OIL + 1.5 ? 0.035 + ((b.z - OIL) / 1.5) * 0.155 : 0.19;
    const f = Math.min(rub * G, (slip / dt) * 0.28) * dt;
    const fx = (-sx / slip) * f;
    const fz = (-sz / slip) * f;
    b.vx += fx;
    b.vz += fz;
    b.wz += fx / (0.4 * BALL_R);
    b.wx -= fz / (0.4 * BALL_R);
  }
}
const launch = (b, x, angle, speed, hook) => Object.assign(b, { x, z: START, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed, wx: (speed / BALL_R) * 0.25, wy: 0, wz: hook });

/** 想讓球在瓶子前面到達 target，要往哪個角度丟 */
export function aimFor(x, target, speed, hook) {
  const b = {};
  const arrive = (a) => {
    launch(b, x, a, speed, hook);
    while (b.z < LANE.head - 0.15) {
      glide(b, 1 / 240);
      b.x += b.vx / 240;
      b.z += b.vz / 240;
    }
    return b.x;
  };
  const straight = Math.atan2(target - x, LANE.head - START);
  let a = straight;
  for (let i = 0; i < 4; i++) a -= (arrive(a) - target) / (LANE.head - START);
  return Math.max(straight - 0.09, Math.min(straight + 0.09, a));
}

// 球瓶外形：[離地高度, 半徑]
const SHAPE = [[0.045, 0.043], [0.0857, 0.0573], [0.1143, 0.0605], [0.149, 0.058], [0.184, 0.047], [0.2191, 0.0314], [0.254, 0.0228], [0.2985, 0.0266], [0.343, 0.0323]];
const RING = Array.from({ length: 10 }, (_, i) => [Math.cos(i * 0.6283) * BASE, Math.sin(i * 0.6283) * BASE]);
const REACH = 0.25; // 重心到瓶頂再多一點
const LOW = SHAPE[0][0] - COM;
const HIGH = SHAPE.at(-1)[0] - COM;

export const SPOTS = [];
for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) SPOTS.push([(i - r / 2) * 0.3048, LANE.head + r * 0.26396]);

/** 一個接觸點；欄位一次給齊，引擎才跑得快 */
const blank = () => ({ a: null, b: null, nx: 0.5, ny: 0.5, nz: 0.5, tx: 0.5, ty: 0.5, tz: 0.5, sx: 0.5, sy: 0.5, sz: 0.5, ax: 0.5, ay: 0.5, az: 0.5, bx: 0.5, by: 0.5, bz: 0.5, depth: 0.5, rub: 0.5, k: 0.5, want: 0.5, jn: 0.5, jt: 0.5, ju: 0.5 });

export function createAlley() {
  const pins = SPOTS.map(([x, z], i) => ({ id: i, home: [x, z], sx: new Float64Array(SHAPE.length), sy: new Float64Array(SHAPE.length), sz: new Float64Array(SHAPE.length) }));
  const ball = { r: BALL_R };
  const events = []; // 撞擊聲：{ type, v }
  const pool = []; // 接觸點重複使用，計算時才不會一直產生垃圾
  let used = 0;
  let left = 0;
  let clock = 0;
  let hitAt = -1;
  // 小函式的計算結果先放這裡
  let tx = 0;
  let ty = 0;
  let tz = 0;

  function spot(p, x, z) {
    p.x = x;
    p.y = COM;
    p.z = z;
    p.q = [1, 0, 0, 0];
    p.vx = p.vy = p.vz = 0;
    p.wx = p.wy = p.wz = 0;
    p.sleep = true;
    p.on = true; // 還在瓶台上
    p.calm = 0;
    p.fell = 0; // 掉進後面的洞多久了
    pose(p);
  }

  /** 把 10 支球瓶都排好；跟真的排瓶機一樣，每次會差個幾公釐 */
  function rack() {
    const off = () => (Math.random() - 0.5) * 0.01;
    for (const p of pins) spot(p, p.home[0] + off(), p.home[1] + off());
    resetBall();
  }

  function resetBall(x = 0) {
    Object.assign(ball, { x, y: BALL_R, z: START, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, live: false, gutter: 0, gone: false, q: [1, 0, 0, 0] });
    clock = 0;
    hitAt = -1;
  }

  /** 丟球：x 起點、angle 方向（弧度，正的往右）、speed 公尺／秒、hook 側旋（正的往左彎） */
  function roll(x, angle, speed, hook) {
    resetBall(x);
    launch(ball, x, angle, speed, hook);
    ball.live = true;
  }

  // ==================== 小工具 ====================
  /** 由四元數算出瓶身的方向，和各個圓球的位置 */
  function pose(p) {
    const [w, x, y, z] = p.q;
    p.ax = 1 - 2 * (y * y + z * z);
    p.ay = 2 * (x * y + w * z);
    p.az = 2 * (x * z - w * y);
    p.ux = 2 * (x * y - w * z);
    p.uy = 1 - 2 * (x * x + z * z);
    p.uz = 2 * (y * z + w * x);
    p.cx = p.ay * p.uz - p.az * p.uy;
    p.cy = p.az * p.ux - p.ax * p.uz;
    p.cz = p.ax * p.uy - p.ay * p.ux;
    for (let i = 0; i < SHAPE.length; i++) {
      const k = SHAPE[i][0] - COM;
      p.sx[i] = p.x + p.ux * k;
      p.sy[i] = p.y + p.uy * k;
      p.sz[i] = p.z + p.uz * k;
    }
  }

  function spin(b, dt) {
    const q = b.q;
    const [w, x, y, z] = q;
    const h = dt / 2;
    q[0] = w - h * (b.wx * x + b.wy * y + b.wz * z);
    q[1] = x + h * (b.wx * w + b.wy * z - b.wz * y);
    q[2] = y + h * (b.wy * w + b.wz * x - b.wx * z);
    q[3] = z + h * (b.wz * w + b.wx * y - b.wy * x);
    const n = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    q[0] *= n;
    q[1] *= n;
    q[2] *= n;
    q[3] *= n;
  }

  /** 把角動量變化換成角速度變化，放在 tx ty tz；球瓶繞長軸轉比較容易 */
  function turn(b, x, y, z) {
    if (b === ball) {
      tx = x * I_BALL;
      ty = y * I_BALL;
      tz = z * I_BALL;
      return;
    }
    const k = (x * b.ux + y * b.uy + z * b.uz) * (I_LONG - I_SIDE);
    tx = x * I_SIDE + b.ux * k;
    ty = y * I_SIDE + b.uy * k;
    tz = z * I_SIDE + b.uz * k;
  }

  function push(b, rx, ry, rz, ix, iy, iz) {
    const m = b === ball ? 1 / BALL_M : 1 / PIN_M;
    b.vx += ix * m;
    b.vy += iy * m;
    b.vz += iz * m;
    turn(b, ry * iz - rz * iy, rz * ix - rx * iz, rx * iy - ry * ix);
    b.wx += tx;
    b.wy += ty;
    b.wz += tz;
  }

  /** 兩個東西在接觸點沿著方向 n 的「有效質量」 */
  function weight(b, rx, ry, rz, nx, ny, nz) {
    turn(b, ry * nz - rz * ny, rz * nx - rx * nz, rx * ny - ry * nx);
    return (b === ball ? 1 / BALL_M : 1 / PIN_M) + nx * (ty * rz - tz * ry) + ny * (tz * rx - tx * rz) + nz * (tx * ry - ty * rx);
  }

  /** 記下一個接觸點；n 從 b 指向 a，b 可以是 null（地板或側板） */
  function touch(a, b, px, py, pz, nx, ny, nz, depth, bounce, rub) {
    const c = pool[used] || (pool[used] = blank());
    used++;
    c.a = a;
    c.b = b;
    c.nx = nx;
    c.ny = ny;
    c.nz = nz;
    c.depth = depth;
    c.rub = rub;
    c.jn = c.jt = c.ju = 0;
    c.ax = px - a.x;
    c.ay = py - a.y;
    c.az = pz - a.z;
    let k = weight(a, c.ax, c.ay, c.az, nx, ny, nz);
    if (b) {
      c.bx = px - b.x;
      c.by = py - b.y;
      c.bz = pz - b.z;
      k += weight(b, c.bx, c.by, c.bz, nx, ny, nz);
    }
    c.k = 1 / k;
    // 摩擦的兩個方向
    let x = 1 - nx * nx;
    let y = -nx * ny;
    let z = -nx * nz;
    if (Math.abs(ny) <= 0.7) {
      x = -ny * nx;
      y = 1 - ny * ny;
      z = -ny * nz;
    }
    const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    c.tx = x * l;
    c.ty = y * l;
    c.tz = z * l;
    c.sx = ny * c.tz - nz * c.ty;
    c.sy = nz * c.tx - nx * c.tz;
    c.sz = nx * c.ty - ny * c.tx;
    const v = speedAt(c, nx, ny, nz);
    c.want = v < -0.12 ? -v * bounce : 0;
    return -v;
  }

  /** 接觸點沿著某方向的相對速度 */
  function speedAt(c, nx, ny, nz) {
    const a = c.a;
    const b = c.b;
    let v = nx * (a.vx + a.wy * c.az - a.wz * c.ay) + ny * (a.vy + a.wz * c.ax - a.wx * c.az) + nz * (a.vz + a.wx * c.ay - a.wy * c.ax);
    if (b) v -= nx * (b.vx + b.wy * c.bz - b.wz * c.by) + ny * (b.vy + b.wz * c.bx - b.wx * c.bz) + nz * (b.vz + b.wx * c.by - b.wy * c.bx);
    return v;
  }

  function shove(c, nx, ny, nz, j) {
    if (!j) return;
    push(c.a, c.ax, c.ay, c.az, nx * j, ny * j, nz * j);
    if (c.b) push(c.b, c.bx, c.by, c.bz, -nx * j, -ny * j, -nz * j);
  }

  function solve() {
    for (let k = 0; k < ITER; k++) {
      for (let i = 0; i < used; i++) {
        const c = pool[i];
        const v = speedAt(c, c.nx, c.ny, c.nz);
        const fix = Math.max(0, c.depth - 0.0004) * 60; // 稍微重疊時慢慢推開
        const old = c.jn;
        c.jn = Math.max(0, old + (Math.max(c.want, Math.min(0.8, fix)) - v) * c.k);
        shove(c, c.nx, c.ny, c.nz, c.jn - old);
        const max = c.jn * c.rub;
        const t0 = c.jt;
        c.jt = Math.max(-max, Math.min(max, t0 - speedAt(c, c.tx, c.ty, c.tz) * c.k * 0.8));
        shove(c, c.tx, c.ty, c.tz, c.jt - t0);
        const s0 = c.ju;
        c.ju = Math.max(-max, Math.min(max, s0 - speedAt(c, c.sx, c.sy, c.sz) * c.k * 0.8));
        shove(c, c.sx, c.sy, c.sz, c.ju - s0);
      }
    }
  }

  // ==================== 找出碰到的地方 ====================
  /** 球瓶上的一點（或一顆圓球的底部）碰到地板、側板 */
  function ground(p, x, y, z, r) {
    const f = z > LANE.deck ? -0.24 : Math.abs(x) > LANE.half ? -0.085 : 0;
    const d = f + r - y;
    if (d > 0) {
      if (d < 0.03 + r * 0.5) touch(p, null, x, f, z, 0, 1, 0, d, 0.32, 0.26);
      else if (z > LANE.deck - 0.06 && z <= LANE.deck) touch(p, null, x, y, LANE.deck, 0, 0, 1, Math.min(0.02, LANE.deck - z + r), 0.1, 0.2);
      else touch(p, null, x, y, z, Math.sign(x) || 1, 0, 0, 0.01, 0.1, 0.2); // 掉進溝裡的，被球道側邊擋住
    }
    const w = Math.abs(x) + r - LANE.wall;
    if (w > 0) touch(p, null, Math.sign(x) * LANE.wall, y, z, -Math.sign(x), 0, 0, w, 0.5, 0.2);
    const e = z + r - LANE.pit;
    if (e > 0) touch(p, null, x, y, LANE.pit, 0, 0, -1, e, 0.05, 0.4);
  }

  function pinGround(p) {
    if (p.uy > 0.55) {
      for (let i = 0; i < RING.length; i++) {
        const a = RING[i][0];
        const b = RING[i][1];
        const y = p.y - p.uy * COM + p.ay * a + p.cy * b;
        if (y < 0.004) ground(p, p.x - p.ux * COM + p.ax * a + p.cx * b, y, p.z - p.uz * COM + p.az * a + p.cz * b, 0);
      }
    }
    if (p.uy < 0.93 || Math.abs(p.x) > 0.7 || p.z > LANE.pit - 0.1) {
      for (let i = 0; i < SHAPE.length; i++) ground(p, p.sx[i], p.sy[i], p.sz[i], SHAPE[i][1]);
    }
  }

  function wake(p) {
    if (!p.sleep) return;
    p.sleep = false;
    p.calm = 0;
  }

  /** 兩支瓶的中心線最近距離的平方：先用它刷掉根本碰不到的 */
  function gap(a, b, dx, dy, dz) {
    const uv = a.ux * b.ux + a.uy * b.uy + a.uz * b.uz;
    const du = dx * a.ux + dy * a.uy + dz * a.uz;
    const dv = dx * b.ux + dy * b.uy + dz * b.uz;
    const den = 1 - uv * uv;
    const lim = (v) => (v < LOW ? LOW : v > HIGH ? HIGH : v);
    let s = den > 1e-6 ? lim((uv * dv - du) / den) : 0;
    const t = lim(dv + s * uv);
    s = lim(t * uv - du);
    const x = dx + a.ux * s - b.ux * t;
    const y = dy + a.uy * s - b.uy * t;
    const z = dz + a.uz * s - b.uz * t;
    return x * x + y * y + z * z;
  }

  /** 找兩支瓶重疊最深的地方，最多記兩個 */
  function pinPin(a, b) {
    if ((a.sleep && b.sleep) || a.fell || b.fell) return;
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;
    if (dx * dx + dy * dy + dz * dz > REACH * REACH * 4 || gap(a, b, dx, dy, dz) > 0.0147) return;
    let d0 = 0;
    let d1 = 0;
    let i0 = 0;
    let j0 = 0;
    let i1 = 0;
    let j1 = 0;
    for (let i = 0; i < SHAPE.length; i++) {
      const r = SHAPE[i][1];
      for (let j = 0; j < SHAPE.length; j++) {
        const ex = a.sx[i] - b.sx[j];
        const ey = a.sy[i] - b.sy[j];
        const ez = a.sz[i] - b.sz[j];
        const t = r + SHAPE[j][1];
        const d2 = ex * ex + ey * ey + ez * ez;
        if (d2 >= t * t || d2 < 1e-9) continue;
        const d = t - Math.sqrt(d2);
        if (d > d0) {
          d1 = d0;
          i1 = i0;
          j1 = j0;
          d0 = d;
          i0 = i;
          j0 = j;
        } else if (d > d1) {
          d1 = d;
          i1 = i;
          j1 = j;
        }
      }
    }
    if (!d0) return;
    wake(a);
    wake(b);
    const v = meet(a, b, i0, j0, 0.62);
    if (v > 0.5) events.push({ type: 'pin', v });
    if (d1 > 0.0005) meet(a, b, i1, j1, 0.4);
  }

  function meet(a, b, i, j, bounce) {
    const r = SHAPE[i][1];
    let x = a.sx[i] - b.sx[j];
    let y = a.sy[i] - b.sy[j];
    let z = a.sz[i] - b.sz[j];
    const d = Math.sqrt(x * x + y * y + z * z);
    x /= d;
    y /= d;
    z /= d;
    return touch(a, b, a.sx[i] - x * r, a.sy[i] - y * r, a.sz[i] - z * r, x, y, z, r + SHAPE[j][1] - d, bounce, 0.12);
  }

  function ballPin(p) {
    const dx = ball.x - p.x;
    const dz = ball.z - p.z;
    if (dx * dx + dz * dz > 0.14 || ball.gutter || p.fell) return;
    let best = 0;
    let at = 0;
    for (let i = 0; i < SHAPE.length; i++) {
      const ex = ball.x - p.sx[i];
      const ey = ball.y - p.sy[i];
      const ez = ball.z - p.sz[i];
      const d = SHAPE[i][1] + BALL_R - Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (d > best) {
        best = d;
        at = i;
      }
    }
    if (!best) return;
    wake(p);
    if (hitAt < 0) hitAt = clock;
    const d = SHAPE[at][1] + BALL_R - best;
    const x = (ball.x - p.sx[at]) / d;
    const y = (ball.y - p.sy[at]) / d;
    const z = (ball.z - p.sz[at]) / d;
    const v = touch(ball, p, ball.x - x * BALL_R, ball.y - y * BALL_R, ball.z - z * BALL_R, x, y, z, best, 0.66, 0.16);
    if (v > 0.4) events.push({ type: 'ball', v });
  }

  // ==================== 一小步 ====================
  function moveBall(dt) {
    if (ball.gutter) {
      // 洗溝：沿著溝一路滾到底
      ball.x += (Math.sign(ball.gutter) * (LANE.half + LANE.gutter / 2) - ball.x) * Math.min(1, dt * 14);
      ball.y += (BALL_R - 0.085 - ball.y) * Math.min(1, dt * 16);
      ball.vx = 0;
      ball.vz = Math.max(3, ball.vz - dt * 0.4);
      ball.wx = ball.vz / BALL_R;
      ball.wz = 0;
      if (ball.z > LANE.pit && !ball.gone) {
        ball.gone = true;
        events.push({ type: 'pit', v: ball.vz * 0.6 });
      }
    } else if (ball.z < LANE.deck) {
      glide(ball, dt);
      ball.vy = ball.y > BALL_R + 0.0005 ? ball.vy - G * dt : 0;
      ball.y = Math.max(BALL_R, ball.y + ball.vy * dt);
      if (Math.abs(ball.x) > LANE.half && ball.z > 0) {
        ball.gutter = Math.sign(ball.x);
        events.push({ type: 'gutter', v: 1 });
      }
    } else {
      ball.vy -= G * dt;
      ball.y = Math.max(BALL_R - 0.24, ball.y + ball.vy * dt);
      if (ball.z > LANE.pit - BALL_R) {
        if (!ball.gone) events.push({ type: 'pit', v: ball.vz });
        ball.gone = true;
        ball.vz *= -0.08;
        ball.z = LANE.pit - BALL_R;
        ball.vx *= 0.5;
      }
    }
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    spin(ball, dt);
  }

  function step(dt) {
    used = 0;
    if (ball.live) moveBall(dt);
    const near = ball.live && ball.z > LANE.head - 0.4;
    if (!near && pins.every((p) => !p.on || p.sleep)) return; // 球還沒到，瓶子都站著不動
    for (const p of pins) if (p.on && !p.sleep) p.vy -= G * dt;
    for (let i = 0; i < pins.length; i++) {
      const p = pins[i];
      if (!p.on) continue;
      if (near) ballPin(p);
      for (let k = i + 1; k < pins.length; k++) if (pins[k].on) pinPin(p, pins[k]);
    }
    for (const p of pins) if (p.on && !p.sleep) pinGround(p);
    const y = ball.vy;
    solve();
    if (!ball.gutter && ball.z < LANE.deck) ball.vy = Math.min(0.25, Math.max(ball.vy, y)); // 球很重，不會被撞飛起來
    for (const p of pins) {
      if (!p.on || p.sleep) continue;
      // 掉進後面的洞就看不到了，讓它很快停下來
      if (p.z > LANE.deck + 0.12 && p.y < -0.04) p.fell += dt;
      const drag = Math.exp(-dt * (p.fell ? 7 : 0.35));
      p.wx *= drag;
      p.wy *= drag;
      p.wz *= drag;
      if (p.fell) {
        p.vx *= drag;
        p.vz *= drag;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      spin(p, dt);
      pose(p);
      // 站穩了就停下來，不再計算
      const slow = p.vx * p.vx + p.vy * p.vy + p.vz * p.vz < 0.0012 && p.wx * p.wx + p.wy * p.wy + p.wz * p.wz < 0.048;
      p.calm = slow ? p.calm + dt : 0;
      if (p.calm > 0.16 || p.fell > 0.5) {
        p.sleep = true;
        p.vx = p.vy = p.vz = p.wx = p.wy = p.wz = 0;
      }
    }
  }

  /** 前進 dt 秒；回傳這段時間發生的撞擊 */
  function advance(dt) {
    left += dt;
    while (left > STEP * 0.5) {
      left -= STEP;
      clock += STEP;
      step(STEP);
    }
    return events.splice(0);
  }

  const standing = (p) => p.on && p.uy > 0.9 && p.y > COM - 0.02 && Math.abs(p.x) < LANE.half + 0.02 && p.z < LANE.deck;
  /** 球走了、球瓶也都不太動了 */
  function settled() {
    if (!ball.live) return true;
    if (!ball.gone && ball.z < LANE.deck) return clock > 9;
    if (hitAt < 0) return ball.gone;
    const since = clock - hitAt;
    if (since > 5) return true;
    if (since < 1.1) return false;
    return pins.every((p) => !p.on || p.sleep || (p.uy < 0.75 && Math.hypot(p.vx, p.vz) < 0.5) || p.z > LANE.deck);
  }

  /** 把倒掉的收走，站著的扶正；回傳這一球打倒幾支 */
  function sweep() {
    let down = 0;
    for (const p of pins) {
      if (!p.on) continue;
      if (standing(p)) spot(p, p.x, p.z);
      else {
        p.on = false;
        down++;
      }
    }
    return down;
  }

  rack();
  return { pins, ball, events, rack, resetBall, roll, advance, settled, standing, sweep, time: () => clock, hitTime: () => hitAt };
}
