import { clamp, wrapAngle } from '../config.js';
import { SHOULDER } from '../tracks/spline.js';
import { velocity, setVelocity } from './car.js';

/** 護欄與車體碰撞。車子的位置一律先換算成賽道座標，所以不可能掉出賽道。 */
const V = {};
const W = {};
const LOC = {};

/** 更新車子在賽道上的位置，碰到護欄就彈回並損失速度；回傳撞擊力道（公尺／秒） */
export function keepOnTrack(c, track) {
  const p = track.locate(c.x, c.z, c.s, LOC);
  // 差太遠代表提示點過時（例如剛被放回賽道），重找一次
  if (Math.abs(p.d) > 40) track.locate(c.x, c.z, null, p);
  c.s = p.s;
  c.d = p.d;
  c.y = p.y;
  c.grade = p.grade;
  c.bank = p.bank;
  c.roadHalf = p.half;
  c.roadK = p.k;
  c.roadHeading = Math.atan2(p.tx, -p.tz);

  const rel = wrapAngle(c.heading - c.roadHeading);
  const reach = Math.abs(Math.cos(rel)) * c.spec.car.wid * 0.5 + Math.abs(Math.sin(rel)) * c.spec.car.len * 0.46;
  const limit = p.half + SHOULDER - reach;
  const over = Math.abs(p.d) - limit;
  let hit = 0;
  if (over > 0) {
    const side = Math.sign(p.d);
    const nx = -p.tz * side; // 指向護欄外側
    const nz = p.tx * side;
    c.x -= nx * over;
    c.z -= nz * over;
    c.d -= side * over;
    velocity(c, V);
    const out = V.x * nx + V.z * nz;
    if (out > 0) {
      hit = out;
      const along = V.x * p.tx + V.z * p.tz;
      const loss = Math.min(Math.abs(along), out * 0.42 + 0.05);
      const back = out * 0.24;
      const a = along - Math.sign(along) * loss;
      setVelocity(c, p.tx * a - nx * back, p.tz * a - nz * back);
      // 車頭順著護欄轉正，不會一直頂在牆上
      const face = Math.abs(rel) > Math.PI / 2 ? wrapAngle(rel - Math.PI) : rel;
      if (Math.sign(face) === side) c.heading = wrapAngle(c.heading - face * clamp(0.1 + out * 0.03, 0, 0.5));
      c.yaw *= 0.55;
    }
  }
  // 點對點賽道的兩端
  if (!track.closed) {
    const end = c.s >= track.length - 6 ? 1 : c.s <= 3 ? -1 : 0;
    if (end) {
      velocity(c, V);
      const along = (V.x * p.tx + V.z * p.tz) * end;
      if (along > 0) setVelocity(c, V.x - p.tx * along * end * 1.1, V.z - p.tz * along * end * 1.1);
    }
  }
  return hit;
}

const DISCS = [-0.34, 0, 0.34];

/** 兩台車的推擠；每台車用前中後三個圓代表。回傳撞擊力道 */
export function collide(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const reach = (a.spec.car.len + b.spec.car.len) * 0.55;
  if (dx * dx + dz * dz > reach * reach) return 0;
  let best = 0;
  let nx = 0;
  let nz = 0;
  let la = 0;
  let lb = 0;
  const as = Math.sin(a.heading);
  const ac = -Math.cos(a.heading);
  const bs = Math.sin(b.heading);
  const bc = -Math.cos(b.heading);
  const ra = a.spec.car.wid * 0.52;
  const rb = b.spec.car.wid * 0.52;
  for (const i of DISCS) {
    const oa = i * a.spec.car.len;
    for (const j of DISCS) {
      const ob = j * b.spec.car.len;
      const ex = b.x + bs * ob - a.x - as * oa;
      const ez = b.z + bc * ob - a.z - ac * oa;
      const dist = Math.hypot(ex, ez);
      const pen = ra + rb - dist;
      if (pen > best) {
        best = pen;
        // 完全重疊時往側邊推開，方向才不會是零
        nx = dist > 0.01 ? ex / dist : -ac;
        nz = dist > 0.01 ? ez / dist : as;
        la = oa;
        lb = ob;
      }
    }
  }
  if (best <= 0) return 0;
  const ma = 1 / a.spec.mass;
  const mb = 1 / b.spec.mass;
  const tot = ma + mb;
  const push = best * 0.6;
  a.x -= (nx * push * ma) / tot;
  a.z -= (nz * push * ma) / tot;
  b.x += (nx * push * mb) / tot;
  b.z += (nz * push * mb) / tot;
  velocity(a, V);
  velocity(b, W);
  const rel = (W.x - V.x) * nx + (W.z - V.z) * nz;
  if (rel >= 0) return 0;
  const jn = (-(1 + 0.3) * rel) / tot;
  setVelocity(a, V.x - nx * jn * ma, V.z - nz * jn * ma);
  setVelocity(b, W.x + nx * jn * mb, W.z + nz * jn * mb);
  // 撞在車頭或車尾會讓車子轉一點
  const twist = (c, along, px, pz, sign, m) => {
    const sideways = px * Math.cos(c.heading) + pz * Math.sin(c.heading);
    c.yaw += clamp((sign * sideways * along * jn * m) / 2.6, -0.5, 0.5);
  };
  twist(a, la, nx, nz, -1, ma);
  twist(b, lb, nx, nz, 1, mb);
  // 摩擦損耗
  const lose = clamp(-rel * 0.004, 0, 0.05);
  a.u *= 1 - lose;
  b.u *= 1 - lose;
  return -rel;
}
