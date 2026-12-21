import { clamp } from '../../taipei-commute/map/geom.js';
import { feel, say as lineFor } from './talk.js';

/** 徒手打架與丟東西。打到人最多把人打昏，不會出人命 */
export const ITEMS = [
  { id: 'cup', name: '飲料杯', harm: 6 },
  { id: 'slipper', name: '藍白拖', harm: 9 },
  { id: 'bottle', name: '寶特瓶', harm: 9 },
  { id: 'bento', name: '便當盒', harm: 8 },
  { id: 'helmet', name: '安全帽', harm: 34 }
];
const BRAVE = { tough: 0.92, grumpy: 0.75, busy: 0.4, friendly: 0.25, chatty: 0.25, shy: 0.04 };
export const MAX_FOES = 3;

/** 耐打程度與敢不敢還手 */
export const stamina = (q) => 62 + (q.build === 'muscle' ? 40 : q.build === 'heavy' ? 20 : 0) - (q.age === 'old' ? 25 : 0);
export const nerve = (q) => (BRAVE[q.trait] ?? 0.3) + (q.build === 'muscle' ? 0.2 : 0) - (q.age === 'old' ? 0.35 : 0);

export class Brawl {
  constructor(world) {
    this.w = world;
    this.items = [];
    this.cool = 0;
    this.combo = 0;
    this.comboT = 0;
    this.next = 0;
  }

  get item() { return ITEMS[this.next % ITEMS.length]; }
  get foes() { return this.w.people.list.filter((q) => q.act === 'fight').length; }

  ready() {
    const p = this.w.player;
    if (p.car || p.down > 0 || this.cool > 0) return false;
    this.w.endTalk('leave');
    p.guard = 3;
    return true;
  }

  punch() {
    if (!this.ready()) return false;
    const p = this.w.player;
    this.side = !this.side;
    this.cool = 0.36;
    p.fist = { t: 0, side: this.side ? 0 : 1, hit: false };
    this.w.emit('swing');
    return true;
  }

  toss() {
    if (!this.ready()) return false;
    this.cool = 0.6;
    this.w.player.toss = { t: 0, item: this.item, gone: false };
    return true;
  }

  update(dt) {
    const p = this.w.player;
    this.cool = Math.max(0, this.cool - dt);
    this.comboT -= dt;
    if (p.guard > 0) p.guard -= dt;
    if (p.fist) {
      p.fist.t += dt;
      if (!p.fist.hit && p.fist.t > 0.1) {
        p.fist.hit = true;
        this.land();
      }
      if (p.fist.t > 0.32) p.fist = null;
    }
    if (p.toss) {
      p.toss.t += dt;
      if (!p.toss.gone && p.toss.t > 0.16) {
        p.toss.gone = true;
        this.release(p.toss.item);
      }
      if (p.toss.t > 0.45) p.toss = null;
    }
    for (const o of this.items) this.fly(o, dt);
    this.items = this.items.filter((o) => o.rest < 14);
  }

