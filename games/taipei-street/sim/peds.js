import { clamp, wrap, hash, nearestOn } from '../../taipei-commute/map/geom.js';
import { beside } from '../city/roads.js';
import { nerve, MAX_FOES } from './fight.js';
import { pickTrait, feel, calm, say as lineFor, emotion, pickLine } from './talk.js';

/**
 * 路人：沿人行道散步，走到街角再挑下一段，過馬路會等綠燈。
 * 看到快車靠近會跳開，被撞到會跌坐在地，過幾秒自己爬起來。
 */
const SHIRTS = ['#f2f2ee', '#22262e', '#3f6ea8', '#b23a3a', '#e0b23c', '#4f8f6a', '#8b6fa8', '#d98b9b', '#7b8794', '#c96f34', '#2c3f63', '#e9dcc3'];
const PANTS = ['#23262d', '#3a4a66', '#6b6f78', '#8a7a62', '#1d2b45', '#4a3c34'];
const SKIN = ['#f3d2b3', '#eec5a0', '#e6b88f', '#d9a57c', '#c99067', '#ad7650', '#8d5a3a'];
const HAIR = ['#17130f', '#241a14', '#3a2619', '#4b2d1c', '#6b4a2e'];
const GREY = ['#8d8d8d', '#b5b2ad', '#d8d6d2'];
const SHOUT = ['看路啦！', '欸欸欸！', '夭壽喔～', '小心啊！', '有監視器喔！', '開慢一點啦'];
const OUCH = ['唉唷！', '我要報警！', '痛痛痛…'];
const TRIP = ['喂！你撞到我了！', '唉唷喂呀！', '會不會開車啊！'];
const GRAVE = ['我的腿…', '救…救命…', '我動不了…'];

/** 依撞擊速度 (m/s) 決定傷勢：踉蹌、撞倒、重傷、死亡 */
export function severity(speed, frail, r) {
  const v = speed + (frail ? 1.5 : 0);
  if (r < clamp((v - 10.5) / 7.5, 0, 1)) return 'dead';
  if (v > 9.5) return 'grave';
  return v < 4.5 ? 'trip' : 'down';
}
/** 依權重挑選 */
const weigh = (r, table) => {
  let x = r * table.reduce((a, t) => a + t[1], 0);
  for (const [k, w] of table) if ((x -= w) <= 0) return k;
  return table[0][0];
};

const RUSH = { busy: 0.12, tough: 0.1, grumpy: 0.07 };
const laneOf = (seg, r) => (seg.walk > 1 ? seg.hw + 2.1 + r * (seg.walk - 2.5) : seg.hw - 0.3);

/** 牆面多近算擋路 */
const BODY = 0.25;

export class Peds {
  constructor(world) {
    this.w = world;
    this.list = [];
    this.id = 1;
    this.timer = 0;
  }

  fill() {
    for (let i = 0; i < 500 && this.list.length < this.w.pedMax; i++) this.spawn(true);
  }

  near() {
    const p = this.w.player;
    if (!this.at || Math.hypot(p.x - this.at[0], p.y - this.at[1]) > 40) {
      this.at = [p.x, p.y];
      // 長路段按長度加權
      this.segs = [...this.w.graph.grid.query(p.x, p.y, 100)]
        .filter((s) => s.walk > 0 && !s.tunnel && s.length > 14)
        .flatMap((s) => Array(Math.min(8, Math.ceil(s.length / 25))).fill(s));
    }
    return this.segs;
  }

  clear(x, y) {
    return !this.w.blocks.resolve(x, y, BODY);
  }

  /** 人行道被建物占住時改走靠馬路的一側；整段都不通回傳 null */
  lane(seg, s, side, lat) {
    for (const l of [lat, ...(seg.walk > 1 ? [seg.hw + 2.1, seg.hw + 1.4, seg.hw + 0.7] : [seg.hw - 0.9, seg.hw - 1.5])]) {
      if (l > lat) continue;
      const n = beside(seg, s, side * l);
      if (this.clear(n.x, n.y)) return l;
    }
    return null;
  }

