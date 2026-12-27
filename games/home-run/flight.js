import { SIGNS, standAt, WALL_H, wallAt } from './stadium.js';

/**
 * 打出去的球：空氣阻力加上旋轉的上飄力，會落地彈跳、撞牆、飛進看台或飛出場外。
 * speed 是公尺／秒，lift 是仰角，side 是左右方向（0 是中外野，右邊為正）。
 */
const DT = 1 / 120;
const DRAG = 0.0058;
const SPIN = 0.0027;

function push(b) {
  const v = Math.hypot(b.vx, b.vy, b.vz);
  const flat = Math.hypot(b.vx, b.vz);
  b.vx -= DRAG * v * b.vx * DT;
  b.vz -= DRAG * v * b.vz * DT;
  b.vy += (SPIN * v * flat - DRAG * v * b.vy - 9.8) * DT;
  b.x += b.vx * DT;
  b.y += b.vy * DT;
  b.z += b.vz * DT;
}

const launch = (speed, lift, side, y) => ({ x: 0, y, z: 0.4, vx: speed * Math.cos(lift) * Math.sin(side), vy: speed * Math.sin(lift), vz: speed * Math.cos(lift) * Math.cos(side) });

export function fly(speed, lift, side, y0 = 0.9) {
  // 先算沒有牆和看台時會飛多遠
  const free = launch(speed, lift, side, y0);
  for (let i = 0; i < 1400 && (free.y > 0 || free.vy > 0); i++) push(free);
  const dist = Math.hypot(free.x, free.z);

  const b = launch(speed, lift, side, y0);
  const foul = Math.abs(side) > Math.PI / 4;
  const out = { pts: [[b.x, b.y, b.z]], dist, foul, homer: false, wall: false, sign: null, park: false, peak: 0 };
  let over = false;
  let bounces = 0;
  let last = -99;
  for (let i = 1; i < 1300; i++) {
    push(b);
    const r = Math.hypot(b.x, b.z);
    const a = Math.atan2(b.x, b.z);
    const d = r - wallAt(a);
    out.peak = Math.max(out.peak, b.y);
    if (!over && last < 0 && d >= 0) {
      if (b.y > WALL_H) {
        over = true;
        out.homer = !foul;
      } else {
        out.wall = true;
        const n = (b.vx * b.x + b.vz * b.z) / r;
        b.vx = (b.vx - (1.35 * n * b.x) / r) * 0.7;
        b.vz = (b.vz - (1.35 * n * b.z) / r) * 0.7;
      }
    }
    if (over) {
      const s = SIGNS.find((o) => Math.abs(a - o.a) < o.half && last < o.back && d >= o.back && b.y > o.y0 && b.y < o.y1);
      if (s) {
        if (!foul) out.sign = s;
        out.pts.push([b.x, b.y, b.z]);
        break;
      }
      if (d > 3 && d < 36 && b.y < standAt(d) + 0.7) {
        out.pts.push([b.x, b.y, b.z]);
        break;
      }
      if (d > 36) out.park = !foul;
      if (d > 75) break;
    } else if (b.y < 0.05 && b.vy < 0) {
      b.y = 0.05;
      b.vy *= -0.42;
      b.vx *= 0.62;
      b.vz *= 0.62;
      if (++bounces > 4) break;
    }
    last = d;
    if (i % 2 === 0) out.pts.push([b.x, b.y, b.z]);
  }
  return out;
}