  /** 拳頭打到面前最近的人 */
  land() {
    const { w } = this;
    const p = w.player;
    const [cx, cy] = [Math.cos(p.h), Math.sin(p.h)];
    let best = null;
    for (const q of w.people.list) {
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 1.75 || q.down > 0 || Math.abs(q.z - p.z) > 1 || (dx * cx + dy * cy) / (d || 1) < 0.5) continue;
      if (!best || d < best.d) best = { q, d };
    }
    if (!best) return;
    this.combo = this.comboT > 0 ? this.combo + 1 : 1;
    this.comboT = 1.3;
    const heavy = this.combo % 3 === 0; // 第三拳最重
    this.strike(best.q, heavy ? 32 : 16 + w.rng() * 7, cx, cy, { heavy, offense: 'assault', height: 1.45 });
  }

  /** 玩家打中或砸中一個人 */
  strike(q, harm, nx, ny, { heavy = false, offense, height }) {
    const { w } = this;
    const { people } = w;
    const fresh = q.act !== 'fight' && !(q.hp < stamina(q));
    q.hp = (q.hp ?? stamina(q)) - harm;
    q.grudge++;
    feel(q, { anger: 0.5, fear: 0.3 });
    w.police.offend(offense);
    w.emit('smack', { heavy, at: { x: q.x, y: q.y, z: q.z + height * q.tall } });
    if (q.hp <= 0) {
      q.hp = stamina(q) * 0.6;
      w.stats.ko++;
      people.faint(q, nx, ny);
      this.seen(q);
      return;
    }
    Object.assign(q, { stun: heavy ? 0.6 : 0.36, px: nx, py: ny, fist: null, jump: 0, goal: null, idle: false });
    q.punchT = Math.max(q.punchT || 0, 0.55);
    if (q.act === 'fight' && q.hp > 20) return;
    if (q.hp > 20 && this.foes < MAX_FOES && w.rng() < nerve(q)) this.anger(q);
    else {
      people.act(q, 'flee', 7, w.player);
      people.line(q, lineFor('fightFlee', q, w.rng()));
    }
    if (fresh) this.seen(q);
  }

  anger(q, line = 'fight') {
    const { people, player, rng } = this.w;
    people.act(q, 'fight', 18, player);
    q.punchT = 0.5 + rng() * 0.5;
    people.line(q, lineFor(line, q, rng()));
  }

  /** 旁人看到打架：勸架、錄影、逃開，血氣方剛的會加入 */
  seen(victim) {
    const { w } = this;
    let talkers = 0;
    for (const q of w.people.list) {
      if (q === victim || q.down > 0 || q.act === 'fight' || q.act === 'talk') continue;
      const d = Math.hypot(q.x - victim.x, q.y - victim.y);
      if (d > 16) continue;
      feel(q, { fear: 0.35 * (1 - d / 16), anger: 0.15 });
      const r = w.rng();
      if (d < 9 && this.foes < MAX_FOES && r < nerve(q) * 0.3) {
        this.anger(q, 'join');
        continue;
      }
      const act = r < 0.35 ? 'film' : r < 0.55 ? 'flee' : 'stare';
      w.people.act(q, act, 5, act === 'flee' ? w.player : victim);
      if (talkers++ < 2) w.people.line(q, lineFor('fightSeen', q, w.rng()), 2.6);
    }
  }

  /** 路人的拳頭打到玩家 */
  punched(q) {
    const { w } = this;
    const p = w.player;
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (p.car || p.down > 0 || d > 1.65 || Math.abs(p.z - q.z) > 0.9) return;
    p.guard = 3;
    p.vx += ((p.x - q.x) / (d || 1)) * 3;
    p.vy += ((p.y - q.y) / (d || 1)) * 3;
    w.emit('smack', { heavy: false, me: true });
    w.hurt(6 + w.rng() * 4 + (q.build === 'muscle' ? 4 : 0), '被打');
  }

  // ==================== 丟東西 ====================
  release(item) {
    const { w } = this;
    const p = w.player;
    const a = clamp(p.pitch + 0.1, -1.2, 1.3);
    const [cx, cy] = [Math.cos(p.h), Math.sin(p.h)];
    const v = 15.5;
    this.items.push({
      ...item, x: p.x + cx * 0.45 + cy * 0.2, y: p.y + cy * 0.45 - cx * 0.2, z: p.z + 1.55,
      vx: cx * Math.cos(a) * v + p.vx, vy: cy * Math.cos(a) * v + p.vy, vz: Math.sin(a) * v,
      a: [w.rng() * 6, p.h, 0], w: [w.rng() * 10 - 5, 0, 9 + w.rng() * 6], live: true, rest: 0
    });
    if (this.items.length > 40) this.items.shift();
    this.next = Math.floor(w.rng() * ITEMS.length);
    w.emit('swing');
  }

  fly(o, dt) {
    if (o.rest > 0) {
      o.rest += dt;
      return;
    }
    // 分小段前進，才不會穿過人
    const n = Math.max(1, Math.ceil((Math.hypot(o.vx, o.vy, o.vz) * dt) / 0.25));
    for (let i = 0; i < n && !o.rest; i++) this.move(o, dt / n);
    if (!o.rest) for (let k = 0; k < 3; k++) o.a[k] += o.w[k] * dt;
  }

  move(o, dt) {
    const { w } = this;
    o.vz -= 9.8 * dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.z += o.vz * dt;
    const sp = Math.hypot(o.vx, o.vy) || 1;
    if (o.live && sp > 4) {
      for (const q of w.people.list) {
        if (q.down > 0 || Math.hypot(q.x - o.x, q.y - o.y) > 0.36 || o.z < q.z || o.z > q.z + 1.8 * q.tall) continue;
        this.strike(q, o.harm, o.vx / sp, o.vy / sp, { heavy: o.harm > 20, offense: 'tossPed', height: (o.z - q.z) / q.tall });
        this.bounce(o, 0.15);
        return;
      }
      for (const v of [...w.traffic.list, ...w.police.cars, ...w.sliding, ...w.still]) {
        const dx = o.x - v.x;
        const dy = o.y - v.y;
        const tall = { bus: 2.9, van: 2.1, scooter: 1 }[v.kind] || 1.4;
        if (Math.abs(dx) + Math.abs(dy) > 9 || o.z > (v.z || 0) + tall || o.z < (v.z || 0)) continue;
        if (Math.abs(dx * v.hx + dy * v.hy) > v.len / 2 || Math.abs(dx * v.hy - dy * v.hx) > v.wid / 2) continue;
        this.hitCar(v, o);
        this.bounce(o, 0.25);
        return;
      }
    }
    const wall = o.z < 9 && w.blocks.resolve(o.x, o.y, 0.06);
    if (wall) {
      o.x = wall.x;
      o.y = wall.y;
      const into = o.vx * wall.nx + o.vy * wall.ny;
      if (into < 0) {
        o.vx -= wall.nx * into * 1.35;
        o.vy -= wall.ny * into * 1.35;
        o.live = false;
        w.emit('clunk', { at: { x: o.x, y: o.y, z: o.z }, soft: true });
      }
    }
    const { z } = w.roads.surface(o.x, o.y, o.z);
    if (o.z > z + 0.05) return;
    o.z = z + 0.05;
    o.live = false;
    o.vz = Math.abs(o.vz) > 1.6 ? Math.abs(o.vz) * 0.35 : 0;
    o.vx *= 0.55;
    o.vy *= 0.55;
    if (!o.vz && Math.hypot(o.vx, o.vy) < 0.6) {
      o.rest = 0.01;
      o.a[0] = o.a[2] = 0;
    }
  }

  bounce(o, k) {
    Object.assign(o, { vx: -o.vx * k, vy: -o.vy * k, vz: 1.2, live: false });
  }

  hitCar(v, o) {
    const { w } = this;
    w.emit('clunk', { at: { x: o.x, y: o.y, z: o.z } });
    if (v.static) return;
    w.police.offend('tossCar', v.kind === 'police' ? 3 : 1);
    if (v.kind === 'police') return;
    v.hitT = Math.max(v.hitT || 0, 1.3);
    Object.assign(v, { say: lineFor('tossCar', v, w.rng()), sayT: 2.6 });
  }
}
