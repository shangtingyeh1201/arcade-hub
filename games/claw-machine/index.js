import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 夜市夾娃娃機 (Claw Machine)
 * - 拖曳移動夾子，等它不晃了再放下；越對準娃娃正中間抓得越牢
 * - 夾偏會在半路鬆脫，但掉進洞口一樣算你的
 * - 60 秒倒數比總分，連續夾到有倍率，每連 3 隻再加 100 分；金熊 500 分
 * - 時間到時已經放下的那一夾照樣算
 */
export function createClawMachineGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const LEFT = 14;
  const RIGHT = 346;
  const TOP = 46;
  const FLOOR = 396;
  const WALL_X = 90; // 洞口與娃娃區的隔板
  const WALL_TOP = 262;
  const RAIL_Y = 62;
  const IDLE_LEN = 48;
  const HOME_X = 51;
  const MIN_X = 108;
  const MAX_X = 330;
  const PILE = 10;
  const BTN = { x: 196, y: 414, w: 150, h: 74 };

  const KINDS = {
    bear: { name: '小熊', points: 100, r: 30 },
    rabbit: { name: '兔兔', points: 150, r: 27 },
    frog: { name: '青蛙', points: 150, r: 26 },
    cat: { name: '橘貓', points: 200, r: 25 },
    dino: { name: '小恐龍', points: 250, r: 24 },
    gold: { name: '金熊', points: 500, r: 21 }
  };
  const COMMON = ['bear', 'bear', 'rabbit', 'rabbit', 'frog', 'frog', 'cat', 'cat', 'dino'];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let score = 0;
  let timeLeft = DURATION;
  let tries = 0;
  let streak = 0;
  let bestStreak = 0;
  let won = [];
  let toys = [];
  let floats = [];
  let sparks = [];
  let claw = null;
  let state = 'aim'; // aim | down | grab | up | home | open
  let stateT = 0;
  let held = null;
  let gotOne = false;
  let dragId = null;
  let keyDir = 0;
  let btnDown = 0;
  let time = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clawX = () => claw.x + claw.sway;
  const clawY = () => RAIL_Y + claw.len;

  function newToy(x, y) {
    const hasGold = toys.some((t) => t.kind === 'gold') || held?.toy.kind === 'gold';
    const kind = !hasGold && Math.random() < 0.16 ? 'gold' : COMMON[Math.floor(Math.random() * COMMON.length)];
    return { kind, r: KINDS[kind].r, x, y, vx: (Math.random() - 0.5) * 40, vy: 0, ang: (Math.random() - 0.5) * 0.9, done: false };
  }

  function refill() {
    let n = 0;
    while (toys.length < PILE) {
      toys.push(newToy(150 + Math.random() * 150, -30 - n * 46));
      n++;
    }
  }

  function setState(next) {
    state = next;
    stateT = 0;
  }

  function resetGame() {
    score = 0;
    timeLeft = DURATION;
    tries = 0;
    streak = 0;
    bestStreak = 0;
    won = [];
    toys = [];
    floats = [];
    sparks = [];
    held = null;
    gotOne = false;
    dragId = null;
    keyDir = 0;
    claw = { x: HOME_X, vx: 0, tx: 190, len: IDLE_LEN, sway: 0, sv: 0, open: 1 };
    refill();
    // 開場先讓娃娃落好，不用等
    for (let i = 0; i < 420; i++) physics(1 / 120);
    for (const t of toys) t.vx = t.vy = 0;
    setState('aim');
    onScore(0);
  }

  // ==================== 物理 ====================
  function confine(t) {
    if (t.x < WALL_X) {
      // 洞口側：可以一路掉下去
      const lo = LEFT + t.r;
      const hi = Math.max(lo, WALL_X - 2 - t.r);
      if (t.y > WALL_TOP - t.r * 0.4) t.x = clamp(t.x, lo, hi);
      else t.x = Math.max(lo, t.x);
      return;
    }
    if (t.y > WALL_TOP - t.r * 0.4) t.x = Math.max(t.x, WALL_X + 3 + t.r);
    t.x = Math.min(t.x, RIGHT - t.r);
    t.y = Math.min(t.y, FLOOR - t.r);
  }

  function physics(h) {
    for (const t of toys) {
      t.ox = t.x;
      t.oy = t.y;
      t.vy += 1000 * h;
      t.x += t.vx * h;
      t.y += t.vy * h;
    }
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < toys.length; i++) {
        for (let j = i + 1; j < toys.length; j++) {
          const a = toys[i];
          const b = toys[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = (a.r + b.r) * 0.95; // 布偶可以稍微擠扁
          const d = Math.hypot(dx, dy) || 0.01;
          if (d >= min) continue;
          const push = ((min - d) / d) * 0.5;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
      toys.forEach(confine);
    }
    for (const t of toys) {
      t.vx = clamp(((t.x - t.ox) / h) * 0.965, -420, 420);
      t.vy = clamp(((t.y - t.oy) / h) * 0.985, -260, 900);
      if (Math.abs(t.vx) < 3) t.vx = 0;
      t.ang = clamp(t.ang + (t.vx * h) / (t.r * 1.6), -1.1, 1.1);
    }
  }

  // ==================== 流程 ====================
  const playable = () => loop.isRunning() && !loop.isPaused();

  function dropClaw() {
    if (!playable() || state !== 'aim' || claw.x < MIN_X - 14 || timeLeft <= 0) return;
    tries++;
    gotOne = false;
    btnDown = 0.18;
    claw.vx = 0;
    claw.sv = 0; // 按下的瞬間在哪裡就往哪裡放，晃動中放會偏
    dragId = null;
    setState('down');
    sfx.laser();
  }

  /** 夾子正下方最先碰到的娃娃與碰到的高度 */
  function contact() {
    const x = clawX();
    let best = null;
    for (const t of toys) {
      const dx = Math.abs(t.x - x);
      if (t.x < WALL_X || dx > t.r) continue;
      const y = t.y - Math.sqrt(t.r * t.r - dx * dx);
      if (!best || y < best.y) best = { toy: t, y };
    }
    return best;
  }

  function tryGrab() {
    const hit = contact();
    if (!hit || hit.y > clawY() + 16) return;
    const { toy } = hit;
    const off = Math.abs(toy.x - clawX()) / toy.r;
    // 夾到越多，夾子越鬆，要對得更準
    const firm = Math.max(0.2, 0.34 - won.length * 0.014);
    if (off > 0.74) {
      toy.vx += Math.sign(toy.x - clawX()) * 130;
      toy.vy -= 60;
      floats.push({ str: '差一點！', color: '#fecaca', x: clamp(clawX(), 60, 300), y: clawY() - 26, life: 1 });
      return;
    }
    const risk = off <= firm ? 0 : 0.35 + ((off - firm) / (0.74 - firm)) * 0.65;
    held = { toy, dx: toy.x - clawX(), loose: risk > 0, slipAt: Math.random() < risk ? 0.35 + Math.random() * 1.7 : Infinity, t: 0 };
    toys.splice(toys.indexOf(toy), 1);
    if (off <= firm) {
      floats.push({ str: '抓牢了！', color: '#86efac', x: clamp(clawX(), 60, 300), y: clawY() - 26, life: 1 });
      sfx.coin();
    } else sfx.blip();
  }

  function letGo(slipped) {
    if (!held) return;
    const { toy } = held;
    toy.vx = claw.vx * 0.5;
    toy.vy = 20;
    toys.push(toy);
    held = null;
    if (slipped) {
      floats.push({ str: '鬆掉了…', color: '#fed7aa', x: clamp(toy.x, 60, 300), y: toy.y - 34, life: 1 });
      sfx.hurt();
    }
  }

  function win(toy) {
    toy.done = true;
    gotOne = true;
    streak++;
    bestStreak = Math.max(bestStreak, streak);
    const mult = 1 + Math.min(10, streak - 1) * 0.1;
    const pts = Math.round(KINDS[toy.kind].points * mult);
    score += pts;
    onScore(score);
    won.push(toy.kind);
    floats.push({ str: `${KINDS[toy.kind].name} +${pts}`, color: '#fde047', x: 82, y: 236, life: 1.4 });
    if (streak % 3 === 0) {
      score += 100;
      onScore(score);
      floats.push({ str: `連續 ${streak} 隻 +100`, color: '#86efac', x: 180, y: 190, life: 1.6 });
      sfx.win();
    } else if (toy.kind === 'gold') sfx.win();
    else sfx.powerup();
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
      const v = 120 + Math.random() * 200;
      sparks.push({ x: 51, y: 290, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8, c: ['#fde047', '#f472b6', '#67e8f9', '#ffffff'][i % 4] });
    }
  }

  function moveCarriage(dt, target, vmax) {
    const want = clamp((target - claw.x) * 7, -vmax, vmax);
    const accel = clamp((want - claw.vx) / dt, -900, 900);
    claw.vx += accel * dt;
    claw.x += claw.vx * dt;
    // 夾子像鐘擺一樣被帶著晃
    const drive = -accel * 0.42;
    claw.sv += (drive - claw.sway * 34 - claw.sv * 1.9) * dt;
    claw.sway = clamp(claw.sway + claw.sv * dt, -26, 26);
  }

  function update(dt) {
    // 開局與暫停後的第一格 dt 為 0，物理計算會除以零
    if (dt <= 0) return;
    time += dt;
    stateT += dt;
    btnDown = Math.max(0, btnDown - dt);
    timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0 && state === 'aim') return finish();
    for (let i = 0; i < 2; i++) physics(dt / 2);
    for (const t of toys) if (!t.done && t.x < WALL_X && t.y > FLOOR - 26) win(t);
    toys = toys.filter((t) => t.y < FLOOR + 60);

    if (held) {
      held.t += dt;
      const wob = held.loose ? Math.sin(time * 26) * 1.6 : 0;
      held.dx += (0 - held.dx) * Math.min(1, dt * (held.loose ? 1 : 8));
      held.toy.x = clawX() + held.dx + wob;
      held.toy.y = clawY() + held.toy.r * 0.86;
      held.toy.ang += (0 - held.toy.ang) * Math.min(1, dt * 4);
      if (held.t > held.slipAt && (state === 'up' || state === 'home')) letGo(true);
    }

    if (state === 'aim') {
      if (keyDir) claw.tx = clamp(claw.x + keyDir * 60, MIN_X, MAX_X);
      moveCarriage(dt, claw.tx, 210);
    } else if (state === 'down') {
      claw.len += 270 * dt;
      const hit = contact();
      const stop = Math.min(hit ? hit.y + 2 : Infinity, FLOOR - 34);
      if (clawY() >= stop) {
        claw.len = stop - RAIL_Y;
        setState('grab');
      }
    } else if (state === 'grab') {
      claw.open = Math.max(0, 1 - stateT / 0.28);
      if (stateT >= 0.36) {
        tryGrab();
        setState('up');
      }
    } else if (state === 'up') {
      claw.len = Math.max(IDLE_LEN, claw.len - 290 * dt);
      if (claw.len <= IDLE_LEN) setState('home');
    } else if (state === 'home') {
      moveCarriage(dt, HOME_X, 190);
      if (Math.abs(claw.x - HOME_X) < 1.5 && Math.abs(claw.vx) < 12) setState('open');
    } else if (state === 'open') {
      moveCarriage(dt, HOME_X, 190);
      if (stateT > 0.2) {
        claw.open = Math.min(1, claw.open + dt * 6);
        letGo(false);
      }
      const falling = toys.some((t) => t.x < WALL_X);
      if (stateT > 0.75 && !falling) endTurn();
    }

    for (const f of floats) {
      f.y -= 20 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
    for (const s of sparks) {
      s.vy += 420 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    sparks = sparks.filter((s) => s.life > 0);
  }

  function finish() {
    loop.stop();
    render();
    sfx.win();
    onGameOver(score, `夾 ${tries} 次中 ${won.length} 隻 · 最高連續 ${bestStreak} 隻`);
  }

  function endTurn() {
    if (!gotOne) streak = 0;
    if (timeLeft <= 0) return finish();
    refill();
    claw.tx = clamp(claw.tx, MIN_X, MAX_X);
    setState('aim');
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function rr(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function oval(x, y, rx, ry, color, rot = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  const FUR = {
    bear: ['#b9783f', '#8d5627', '#f3d9b1'],
    rabbit: ['#fbe4ec', '#e2a9bf', '#ffffff'],
    frog: ['#74c365', '#4b9640', '#e4f6cf'],
    cat: ['#f6a04a', '#cf7420', '#fff1dc'],
    dino: ['#5fb8c9', '#2f8597', '#f7efb8'],
    gold: ['#ffd84d', '#d79a12', '#fff6c9']
  };

  /** 以半徑 30 為基準畫娃娃，再縮放到實際大小 */
  function drawToy(kind, x, y, r, ang = 0) {
    const [fur, dark, light] = FUR[kind];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(r / 30, r / 30);

    // 手腳
    for (const s of [-1, 1]) {
      oval(s * 21, 11, 8, 6.5, dark, s * 0.6);
      oval(s * 12, 25, 8.5, 6.5, dark);
      oval(s * 12, 26, 5, 3.6, light);
    }
    // 耳朵與頭上的特徵
    if (kind === 'bear' || kind === 'gold') {
      for (const s of [-1, 1]) {
        oval(s * 18, -23, 8.5, 8.5, dark);
        oval(s * 18, -22, 4.8, 4.8, light);
      }
    } else if (kind === 'rabbit') {
      for (const s of [-1, 1]) {
        oval(s * 10, -29, 6.5, 14, dark, s * 0.16);
        oval(s * 10, -28, 3.4, 10, '#f7b3c8', s * 0.16);
      }
    } else if (kind === 'cat') {
      for (const s of [-1, 1]) {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(s * 25, -12);
        ctx.lineTo(s * 22, -33);
        ctx.lineTo(s * 6, -22);
        ctx.fill();
      }
    } else if (kind === 'dino') {
      ctx.fillStyle = '#f59e6b';
      for (const [px, py] of [[-15, -21], [0, -27], [15, -21]]) {
        ctx.beginPath();
        ctx.moveTo(px - 7, py + 5);
        ctx.lineTo(px, py - 8);
        ctx.lineTo(px + 7, py + 5);
        ctx.fill();
      }
    }
    // 身體（頭身一體的圓滾布偶）
    oval(0, 3, 24, 24, dark);
    oval(0, 1.5, 23.5, 23, fur);
    oval(0, 14, 14, 10.5, light);
    if (kind === 'frog') {
      for (const s of [-1, 1]) {
        oval(s * 12, -20, 9, 9, fur);
        oval(s * 12, -20, 6, 6, '#ffffff');
      }
    }
    oval(-9, -13, 7, 4, 'rgba(255,255,255,0.3)', -0.5);

    // 臉
    const eyeY = kind === 'frog' ? -20 : -5;
    const eyeX = kind === 'frog' ? 12 : 9;
    for (const s of [-1, 1]) {
      oval(s * eyeX, eyeY, 3.3, 3.8, '#2b1b14');
      oval(s * eyeX + 1.1, eyeY - 1.4, 1.2, 1.2, '#ffffff');
      oval(s * 15, 2, 4, 2.6, 'rgba(240,96,110,0.42)');
    }
    if (kind === 'cat') {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const sx of [-6, 0, 6]) {
        ctx.moveTo(sx, -20);
        ctx.lineTo(sx, -14);
      }
      ctx.stroke();
    }
    if (kind !== 'frog' && kind !== 'dino') oval(0, 0, 3, 2.2, kind === 'rabbit' ? '#e06f93' : '#4a2a18');
    ctx.strokeStyle = '#4a2a18';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (kind === 'frog') ctx.arc(0, -6, 9, Math.PI * 0.15, Math.PI * 0.85);
    else {
      ctx.arc(-3, 3, 3, 0, Math.PI * 0.9);
      ctx.moveTo(6, 3);
      ctx.arc(3, 3, 3, 0, Math.PI * 0.9);
    }
    ctx.stroke();
    if (kind === 'gold') {
      ctx.fillStyle = '#e0453a';
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.lineTo(-10, 6);
      ctx.lineTo(-10, 17);
      ctx.lineTo(0, 11);
      ctx.lineTo(10, 6);
      ctx.lineTo(10, 17);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawClaw(front) {
    const x = clawX();
    const y = clawY();
    const spread = 9 + claw.open * 15;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (!front) {
      ctx.strokeStyle = '#e5e9f0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(claw.x, RAIL_Y);
      ctx.lineTo(x, y - 18);
      ctx.stroke();
      // 後爪
      ctx.strokeStyle = '#7f8a9c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x, y + 22 + claw.open * 4);
      ctx.stroke();
      return;
    }
    for (const s of [-1, 1]) {
      for (const [color, w] of [['#5b6577', 8], ['#d4dbe6', 5]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x + s * 8, y - 8);
        ctx.lineTo(x + s * (spread + 9), y + 10);
        ctx.lineTo(x + s * (spread + 1), y + 32);
        ctx.stroke();
      }
    }
    rr(x - 15, y - 22, 30, 18, 6, '#5b6577');
    rr(x - 14, y - 21, 28, 13, 5, '#f0563f');
    rr(x - 10, y - 19, 14, 3.5, 1.7, 'rgba(255,255,255,0.5)');
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    // 機台
    ctx.fillStyle = '#d8344f';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#a91f3b';
    ctx.fillRect(0, FLOOR + 6, WIDTH, HEIGHT - FLOOR);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 29, 17, timeLeft <= 10 ? '#ffe066' : '#ffffff', 'left', '900');
    text(`夾到 ${won.length} 隻`, WIDTH / 2, 29, 16, '#ffe3e8', 'center');
    text(streak > 1 ? `連續 ${streak}　×${(1 + Math.min(10, streak - 1) * 0.1).toFixed(1)}` : `連續 ${streak}`, WIDTH - 16, 29, 16, streak > 1 ? '#fde047' : '#ffe3e8', 'right');

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(LEFT - 4, TOP - 4, RIGHT - LEFT + 8, FLOOR - TOP + 8, 14);
    ctx.fillStyle = '#7d1330';
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(LEFT, TOP, RIGHT - LEFT, FLOOR - TOP, 10);
    ctx.clip();
    const bg = ctx.createLinearGradient(0, TOP, 0, FLOOR);
    bg.addColorStop(0, '#2c3f86');
    bg.addColorStop(1, '#7c6bc9');
    ctx.fillStyle = bg;
    ctx.fillRect(LEFT, TOP, RIGHT - LEFT, FLOOR - TOP);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      ctx.arc(34 + (i % 6) * 60 + (Math.floor(i / 6) % 2) * 30, 96 + Math.floor(i / 6) * 58, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // 洞口
    ctx.fillStyle = '#1a1f45';
    ctx.fillRect(LEFT, WALL_TOP + 46, WALL_X - LEFT, FLOOR);
    text('洞口', (LEFT + WALL_X) / 2, WALL_TOP + 34, 14, '#fde68a', 'center');
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const ay = WALL_TOP + 6 + Math.sin(time * 4) * 3;
    ctx.beginPath();
    ctx.moveTo(43, ay);
    ctx.lineTo(51, ay + 7);
    ctx.lineTo(59, ay);
    ctx.stroke();

    // 軌道與瞄準線
    rr(LEFT, RAIL_Y - 8, RIGHT - LEFT, 8, 0, '#aab3c4');
    ctx.fillStyle = '#7c879a';
    ctx.fillRect(LEFT, RAIL_Y - 2, RIGHT - LEFT, 2);
    if (state === 'aim') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 8]);
      ctx.beginPath();
      ctx.moveTo(clawX(), clawY() + 40);
      ctx.lineTo(clawX(), FLOOR);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawClaw(false);
    for (const t of toys) if (t.x >= WALL_X || t.y < WALL_TOP + 40 + t.r) drawToy(t.kind, t.x, t.y, t.r, t.ang);
    // 掉進洞裡的娃娃只露出洞口上方的部分
    for (const t of toys) {
      if (t.x < WALL_X && t.y >= WALL_TOP + 40 + t.r) {
        ctx.globalAlpha = clamp(1 - (t.y - WALL_TOP - 40 - t.r) / 60, 0, 1);
        drawToy(t.kind, t.x, t.y, t.r, t.ang);
        ctx.globalAlpha = 1;
      }
    }
    if (held) drawToy(held.toy.kind, held.toy.x, held.toy.y, held.toy.r, held.toy.ang);
    drawClaw(true);
    rr(claw.x - 20, RAIL_Y - 14, 40, 14, 5, '#e9edf4');
    rr(claw.x - 20, RAIL_Y - 4, 40, 5, 2, '#8c96a8');

    // 隔板
    rr(WALL_X - 2, WALL_TOP, 5, FLOOR - WALL_TOP, 2, 'rgba(214,232,255,0.75)');
    // 玻璃反光
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    ctx.beginPath();
    ctx.moveTo(214, TOP);
    ctx.lineTo(276, TOP);
    ctx.lineTo(156, FLOOR);
    ctx.lineTo(94, FLOOR);
    ctx.fill();
    ctx.restore();

    // 戰利品架
    rr(14, 414, 172, 74, 12, '#7d1330');
    if (!won.length) {
      text('拖曳移動夾子', 100, 447, 14, '#ffd3dc', 'center');
      text('等它不晃再放下', 100, 468, 14, '#ffd3dc', 'center');
    } else {
      const show = won.slice(-12);
      show.forEach((k, i) => drawToy(k, 32 + (i % 6) * 27, 436 + Math.floor(i / 6) * 32, 11.5));
    }

    const ready = state === 'aim' && timeLeft > 0;
    const push = btnDown > 0 || !ready ? 4 : 0;
    rr(BTN.x, BTN.y + 5, BTN.w, BTN.h - 5, 16, ready ? '#b7770b' : '#6f3a45');
    rr(BTN.x, BTN.y + push, BTN.w, BTN.h - 7, 16, ready ? '#ffc93c' : '#a3626f');
    text('放下', BTN.x + BTN.w / 2, BTN.y + push + 42, 25, ready ? '#5a3000' : '#f3d5da', 'center', '900');
    if (timeLeft <= 0) {
      rr(100, 92, 160, 34, 17, '#fff3d6');
      text('時間到，最後一夾！', 180, 114, 15, '#a91f3b', 'center', '900');
    }

    for (const s of sparks) {
      ctx.globalAlpha = Math.min(1, s.life * 2);
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
    }
    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#1d1840';
      ctx.strokeText(f.str, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });

  const onPointerDown = (e) => {
    if (!playable()) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    if (p.x >= BTN.x && p.x <= BTN.x + BTN.w && p.y >= BTN.y && p.y <= BTN.y + BTN.h) {
      dropClaw();
      return;
    }
    if (p.y > FLOOR || dragId !== null || state !== 'aim') return;
    dragId = e.pointerId;
    claw.tx = clamp(p.x, MIN_X, MAX_X);
  };
  const onPointerMove = (e) => {
    if (e.pointerId !== dragId || state !== 'aim' || !playable()) return;
    claw.tx = clamp(toLocalCoords(e.clientX, e.clientY).x, MIN_X, MAX_X);
  };
  const onPointerUp = (e) => {
    if (e.pointerId === dragId) dragId = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      dragId = null;
      keyDir = 0;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.remove();
    },
    handleInput(action, isDown) {
      if (action === 'left' || action === 'right') {
        const dir = action === 'left' ? -1 : 1;
        if (isDown) keyDir = dir;
        else if (keyDir === dir) {
          keyDir = 0;
          if (claw) claw.tx = clamp(claw.x, MIN_X, MAX_X);
        }
      } else if (isDown && (action === 'action' || action === 'down')) dropClaw();
    }
  };
}
