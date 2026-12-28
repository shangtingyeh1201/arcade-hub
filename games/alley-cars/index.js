import { createRetroCanvas } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { createCars, drawAlley, drawBag, drawExit, drawNeighbor, LONG, SHORT } from './art.js';
import { LEVELS } from './levels.js';
import { fill, flip, parse, range, SIZE, solve } from './solver.js';

/**
 * 垃圾車讓一讓 (Alley Cars)
 * - 巷子停滿車，把車前後推開，讓垃圾車從上面開出去
 * - 沒有時間限制，但是總步數有限：每走一步用掉 1，過關會補充，用完就結束
 * - 每一題都有解（最少步數事先算好放在 levels.js），越後面越難
 */
export function createAlleyCarsGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 640;
  const CELL = 54;
  const GX = 18;
  const GY = 154;
  const FIRST = 30; // 一開始有幾步
  const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
  // 〈給愛麗絲〉：垃圾車來了
  const N = { B4: 493.9, C5: 523.3, D5: 587.3, Ds5: 622.3, E5: 659.3, A4: 440, C4: 261.6, E4: 329.6, Gs4: 415.3 };
  const TUNE = ['E5', 'Ds5', 'E5', 'Ds5', 'E5', 'B4', 'D5', 'C5', 'A4', '', '', 'C4', 'E4', 'A4', 'B4', '', '', 'E4', 'Gs4', 'B4', 'C5'];
  const BEAT = 0.135;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const scale = canvas.width / WIDTH;
  const label = createLabels(ctx, scale, '#33210f');
  const sprite = createCars(scale, CELL);
  const alley = createSheet(WIDTH, HEIGHT, scale, (g) => drawAlley(g, WIDTH, HEIGHT, GX, GY, CELL));

  let phase = 'play'; // play → leave 垃圾車開出去 → enter 下一關 → over
  let clock = 0;
  let level = 0;
  let par = 3;
  let cars = [];
  let first = [];
  let steps = FIRST;
  let used = 0;
  let score = 0;
  let hints = 3;
  let hint = null;
  let helped = false;
  let perfect = 0;
  let grab = null;
  let cursor = 14;
  let holding = -1; // 鍵盤抓著哪一輛
  let holdFrom = 0;
  let usingKeys = false;
  let notes = [];
  let tune = -1;
  let tuneT = 0;
  let bags = [];
  let wrong = 0;
  let recent = [];
  let next = null; // 下一關先想好
  let gain = null;
  let truckY = 0;

  const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const note = (str, y, color, size = 24, life = 1.5) => notes.push({ str, x: WIDTH / 2, y, color, size, t: 0, life });
  const truck = () => cars.find((c) => c.id === 'A');
  const exitX = () => GX + truck().line * CELL;

  /** 第 n 關要最少幾步的題目 */
  const parOf = (n) => (n < 6 ? [3, 4, 4, 5, 6, 6][n] : Math.min(LEVELS.length - 1, 7 + Math.floor((n - 6) * 0.8)));

  /** 過關多補幾步：前面比較大方，越後面越少，最後還會倒扣 */
  const bonusOf = (n) => 4 - Math.floor(n / 3);

  /** 挑一題沒玩過的，配好車種 */
  function plan(n) {
    let min = parOf(n);
    while (min > 3 && !LEVELS[min]?.length) min--;
    const pool = LEVELS[min].filter((t) => !recent.includes(t));
    let text = (pool.length ? pool : LEVELS[min])[Math.floor(Math.random() * (pool.length || LEVELS[min].length))];
    recent.push(text);
    if (recent.length > 40) recent.shift();
    if (Math.random() < 0.5) text = flip(text);
    const list = parse(text);
    // 每一輛車分到不同的車種
    const short = [...SHORT].sort(() => Math.random() - 0.5);
    const long = [...LONG].sort(() => Math.random() - 0.5);
    let a = 0;
    let b = 0;
    for (const c of list) {
      c.kind = c.id === 'A' ? 'truck' : c.len === 3 ? long[b++ % long.length] : short[a++ % short.length];
      c.side = Math.random() < 0.5 ? 1 : -1;
      c.show = c.pos;
    }
    return { n, min, list };
  }

  function setLevel(n) {
    const p = next?.n === n ? next : plan(n);
    next = null;
    level = n;
    par = p.min;
    cars = p.list;
    first = cars.map((c) => c.pos);
    used = 0;
    hint = null;
    helped = false;
    grab = null;
    holding = -1;
    bags = [];
    truckY = 0;
  }

  function resetGame() {
    phase = 'play';
    clock = 0;
    steps = FIRST;
    score = 0;
    hints = 3;
    perfect = 0;
    notes = [];
    recent = [];
    next = null;
    tune = -1;
    gain = null;
    usingKeys = false;
    wrong = 0;
    // 音符和過關的大字先描好，第一次過關才不會頓
    for (const w of [['♪', 22, '#ffffff'], ['♫', 22, '#ffffff'], ['垃圾車過去了！', 32, '#ffffff'], ['最少步過關！', 38, '#ffe066']]) label(w[0], -300, -300, w[1], w[2]);
    setLevel(0);
    note('把垃圾車往上推出去', 262, '#ffffff', 25, 2.6);
    onScore(0);
  }

  // ==================== 走一步 ====================
  function moved(n, from) {
    const c = cars[n];
    if (c.pos === from) return;
    used++;
    steps--;
    hint = null;
    sfx.knock(0.35, 0.7);
    if (c.id === 'A' && !c.pos) {
      clear();
      return;
    }
    if (steps <= 0) {
      phase = 'over';
      clock = 0;
      sfx.hurt();
      note('步數用完了…', 300, '#ffb3a7', 34, 2.4);
    } else if (steps === 5) {
      note('只剩 5 步！', 300, '#ffb3a7', 28, 1.4);
      sfx.tick();
    }
  }

  function clear() {
    phase = 'leave';
    clock = 0;
    tune = 0;
    tuneT = 0;
    const best = used <= par;
    if (best && !helped) perfect++;
    const base = par * 20;
    const extra = best ? par * 10 + 30 : Math.max(0, par * 2 - used) * 5;
    const refill = parOf(level + 1) + bonusOf(level);
    score += base + extra;
    steps += refill;
    gain = { base, extra, refill, best };
    if ((level + 1) % 5 === 0) {
      hints++;
      gain.hint = true;
    }
    onScore(score);
    sfx.powerup();
  }

  function finish() {
    loop.stop();
    onGameOver(score, `清了 ${level} 條巷子 · 最少步過關 ${perfect} 次`);
  }

  // ==================== 每一格 ====================
  function update(dt) {
    clock += dt;
    if (wrong > 0) wrong -= dt;
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    for (const c of cars) if (!(grab && cars[grab.n] === c)) c.show += (c.pos - c.show) * Math.min(1, dt * 16);
    if (tune >= 0) {
      tuneT -= dt;
      if (tuneT <= 0) {
        const f = N[TUNE[tune]];
        if (f) sfx.note(f, 0.26, 0.085);
        tuneT += BEAT;
        tune = tune + 1 < TUNE.length ? tune + 1 : -1;
      }
    }
    if (hint?.job) seek();
    if (phase === 'leave') leaving(dt);
    else if (phase === 'enter' && clock > 0.5) {
      phase = 'play';
      clock = 0;
    } else if (phase === 'over' && clock > 2.3) finish();
  }

  /** 垃圾車開到鄰居旁邊停一下，大家丟垃圾，再開走 */
  function leaving(dt) {
    const stop = GY - 34;
    if (clock < 0.8) truckY = -stop * ease(clock / 0.8);
    else if (clock < 2.3) {
      truckY = -stop;
      if (bags.length < 5 && clock > 0.85 + bags.length * 0.16) {
        const i = bags.length;
        bags.push({ who: i, t: 0, x: standAt(i) + 13, y: 100 });
        sfx.jump();
      }
      // 垃圾車停著時，先把下一關的車一輛一輛畫好，換關才不會頓
      next ??= plan(level + 1);
      const i = next.list.findIndex((c) => !c.ready);
      if (i >= 0 && clock > 0.9 + i * 0.09) {
        const c = next.list[i];
        c.ready = true;
        sprite(c.kind, c.len, c.up, c.side);
      }
    } else truckY = -stop - ease((clock - 2.3) / 0.6) * 220;
    for (const b of bags) b.t += dt / 0.45;
    if (clock > 2.95) {
      setLevel(level + 1);
      phase = 'enter';
      clock = 0;
      gain = null;
      if (level === 6) note('巷子越來越擠了', 300, '#ffffff', 25, 1.6);
    }
  }

  // ==================== 提示 ====================
  function askHint() {
    if (phase !== 'play' || hint || grab) return;
    if (!hints) {
      note('提示用完了', 300, '#ffffff', 24);
      return;
    }
    if (holding >= 0) letGo();
    hints--;
    helped = true;
    sfx.blip();
    hint = { job: solve(cars.map((c) => ({ ...c }))) };
  }

  function seek() {
    const t0 = performance.now();
    while (performance.now() - t0 < 8) {
      const r = hint.job.next();
      if (r.done) {
        hint = r.value.next ? { n: r.value.next[0], to: r.value.next[1], left: r.value.steps } : null;
        return;
      }
    }
  }

  function again() {
    if (phase !== 'play' || grab || !used) return;
    cars.forEach((c, i) => (c.pos = first[i]));
    used = 0;
    hint = null;
    holding = -1;
    sfx.hit();
    note('這關重來，用掉的步數不會還喔', 300, '#ffffff', 18, 1.7);
  }

  // ==================== 操作 ====================
  function carAt(x, y) {
    const c = Math.floor((x - GX) / CELL);
    const r = Math.floor((y - GY) / CELL);
    if (c < 0 || r < 0 || c >= SIZE || r >= SIZE) return -1;
    return fill(cars)[r * SIZE + c];
  }

  const HINT = { x: 22, y: 584, w: 152, h: 42 };
  const AGAIN = { x: 186, y: 584, w: 152, h: 42 };
  const inside = (b, x, y) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;

  function onDown(e) {
    e.preventDefault?.();
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    usingKeys = false;
    if (holding >= 0) letGo();
    if (phase === 'over' && clock > 0.9) {
      finish();
      return;
    }
    if (phase !== 'play' || grab) return;
    if (inside(HINT, x, y)) {
      askHint();
      return;
    }
    if (inside(AGAIN, x, y)) {
      again();
      return;
    }
    const n = carAt(x, y);
    if (n < 0) return;
    const c = cars[n];
    const [lo, hi] = range(cars, n);
    grab = { id: e.pointerId, n, at: c.up ? y : x, from: c.pos, lo, hi };
    canvas.setPointerCapture?.(e.pointerId);
    if (lo === hi) {
      wrong = 0.3;
      sfx.tick();
    } else sfx.blip();
  }

  function onMove(e) {
    if (!grab || e.pointerId !== grab.id) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    const c = cars[grab.n];
    const d = ((c.up ? y : x) - grab.at) / CELL;
    const want = grab.from + d;
    // 推到底的時候有一點點彈性，感覺得到被擋住
    const over = want < grab.lo ? want - grab.lo : want > grab.hi ? want - grab.hi : 0;
    c.show = clamp(want, grab.lo, grab.hi) + clamp(over * 0.12, -0.07, 0.07);
  }

  function onUp(e) {
    if (!grab || e.pointerId !== grab.id) return;
    const { n, from, lo, hi } = grab;
    grab = null;
    const c = cars[n];
    if (e.type === 'pointercancel') {
      c.pos = from;
      return;
    }
    // 往哪邊推就往哪邊靠，不用推滿一整格
    const d = c.show - from;
    c.pos = clamp(from + Math.sign(d) * Math.floor(Math.abs(d) + 0.62), lo, hi);
    moved(n, from);
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  function onKey(e) {
    if (e.repeat) return;
    if (e.code === 'KeyH') askHint();
    if (e.code === 'KeyR') again();
  }
  window.addEventListener('keydown', onKey);

  function letGo() {
    const n = holding;
    holding = -1;
    moved(n, holdFrom);
  }

  function handleInput(action, pressed) {
    if (!pressed) return;
    if (phase === 'over') {
      if (action === 'action' && clock > 0.9) finish();
      return;
    }
    if (phase !== 'play' || grab) return;
    usingKeys = true;
    const d = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] }[action];
    if (action === 'action') {
      if (holding >= 0) letGo();
      else {
        const n = fill(cars)[cursor];
        if (n < 0) return;
        holding = n;
        holdFrom = cars[n].pos;
        sfx.blip();
      }
      return;
    }
    if (!d) return;
    if (holding >= 0) {
      const c = cars[holding];
      const k = c.up ? d[0] : d[1];
      if (!k) return;
      const [lo, hi] = range(cars, holding);
      if (c.pos + k < lo || c.pos + k > hi) {
        sfx.tick();
        return;
      }
      c.pos += k;
      cursor += c.up ? k * SIZE : k;
      sfx.blip();
      if (c.id === 'A' && !c.pos) letGo();
      return;
    }
    const r = Math.floor(cursor / SIZE) + d[0];
    const q = (cursor % SIZE) + d[1];
    if (r >= 0 && r < SIZE && q >= 0 && q < SIZE) cursor = r * SIZE + q;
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

  // 鄰居站在出口兩邊
  function standAt(i) {
    const c = exitX() + CELL / 2;
    const left = [-54, 56, -90, 92, -126, 128];
    let x = c + left[i];
    if (x < 14) x = c + 128 + (14 - x) * 0.4;
    if (x > WIDTH - 14) x = c - 126 - (x - WIDTH + 14) * 0.4;
    return clamp(x, 14, WIDTH - 16);
  }

  function drawCar(n, dy = 0, alpha = 1) {
    const c = cars[n];
    const s = sprite(c.kind, c.len, c.up, c.side);
    const mid = c.show + c.len / 2;
    let x = GX + (c.up ? c.line + 0.5 : mid) * CELL;
    let y = GY + (c.up ? mid : c.line + 0.5) * CELL + dy;
    if (grab?.n === n && wrong > 0) {
      if (c.up) y += Math.sin(wrong * 60) * 2;
      else x += Math.sin(wrong * 60) * 2;
    }
    const held = grab?.n === n || holding === n;
    if (alpha < 1) ctx.globalAlpha = alpha;
    if (held) {
      ctx.strokeStyle = 'rgba(255,240,140,.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x - s.w / 2 + 5, y - s.h / 2 + 5, s.w - 10, s.h - 10, 13);
      ctx.stroke();
    }
    ctx.drawImage(s.c, x - s.w / 2, y - s.h / 2, s.w, s.h);
    ctx.globalAlpha = 1;
  }

  function drawHint() {
    if (!hint || hint.job) return;
    const c = cars[hint.n];
    const a = 0.55 + 0.45 * Math.sin(clock * 7);
    const at = (p) => (c.up ? [GX + (c.line + 0.5) * CELL, GY + (p + c.len / 2) * CELL] : [GX + (p + c.len / 2) * CELL, GY + (c.line + 0.5) * CELL]);
    const [x0, y0] = at(c.pos);
    const [x1, y1] = at(hint.to);
    const w = (c.up ? CELL : c.len * CELL) - 6;
    const h = (c.up ? c.len * CELL : CELL) - 6;
    ctx.strokeStyle = `rgba(90,200,255,${a})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x0 - w / 2, y0 - h / 2, w, h, 12);
    ctx.stroke();
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.roundRect(x1 - w / 2, y1 - h / 2, w, h, 12);
    ctx.stroke();
    ctx.setLineDash([]);
    // 箭頭從車子中間指到要去的地方
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const len = Math.hypot(x1 - x0, y1 - y0);
    ctx.save();
    ctx.translate(x0, y0);
    ctx.rotate(ang);
    ctx.fillStyle = '#5ac8ff';
    ctx.strokeStyle = '#0d3a55';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(len - 14, -5);
    ctx.lineTo(len - 14, -13);
    ctx.lineTo(len + 5, 0);
    ctx.lineTo(len - 14, 13);
    ctx.lineTo(len - 14, 5);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPanel() {
    box(10, 490, 340, 144, 16, 'rgba(38,30,24,.86)');
    text('還可以走', 26, 516, 15, '#ffe2b0', 'left');
    const low = steps <= 5 && phase !== 'leave';
    const beat = low ? 1 + 0.08 * Math.sin(clock * 9) : 1;
    ctx.save();
    ctx.translate(26, 562);
    ctx.scale(beat, beat);
    text(String(steps), 0, 0, 46, low ? '#ff8d7e' : '#ffe066', 'left');
    const w = ctx.measureText(String(steps))?.width || 50;
    text('步', w + 8, -2, 20, '#ffffff', 'left');
    ctx.restore();
    text(`這關走了 ${used} 步`, 334, 522, 16, '#ffffff', 'right');
    text(`最少 ${par} 步能過`, 334, 545, 15, used <= par ? '#a5e88f' : '#ffcf9a', 'right');
    text('越少步，分數越高', 334, 566, 12, 'rgba(255,255,255,.6)', 'right', 700);
    const ok = phase === 'play';
    box(HINT.x, HINT.y, HINT.w, HINT.h, 11, ok && hints ? '#2f86d1' : '#655d55');
    text(hint?.job ? '想一下…' : `提示 ${hints}`, HINT.x + HINT.w / 2, HINT.y + 28, 18, '#ffffff');
    box(AGAIN.x, AGAIN.y, AGAIN.w, AGAIN.h, 11, ok && used ? '#d8752a' : '#655d55');
    text('這關重來', AGAIN.x + AGAIN.w / 2, AGAIN.y + 28, 18, '#ffffff');
  }

  function drawPeople() {
    const happy = phase === 'leave' && clock > 0.35;
    for (let i = 4; i >= 0; i--) drawNeighbor(ctx, i, standAt(i), 144 - (i % 2) * 3, clock, happy, !bags[i]);
  }

  function drawBags() {
    const x1 = exitX() + CELL / 2;
    const y1 = GY + (truck().show + truck().len) * CELL + truckY - 14;
    for (const b of bags) {
      if (b.t >= 1) continue;
      const k = b.t;
      drawBag(ctx, b.x + (x1 - b.x) * k, b.y + (y1 - b.y) * k - Math.sin(k * Math.PI) * 46, b.who);
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(alley, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const beat = 0.5 + 0.5 * Math.sin(clock * 5);
    drawExit(ctx, exitX(), GY, CELL, phase === 'play' ? beat : 0);
    drawPeople();
    const t = cars.findIndex((c) => c.id === 'A');
    const drop = phase === 'enter' ? 1 - ease(clock / 0.42) : 0;
    cars.forEach((c, i) => {
      if (i !== t) drawCar(i, 0, phase === 'enter' ? 1 - drop : 1);
    });
    drawCar(t, phase === 'leave' ? truckY : drop * 130);
    drawBags();
    drawHint();
    if (usingKeys && holding < 0 && phase === 'play') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(GX + (cursor % SIZE) * CELL + 3, GY + Math.floor(cursor / SIZE) * CELL + 3, CELL - 6, CELL - 6, 8);
      ctx.stroke();
    }
    drawPanel();
    box(10, 9, 84, 30, 10, 'rgba(38,30,24,.8)');
    text(`第 ${level + 1} 關`, 52, 30, 17, '#ffe066');
    if (tune >= 0 || (phase === 'leave' && clock < 2.6)) {
      // 音符從垃圾車飄出來
      for (let i = 0; i < 4; i++) {
        const k = (clock * 0.9 + i * 0.25) % 1;
        ctx.globalAlpha = 1 - k;
        label('♪♫'[i % 2], exitX() + CELL / 2 + Math.sin(i * 2.4 + clock * 3) * 30, 96 - k * 70, 22, '#ffffff');
        ctx.globalAlpha = 1;
      }
    }
    if (gain && phase === 'leave' && clock > 0.5) {
      // 三行字一行接一行跳出來
      const pop = (i) => 0.6 + 0.4 * Math.min(1, (clock - 0.5 - i * 0.18) / 0.16);
      ctx.globalAlpha = clamp((2.9 - clock) / 0.3, 0, 1);
      label(gain.best ? '最少步過關！' : '垃圾車過去了！', WIDTH / 2, 268, gain.best ? 38 : 32, gain.best ? '#ffe066' : '#ffffff', pop(0));
      if (clock > 0.68) label(`+${gain.base + gain.extra} 分`, WIDTH / 2, 312, 30, '#a5f08f', pop(1));
      if (clock > 0.86) label(`補 ${gain.refill} 步${gain.hint ? '，多 1 次提示' : ''}`, WIDTH / 2, 348, 21, '#ffffff', pop(2));
      ctx.globalAlpha = 1;
    }
    for (const n of notes) {
      ctx.globalAlpha = clamp((n.life - n.t) / 0.35, 0, 1);
      label(n.str, n.x, n.y, n.size, n.color, n.t < 0.12 ? 0.6 + (n.t / 0.12) * 0.4 : 1);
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
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.remove();
    },
    handleInput
  };
}
