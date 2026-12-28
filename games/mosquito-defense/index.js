import { createRetroCanvas } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { drawBlades, drawBug, drawGrandpa, drawHome, drawTool, mid, write } from './art.js';
import { BUGS, CELL, COLS, MAPS, ROWS, statOf, TOOL_IDS, TOOLS, TOP, toughness, upCost, waveOf } from './rules.js';

/**
 * 夏夜蚊子大作戰 (Mosquito Defense)
 * - 蚊子從紗窗的破洞飛進來，沿著路線飛去叮睡覺的阿公；在路邊放道具把牠們打掉
 * - 打掉蚊子拿零用錢，可以再買、可以升級；每 10 波來一次蚊王，沒有終點
 * - 阿公被叮 10 包就醒了，遊戲結束；三張地圖，越難分數倍數越高
 * - 數字都在 rules.js、圖案在 art.js
 */
export function createMosquitoDefenseGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 640;
  const LIVES = 10;
  const REST = 10; // 兩波中間休息幾秒
  const BOT = TOP + ROWS * CELL; // 下面櫃子的上緣

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const scale = canvas.width / WIDTH;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#1a1430');
  const bugPics = {};
  for (const id of Object.keys(BUGS)) {
    const z = BUGS[id].size;
    bugPics[id] = [0, 1].map((f) =>
      createSheet(38 * z, 30 * z, scale, (g, w, h) => {
        g.translate(w / 2, h / 2);
        g.scale(z, z);
        drawBug(g, id, f);
      })
    );
  }
  const toolPics = {};
  for (const id of TOOL_IDS) {
    toolPics[id] = [1, 2, 3].map((lv) =>
      createSheet(44, 44, scale, (g) => {
        g.translate(22, 22);
        drawTool(g, id, lv);
        if (id === 'fan') drawBlades(g, 0.5, lv);
      })
    );
  }

  let phase = 'pick'; // pick 選地圖 → play → over → end
  let phaseT = 0;
  let clock = 0;
  let mapAt = 0;
  let map = MAPS[0];
  let home = null;
  let roads = [];
  let taken = null; // 每一格：1 不能放、道具物件、或 0
  let wave = 0;
  let line = []; // 這一波還沒出來的蚊子
  let resting = true;
  let rest = -1; // 倒數幾秒自動開始，-1 表示等玩家按
  let bugs = [];
  let tools = [];
  let lives = LIVES;
  let cash = 0;
  let score = 0;
  let kills = 0;
  let fast = false;
  let card = null; // 手上拿著的道具
  let cell = null; // 先點了空格
  let chosen = null; // 點到放好的道具
  let drag = null;
  let cursor = [4, 6];
  let usingKeys = false;
  let fx = [];
  let notes = [];
  let bits = [];
  let ouch = 0;
  let tell = 0; // 剛選了道具，說明它有什麼用

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  function note(str, x, y, color, size = 18, life = 1.1, slot = '') {
    if (slot) notes = notes.filter((n) => n.slot !== slot);
    notes.push({ str, x: clamp(x, 60, WIDTH - 60), y, color, size, life, t: 0, slot });
  }

  // ==================== 地圖 ====================
  function prepare(i) {
    mapAt = i;
    map = MAPS[i];
    const m = map;
    home = createSheet(WIDTH, HEIGHT, scale, (g) => drawHome(g, WIDTH, HEIGHT, m));
    taken = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    for (const [c, r] of map.block) taken[r][c] = 1;
    roads = map.paths.map((p) => {
      const pts = p.map(([c, r]) => mid(c, r));
      pts[0][1] -= 34;
      const out = [{ x: pts[0][0], y: pts[0][1], at: 0 }];
      for (let k = 1; k < pts.length; k++) out.push({ x: pts[k][0], y: pts[k][1], at: out[k - 1].at + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) });
      for (let k = 1; k < p.length; k++) {
        const [c0, r0] = p[k - 1];
        const [c1, r1] = p[k];
        const n = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0));
        for (let q = 0; q <= n; q++) taken[r0 + Math.sign(r1 - r0) * q][c0 + Math.sign(c1 - c0) * q] = 1;
      }
      // 阿公的床佔三格
      const [c, r] = p[p.length - 1];
      for (const d of [-1, 0, 1]) taken[r][c + d] = 1;
      return out;
    });
  }

  function begin(i) {
    prepare(i);
    wave = kills = score = 0;
    line = [];
    bugs = [];
    tools = [];
    fx = [];
    notes = [];
    bits = [];
    lives = LIVES;
    cash = map.cash;
    resting = true;
    rest = -1;
    card = 'racket';
    cell = chosen = drag = null;
    cursor = [4, 5];
    ouch = 0;
    phase = 'play';
    phaseT = 0;
    onScore(0);
    sfx.powerup();
  }

  function resetGame() {
    clock = 0;
    fast = false;
    usingKeys = false;
    phase = 'pick';
    phaseT = 0;
    notes = [];
    onScore(0);
  }

  // ==================== 一波一波的蚊子 ====================
  function callWave() {
    if (phase !== 'play' || !resting) return;
    if (rest > 1) {
      const tip = Math.ceil(rest);
      cash += tip;
      note(`提早開始 +${tip} 元`, 130, 590, '#ffe066', 17);
    }
    wave++;
    resting = false;
    line = [];
    for (const [id, n, gap, late] of waveOf(wave)) for (let i = 0; i < n; i++) line.push({ id, t: late + i * gap, road: roads.length > 1 ? i % 2 : 0 });
    line.sort((a, b) => a.t - b.t);
    phaseT = 0;
    if (wave % 10 === 0) {
      note('蚊王來了！', 180, 250, '#ff9ae8', 38, 2);
      sfx.gong();
    } else note(`第 ${wave} 波`, 180, 250, '#ffffff', 32, 1.2);
    sfx.note(520, 0.3, 0.04);
  }

  function hatch(id, road, s = 0) {
    const k = BUGS[id];
    const hp = k.hp * toughness(wave);
    const at = roads[road][0];
    bugs.push({ id, hp, max: hp, s, road, v: k.v * rand(0.94, 1.06), x: at.x, y: at.y, a: Math.PI / 2, ox: rand(-8, 8), oy: rand(-8, 8), slow: 0, calm: 0, hurt: 0, born: 5, f: rand(0, 2) });
  }

  function spot(road, s) {
    const p = roads[road];
    for (let i = 1; i < p.length; i++) {
      if (s <= p[i].at) {
        const k = (s - p[i - 1].at) / (p[i].at - p[i - 1].at);
        return { x: p[i - 1].x + (p[i].x - p[i - 1].x) * k, y: p[i - 1].y + (p[i].y - p[i - 1].y) * k };
      }
    }
    return null;
  }

  function hit(b, dmg, soft = false) {
    const k = BUGS[b.id];
    if (k.armor && !soft) dmg = Math.max(dmg * 0.25, dmg - k.armor * toughness(wave) ** 0.5);
    b.hp -= dmg;
    b.hurt = 0.12;
    if (b.hp > 0 || b.gone) return;
    b.gone = true;
    kills++;
    cash += k.cash;
    const pts = Math.round(k.cash * 2 * map.times * (1 + wave * 0.05));
    score += pts;
    onScore(score);
    const big = b.id === 'king';
    for (let i = 0; i < (big ? 26 : 5); i++) bits.push({ x: b.x, y: b.y, vx: rand(-80, 80) * (big ? 2 : 1), vy: rand(-90, 30) * (big ? 2 : 1), t: 0, life: rand(0.3, 0.6), r: rand(1.4, 3), c: b.id === 'fat' ? '#ff4a4a' : big ? '#d98aff' : '#c9d0ea' });
    if (bits.length > 120) bits.splice(0, bits.length - 120);
    if (k.cash >= 8) note(`+${k.cash}`, b.x, b.y - 10, '#ffe066', big ? 26 : 14, 0.8);
    if (big) {
      sfx.win();
      sfx.cheer();
    } else sfx.blip();
  }

  // ==================== 道具 ====================
  function target(t, st) {
    // 專挑飛最前面的；青蛙先打最硬的
    let best = null;
    let top = -1;
    for (const b of bugs) {
      if (b.gone || b.y < TOP - 6 || Math.hypot(b.x - t.x, b.y - t.y) > st.range + 4) continue;
      const last = roads[b.road];
      const v = t.id === 'frog' ? b.hp : b.s - last[last.length - 1].at + 9999;
      if (v > top) {
        top = v;
        best = b;
      }
    }
    return best;
  }

  function work(t, dt) {
    const st = statOf(t.id, t.lv);
    t.kick = Math.max(0, t.kick - dt * 5);
    if (t.id === 'coil') {
      for (const b of bugs) {
        if (b.gone || Math.hypot(b.x - t.x, b.y - t.y) > st.range) continue;
        b.slow = Math.max(b.slow, st.slow * (BUGS[b.id].calm ? 0.4 : 1));
        b.hp -= st.dps * dt;
        if (b.hp <= 0) hit(b, 0, true);
      }
      return;
    }
    t.wait -= dt;
    if (t.wait > 0) return;
    const b = target(t, st);
    if (!b) return;
    t.wait = st.every;
    t.kick = 1;
    t.a = Math.atan2(b.y - t.y, b.x - t.x);
    if (t.id === 'racket') {
      fx.push({ kind: 'swat', x: b.x, y: b.y, t: 0, life: 0.18 });
      hit(b, st.dmg);
      sfx.tick();
    } else if (t.id === 'frog') {
      fx.push({ kind: 'lick', x: t.x, y: t.y - 4, to: [b.x, b.y], t: 0, life: 0.2 });
      hit(b, st.dmg);
      sfx.jump();
    } else if (t.id === 'lamp') {
      // 電光從一隻跳到下一隻
      const path = [[t.x, t.y - 4]];
      const done = new Set();
      let at = b;
      for (let i = 0; i < st.chain && at; i++) {
        done.add(at);
        path.push([at.x, at.y]);
        const from = at;
        hit(from, st.dmg * (from.id === 'moth' ? 1.7 : 1));
        at = bugs.find((o) => !o.gone && !done.has(o) && Math.hypot(o.x - from.x, o.y - from.y) < 52);
      }
      fx.push({ kind: 'zap', path, seed: Math.random() * 99, t: 0, life: 0.22 });
      sfx.laser();
    } else {
      // 吹回去；同一隻四秒多之內不會再被吹
      fx.push({ kind: 'wind', x: t.x, y: t.y - 4, a: t.a, r: st.range, t: 0, life: 0.5 });
      for (const o of bugs) {
        if (o.gone || Math.hypot(o.x - t.x, o.y - t.y) > st.range) continue;
        hit(o, st.dmg);
        if (o.calm <= 0) {
          o.s = Math.max(0, o.s - st.push * (o.id === 'king' ? 0.35 : o.id === 'roach' ? 0.5 : 1));
          o.calm = 4.5;
        }
      }
      sfx.rumble(0.25, 0.05);
    }
  }

  const free = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && !taken[r][c];

  function build(id, c, r) {
    if (!free(c, r)) return false;
    const [x, y] = mid(c, r);
    if (cash < TOOLS[id].cost) {
      note(`還差 ${TOOLS[id].cost - cash} 元`, x, y - 16, '#ffc0b5', 18, 1.1, 'cash');
      sfx.hurt();
      return false;
    }
    cash -= TOOLS[id].cost;
    const t = { id, lv: 1, c, r, x, y, wait: 0.2, a: 0, kick: 1, spent: TOOLS[id].cost, turn: 0 };
    tools.push(t);
    taken[r][c] = t;
    cell = null;
    for (let i = 0; i < 8; i++) bits.push({ x, y: y + 10, vx: rand(-60, 60), vy: rand(-50, -10), t: 0, life: 0.4, r: rand(1.5, 3), c: '#e8dcc4' });
    sfx.knock(0.7, 0.7);
    return true;
  }

  function upgrade(t) {
    if (!t || t.lv >= 3) return;
    const need = upCost(t.id, t.lv + 1);
    if (cash < need) {
      note(`還差 ${need - cash} 元`, t.x, t.y - 16, '#ffc0b5', 18, 1.1, 'cash');
      sfx.hurt();
      return;
    }
    cash -= need;
    t.spent += need;
    t.lv++;
    t.kick = 1;
    note(t.lv === 3 ? '最高級！' : '升級！', t.x, t.y - 16, '#a5f3c8', 19);
    sfx.powerup();
  }

  function sell(t) {
    if (!t) return;
    cash += Math.floor(t.spent * 0.7);
    tools.splice(tools.indexOf(t), 1);
    taken[t.r][t.c] = 0;
    if (chosen === t) chosen = null;
    sfx.coin();
  }

  // ==================== 每一格 ====================
  function step(dt) {
    if (line.length) {
      while (line.length && line[0].t <= phaseT) {
        const n = line.shift();
        hatch(n.id, n.road);
      }
    }
    for (const b of bugs) b.slow = 0;
    for (const t of tools) work(t, dt);
    for (const b of bugs) {
      if (b.gone) continue;
      b.hurt = Math.max(0, b.hurt - dt);
      b.calm -= dt;
      b.s += b.v * (1 - b.slow) * dt;
      b.f += dt * 26;
      if (b.id === 'king' && (b.born -= dt) < 0) {
        // 蚊王沿路生小蚊子
        b.born = 5;
        for (let i = 0; i < 2; i++) hatch('quick', b.road, Math.max(0, b.s - 10 - i * 9));
      }
      const p = spot(b.road, b.s);
      if (!p) {
        b.gone = true;
        const n = BUGS[b.id].bite;
        lives = Math.max(0, lives - n);
        ouch = 0.8;
        note(n > 1 ? `被咬 ${n} 包！` : '被叮一包！', 180, BOT - 62, '#ff9a8a', 22, 1.1, 'ouch');
        sfx.hurt();
        continue;
      }
      const x = p.x + b.ox + Math.sin(clock * 5 + b.oy) * 2;
      const y = p.y + b.oy + Math.cos(clock * 6 + b.ox) * 2;
      const k = Math.min(1, dt * 9);
      const [mx, my] = [(x - b.x) * k, (y - b.y) * k];
      b.x += mx;
      b.y += my;
      if (Math.hypot(mx, my) > 0.02) {
        const d = Math.atan2(my, mx) - b.a;
        b.a += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 8);
      }
    }
    bugs = bugs.filter((b) => !b.gone);
    if (!lives) {
      phase = 'over';
      phaseT = 0;
      sfx.gong();
      return;
    }
    if (!resting && !line.length && !bugs.length) {
      resting = true;
      rest = REST;
      const gift = 12 + wave * 3;
      const pts = Math.round(20 * wave * map.times);
      cash += gift;
      score += pts;
      onScore(score);
      note(`第 ${wave} 波守住了！+${gift} 元`, 180, 250, '#a5f3c8', 24, 1.6);
      sfx.win();
    }
  }

  function update(dt) {
    clock += dt;
    ouch = Math.max(0, ouch - dt);
    tell = Math.max(0, tell - dt);
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    for (const f of fx) f.t += dt;
    fx = fx.filter((f) => f.t < f.life);
    for (const b of bits) {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 160 * dt;
    }
    bits = bits.filter((b) => b.t < b.life);
    if (phase !== 'play') {
      phaseT += dt;
      if (phase === 'over' && phaseT > 5) finish();
      return;
    }
    if (resting && rest > 0) {
      rest -= dt;
      if (rest <= 0) {
        rest = 0;
        callWave();
      }
    }
    for (let i = 0; i < (fast ? 2 : 1) && phase === 'play'; i++) {
      phaseT += dt;
      step(dt);
    }
  }

  function finish() {
    if (phase === 'end') return;
    phase = 'end';
    loop.stop();
    onGameOver(score, `${map.name} · 撐到第 ${wave} 波 · 打掉 ${kills} 隻`);
  }

  // ==================== 操作 ====================
  const CARD = (i) => ({ x: 6 + i * 70, y: BOT + 10, w: 66, h: 78 });
  const WAVE = { x: 6, y: BOT + 98, w: 244, h: 42 };
  const FAST = { x: 258, y: BOT + 98, w: 96, h: 42 };
  const UP = { x: 186, y: BOT + 12, w: 164, h: 38 };
  const SELL = { x: 186, y: BOT + 54, w: 164, h: 34 };
  const MAP = (i) => ({ x: 24, y: 166 + i * 118, w: 312, h: 104 });
  const inside = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  function tapCell(c, r) {
    const t = taken[r]?.[c];
    if (t && t !== 1) {
      chosen = chosen === t ? null : t;
      cell = null;
      sfx.blip();
      return;
    }
    if (chosen) {
      chosen = null;
      if (!free(c, r)) return;
    }
    if (!free(c, r)) {
      cell = null;
      if (t === 1) note('這裡不能放', ...mid(c, r), '#ffc0b5', 16, 0.8, 'no');
      return;
    }
    if (card) build(card, c, r);
    else {
      cell = cell && cell[0] === c && cell[1] === r ? null : [c, r];
      sfx.blip();
    }
  }

  function tapAt(x, y) {
    if (phase === 'pick') {
      if (phaseT > 0.25) for (let i = 0; i < 3; i++) if (inside(x, y, MAP(i))) begin(i);
      return;
    }
    if (phase === 'over') {
      if (phaseT > 1) finish();
      return;
    }
    if (phase !== 'play') return;
    if (y < BOT) {
      if (y > TOP) tapCell(Math.floor(x / CELL), Math.floor((y - TOP) / CELL));
      return;
    }
    if (inside(x, y, WAVE)) callWave();
    else if (inside(x, y, FAST)) {
      fast = !fast;
      sfx.blip();
    } else if (chosen) {
      if (inside(x, y, UP)) upgrade(chosen);
      else if (inside(x, y, SELL)) sell(chosen);
      else chosen = null;
    } else {
      const i = TOOL_IDS.findIndex((_, k) => inside(x, y, CARD(k)));
      if (i < 0) return;
      const id = TOOL_IDS[i];
      if (cell) build(id, ...cell);
      else {
        card = card === id ? null : id;
        tell = card ? 2.2 : 0;
      }
      sfx.blip();
    }
  }

  function onDown(e) {
    e.preventDefault?.();
    if ((e.button ?? 0) > 0) return;
    usingKeys = false;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    // 按在道具上可以直接拖到地圖上放
    if (phase === 'play' && !chosen && !cell) {
      const i = TOOL_IDS.findIndex((_, k) => inside(x, y, CARD(k)));
      if (i >= 0) drag = { id: TOOL_IDS[i], x, y, moved: false };
    }
    tapAt(x, y);
  }
  function onMove(e) {
    const p = toLocalCoords(e.clientX, e.clientY);
    if (!drag) {
      if (e.pointerType === 'mouse' && phase === 'play' && p.y > TOP && p.y < BOT) hover = [Math.floor(p.x / CELL), Math.floor((p.y - TOP) / CELL)];
      else hover = null;
      return;
    }
    drag.x = p.x;
    drag.y = p.y;
    if (p.y < BOT - 4) drag.moved = true;
  }
  function onUp() {
    const d = drag;
    drag = null;
    if (!d?.moved || phase !== 'play' || d.y > BOT) return;
    // 手指會擋住，實際放在手指上面一點
    const [c, r] = [Math.floor(d.x / CELL), Math.floor((d.y - 26 - TOP) / CELL)];
    if (free(c, r)) build(d.id, c, r);
    card = d.id;
  }
  let hover = null;
  const onCancel = () => {
    drag = null;
  };
  const onKey = (e) => {
    if (e.repeat || phase !== 'play') return;
    const i = /^(Digit|Numpad)[1-5]$/.test(e.code) ? Number(e.code.slice(-1)) - 1 : -1;
    const at = taken[cursor[1]][cursor[0]];
    if (i >= 0) {
      card = TOOL_IDS[i];
      tell = 2.2;
      chosen = null;
      usingKeys = true;
      sfx.blip();
    } else if (e.code === 'KeyN') callWave();
    else if (e.code === 'KeyF') fast = !fast;
    else if (e.code === 'KeyX' && at && at !== 1) sell(at);
  };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('keydown', onKey);

  /** 鍵盤：方向鍵移動、空白鍵放道具或升級、1～5 換道具、N 下一波、X 賣掉、F 加速 */
  function handleInput(action, pressed) {
    if (!pressed) return;
    usingKeys = true;
    if (phase === 'pick') {
      if (action === 'up' || action === 'left') mapAt = (mapAt + 2) % 3;
      else if (action === 'down' || action === 'right') mapAt = (mapAt + 1) % 3;
      else if (phaseT > 0.25) begin(mapAt);
      if (action !== 'action') sfx.blip();
      return;
    }
    if (phase === 'over') {
      if (action === 'action') tapAt(-99, -99);
      return;
    }
    const [c, r] = cursor;
    if (action === 'left') cursor = [Math.max(0, c - 1), r];
    else if (action === 'right') cursor = [Math.min(COLS - 1, c + 1), r];
    else if (action === 'up') cursor = [c, Math.max(0, r - 1)];
    else if (action === 'down') cursor = [c, Math.min(ROWS - 1, r + 1)];
    else {
      const t = taken[r][c];
      if (t && t !== 1) upgrade(t);
      else if (!t) build(card || 'racket', c, r);
      else if (resting) callWave();
    }
    const t = taken[cursor[1]][cursor[0]];
    chosen = t && t !== 1 ? t : null;
  }

  // ==================== 畫面 ====================
  function box(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function ring(x, y, r, color, line = 'rgba(255,255,255,.65)') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  function drawFx(f) {
    const k = f.t / f.life;
    ctx.globalAlpha = 1 - k * k;
    ctx.lineCap = ctx.lineJoin = 'round';
    if (f.kind === 'swat') {
      ctx.strokeStyle = '#fff6a8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + 0.4;
        ctx.moveTo(f.x + Math.cos(a) * 5, f.y + Math.sin(a) * 5);
        ctx.lineTo(f.x + Math.cos(a) * (8 + k * 9), f.y + Math.sin(a) * (8 + k * 9));
      }
      ctx.stroke();
    } else if (f.kind === 'lick') {
      const m = k < 0.5 ? 1 : 2 - k * 2;
      ctx.strokeStyle = '#ff6f8f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x + (f.to[0] - f.x) * m, f.y + (f.to[1] - f.y) * m);
      ctx.stroke();
      ctx.fillStyle = '#ff4f78';
      ctx.beginPath();
      ctx.arc(f.x + (f.to[0] - f.x) * m, f.y + (f.to[1] - f.y) * m, 4, 0, 7);
      ctx.fill();
    } else if (f.kind === 'zap') {
      for (const [w, c] of [[5, 'rgba(190,130,255,.55)'], [2, '#ffffff']]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        f.path.forEach(([x, y], i) => {
          if (!i) return ctx.moveTo(x, y);
          const [px, py] = f.path[i - 1];
          for (let q = 1; q < 5; q++) {
            const j = Math.sin(f.seed + i * 7 + q * 2.7 + Math.floor(f.t * 40)) * 6;
            ctx.lineTo(px + ((x - px) * q) / 5 - ((y - py) / 60) * j, py + ((y - py) * q) / 5 + ((x - px) / 60) * j + j * 0.4);
          }
          return ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(225,245,255,.8)';
      ctx.lineWidth = 2.6;
      for (const o of [0, 0.22, 0.44]) {
        const r = f.r * Math.min(1, k + o) * 0.95;
        ctx.beginPath();
        ctx.arc(f.x, f.y, Math.max(6, r), f.a - 0.55, f.a + 0.55);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawTools() {
    for (const t of tools) {
      if (t.id !== 'coil') continue;
      // 蚊香的煙
      const st = statOf('coil', t.lv);
      ctx.strokeStyle = 'rgba(230,245,235,.24)';
      ctx.lineWidth = 7;
      for (let i = 0; i < 3; i++) {
        const k = (clock * 0.22 + i / 3) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI);
        ctx.beginPath();
        ctx.arc(t.x, t.y, 8 + (st.range - 10) * k, i * 2 + clock * 0.5, i * 2 + clock * 0.5 + 4.4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const t of tools) {
      ctx.save();
      ctx.translate(t.x, t.y);
      if (t.id === 'racket') ctx.rotate(Math.sin(t.kick * Math.PI) * (Math.cos(t.a) < 0 ? -0.7 : 0.7));
      else if (t.id !== 'fan' && t.id !== 'coil') ctx.scale(1 + t.kick * 0.1, 1 - t.kick * 0.1);
      ctx.drawImage(toolPics[t.id][t.lv - 1], -22, -22, 44, 44);
      if (t.id === 'fan') {
        t.turn += 0.22 + t.kick * 0.5;
        drawBlades(ctx, t.turn, t.lv);
      }
      ctx.restore();
    }
  }

  function drawBugs() {
    for (const b of bugs) {
      const z = BUGS[b.id].size;
      const [w, h] = [38 * z, 30 * z];
      const pic = bugPics[b.id][Math.floor(b.id === 'roach' ? b.f * 0.4 : b.id === 'moth' ? b.f * 0.5 : b.f) & 1];
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#0a0618';
      ctx.beginPath();
      ctx.ellipse(b.x + 2, b.y + (b.id === 'roach' ? 3 : 10), 8 * z, 3.4 * z, 0, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      if (b.hurt) ctx.scale(1.14, 0.9);
      ctx.drawImage(pic, -w / 2, -h / 2, w, h);
      ctx.restore();
      if (b.hp < b.max) {
        const l = 9 + 7 * z;
        ctx.fillStyle = 'rgba(10,6,20,.75)';
        ctx.fillRect(b.x - l / 2 - 1, b.y - 11 * z - 4, l + 2, 5);
        ctx.fillStyle = b.hp > b.max * 0.45 ? '#6fe08a' : '#ff7a5a';
        ctx.fillRect(b.x - l / 2, b.y - 11 * z - 3, l * clamp(b.hp / b.max, 0, 1), 3);
      }
    }
  }

  /** 要放的位置：綠色可以、紅色不行，並畫出範圍 */
  function drawGhost() {
    let at = null;
    let id = card;
    if (drag?.moved && drag.y < BOT) {
      at = [Math.floor(drag.x / CELL), Math.floor((drag.y - 26 - TOP) / CELL)];
      id = drag.id;
    } else if (usingKeys) at = cursor;
    else if (hover && card && !chosen) at = hover;
    else if (cell) at = cell;
    if (!at || at[0] < 0 || at[1] < 0 || at[0] >= COLS || at[1] >= ROWS) return;
    const [x, y] = mid(...at);
    const ok = free(...at);
    const own = taken[at[1]][at[0]];
    if (id && ok) ring(x, y, TOOLS[id].range, 'rgba(120,255,170,.13)');
    ctx.strokeStyle = usingKeys ? '#35a0ff' : ok ? '#8dffb5' : own !== 1 ? '#ffffff' : '#ff8a7a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x - 18, y - 18, 36, 36, 8);
    ctx.stroke();
    if (id && ok && !(cell && !drag)) {
      ctx.globalAlpha = 0.62;
      ctx.drawImage(toolPics[id][0], x - 22, y - 22, 44, 44);
      ctx.globalAlpha = 1;
    }
  }

  function drawHud() {
    box(6, 5, WIDTH - 12, 38, 12, 'rgba(20,14,40,.82)');
    write(ctx, wave ? `第 ${wave} 波` : map.name, 17, 30, 17, '#ffffff', 'left');
    // 阿公的包
    ctx.fillStyle = lives > 3 ? '#ff8a7a' : '#ff4a3a';
    ctx.beginPath();
    ctx.arc(134, 24, 8 + (lives <= 3 ? Math.sin(clock * 8) : 0), 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffd3cb';
    ctx.beginPath();
    ctx.arc(132, 21.5, 2.5, 0, 7);
    ctx.fill();
    write(ctx, `還能叮 ${lives} 包`, 147, 30, 14.5, lives > 3 ? '#ffd9d2' : '#ff9a8a', 'left');
    write(ctx, `$ ${cash}`, WIDTH - 18, 31, 20, '#ffe066', 'right');
  }

  function drawPanel() {
    if (chosen) {
      const t = chosen;
      ctx.drawImage(toolPics[t.id][t.lv - 1], 12, BOT + 22, 52, 52);
      write(ctx, TOOLS[t.id].name, 72, BOT + 36, 18, '#ffffff', 'left');
      write(ctx, t.lv === 3 ? '最高級' : `第 ${t.lv} 級`, 72, BOT + 57, 14, '#ffe066', 'left');
      write(ctx, TOOLS[t.id].text, 12, BOT + 88, 12, '#cbbfe0', 'left', 700);
      const need = t.lv < 3 ? upCost(t.id, t.lv + 1) : 0;
      const can = need && cash >= need;
      box(UP.x, UP.y, UP.w, UP.h, 12, can ? '#2fa866' : '#5b5270');
      write(ctx, need ? `升級 $${need}` : '不能再升了', UP.x + UP.w / 2, UP.y + 26, 18, can ? '#ffffff' : 'rgba(255,255,255,.6)');
      box(SELL.x, SELL.y, SELL.w, SELL.h, 12, '#a8483c');
      write(ctx, `賣掉 +$${Math.floor(t.spent * 0.7)}`, SELL.x + SELL.w / 2, SELL.y + 23, 15.5, '#ffffff');
    } else {
      TOOL_IDS.forEach((id, i) => {
        const b = CARD(i);
        const can = cash >= TOOLS[id].cost;
        const on = card === id && !cell;
        box(b.x, b.y - (on ? 4 : 0), b.w, b.h, 11, on ? '#fff0b8' : can ? '#efe4d0' : '#6a5f78');
        if (on) {
          ctx.strokeStyle = '#ffb400';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        ctx.globalAlpha = can ? 1 : 0.5;
        ctx.drawImage(toolPics[id][0], b.x + 13, b.y - (on ? 4 : 0) + 1, 40, 40);
        ctx.globalAlpha = 1;
        write(ctx, TOOLS[id].name, b.x + b.w / 2, b.y + 54 - (on ? 4 : 0), 13.5, can || on ? '#3a2a4a' : '#cfc6dc');
        write(ctx, `$${TOOLS[id].cost}`, b.x + b.w / 2, b.y + 71 - (on ? 4 : 0), 14.5, can ? '#c0560a' : '#ff9a8a');
      });
    }
    const go = resting;
    const beat = go && rest < 0 && tools.length ? 2 + Math.sin(clock * 5) * 2 : 0;
    box(WAVE.x - beat, WAVE.y - beat, WAVE.w + beat * 2, WAVE.h + beat * 2, 13, go ? '#ff8a1e' : '#4a3d60');
    if (go) {
      const next = waveOf(wave + 1);
      write(ctx, rest > 0 ? `第 ${wave + 1} 波 ${Math.ceil(rest)}` : `開始第 ${wave + 1} 波`, WAVE.x + 14, WAVE.y + 28, 18, '#ffffff', 'left');
      const kinds = [...new Set(next.map((n) => n[0]))];
      kinds.forEach((id, i) => {
        const z = id === 'king' ? 1.9 : 1.25;
        ctx.drawImage(bugPics[id][1], WAVE.x + 152 + i * 34 + (id === 'king' ? -6 : 0), WAVE.y + 21 - 12 * z, 30 * z, 24 * z);
      });
    } else write(ctx, `還有 ${line.length + bugs.length} 隻`, WAVE.x + WAVE.w / 2, WAVE.y + 28, 17, '#d9cdec');
    box(FAST.x, FAST.y, FAST.w, FAST.h, 13, fast ? '#35a0ff' : '#4a3d60');
    write(ctx, fast ? '▶▶ 兩倍' : '▶ 正常', FAST.x + FAST.w / 2, FAST.y + 28, 16, '#ffffff');
  }

  function drawPick() {
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#1b1a44');
    bg.addColorStop(1, '#4a3a78');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#fff3b8';
    ctx.beginPath();
    ctx.arc(306, 60, 25, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#23224f';
    ctx.beginPath();
    ctx.arc(296, 53, 22, 0, 7);
    ctx.fill();
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(clock * 2 + i)})`;
      ctx.fillRect((i * 97) % 360, (i * 53) % 150, 2, 2);
    }
    label('夏夜蚊子大作戰', 180, 92, 33, '#ffe066');
    write(ctx, '別讓蚊子吵醒阿公！選一個地方', 180, 132, 16, '#ffffff');
    for (let i = 0; i < 4; i++) {
      const x = ((clock * (34 + i * 9) + i * 130) % 440) - 40;
      ctx.drawImage(bugPics[i % 2 ? 'quick' : 'small'][Math.floor(clock * 26 + i) & 1], x, 34 + i * 26 + Math.sin(clock * 3 + i * 2) * 9, 38, 30);
    }
    MAPS.forEach((m, i) => {
      const b = MAP(i);
      box(b.x, b.y + 4, b.w, b.h, 18, 'rgba(0,0,0,.35)');
      box(b.x, b.y, b.w, b.h, 18, '#fff3da');
      if (usingKeys && mapAt === i) {
        ctx.strokeStyle = '#35a0ff';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      // 小地圖
      box(b.x + 10, b.y + 9, 72, 86, 10, ['#5b4a7a', '#40606e', '#7e4c3d'][i]);
      ctx.strokeStyle = ['#b9b0ec', '#a8d8e0', '#e0c49a'][i];
      ctx.lineWidth = 6;
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const p of m.paths) {
        ctx.beginPath();
        p.forEach(([c, r], k) => {
          const [x, y] = [b.x + 16 + c * 7.5, b.y + 15 + r * 7.4];
          if (k) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        });
        ctx.stroke();
      }
      write(ctx, m.name, b.x + 96, b.y + 36, 21, '#3a2a4a', 'left');
      write(ctx, m.text, b.x + 96, b.y + 60, 13.5, '#7a6888', 'left', 700);
      write(ctx, `分數 × ${m.times}`, b.x + 96, b.y + 85, 15.5, '#c0560a', 'left');
      box(b.x + b.w - 62, b.y + 14, 50, 25, 12, ['#3f9c5c', '#e08a1e', '#d0392b'][i]);
      write(ctx, m.tag, b.x + b.w - 37, b.y + 32, 14, '#ffffff');
    });
    write(ctx, '在路邊放蚊香、電蚊拍，打掉蚊子賺錢再升級', 180, 552, 14, '#e4daf5', 'center', 700);
    write(ctx, '阿公被叮 10 包就會醒來', 180, 576, 14, '#ffb3a7', 'center', 700);
  }

  function render() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (phase === 'pick') {
      drawPick();
      return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(home, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (card && !chosen && phase === 'play' && (drag?.moved || (resting && !tools.length))) {
      // 還不熟的時候標出哪裡可以放
      ctx.fillStyle = `rgba(140,255,180,${0.1 + 0.06 * Math.sin(clock * 4)})`;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (free(c, r)) ctx.fillRect(c * CELL + 4, TOP + r * CELL + 4, CELL - 8, CELL - 8);
    }
    if (chosen) ring(chosen.x, chosen.y, statOf(chosen.id, chosen.lv).range, 'rgba(255,240,150,.14)');
    const end = map.paths[0][map.paths[0].length - 1];
    const [gx, gy] = mid(...end);
    drawGrandpa(ctx, gx + (ouch ? Math.sin(clock * 50) * 2 : 0), gy, LIVES - lives, clock, ouch > 0);
    if (!ouch && phase === 'play') {
      const k = (clock * 0.5) % 1;
      ctx.globalAlpha = 1 - k;
      write(ctx, 'z', gx + 2 + k * 10, gy - 13 - k * 15, 11 + k * 6, '#ffffff');
      ctx.globalAlpha = 1;
    }
    drawTools();
    drawBugs();
    for (const f of fx) drawFx(f);
    for (const b of bits) {
      ctx.globalAlpha = 1 - b.t / b.life;
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (phase === 'play') drawGhost();
    drawHud();
    drawPanel();
    if (phase === 'play' && tell && card && !chosen) {
      ctx.globalAlpha = Math.min(1, tell * 4);
      box(180 - 122, BOT - 34, 244, 28, 14, 'rgba(255,240,184,.96)');
      write(ctx, `${TOOLS[card].name}：${TOOLS[card].text}`, 180, BOT - 14.5, 15, '#3a2a4a');
      ctx.globalAlpha = 1;
    }
    if (phase === 'play' && !wave && phaseT < 60) {
      const str = tools.length ? '再多放幾個，準備好就按開始' : cell ? '選下面的道具' : card ? '點路旁邊的格子放道具' : '先選下面的道具';
      box(180 - 128, BOT - 82, 256, 30, 15, 'rgba(20,14,40,.86)');
      write(ctx, str, 180, BOT - 61, 16, '#ffe9a8');
    }
    for (const n of notes) {
      ctx.globalAlpha = clamp((n.life - n.t) / 0.3, 0, 1);
      label(n.str, n.x, n.y - n.t * 14, n.size, n.color, n.t < 0.12 ? 0.6 + (n.t / 0.12) * 0.45 : 1);
      ctx.globalAlpha = 1;
    }
    if (phase === 'over' || phase === 'end') {
      const k = clamp(phaseT / 0.3, 0, 1);
      ctx.fillStyle = `rgba(16,10,34,${0.66 * k})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      box(32, 196, 296, 214, 20, '#fff3da');
      label('阿公醒了！', 180, 244, 34, '#ffe066');
      ctx.save();
      ctx.translate(180, 292);
      ctx.scale(1.5, 1.5);
      drawGrandpa(ctx, 0, 0, 10, clock, true);
      ctx.restore();
      write(ctx, `撐到第 ${wave} 波，打掉 ${kills} 隻`, 180, 354, 17, '#3a2a4a');
      write(ctx, `${score} 分`, 180, 389, 27, '#c0560a');
      if (phaseT > 1) write(ctx, '點一下看成績', 180, 440, 16, 'rgba(255,255,255,.9)');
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
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
      canvas.remove();
    },
    handleInput
  };
}
