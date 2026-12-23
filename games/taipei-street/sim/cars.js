import { clamp, hash } from '../../taipei-commute/map/geom.js';
import { Traffic } from '../../taipei-commute/sim/traffic.js';
import { spec, pickMake, outfit } from './makes.js';
import { dynamics } from './drive.js';

const TRUCKS = ['#2f6b46', '#2f6b46', '#8c9aa3', '#2b4f86'];
const weight = (s) => s.len * [0.2, 0.35, 0.9, 1.4, 1.6, 1.2, 0][s.rank];

/**
 * 駕駛有沒有注意到車道上的人。依號誌過馬路或倒在地上的人一定會讓；
 * 突然走上車道的，要站一會兒才會被看到，半數駕駛分心，靠很近才踩煞車。
 */
export function notices(v, o) {
  if (o.legal || o.down > 0) return true;
  const d = Math.abs(o.x - v.x) + Math.abs(o.y - v.y);
  if (v.v > 2.5 && d < v.len / 2 + 1) return false; // 已經煞不住了
  const near = d < v.len / 2 + 0.4 + v.v * 0.45;
  return near || (o.roadT > 1.6 && v.id % 2 === 0);
}

/** 沿用通勤機車的車流 AI，改成圍繞玩家隨機生成，並補上高架高度 */
export class CityTraffic extends Traffic {
  constructor(world) {
    super(world);
    this.segs = [];
    this.segsAt = null;
  }

  make(kind, edge, s) {
    const v = super.make(kind, edge, s);
    if (kind === 'bus' && hash(v.id * 5 + 2) < 0.34) Object.assign(v, { kind: 'truck', len: 7.6, wid: 2.4, acc: 1.5, color: TRUCKS[v.id % TRUCKS.length] });
    return outfit(v, pickMake(kind, this.rng()), this.rng());
  }

  target() {
    return this.w.trafficMax;
  }

  pickKind(edge) {
    const table = [['scooter', 0.4], ['car', 0.34], ['taxi', 0.15], ['bus', edge.seg.rank >= 3 ? 0.09 : 0], ['van', 0.07]];
    let r = this.rng() * table.reduce((a, t) => a + t[1], 0);
    for (const [k, p] of table) {
      r -= p;
      if (r <= 0) return k;
    }
    return 'car';
  }

  trySpawn(initial = false) {
    const w = this.w;
    const p = w.player;
    if (!this.segsAt || Math.hypot(p.x - this.segsAt[0], p.y - this.segsAt[1]) > 50) {
      this.segsAt = [p.x, p.y];
      this.segs = [...w.graph.grid.query(p.x, p.y, 220)].filter((s) => s.len > 12);
      this.sum = this.segs.reduce((a, s) => a + weight(s), 0);
    }
    let r = this.rng() * this.sum;
    const seg = this.segs.find((s) => (r -= weight(s)) <= 0);
    if (!seg) return;
    const edge = seg.edges[Math.floor(this.rng() * seg.edges.length)];
    const s = this.rng() * edge.len;
    if (!edge.to.main || s > (edge.stop ? edge.stop.s : edge.len - 4) - 5) return;
    const v = this.make(this.pickKind(edge), edge, clamp(s, 2, edge.len - 2));
    const dx = v.x - p.x;
    const dy = v.y - p.y;
    const dist = Math.hypot(dx, dy);
    // 視線前方的車要在遠處才生成，身後可以近一點
    const ahead = dx * Math.cos(p.h) + dy * Math.sin(p.h) > dist * 0.5;
    if (dist > 260 || dist < (initial ? 16 : ahead ? 170 : 70)) return;
    for (const o of [...this.list, ...w.parked]) {
      if (Math.abs(o.x - v.x) + Math.abs(o.y - v.y) < (o.len + v.len) / 2 + 4) return;
    }
    this.list.push(v);
  }

  update(dt) {
    // 警車也要看得到：停下來的警車當成路邊停車，後車會換車道繞過
    this.cops = (this.w.police?.cars || []).map((c) => ({ x: c.x, y: c.y, z: c.z, hx: c.hx, hy: c.hy, len: c.len, wid: c.wid, v: c.v, kind: 'police', static: Math.abs(c.v) < 0.5 }));
    super.update(dt);
  }

