import { createRetroCanvas } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { drawBucket, drawFish, drawFloat, drawGrill, drawHall, drawLight, drawRod, drawShrimp, POND } from './art.js';

/**
 * 釣蝦達人 (Shrimp Pond)
 * - 兩支釣竿，點水面下竿；浮標抖一抖是試吃，整支沉下去才是真的吃餌，這時候點浮標拉起來
 * - 太早拉會嚇跑、太晚餌被吃光；大公蝦力氣大，要連點才拉得上來；吳郭魚會來搗蛋
 * - 90 秒，釣到的重量（公克）就是分數，剛沉下去就拉和連續釣到都有加成
 */
export function createShrimpPondGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 640;
  const TIME = 90;
  const FULL = 19; // 沉多深算整支不見
  const NICE = 0.4; // 沉下去後幾秒內拉算「剛剛好」
  const TOUCH = 48; // 點浮標的範圍
  const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
  // 大小、出現的比例、重量範圍、試吃次數、咬住多久、要連點幾下
  const KINDS = {
    small: { name: '小母蝦', odds: 0.44, g: [22, 36], size: 0.72, nibbles: [1, 2], hold: 1.6, taps: 0 },
    mid: { name: '肥母蝦', odds: 0.32, g: [42, 64], size: 0.92, nibbles: [1, 3], hold: 1.35, taps: 0 },
    big: { name: '大公蝦', odds: 0.24, g: [78, 118], size: 1.14, nibbles: [2, 3], hold: 1.15, taps: 5 },
    king: { name: '蝦王', odds: 0, g: [170, 230], size: 1.5, nibbles: [2, 4], hold: 1.05, taps: 9 }
  };

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const scale = canvas.width / WIDTH;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#0c2f33');

  const sheet = (w, h, draw, k = scale) => createSheet(w, h, k, draw);
  const hall = sheet(WIDTH, HEIGHT, drawHall);
  const light = sheet(POND.w + 60, POND.h + 60, drawLight, 1.5);
  // 水裡的影子先畫好四格動作，之後只要貼上去轉方向
  const shadows = {};
  for (const [id, k] of Object.entries(KINDS)) {
    shadows[id] = [0, 1, 2, 3].map((f) =>
      sheet(104 * k.size, 84 * k.size, (g, w, h) => {
        g.translate(w * 0.46, h / 2);
        drawShrimp(g, k.size, Math.sin((f * Math.PI) / 2) * 1.1, { big: id === 'big', king: id === 'king' });
      })
    );
  }
  shadows.fish = [0, 1, 2, 3].map((f) =>
    sheet(84, 56, (g, w, h) => {
      g.translate(w * 0.54, h / 2);
      drawFish(g, 1.25, (f * Math.PI) / 6);
    })
  );

  let phase = 'play'; // play → last 收最後一竿 → grill → 結束
  let clock = 0;
  let left = TIME;
  let score = 0;
  let count = 0;
  let heaviest = 0;
  let combo = 0;
  let bestCombo = 0;
  let nice = 0;
  let rods = [];
  let herd = [];
  let rings = [];
  let drops = [];
  let notes = [];
  let shake = 0;
  let kingAt = 0;
  let fishAt = 0;
  let casts = 0;
  let shown = 0;
  let teach = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  /** 飄出來的字；slot 相同的話，新的會取代舊的，才不會疊在一起 */
  function note(str, x, y, color, size = 19, life = 1.25, slot = '') {
    if (slot) notes = notes.filter((n) => n.slot !== slot);
    const half = Math.min(WIDTH / 2 - 4, [...str].reduce((s, c) => s + (c.charCodeAt(0) > 255 ? 1 : 0.62), 0) * size * 0.5 + 6);
    notes.push({ str, x: clamp(x, half, WIDTH - half), y: clamp(y, 118, 560), color, size, t: 0, life, slot });
  }
  const ripple = (x, y, r = 20, a = 0.6) => rings.push({ x, y, r, a, t: 0 });
  /** 時間越後面，蝦子越精 */
  const hard = () => clamp(1 - left / TIME, 0, 1);

  // ==================== 蝦子 ====================
  function hatch(kind, edge = true) {
    const k = KINDS[kind];
    const side = Math.random() < 0.5 ? -1 : 1;
    const s = {
      kind,
      g: k ? Math.round(rand(...k.g)) : 0,
      x: edge ? (side < 0 ? POND.x + 8 : POND.x + POND.w - 8) : rand(50, 310),
      y: rand(POND.y + 40, POND.y + POND.h - 50),
      a: edge ? (side < 0 ? 0 : Math.PI) : rand(-3, 3),
      v: 0,
      state: 'roam',
      t: rand(0, 2),
      shy: edge ? 0.6 : rand(0, 1.2),
      swim: rand(0, 6),
      goal: null,
      rod: null,
      fade: edge ? 0 : 1
    };
    herd.push(s);
    return s;
  }
  function anyKind() {
    let r = Math.random();
    for (const [id, k] of Object.entries(KINDS)) if ((r -= k.odds) < 0) return id;
    return 'small';
  }

  function resetGame() {
    phase = 'play';
    clock = 0;
    left = TIME;
    score = count = heaviest = combo = bestCombo = nice = shown = 0;
    casts = 0;
    teach = 0;
    rings = [];
    drops = [];
    notes = [];
    herd = [];
    for (let i = 0; i < 10; i++) hatch(anyKind(), false);
    kingAt = TIME - rand(18, 28);
    fishAt = TIME - rand(20, 30);
    rods = [0, 1].map((i) => ({ i, hx: i ? 262 : 98, hy: 604, state: 'idle', t: 0, fx: i ? 240 : 120, fy: 330, dip: 0, dv: 0, aim: 0, tilt: 0, bare: false, prey: null, deep: 0, fight: null, sink: false }));
    note('點水面下竿，丟在蝦子旁邊', WIDTH / 2, 300, '#ffffff', 21, 3);
    onScore(0);
  }

  // ==================== 釣竿 ====================
  function cast(r, x, y) {
    // 兩支浮標不要疊在一起
    const o = rods[1 - r.i];
    x = clamp(x, POND.x + 22, POND.x + POND.w - 22);
    y = clamp(y, POND.y + 34, POND.y + POND.h - 26);
    if (o.state === 'wait' || o.state === 'cast') {
      const d = Math.hypot(x - o.fx, y - o.fy);
      if (d < 74) {
        const a = d > 1 ? Math.atan2(y - o.fy, x - o.fx) : r.i ? 0 : Math.PI;
        x = clamp(o.fx + Math.cos(a) * 74, POND.x + 22, POND.x + POND.w - 22);
        y = clamp(o.fy + Math.sin(a) * 74, POND.y + 34, POND.y + POND.h - 26);
      }
    }
    Object.assign(r, { state: 'cast', t: 0, fx: x, fy: y, dip: 0, dv: 0, aim: 0, tilt: 0, bare: false, prey: null, deep: 0, sink: false });
    casts++;
    sfx.jump();
  }

  function scare(s, from) {
    // 蝦子受驚會往後彈
    s.state = 'flee';
    s.t = 0;
    s.shy = rand(1.6, 2.8);
    s.rod = null;
    s.a = from ? Math.atan2(from.fy - s.y, from.fx - s.x) : s.a;
    s.v = 190;
  }

  /** 拉竿 */
  function pull(r) {
    if (r.state !== 'wait') return;
    const s = r.prey;
    splash(r.fx, r.fy, 5);
    if (!s || s.state === 'seek') {
      if (s) scare(s, r);
      rebait(r, 0.35);
      sfx.hit();
      return;
    }
    if (s.kind === 'fish') {
      // 釣到吳郭魚：沒分數，還要花時間解開
      r.state = 'lift';
      r.t = 0;
      r.junk = true;
      take(s);
      note('是吳郭魚…放回去', r.fx, r.fy - 40, '#ffb3a7', 21, 1.6);
      sfx.hurt();
      return;
    }
    if (s.state !== 'hold' || r.dip < FULL) {
      note(s.state === 'hold' ? '再等一下，沉到底才拉！' : '太早了！', r.fx, r.fy - 40, '#ffb3a7', 21);
      scare(s, r);
      combo = 0;
      rebait(r, 0.7);
      sfx.hurt();
      return;
    }
    const k = KINDS[s.kind];
    r.perfect = r.deep < NICE;
    if (r.perfect) nice++;
    if (k.taps) {
      s.state = 'fight';
      r.state = 'fight';
      r.fight = { got: 0, need: k.taps, t: 0, limit: s.kind === 'king' ? 2.7 : 1.9 };
      note(s.kind === 'king' ? '蝦王上鉤！快連點！' : '大公蝦！快連點！', r.fx, r.fy - 62, '#ffe066', 24, 1.3);
      sfx.gong();
    } else hooked(r);
  }

  function take(s) {
    herd.splice(herd.indexOf(s), 1);
    s.state = 'caught';
  }

  function hooked(r) {
    take(r.prey);
    r.state = 'lift';
    r.t = 0;
    r.junk = false;
    r.fight = null;
    splash(r.fx, r.fy, 14);
    ripple(r.fx, r.fy, 40, 0.9);
    sfx.laser();
  }

  function land(r) {
    const s = r.prey;
    r.prey = null;
    if (r.junk) {
      rebait(r, 1.1);
      return;
    }
    count++;
    combo++;
    bestCombo = Math.max(bestCombo, combo);
    const times = 1 + (r.perfect ? 0.2 : 0) + Math.min(0.5, Math.max(0, combo - 2) * 0.1);
    const pts = Math.round(s.g * times);
    score += pts;
    heaviest = Math.max(heaviest, s.g);
    shake = 0.35;
    onScore(score);
    note(`${KINDS[s.kind].name} ${s.g} 克`, 180, 470, s.kind === 'king' ? '#ffe066' : '#ffffff', s.kind === 'king' ? 32 : s.kind === 'big' ? 26 : 21, 1.5, 'land');
    const extra = [r.perfect ? '剛剛好' : '', combo > 2 ? `連續 ${combo} 隻` : ''].filter(Boolean).join('・');
    notes = notes.filter((n) => n.slot !== 'plus');
    if (extra) note(`${extra} +${pts - s.g}`, 180, 500, '#a5f3c8', 19, 1.5, 'plus');
    sfx.coin();
    if (s.kind === 'king') {
      sfx.win();
      sfx.cheer();
    }
    rebait(r, 0.35);
  }

  function rebait(r, wait) {
    r.state = 'bait';
    r.t = -wait;
    r.prey = null;
    r.fight = null;
    r.dip = 0;
  }

  // ==================== 每一格 ====================
  function splash(x, y, n) {
    for (let i = 0; i < n; i++) drops.push({ x, y, vx: rand(-70, 70), vy: rand(-190, -60), t: 0, life: rand(0.35, 0.6), r: rand(1.4, 3.2) });
    if (drops.length > 90) drops.splice(0, drops.length - 90);
  }

  function updateRod(r, dt) {
    r.t += dt;
    if (r.state === 'cast' && r.t > 0.38) {
      r.state = 'wait';
      r.t = 0;
      r.dv = 90;
      ripple(r.fx, r.fy, 26);
      splash(r.fx, r.fy, 4);
      sfx.drum();
      // 餌掉下去的聲音會引來旁邊的蝦子
      for (const s of herd) if (s.state === 'roam' && s.shy < 1 && Math.hypot(s.x - r.fx, s.y - r.fy) < 80) s.shy = Math.min(s.shy, 0.25);
    } else if (r.state === 'wait') {
      const k = r.sink ? 95 : 260;
      const goal = r.sink ? 30 : r.aim + Math.sin(clock * 2.1 + r.i * 2) * 1.1;
      r.dv += ((goal - r.dip) * k - r.dv * (r.sink ? 13 : 15)) * dt;
      r.dip += r.dv * dt;
      r.aim = Math.max(0, r.aim - dt * 60);
      r.deep = r.sink && r.dip >= FULL ? r.deep + dt : 0;
      const s = r.prey;
      r.tilt += ((s && s.state === 'hold' ? clamp((s.x - r.fx) * 0.02, -0.5, 0.5) : 0) - r.tilt) * Math.min(1, dt * 7);
    } else if (r.state === 'fight') {
      const f = r.fight;
      f.t += dt;
      r.dip = 14 + Math.sin(clock * 34) * 7;
      r.fx += Math.sin(clock * 19 + r.i) * 60 * dt;
      if (Math.random() < dt * 16) splash(r.fx + rand(-12, 12), r.fy, 2);
      if (f.t > f.limit) {
        const s = r.prey;
        note('被牠跑掉了…', r.fx, r.fy - 44, '#ffb3a7', 24);
        scare(s, r);
        combo = 0;
        sfx.hurt();
        rebait(r, 0.6);
      }
    } else if (r.state === 'lift' && r.t > 0.72) land(r);
    else if (r.state === 'bait' && r.t > 0.25) {
      r.state = 'idle';
      r.t = 0;
    }
  }

  function updateHerd(dt) {
    for (const s of herd) {
      s.t += dt;
      s.fade = Math.min(1, s.fade + dt * 1.4);
      s.shy = Math.max(0, s.shy - dt);
      const fish = s.kind === 'fish';
      const r = s.rod;
      // 竿子已經拉走了
      if (r && (r.prey !== s || (r.state !== 'wait' && r.state !== 'fight'))) {
        s.rod = null;
        if (s.state !== 'flee') s.state = 'roam';
      }
      let turnTo = null;
      let speed = 0;
      if (s.state === 'roam') {
        // 走走停停，偶爾換方向
        if (!s.goal || s.t > s.goal.t || Math.hypot(s.goal.x - s.x, s.goal.y - s.y) < 14) {
          s.goal = { x: rand(POND.x + 30, POND.x + POND.w - 30), y: rand(POND.y + 34, POND.y + POND.h - 30), t: s.t + rand(3, 7), go: fish ? 62 : rand(13, 25) };
        }
        turnTo = Math.atan2(s.goal.y - s.y, s.goal.x - s.x);
        speed = s.goal.go * (fish ? 1 : 0.55 + 0.45 * Math.sin(s.t * 1.7 + s.swim) ** 2);
        if (!s.shy && phase === 'play') smell(s);
      } else if (s.state === 'seek') {
        const d = Math.hypot(r.fx - s.x, r.fy + 6 - s.y);
        turnTo = Math.atan2(r.fy + 6 - s.y, r.fx - s.x);
        // 沒對準的時候先慢下來轉彎，才不會一直繞著餌打轉
        const off = Math.cos(turnTo - s.a);
        speed = Math.min(fish ? 130 : 44 + 18 * hard(), d * 4) * Math.max(0.15, off);
        if (s.t > 6) {
          s.state = 'roam';
          s.shy = 2;
          s.goal = s.rod = r.prey = null;
          continue;
        }
        if (d < 17 * (KINDS[s.kind]?.size ?? 1) + 5) {
          s.t = 0;
          if (fish) bite(s);
          else {
            s.state = 'nibble';
            const [a, b] = KINDS[s.kind].nibbles;
            s.bites = Math.round(rand(a, b));
            s.next = rand(0.25, 0.55);
          }
        }
      } else if (s.state === 'nibble') {
        turnTo = Math.atan2(r.fy + 6 - s.y, r.fx - s.x);
        s.next -= dt;
        if (s.next <= 0) {
          if (s.bites-- > 0) {
            // 試吃：浮標抖一下；大隻的有時候會假裝沉下去
            const fake = s.kind !== 'small' && Math.random() < 0.18 + 0.25 * hard();
            r.dv += fake ? 260 : rand(110, 165);
            r.aim = fake ? 9 : 4;
            ripple(r.fx, r.fy, fake ? 17 : 12, 0.5);
            sfx.tick();
            s.next = rand(0.34, 0.78) * (1 - 0.2 * hard());
          } else bite(s);
        }
      } else if (s.state === 'hold') {
        // 咬住往旁邊拖，浮標整支沉下去
        speed = fish ? 46 : 11;
        r.fx = clamp(r.fx + Math.cos(s.a) * speed * dt, POND.x + 20, POND.x + POND.w - 20);
        r.fy = clamp(r.fy + Math.sin(s.a) * speed * dt, POND.y + 30, POND.y + POND.h - 24);
        if (fish) r.dv += Math.sin(clock * 40) * 26;
        if (s.t > s.keep) {
          // 餌吃光了
          r.sink = false;
          r.bare = true;
          r.prey = null;
          r.dv = -160;
          s.state = 'roam';
          s.rod = null;
          s.shy = 5;
          s.goal = null;
          note('餌被吃光了', r.fx, r.fy - 38, '#d7f5ee', 18);
          ripple(r.fx, r.fy, 22);
          combo = 0;
          sfx.blip();
        }
      } else if (s.state === 'fight') {
        s.x = r.fx + Math.sin(clock * 27) * 9;
        s.y = r.fy + 6;
        s.a += Math.sin(clock * 31) * dt * 22;
        s.swim += dt * 22;
        continue;
      } else if (s.state === 'flee') {
        s.v *= Math.exp(-dt * 3.4);
        s.x -= Math.cos(s.a) * s.v * dt; // 往後彈
        s.y -= Math.sin(s.a) * s.v * dt;
        if (s.t > 0.9) {
          s.state = 'roam';
          s.goal = null;
          s.v = 0;
        }
      }
      if (turnTo !== null) {
        const d = Math.atan2(Math.sin(turnTo - s.a), Math.cos(turnTo - s.a));
        const quick = dt * (s.state === 'seek' ? 7 : 3.6);
        s.a += clamp(d, -quick, quick);
      }
      s.v += (speed - (s.state === 'flee' ? speed : s.v)) * (s.state === 'flee' ? 0 : Math.min(1, dt * 5));
      if (s.state !== 'flee') {
        s.x += Math.cos(s.a) * s.v * dt;
        s.y += Math.sin(s.a) * s.v * dt;
      }
      s.swim += dt * (2.2 + s.v * 0.09);
      s.x = clamp(s.x, POND.x + 14, POND.x + POND.w - 14);
      s.y = clamp(s.y, POND.y + 20, POND.y + POND.h - 16);
    }
  }

  /** 聞到附近的餌就游過去，一個餌一次只有一隻 */
  function smell(s) {
    for (const r of rods) {
      if (r.state !== 'wait' || r.bare || r.prey || r.t < 0.25) continue;
      const d = Math.hypot(r.fx - s.x, r.fy - s.y);
      const far = s.kind === 'fish' ? 150 : 96;
      if (d > far) continue;
      r.prey = s;
      s.rod = r;
      s.state = 'seek';
      s.t = 0;
      return;
    }
  }

  function bite(s) {
    const r = s.rod;
    s.state = 'hold';
    s.t = 0;
    s.a += Math.PI + rand(-0.8, 0.8); // 咬住就往回走
    s.keep = (s.kind === 'fish' ? 1.3 : KINDS[s.kind].hold * (1 - 0.3 * hard())) + 0.25;
    r.sink = true;
    ripple(r.fx, r.fy, 24, 0.8);
    sfx.note(196, 0.16, 0.07);
  }

  function update(dt) {
    clock += dt;
    shake = Math.max(0, shake - dt);
    shown += (score - shown) * Math.min(1, dt * 9);
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    for (const o of rings) o.t += dt / 0.9;
    rings = rings.filter((o) => o.t < 1);
    for (const d of drops) {
      d.t += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 520 * dt;
    }
    drops = drops.filter((d) => d.t < d.life);
    if (phase === 'grill') {
      if (clock > 4.2) finish();
      return;
    }
    for (const r of rods) updateRod(r, dt);
    updateHerd(dt);
    if (phase === 'play') {
      if (casts) left = Math.max(0, left - dt); // 第一竿丟下去才開始倒數
      const normal = herd.filter((s) => s.kind !== 'fish' && s.kind !== 'king').length;
      if (normal < 9 && Math.random() < dt * 1.6) hatch(anyKind());
      if (left < kingAt) {
        kingAt = left - rand(26, 34);
        hatch('king');
        note('蝦王出現了！', WIDTH / 2, 210, '#ffe066', 27, 1.7);
        sfx.gong();
      }
      if (left < fishAt) {
        fishAt = left - rand(17, 25);
        if (!herd.some((s) => s.kind === 'fish')) hatch('fish');
      }
      // 吳郭魚待一陣子就走
      const f = herd.find((s) => s.kind === 'fish');
      if (f && f.state === 'roam' && f.t > 11) herd.splice(herd.indexOf(f), 1);
      if (left <= 10 && left > 0 && Math.ceil(left) !== Math.ceil(left + dt)) sfx.tick();
      if (!left) {
        phase = 'last';
        note('時間到，收竿！', WIDTH / 2, 280, '#ffe066', 34, 1.6);
        sfx.gong();
        for (const r of rods) {
          if (r.state !== 'lift' && r.state !== 'fight') {
            if (r.prey) scare(r.prey, r);
            rebait(r, 9);
          }
        }
      }
    } else if (phase === 'last' && !rods.some((r) => r.state === 'lift' || r.state === 'fight') && !notes.some((n) => n.str.includes('收竿'))) {
      phase = 'grill';
      clock = 0;
      if (count) sfx.powerup();
    }
  }

  function finish() {
    loop.stop();
    const liang = Math.round(score / 37.5);
    const weight = liang >= 16 ? `${Math.floor(liang / 16)} 斤${liang % 16 ? ` ${liang % 16} 兩` : ''}` : `${liang} 兩`;
    onGameOver(score, `釣到 ${count} 隻 · 約 ${weight} · 最大 ${heaviest} 克`);
  }

  // ==================== 操作 ====================
  const active = () => phase === 'play';

  function tapAt(x, y) {
    if (phase === 'grill') {
      if (clock > 1.2) finish();
      return;
    }
    // 先看是不是點在沉下去的浮標上
    const near = rods.filter((r) => r.state === 'wait' && Math.hypot(x - r.fx, y - (r.fy - 8)) < TOUCH).sort((a, b) => Math.hypot(x - a.fx, y - a.fy) - Math.hypot(x - b.fx, y - b.fy))[0];
    const war = rods.filter((r) => r.state === 'fight').sort((a, b) => Math.hypot(x - a.fx, y - a.fy) - Math.hypot(x - b.fx, y - b.fy))[0];
    if (war && !(near && near.sink)) {
      yank(war);
      return;
    }
    if (!active()) return;
    if (near) {
      pull(near);
      return;
    }
    if (y < POND.y - 6 || y > POND.y + POND.h + 26) return;
    const idle = rods.filter((r) => r.state === 'idle').sort((a, b) => Math.abs(a.hx - x) - Math.abs(b.hx - x))[0];
    if (idle) cast(idle, x, y);
    else if (rods.every((r) => r.state === 'wait')) {
      ripple(x, y, 10, 0.4);
      if (teach < 3) {
        teach++;
        note('兩支都下去了，浮標沉了再點它', WIDTH / 2, 540, '#ffffff', 17, 1.5);
      }
    }
  }

  function yank(r) {
    const f = r.fight;
    f.got++;
    sfx.knock(0.5, 0.6 + f.got * 0.08);
    splash(r.fx, r.fy, 4);
    if (f.got >= f.need) hooked(r);
  }

  function onDown(e) {
    e.preventDefault?.();
    if ((e.button ?? 0) > 0) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    tapAt(x, y);
  }
  canvas.addEventListener('pointerdown', onDown);

  /** 鍵盤：左右鍵各管一支竿，沒下竿就丟到最近的蝦子旁邊；空白鍵連點 */
  function handleInput(action, pressed) {
    if (!pressed) return;
    if (phase === 'grill') {
      if (action === 'action' && clock > 1.2) finish();
      return;
    }
    const war = rods.find((r) => r.state === 'fight');
    if (action === 'action') {
      if (war) yank(war);
      return;
    }
    const r = action === 'left' ? rods[0] : action === 'right' ? rods[1] : null;
    if (!r) return;
    if (r.state === 'fight') yank(r);
    else if (!active()) return;
    else if (r.state === 'wait') pull(r);
    else if (r.state === 'idle') {
      const list = herd.filter((s) => s.kind !== 'fish' && s.state === 'roam' && (r.i ? s.x > 170 : s.x < 190));
      const s = list.sort((a, b) => b.g - a.g)[0];
      if (s) cast(r, s.x + Math.cos(s.a) * 44, s.y + Math.sin(s.a) * 44);
      else cast(r, r.i ? rand(200, 310) : rand(50, 160), rand(200, 420));
    }
  }

  // ==================== 畫面 ====================
  function text(str, x, y, size, color, align = 'center', weight = 900) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function box(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function drawWater() {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(POND.x, POND.y, POND.w, POND.h, 6);
    ctx.clip();
    for (const s of herd) {
      const set = shadows[s.kind];
      const img = set[Math.floor(s.swim) & 3];
      const w = s.kind === 'fish' ? 84 : 104 * KINDS[s.kind].size;
      const h = s.kind === 'fish' ? 56 : 84 * KINDS[s.kind].size;
      const pivot = s.kind === 'fish' ? 0.54 : 0.46;
      const up = s.state === 'fight';
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.a);
      if (!up) {
        // 池底的影子
        ctx.globalAlpha = 0.16 * s.fade;
        ctx.drawImage(img, -w * pivot + 5 * Math.sin(s.a) + 3, -h / 2 + 9 * Math.cos(s.a), w, h);
      }
      ctx.globalAlpha = (up ? 1 : s.kind === 'king' ? 0.86 : 0.66) * s.fade;
      ctx.drawImage(img, -w * pivot, -h / 2, w, h);
      ctx.restore();
    }
    ctx.globalAlpha = 0.3;
    ctx.drawImage(light, POND.x - 30 + Math.sin(clock * 0.33) * 24, POND.y - 30 + Math.cos(clock * 0.27) * 20, POND.w + 60, POND.h + 60);
    ctx.drawImage(light, POND.x - 30 + Math.cos(clock * 0.29) * 26, POND.y - 30 + Math.sin(clock * 0.37) * 22, POND.w + 60, POND.h + 60);
    ctx.globalAlpha = 1;
    for (const o of rings) {
      ctx.strokeStyle = `rgba(225,255,246,${o.a * (1 - o.t)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(o.x, o.y, 4 + o.r * o.t, (4 + o.r * o.t) * 0.5, 0, 0, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTackle(r) {
    const color = r.i ? '#e2582c' : '#2f86d1';
    const rest = { x: r.hx + (r.i ? 26 : -26), y: 432 };
    if (r.state === 'idle' || r.state === 'bait') {
      const k = r.state === 'bait' ? 0.5 : 0;
      drawRod(ctx, r.hx, r.hy, rest.x, rest.y + k * 20, rest.x + Math.sin(clock * 2 + r.i) * 3, rest.y + 46 + k * 20, 0, color);
      drawBait(rest.x + Math.sin(clock * 2 + r.i) * 3, rest.y + 50 + k * 20);
      return;
    }
    const tipX = r.hx + (r.fx - r.hx) * 0.8;
    const tipY = r.hy + (r.fy - r.hy) * 0.8 - 44;
    if (r.state === 'cast') {
      const k = ease(r.t / 0.38);
      const x = rest.x + (r.fx - rest.x) * k;
      const y = rest.y + 46 + (r.fy - rest.y - 46) * k - Math.sin(k * Math.PI) * 70;
      drawRod(ctx, r.hx, r.hy, rest.x + (tipX - rest.x) * k, rest.y + (tipY - rest.y) * k, x, y - 20, -0.4 * Math.sin(k * Math.PI), color);
      drawFloat(ctx, x, y, 0, 0, color);
      return;
    }
    if (r.state === 'lift') {
      // 拉出水面，劃一道弧線飛進桶子
      const k = ease(r.t / 0.72);
      const gx = r.junk ? 40 : 180;
      const gy = r.junk ? 300 : 552;
      const x = r.fx + (gx - r.fx) * k;
      const y = r.fy + (gy - r.fy) * k - Math.sin(k * Math.PI) * 120;
      drawRod(ctx, r.hx, r.hy, tipX + (r.hx - tipX) * k * 0.7, tipY - 40 * Math.sin(k * Math.PI), x, y - 16, 1 - k, color);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-Math.PI / 2 + Math.sin(r.t * 26) * 0.5);
      if (r.junk) drawFish(ctx, 1.35, r.t * 8);
      else {
        const s = r.prey;
        drawShrimp(ctx, KINDS[s.kind].size * 1.25, Math.sin(r.t * 30) * 1.4, { big: s.kind === 'big', king: s.kind === 'king', curl: 0.5 + 0.5 * Math.sin(r.t * 34) });
      }
      ctx.restore();
      return;
    }
    const pull2 = r.state === 'fight' ? 1.3 + 0.4 * Math.sin(clock * 30) : r.sink ? 0.45 : 0;
    drawRod(ctx, r.hx, r.hy, tipX, tipY + pull2 * 12, r.fx, r.fy - Math.max(0, 24 - r.dip), pull2, color);
    if (r.state === 'wait') {
      if (r.sink && r.dip >= FULL - 4) {
        // 整支沉下去：水面上只剩一圈漩渦
        const b = 0.5 + 0.5 * Math.sin(clock * 16);
        ctx.strokeStyle = `rgba(255,240,150,${0.55 + 0.45 * b})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(r.fx, r.fy, 17 + b * 4, 9 + b * 2, 0, 0, 7);
        ctx.stroke();
      }
      drawFloat(ctx, r.fx, r.fy, r.dip, r.tilt, color);
      if (r.bare) text('沒餌', r.fx, r.fy + 20, 12, '#ffd9cf');
    } else if (r.state === 'fight') {
      const f = r.fight;
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(6,30,34,.6)';
      ctx.beginPath();
      ctx.arc(r.fx, r.fy, 40, 0, 7);
      ctx.stroke();
      ctx.strokeStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(r.fx, r.fy, 40, -Math.PI / 2, -Math.PI / 2 + (f.got / f.need) * Math.PI * 2);
      ctx.stroke();
      const z = 1 + 0.12 * Math.sin(clock * 24);
      label('連點！', r.fx, r.fy + 72, 24, f.t > f.limit * 0.65 ? '#ff9a8a' : '#ffffff', z);
    }
  }

  function drawBait(x, y) {
    ctx.fillStyle = '#e58a5a';
    ctx.beginPath();
    ctx.ellipse(x, y, 4.4, 3, 0.5, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#cfd6da';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x + 1, y + 3, 3.6, -0.4, 2.7);
    ctx.stroke();
  }

  function drawHud() {
    box(8, 7, 164, 34, 11, 'rgba(6,24,30,.72)');
    text(`${Math.round(shown)} 克`, 18, 32, 22, '#ffe066', 'left');
    text(`${count} 隻`, 162, 31, 15, '#d7f5ee', 'right');
    const low = left <= 10 && phase === 'play';
    box(180, 7, 122, 34, 11, 'rgba(6,24,30,.72)');
    box(190, 28, 102, 6, 3, 'rgba(255,255,255,.2)');
    box(190, 28, Math.max(2, 102 * (left / TIME)), 6, 3, low ? '#ff6b5a' : '#6fe0b8');
    text(`剩 ${Math.ceil(left)} 秒`, 241, 24, 14, low ? '#ff9a8a' : '#ffffff');
  }

  function drawEnd() {
    const k = Math.min(1, clock / 0.35);
    ctx.fillStyle = `rgba(14,9,6,${0.8 * k})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    drawGrill(ctx, WIDTH, 330, count, clock);
    label(count ? '鹽烤蝦上桌！' : '今天蝦子休假…', WIDTH / 2, 142, 36, '#ffe066');
    text(`釣到 ${count} 隻`, WIDTH / 2, 190, 22, '#ffffff');
    if (heaviest) text(`最大的一隻 ${heaviest} 克`, WIDTH / 2, 220, 18, '#ffe9c4');
    if (bestCombo > 2) text(`最多連續 ${bestCombo} 隻`, WIDTH / 2, 247, 18, '#a5f3c8');
    const total = Math.round(score * Math.min(1, clock / 0.9));
    label(`${total} 克`, WIDTH / 2, 508, 46, '#ffffff');
    if (clock > 1.4) text('點一下看成績', WIDTH / 2, 560, 16, 'rgba(255,255,255,.8)');
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(hall, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (phase === 'grill') {
      drawEnd();
      return;
    }
    drawWater();
    drawBucket(ctx, 180, 574, count, Math.sin(shake * 40) * shake * 0.25);
    for (const r of rods) drawTackle(r);
    for (const d of drops) {
      ctx.fillStyle = `rgba(225,255,246,${1 - d.t / d.life})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, 7);
      ctx.fill();
    }
    drawHud();
    if (!casts && phase === 'play') {
      // 第一次：指一隻蝦子教玩家往哪裡點
      const s = herd[0];
      if (s) {
        const b = (clock * 1.1) % 1;
        ctx.strokeStyle = `rgba(255,240,150,${1 - b})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 16 + b * 26, 0, 7);
        ctx.stroke();
      }
    }
    for (const n of notes) {
      ctx.globalAlpha = clamp((n.life - n.t) / 0.3, 0, 1);
      label(n.str, n.x, n.y - n.t * 14, n.size, n.color, n.t < 0.12 ? 0.6 + (n.t / 0.12) * 0.45 : 1);
      ctx.globalAlpha = 1;
    }
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.remove();
    },
    handleInput
  };
}
