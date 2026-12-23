import { clamp } from '../../taipei-commute/map/geom.js';
import { wound } from './damage.js';

/** 車輛被撞開之後的運動：滑行、打轉、側翻，撞上牆會彈開。純邏輯，不碰畫面 */
const MASS = { scooter: 0.25, car: 1.3, taxi: 1.35, van: 1.8, bus: 9, police: 1.5 };
const HIGH = { scooter: 1.05, van: 2.15, truck: 2.7 };
const mass = (v) => MASS[v.kind] || 1.3;

export const velocity = (v) => (v.slide ? [v.slide.vx, v.slide.vy] : [(v.v || 0) * v.hx - (v.w || 0) * v.hy, (v.v || 0) * v.hy + (v.w || 0) * v.hx]);

/** 兩車相撞：n 由 b 指向 a。回傳接近速度與雙方的速度變化（動量守恆，略帶彈性） */
export function exchange(a, b, n) {
  const [ax, ay] = velocity(a);
  const [bx, by] = velocity(b);
  const rel = -((ax - bx) * n.nx + (ay - by) * n.ny);
  const j = (1.25 * Math.max(0, rel)) / (1 / mass(a) + 1 / mass(b));
  return { rel, a: [(n.nx * j) / mass(a), (n.ny * j) / mass(a)], b: [(-n.nx * j) / mass(b), (-n.ny * j) / mass(b)] };
}

/** 給車一個速度變化；撞在車頭車尾會打轉，側面重擊會翻車 */
export function push(v, [dx, dy], at, tip = true) {
  const s = (v.slide ||= { vx: (v.v || 0) * v.hx, vy: (v.v || 0) * v.hy, w: 0, to: 0 });
  s.vx += dx;
  s.vy += dy;
  const torque = (at.x - v.x) * dy - (at.y - v.y) * dx;
  s.w = clamp(s.w + (torque * 8) / (v.len ** 2 + v.wid ** 2), -6, 6);
  if (!tip) return;
  const side = dx * v.hy - dy * v.hx; // 往右為正
  const force = Math.abs(side);
  const to = v.kind === 'scooter' ? 1.36 : force > 9.5 ? Math.PI : force > 6.5 ? Math.PI / 2 : 0;
  if (to > Math.abs(s.to)) s.to = to * (side < 0 ? -1 : 1);
}

/** 翻倒時車身要抬高多少，最低點才會剛好貼地 */
export function lift(v) {
  const a = v.tip || 0;
  return (v.kind === 'scooter' ? 0.24 : v.wid / 2 - 0.05) * Math.abs(Math.sin(a)) + Math.max(0, -(HIGH[v.kind] || 1.42) * Math.cos(a));
}

/** 滑行一格；停下來時回傳 true。onWall 在撞牆時呼叫 */
export function glide(v, dt, world, onWall) {
  const s = v.slide;
  let sp = Math.hypot(s.vx, s.vy);
  const straight = sp > 0.1 ? Math.abs(s.vx * v.hx + s.vy * v.hy) / sp : 1;
  const mu = (v.tip ? 4.6 : 2.6 + 4.6 * (1 - straight)) * (1 - 0.3 * world.rain);
  const k = sp > 0 ? Math.max(0, sp - mu * dt) / sp : 0;
  s.vx *= k;
  s.vy *= k;
  sp *= k;
  s.w *= Math.max(0, 1 - dt * (sp < 0.5 ? 7 : 1.5));
  const from = [v.x, v.y];
  v.x += s.vx * dt;
  v.y += s.vy * dt;
  v.h += s.w * dt;
  v.hx = Math.cos(v.h);
  v.hy = Math.sin(v.h);
  const tip = v.tip || 0;
  if (tip !== s.to) v.tip = tip + clamp(s.to - tip, -dt * 4.6, dt * 4.6);

  if ((v.z || 0) < 3) {
    const r = v.wid / 2;
    const end = v.len / 2 - r;
    for (const f of [end, -end]) {
      const px = v.x + v.hx * f;
      const py = v.y + v.hy * f;
      const o = world.blocks.resolve(px, py, r);
      if (!o) continue;
      v.x += o.x - px;
      v.y += o.y - py;
      const into = -(s.vx * o.nx + s.vy * o.ny);
      if (into <= 0) continue;
      s.vx += o.nx * into * 1.3;
      s.vy += o.ny * into * 1.3;
      s.w *= -0.4;
      if (into > 2.5) {
        const at = { x: o.x - o.nx * r, y: o.y - o.ny * r, nx: o.nx, ny: o.ny };
        wound(v, at.x, at.y, o.nx, o.ny, into);
        onWall?.(v, into, at);
      }
    }
  }
  const g = world.roads.surface(v.x, v.y, v.z || 0);
  if (g.z < (v.z || 0) - 1 || world.roads.rail(g, v.x, v.y, v.wid / 2) || (!g.road && world.blocks.areaAt(v.x, v.y, 'water'))) { // 護欄與水岸
    [v.x, v.y] = from;
    s.vx *= -0.3;
    s.vy *= -0.3;
  } else v.z = g.z;
  v.v = s.vx * v.hx + s.vy * v.hy;
  return sp < 0.15 && Math.abs(s.w) < 0.15 && (v.tip || 0) === s.to;
}