  drive(v, dt, things) {
    if (v.sayT > 0) v.sayT -= dt;
    if (v.hitT > 0) { // 剛被撞，停在原地打雙黃燈
      v.hitT -= dt;
      v.v = 0;
      v.brake = true;
      v.blink = v.hitT > 0 ? 2 : 0;
      return;
    }
    if (v.event && v.event.phase !== 'out' && v.stuck > 4 && v.by?.static) { // 停靠的位置被停著的車占住：這次不停，改繞過去
      v.busDone = v.event.stop || v.busDone;
      this.endEvent(v);
    }
    const high = v.z > 1 || this.w.player.z > 1;
    // 只留前方走廊內的東西，範圍比跟車判斷略寬，結果不變但省下大半計算
    const near = [];
    let hold = false;
    // 路口裡互相卡住太久：兩台對卡時先來的先擠過去，多台繞成一圈時等更久再擠
    const { by } = v;
    if (v.squeeze > 0) v.squeeze -= dt;
    else if (by?.edge && ((v.stuck > 10 && by.by === v && v.id < by.id) || (v.stuck > 20 && v.conn && by.conn))) Object.assign(v, { squeeze: 4, rival: by });
    for (const o of this.cops.length ? [...things, ...this.cops] : things) {
      const dx = o.x - v.x;
      const dy = o.y - v.y;
      const f = dx * v.hx + dy * v.hy;
      if (f < -2 || f > 46 || Math.abs(dx * v.hy - dy * v.hx) > 14) continue;
      if (high && Math.abs((o.z || 0) - (v.z || 0)) >= 3) continue;
      if (o.isPed && !notices(v, o)) continue;
      if (v.squeeze > 0 && o === v.rival) continue;
      if (o.edge && !o.static && o !== v) {
        const dot = o.hx * v.hx + o.hy * v.hy;
        const l = dx * v.hy - dy * v.hx;
        if (dot < -0.8 && l < -0.6 && !v.conn && !o.conn) continue; // 各走各的車道，左側的對向車不算擋路
        // 匯入時和前車疊在一起：後面這台先等前車離開
        if (dot > 0.7 && f > 0.2 && f < (o.len + v.len) / 2 - 0.3 && Math.abs(l) < (o.wid + v.wid) / 2 - 0.2) hold = true;
      }
      near.push(o);
    }
    super.drive(v, dt, near);
    if (hold) {
      v.v *= Math.max(0, 1 - dt * 6);
      v.brake = true;
    }
  }

  pose(v) {
    super.pose(v);
    v.z = v.conn ? v.z || 0 : this.w.roads.edgeHeight(v.edge, v.s);
  }
}

/** 可自由駕駛的車輛，玩家與警車共用 */
export function makeRide(kind, x, y, z, h, color, make = null) {
  const k = spec({ kind, make });
  return {
    make, w: 0, skid: 0, rpm: 0, gear: 1, shift: 0, flat: false,
    kind, x, y, z, h, hx: Math.cos(h), hy: Math.sin(h), len: k.len, wid: k.wid, color,
    v: 0, vz: 0, steer: 0, yaw: 0, slip: 0, lean: 0, pitch: 0, dive: 0, hp: 100, gas: 0, brake: false, blink: 0,
    safe: [x, y], ground: null
  };
}

/** 前進一格，回傳撞擊力道 (m/s)。四輪車的動態在 drive.js，這裡是機車 */
export function stepRide(c, input, dt, world) {
  if (c.kind !== 'scooter') {
    dynamics(c, input, dt, 1 - 0.25 * world.rain);
    c.brake = (input.brake || 0) > 0 || Boolean(input.hand);
    c.gas = input.gas || 0;
    return settle(c, dt, world);
  }
  const k = spec(c);
  const top = k.vmax * (c.hp <= 0 ? 0.25 : 1);
  const wet = 1 - 0.25 * world.rain;
  const { gas = 0, brake = 0, steer = 0, hand = false } = input;
  const dir = c.v >= 0 ? 1 : -1;
  const v0 = c.v;
  if (gas > 0) c.v += (c.v < -0.2 ? k.brake * wet : k.acc * (1 - Math.max(0, c.v / top) ** 1.6)) * gas * dt;
  if (brake > 0) {
    if (c.v > 0.3) c.v = Math.max(0, c.v - k.brake * wet * brake * dt);
    else c.v = Math.max(-5, c.v - 2.6 * brake * dt);
  }
  if (hand) c.v -= dir * Math.min(Math.abs(c.v), 6 * wet * dt);
  if (!gas && !brake) c.v -= dir * Math.min(Math.abs(c.v), (0.5 + 0.018 * c.v * c.v) * dt);

  // 煞車時車頭下沉、加速時上仰
  const acc = dt > 0 ? (c.v - v0) / dt : 0;
  c.dive = (c.dive || 0) + (clamp(-acc * 0.0028, -0.03, 0.045) - (c.dive || 0)) * Math.min(1, dt * 5);
  // 速度越快可轉的角度越小；超過抓地力就轉不過去
  const lim = k.steer / (1 + (Math.abs(c.v) / 11) ** 1.5);
  c.steer += clamp(steer * lim - c.steer, -dt * 2.2, dt * 2.2);
  let yaw = (c.v / k.base) * Math.tan(c.steer);
  const grip = k.grip * wet * (hand ? 0.8 : 1);
  if (Math.abs(yaw * c.v) > grip) yaw = Math.sign(yaw) * (grip / Math.abs(c.v));
  if (hand && Math.abs(c.v) > 6) yaw *= 1.35;
  c.yaw += (yaw - c.yaw) * Math.min(1, dt * 9);
  c.h += c.yaw * dt;
  c.slip += ((hand ? clamp(c.yaw * 0.35, -0.5, 0.5) : 0) - c.slip) * Math.min(1, dt * 4);
  c.lean += (clamp((c.yaw * c.v) / 9.8, -0.6, 0.6) - c.lean) * Math.min(1, dt * 7);
  c.brake = brake > 0 || hand;
  c.gas = gas;
  c.x += Math.cos(c.h - c.slip) * c.v * dt;
  c.y += Math.sin(c.h - c.slip) * c.v * dt;
  return settle(c, dt, world);
}