  spawn(initial) {
    const w = this.w;
    const p = w.player;
    const segs = this.near();
    const seg = segs[Math.floor(w.rng() * segs.length)];
    if (!seg) return;
    const side = w.rng() < 0.5 ? 1 : -1;
    const s = 4 + w.rng() * (seg.length - 8);
    const lat = this.lane(seg, s, side, laneOf(seg, w.rng()));
    if (lat == null) return;
    const q = beside(seg, s, side * lat);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy);
    const ahead = dx * Math.cos(p.h) + dy * Math.sin(p.h) > d * 0.55;
    if (d > 125 || d < (initial ? 5 : ahead ? 75 : 25)) return;
    if (w.roads.onRoad(q.x, q.y, seg) || w.blocks.areaAt(q.x, q.y, 'water')) return;
    this.list.push(this.person(q.x, q.y, { seg, side, lat, s }));
  }

  /** 產生一個人；at 是所在的人行道位置 */
  person(x, y, { seg, side, lat, s }) {
    const w = this.w;
    const id = this.id++;
    const r = (n) => hash(id * 31 + n);
    const of = (a, n) => a[Math.floor(r(n) * a.length)];
    const sex = r(14) < 0.5 ? 'm' : 'f';
    const age = weigh(r(15), [['young', 0.22], ['adult', 0.56], ['old', 0.22]]);
    const warm = !w.rain;
    const build = weigh(r(16), sex === 'm' ? [['slim', 0.22], ['avg', 0.42], ['heavy', age === 'young' ? 0.1 : 0.26], ['muscle', 0.12]] : [['slim', 0.36], ['avg', 0.46], ['heavy', 0.16]]);
    const top = weigh(r(17), sex === 'm'
      ? [['tee', 0.42], ['shirt', 0.2], ['long', warm ? 0.12 : 0.4], ['tank', warm ? 0.12 : 0.02], ['bare', warm && age !== 'young' ? 0.07 : 0]]
      : [['tee', 0.4], ['shirt', 0.22], ['long', warm ? 0.2 : 0.45], ['tank', warm ? 0.12 : 0.02]]);
    const skinny = top === 'tank' || top === 'bare';
    return {
      id, isPed: true, x, y, z: seg.walk > 1 ? 0.13 : 0, h: r(13) * 6, hx: 1, hy: 0, len: 0.5, wid: 0.5, v: 0,
      seg, side, lat, s, dir: w.rng() < 0.5 ? 1 : -1, speed: (age === 'old' ? 0.8 : 1) + r(1) * 0.55, idle: r(12) < 0.14,
      goal: null, down: 0, jump: 0, px: 0, py: 0, face: null, phase: r(2) * 6, say: '', sayT: 0, onRoad: false,
      shirt: of(SHIRTS, 3), pants: of(PANTS, 4), skin: of(SKIN, 5), hair: age === 'old' && r(19) < 0.7 ? of(GREY, 6) : of(HAIR, 6), brolly: of(SHIRTS, 11),
      tall: (sex === 'm' ? 0.98 : 0.92) + r(7) * 0.1 - (age === 'old' ? 0.03 : 0), bag: r(8) < 0.35, umbrella: r(10) < 0.75,
      // 外型：體型、上衣、下身與配件
      sex, age, build, top,
      bottom: weigh(r(18), [['pants', 0.56], ['shorts', warm ? 0.3 : 0.08], ['skirt', sex === 'f' ? 0.18 : 0]]),
      hairdo: sex === 'm' ? weigh(r(9), [['short', 0.78], ['bald', age === 'old' ? 0.3 : 0.05], ['long', 0.06]]) : weigh(r(9), [['long', 0.6], ['short', 0.22], ['bun', 0.18]]),
      beard: sex === 'm' && age !== 'young' && r(20) < (skinny ? 0.5 : 0.25),
      chain: r(21) < (skinny ? 0.55 : 0.08), tattoo: sex === 'm' && r(22) < (skinny ? 0.5 : 0.06), glasses: r(23) < 0.22, cap: r(24) < 0.14,
      // 個性與情緒
      trait: pickTrait(r(25)), mood: { anger: 0, fear: 0, joy: r(26) * 0.3 }, grudge: 0,
      act: null, actT: 0, target: null, limp: 0, shout: 0, watch: 0, greeted: -99, stun: 0, roadT: 0, legal: false
    };
  }

  /** 離開車子的人：摔下來的騎士或下車的駕駛，之後會走回最近的人行道 */
  thrown(v, helmet = true) {
    let best = null;
    for (const seg of new Set(this.near())) {
      const n = nearestOn(seg.pts, seg.cum, v.x, v.y);
      if (!best || n.d < best.d) best = { d: n.d, seg, s: clamp(n.s, 3, seg.length - 3) };
    }
    if (!best) return null;
    const side = this.w.rng() < 0.5 ? 1 : -1;
    const q = this.person(v.x, v.y, { seg: best.seg, side, lat: laneOf(best.seg, 0.5), s: best.s });
    Object.assign(q, { z: v.z || 0, h: v.h, age: 'adult', top: 'long', bottom: 'pants', ...(helmet ? { hairdo: 'bald', helmet: true, cap: false } : {}), bag: false, glasses: false, umbrella: false, brolly: v.helmet || '#f2f2ee', idle: false });
    if (v.driver) for (const k of ['sex', 'skin', 'shirt', 'pants']) q[k] = v.driver[k];
    this.list.push(q);
    return q;
  }

  /** 車被撞壞，駕駛下車理論 */
  stepOut(v) {
    const w = this.w;
    const q = this.thrown(v, false);
    if (!q) return;
    for (const l of [-1, 1]) {
      const k = l * (v.wid / 2 + 0.7);
      Object.assign(q, { x: v.x + v.hy * k, y: v.y - v.hx * k });
      if (!w.blocks.resolve(q.x, q.y, 0.3)) break;
    }
    q.grudge = 1;
    feel(q, { anger: 0.7, fear: v.tip ? 0.5 : 0.1 });
    if (v.tip || v.hp < 40) q.limp = 30;
    if (q.trait === 'shy' || Math.hypot(q.x - w.player.x, q.y - w.player.y) > 45) this.act(q, 'stare', 6, v);
    else this.act(q, 'angry', 12, w.player);
    q.shout = 2.4;
    this.line(q, lineFor('driverOut', q, w.rng()), 2.8);
  }

  update(dt) {
    const w = this.w;
    const p = w.player;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.15;
      for (let i = 0; i < 5 && this.list.length < w.pedMax; i++) this.spawn(false);
    }
    for (const q of this.list) this.step(q, dt);
    this.list = this.list.filter((q) => {
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d >= 150) return false;
      // 罹難者過一段時間、離開視線後才移走
      return !(q.dead && q.down < 1e6 - 45 && (d > 45 || dx * Math.cos(p.h) + dy * Math.sin(p.h) < -2));
    });
  }

  step(q, dt) {
    const w = this.w;
    if (q.sayT > 0) q.sayT -= dt;
    if (q.limp > 0) q.limp -= dt;
    calm(q, dt);
    if (q.down > 0) {
      q.down -= dt;
      const floor = w.roads.onRoad(q.x, q.y) ? 0 : 0.13;
      q.onRoad = floor === 0; // 倒在車道上時，後方來車會停下
      const air = q.vz > 0 || q.z > floor + 0.01;
      if (air) {
        q.vz -= 9.8 * dt;
        q.z = Math.max(floor, q.z + q.vz * dt);
        q.fly = Math.min(1, q.fly + dt / q.airT);
      } else {
        q.z = floor;
        q.vz = 0;
        q.fly = 1;
      }
      q.v *= Math.max(0, 1 - dt * (air ? 0.4 : 4));
      const x = q.x + q.px * q.v * dt;
      const y = q.y + q.py * q.v * dt;
      const o = w.blocks.resolve(x, y, 0.3);
      q.x = o ? o.x : x;
      q.y = o ? o.y : y;
      if (q.down <= 0 && !q.dead) {
        q.v = 0;
        this.recover(q);
      }
      return;
    }
    const p = w.player;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy);
    const level = Math.abs(q.z - p.z) < 1.5;
    if (p.car && level && d < 18) this.dodge(q, p.car, dx, dy);

    let vx = 0;
    let vy = 0;
    if (q.fist && this.swing(q, dt)) w.brawl.punched(q);
    if (q.stun > 0) { // 挨打往後踉蹌
      q.stun -= dt;
      vx = q.px * q.stun * 6;
      vy = q.py * q.stun * 6;
    } else if (q.jump > 0) {
      q.jump -= dt;
      vx = q.px * 4.6;
      vy = q.py * 4.6;
      if (q.jump <= 0 && !q.act) q.goal = this.back(q);
    } else if (q.act) [vx, vy] = this.acting(q, dt);
    else if (q.goal) [vx, vy] = this.toGoal(q, dt);
    else if (!q.idle) {
      const s = q.s + q.dir * q.speed * (q.limp > 0 ? 0.55 : 1) * dt;
      const ahead = beside(q.seg, clamp(s + q.dir * 1.2, 0, q.seg.length), q.side * q.lat);
      const lat = this.lane(q.seg, clamp(s + q.dir * 1.6, 0, q.seg.length), q.side, q.lat);
      if (s < 1 || s > q.seg.length - 1 || w.roads.onRoad(ahead.x, ahead.y, q.seg)) this.corner(q);
      else if (lat == null) { // 前面整段被擋住就回頭；兩頭都不通就留在原地
        if (w.time - (q.turnedAt ?? -9) < 4) q.idle = true;
        q.turnedAt = w.time;
        q.dir *= -1;
      } else {
        q.s = s;
        q.lat = lat;
        const n = beside(q.seg, s, q.side * q.lat);
        vx = clamp((n.x - q.x) / dt, -2, 2);
        vy = clamp((n.y - q.y) / dt, -2, 2);
      }
    }
    // 與步行的玩家擦身而過
    if (!p.car && d < 0.75 && level) {
      const k = (0.75 - d) / (d || 1);
      q.x += dx * k;
      q.y += dy * k;
      if (p.v > 1 && q.sayT <= 0 && q.act !== 'talk' && q.act !== 'fight') this.bump(q);
    }
    // 玩家停下來盯著看，路人會開口
    if (!p.car && level && d < 3.2 && p.v < 0.3 && !q.act && (Math.cos(p.h) * -dx + Math.sin(p.h) * -dy) / (d || 1) > 0.85) {
      q.watch += dt;
      if (q.watch > 1.8 && w.time - q.greeted > 25) {
        q.greeted = w.time;
        this.say(q, emotion(q).id === 'calm' && q.trait !== 'grumpy' && q.trait !== 'tough' ? ['嗨', '你好', '有事嗎？'] : ['看三小？', '你看什麼看？', '有事嗎？']);
        this.act(q, 'stare', 1.6, p);
      }
    } else q.watch = 0;
    q.x += vx * dt;
    q.y += vy * dt;
    if ((q.act && q.act !== 'talk') || q.goal || q.jump > 0 || q.stun > 0) {
      const o = w.blocks.resolve(q.x, q.y, 0.3);
      if (o) {
        q.x = o.x;
        q.y = o.y;
        if (q.act === 'flee') q.fleeTurn = (q.fleeTurn || 0) + 0.9;
        // 被牆擋著走不過去：換一條路，不要一直推牆
        if (q.goal && (q.pushT = (q.pushT || 0) + dt) > 5) {
          q.pushT = 0;
          q.goal = this.detour(q);
        }
      }
    }
    const v = Math.hypot(vx, vy);
    q.v += (v - q.v) * Math.min(1, dt * 8);
    if (v > 0.2 && !(q.stun > 0) && q.act !== 'fight') q.face = Math.atan2(vy, vx);
    if (q.face != null) q.h = wrap(q.h + wrap(q.face - q.h) * Math.min(1, dt * 7));
    q.hx = Math.cos(q.h);
    q.hy = Math.sin(q.h);
    q.phase += q.v * dt * 3.6;
    // 依號誌過馬路的人車子會讓；逃跑、追人或闖越的不一定來得及
    q.legal = Boolean(q.goal?.cross && q.goal.go && !q.goal.rash);
    q.onRoad = Boolean((q.legal || q.act || q.jump > 0 || q.stun > 0 || q.goal?.go || q.goal?.off) && w.roads.onRoad(q.x, q.y));
    q.roadT = q.onRoad ? q.roadT + dt : 0;
    q.z += clamp((q.onRoad || q.seg.walk <= 1 ? 0 : 0.13) - q.z, -dt, dt);
  }

  dodge(q, c, dx, dy) {
    if (Math.abs(c.v) < 5 || q.jump > 0) return;
    const f = (dx * c.hx + dy * c.hy) * Math.sign(c.v);
    const l = dx * c.hy - dy * c.hx;
    if (f < 0 || f > Math.abs(c.v) * 0.75 || Math.abs(l) > 1.7) return;
    const s = l >= 0 ? 1 : -1;
    q.jump = 0.75;
    q.px = c.hy * s;
    q.py = -c.hx * s;
    feel(q, { fear: 0.3, anger: 0.25 });
    this.say(q, SHOUT);
  }

  toGoal(q, dt) {
    const g = q.goal;
    const gx = g.x - q.x;
    const gy = g.y - q.y;
    const L = Math.hypot(gx, gy);
    if (g.cross && !g.go) {
      g.wait = (g.wait || 0) + dt;
      if (this.safe(q)) g.go = true;
      else if (g.wait > 1.5 && !g.asked) { // 趕時間的人偶爾會硬闖
        g.asked = true;
        if (this.w.rng() < (RUSH[q.trait] ?? 0.02)) g.go = g.rash = true;
      }
      else if (g.wait > 45) q.goal = this.back(q);
      else q.face = Math.atan2(gy, gx);
      return [0, 0];
    }
    if (L < 0.35) {
      Object.assign(q, { seg: g.seg, side: g.side, lat: g.lat, s: g.s, dir: g.dir, goal: null });
      return [0, 0];
    }
    const sp = g.cross ? 1.75 : q.speed;
    return [(gx / L) * sp, (gy / L) * sp];
  }

  say(q, list) {
    this.line(q, pickLine(list, this.w.rng()));
  }

  line(q, text, sec = 2.4) {
    q.say = text;
    q.sayT = sec;
  }

  // ==================== 情緒反應 ====================
  /** 切換行為：talk 對話、stare 盯著看、film 拿手機錄、angry 追罵、help 過去幫忙、flee 逃跑、leave 走開 */
  act(q, act, sec, target = null) {
    q.act = act;
    q.actT = sec;
    q.target = target ? { x: target.x, y: target.y, ref: target } : null;
    q.goal = null;
    q.jump = 0;
    q.idle = false;
  }

  acting(q, dt) {
    const w = this.w;
    const p = w.player;
    if (q.act !== 'talk') q.actT -= dt;
    const ref = q.target?.ref;
    if (ref) {
      q.target.x = ref.x;
      q.target.y = ref.y;
    }
    const t = q.target || p;
    const dx = t.x - q.x;
    const dy = t.y - q.y;
    const d = Math.hypot(dx, dy) || 1;
    let out = [0, 0];
    switch (q.act) {
      case 'talk':
      case 'stare':
      case 'film':
        q.face = Math.atan2(dy, dx);
        break;
      case 'angry': {
        q.face = Math.atan2(dy, dx);
        if (d > 1.8 && d < 30) out = [(dx / d) * 2, (dy / d) * 2];
        if (ref === p && q.grudge && !p.car && d < 2.6 && !q.dared) { // 走到面前，脾氣大的直接動手
          q.dared = true;
          if (w.brawl.foes < MAX_FOES && w.rng() < nerve(q) * 0.8) {
            w.brawl.anger(q);
            break;
          }
        }
        q.shout -= dt;
        if (q.shout <= 0 && d < 25) {
          q.shout = 2.4;
          // 被車撞過才提車牌與報警；只是被嗆的人罵別的
          this.line(q, lineFor(!q.grudge ? 'chaseAngry' : p.car ? 'hitAngryCar' : 'hitAngry', q, w.rng()), 2);
          if (q.grudge) feel(q, { anger: 0.02 });
        }
        break;
      }
      case 'fight': {
        q.face = Math.atan2(dy, dx);
        if (p.car || p.down > 0) { // 對方上車或倒地就停手
          this.act(q, 'angry', 6, p);
          break;
        }
        const pace = (q.limp > 0 ? 2.2 : 3.5) * (q.age === 'old' ? 0.7 : 1);
        if (d > 1.2) out = [(dx / d) * Math.min(pace, 1 + d), (dy / d) * Math.min(pace, 1 + d)];
        else {
          const k = Math.sin(w.time * 1.3 + q.id) * 0.7; // 繞著對方移動
          out = [(-dy / d) * k - (d < 0.95 ? dx / d : 0), (dx / d) * k - (d < 0.95 ? dy / d : 0)];
        }
        q.punchT -= dt;
        if (d < 1.5 && q.punchT <= 0 && !q.fist) {
          q.fist = { t: 0, side: w.rng() < 0.5 ? 0 : 1, hit: false };
          q.punchT = 0.95 + w.rng() * 0.9;
        }
        break;
      }
      case 'help':
        q.face = Math.atan2(dy, dx);
        if (d > 1.1) out = [(dx / d) * 1.9, (dy / d) * 1.9];
        else if (!q.helped) {
          q.helped = true;
          this.line(q, lineFor(ref?.dead ? 'helpDead' : 'help', q, w.rng()), 3);
        }
        break;
      case 'flee':
      case 'leave': {
        const a = Math.atan2(-dy, -dx) + (q.fleeTurn || 0);
        const sp = q.act === 'flee' ? 3.8 * (q.limp > 0 ? 0.6 : 1) : q.speed * 1.1;
        out = [Math.cos(a) * sp, Math.sin(a) * sp];
        break;
      }
      default:
    }
    if (q.actT <= 0 && q.act !== 'talk') this.settle(q);
    return out;
  }

  /** 揮拳動作；拳頭伸到底的那一刻回傳 true */
  swing(q, dt) {
    q.fist.t += dt;
    if (q.fist.t > 0.42) {
      q.fist = null;
      return false;
    }
    if (q.fist.hit || q.fist.t < 0.17) return false;
    return (q.fist.hit = true);
  }

  /** 結束特殊行為，回到人行道 */
  settle(q) {
    q.act = null;
    q.target = null;
    q.fleeTurn = 0;
    q.helped = false;
    q.dared = false;
    q.goal = this.back(q);
    q.goal.off = true; // 可能正站在車道上
  }

  /** 被走路的玩家撞到 */
  bump(q) {
    feel(q, { anger: 0.22 });
    this.line(q, lineFor('bump', q, this.w.rng()));
    if (!q.act) this.act(q, 'stare', 1.4, this.w.player);
  }

  /** 玩家按喇叭：前方附近的人被嚇到或回嗆 */
  horn(x, y, h) {
    for (const q of this.list) {
      const dx = q.x - x;
      const dy = q.y - y;
      const d = Math.hypot(dx, dy);
      if (d > 14 || q.down > 0 || q.act === 'talk' || (dx * Math.cos(h) + dy * Math.sin(h)) / (d || 1) < 0.2) continue;
      feel(q, { anger: 0.15, fear: 0.15 });
      if (this.w.rng() < 0.7) this.line(q, lineFor('horn', q, this.w.rng()), 2);
      if (!q.act) this.act(q, 'stare', 1.3, this.w.player);
    }
  }

  /** 爬起來後依個性與情緒決定怎麼反應 */
  recover(q) {
    const r = this.w.rng();
    if (q.by === 'car') { // 被別人的車撞到，不關玩家的事
      this.settle(q);
      this.line(q, lineFor('hitShaken', q, r), 3);
      return;
    }
    const e = emotion(q);
    const p = this.w.player;
    if (q.trait === 'tough' || q.trait === 'grumpy' || (e.id === 'angry' && r < 0.6)) {
      this.act(q, 'angry', 8, p);
      q.dared = false;
      q.shout = 0.3;
    } else if (e.id === 'scared' || q.trait === 'shy') {
      this.act(q, 'flee', 6, p);
      this.line(q, lineFor('hitScared', q, r));
    } else {
      this.act(q, 'stare', 3, p);
      this.line(q, lineFor('hitShaken', q, r), 3);
    }
  }

  /** 撞人現場：附近的人驚叫、逃跑、錄影或過去幫忙 */
  witness(victim) {
    const w = this.w;
    let talkers = 0;
    for (const q of this.list) {
      if (q === victim || q.down > 0 || q.act === 'talk') continue;
      const d = Math.hypot(q.x - victim.x, q.y - victim.y);
      if (d > 22) continue;
      feel(q, { fear: (victim.dead ? 0.9 : 0.55) * (1 - d / 22), anger: 0.2 });
      const r = w.rng();
      const e = emotion(q);
      if (e.id === 'scared' && r < 0.5) this.act(q, 'flee', 5, victim.by === 'car' ? victim : w.player);
      else if (r < 0.35) this.act(q, 'film', 7, victim);
      else if (r < 0.6 && (q.trait === 'friendly' || q.trait === 'chatty' || q.trait === 'tough')) this.act(q, 'help', 9, victim);
      else this.act(q, 'stare', 4, victim);
      if (talkers < 3 && w.rng() < 0.7) {
        talkers++;
        this.line(q, q.act === 'film' ? lineFor('film', q, w.rng()) : lineFor(victim.dead ? 'witnessDead' : 'witness', q, w.rng()), 2.6);
      }
    }
  }

  /** 車輛相撞：附近的人轉頭看、拿手機錄 */
  gawk(x, y) {
    const w = this.w;
    let talkers = 0;
    for (const q of this.list) {
      if (q.down > 0 || q.act || Math.hypot(q.x - x, q.y - y) > 20) continue;
      this.act(q, w.rng() < 0.35 ? 'film' : 'stare', 3 + w.rng() * 2, { x, y });
      if (talkers < 2 && w.rng() < 0.6) {
        talkers++;
        this.line(q, lineFor('crash', q, w.rng()));
      }
    }
  }

  /** 走最近、中間沒有牆的人行道 */
  detour(q) {
    let best = null;
    for (const seg of new Set(this.near())) {
      const m = nearestOn(seg.pts, seg.cum, q.x, q.y);
      if (m.d > 40) continue;
      const s = clamp(m.s, 3, seg.length - 3);
      for (const side of [1, -1]) {
        const lat = this.lane(seg, s, side, laneOf(seg, 0));
        if (lat == null) continue;
        const n = beside(seg, s, side * lat);
        const L = Math.hypot(n.x - q.x, n.y - q.y);
        if ((!best || L < best.L) && this.crossing(q, n, L) < 9) best = { L, x: n.x, y: n.y, seg, side, lat, s, dir: q.dir, cross: null, off: true };
      }
    }
    return best || this.back(q);
  }

  /** 回到原本的人行道，往反方向走 */
  back(q) {
    const s = clamp(q.s, 3, q.seg.length - 3);
    const n = beside(q.seg, s, q.side * q.lat);
    return { x: n.x, y: n.y, seg: q.seg, side: q.side, lat: q.lat, s, dir: -q.dir, cross: null };
  }

  /** 走到街角：從相鄰路段挑一個去處，不用過馬路的優先 */
  corner(q) {
    const w = this.w;
    const v = q.dir > 0 ? q.seg.b : q.seg.a;
    const segs = new Set(v.segs);
    if (v.cluster) for (const u of v.cluster.verts) for (const s of u.segs) segs.add(s);
    const opts = [[0.25, this.back(q)]];
    for (const s of segs) {
      if (!s.walk || s.tunnel || s.length < 14) continue;
      const end = s.pts[s.pts.length - 1];
      const atA = Math.hypot(s.pts[0][0] - q.x, s.pts[0][1] - q.y) < Math.hypot(end[0] - q.x, end[1] - q.y);
      for (const side of [1, -1]) {
        if (s === q.seg && side === q.side) continue;
        const want = laneOf(s, w.rng());
        for (let t = 1.5; t < Math.min(40, s.length - 3); t += 2.5) {
          const at = atA ? t : s.length - t;
          const lat = this.lane(s, at, side, want);
          if (lat == null) continue;
          const n = beside(s, at, side * lat);
          if (w.roads.onRoad(n.x, n.y, s)) continue;
          const L = Math.hypot(n.x - q.x, n.y - q.y);
          if (L < 60) {
            const cross = this.crossing(q, n, L);
            if (cross > 8) break; // 中間隔著建築物
            opts.push([cross > 3 ? 0.15 : cross ? 1.1 : 3, { x: n.x, y: n.y, seg: s, side, lat, s: at, dir: atA ? 1 : -1, cross, cluster: v.cluster }]);
          }
          break;
        }
      }
    }
    let r = w.rng() * opts.reduce((a, o) => a + o[0], 0);
    q.goal = (opts.find((o) => (r -= o[0]) <= 0) || opts[0])[1];
  }

  /** 直線走過去會穿越幾條馬路；中間有牆回傳 99 */
  crossing(q, n, L) {
    const hit = new Set();
    for (let d = 0.5; d < L; d += 1) {
      const x = q.x + ((n.x - q.x) * d) / L;
      const y = q.y + ((n.y - q.y) * d) / L;
      if (d > 1 && !this.clear(x, y)) return 99;
      const s = this.w.roads.onRoad(x, y);
      if (s) hit.add(s);
    }
    return hit.size;
  }

  safe(q) {
    const w = this.w;
    const g = q.goal;
    const gx = g.x - q.x;
    const gy = g.y - q.y;
    const L = Math.hypot(gx, gy) || 1;
    if (g.cluster) {
      for (const a of g.cluster.approaches) {
        if (Math.abs(a.hx * gx + a.hy * gy) / L > 0.7) continue; // 同方向的車流不衝突
        const st = w.signals.state(a);
        if (st.color !== 'r' || st.left < Math.min(9, L / 1.9)) return false;
      }
      return true;
    }
    for (const v of [...w.traffic.list, w.playerBody]) {
      if (Math.abs(v.v) < 1.5) continue;
      const dx = q.x + gx / 2 - v.x;
      const dy = q.y + gy / 2 - v.y;
      const f = dx * v.hx + dy * v.hy;
      if (f > -3 && f < 12 + v.v * 2.5 && Math.abs(dx * v.hy - dy * v.hx) < L / 2 + 2) return false;
    }
    return true;
  }

  /** 被車撞到：慢速踉蹌坐倒，速度越快飛得越遠、傷得越重。by 是玩家或其他車輛 */
  knock(q, nx, ny, speed, by = 'player') {
    q.by = by;
    this.fall(q, severity(speed, q.age === 'old', this.w.rng()), nx, ny, speed);
    this.witness(q);
  }

  /** 被打昏：倒地一陣子後自己爬起來 */
  faint(q, nx, ny) {
    q.by = 'player';
    this.fall(q, 'down', nx, ny, 3);
    q.down += 4;
    if (q.trait !== 'tough') q.trait = 'shy'; // 醒來後多半不敢再打
  }

  fall(q, hurt, nx, ny, speed) {
    const r = this.w.rng;
    q.hurt = hurt;
    q.dead = hurt === 'dead';
    q.down = { trip: 1.8 + r(), down: 4.5 + r() * 2, grave: 10 + r() * 4, dead: 1e6 }[hurt];
    q.vz = speed < 6 ? 0 : Math.min(4.4, 1 + speed * 0.19);
    q.airT = Math.max(0.05, (2 * q.vz) / 9.8);
    q.fly = q.vz ? 0 : 1;
    q.px = nx;
    q.py = ny;
    q.v = Math.min(13, 1.2 + speed * 0.6);
    q.goal = null;
    q.jump = 0;
    q.onRoad = false;
    q.act = null;
    q.stun = 0;
    q.fist = null;
    if (q.by !== 'car') q.grudge++;
    q.limp = { trip: 6, down: 25, grave: 70, dead: 0 }[hurt];
    feel(q, { fear: 0.8, anger: 0.6 });
    if (q.dead) q.say = '', q.sayT = 0;
    else this.say(q, { trip: TRIP, down: OUCH, grave: GRAVE }[hurt]);
  }
}