/** 建物碰撞、護欄、水域與地形高度 */
function settle(c, dt, world) {
  let force = 0;
  const r = c.wid / 2;
  c.hitAt = null;
  const hx = (c.hx = Math.cos(c.h));
  const hy = (c.hy = Math.sin(c.h));
  const bump = (nx, ny, x, y) => {
    const into = -(c.v * (hx * nx + hy * ny) + (c.w || 0) * (hx * ny - hy * nx));
    if (into <= 0) return;
    if (into > force) c.hitAt = { x: x - nx * r, y: y - ny * r, nx, ny };
    force = Math.max(force, into);
    if (c.kind === 'scooter') c.v *= Math.max(-0.2, 1 - (into / Math.max(0.1, Math.abs(c.v))) * 1.25);
    else { // 只抵銷撞向牆面的分量，沿著牆擦過去時保留大半速度
      const j = into * 1.2;
      c.v += j * (hx * nx + hy * ny);
      c.w += j * (hx * ny - hy * nx);
      c.v *= 1 - Math.min(0.3, into * 0.02);
      c.yaw *= 0.6;
    }
  };
  if (c.z < 3) {
    const end = c.len / 2 - r;
    for (const f of c.len > 3 ? [end, 0, -end] : [end, -end]) {
      const px = c.x + hx * f;
      const py = c.y + hy * f;
      const o = world.blocks.resolve(px, py, r);
      if (!o) continue;
      c.x += o.x - px;
      c.y += o.y - py;
      bump(o.nx, o.ny, o.x, o.y);
    }
  }
  let g = world.roads.surface(c.x, c.y, c.z);
  const rail = world.roads.rail(g, c.x, c.y, r + 0.2);
  if (rail) {
    c.x += rail.nx * rail.pen;
    c.y += rail.ny * rail.pen;
    bump(rail.nx, rail.ny, c.x, c.y);
    g = world.roads.surface(c.x, c.y, c.z);
  }
  if (!g.road && world.blocks.areaAt(c.x, c.y, 'water')) {
    [c.x, c.y] = c.safe;
    force = Math.max(force, Math.abs(c.v));
    c.v *= -0.3;
    c.w = 0;
    g = world.roads.surface(c.x, c.y, c.z);
  } else if (Math.hypot(c.x - c.safe[0], c.y - c.safe[1]) > 1) c.safe = [c.x, c.y];
  c.ground = g;
  if (g.z >= c.z - 0.35) {
    c.z = g.z;
    c.vz = 0;
  } else {
    c.vz -= 9.8 * dt;
    c.z += c.vz * dt;
    if (c.z <= g.z) {
      if (c.vz < -5) force = Math.max(force, -c.vz);
      c.z = g.z;
      c.vz = 0;
    }
  }
  const ahead = g.road ? world.roads.surface(c.x + hx * 1.5, c.y + hy * 1.5, c.z + 0.2).z - c.z : 0;
  c.pitch += (clamp(Math.atan2(ahead, 1.5), -0.2, 0.2) - c.pitch) * Math.min(1, dt * 6);
  return force;
}
