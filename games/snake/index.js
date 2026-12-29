import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { createLabels } from '../_shared/label.js';
import { createSheet } from '../_shared/sheet.js';
import { sfx } from '../_shared/sfx.js';
import { createCore, pickBoard, STAGES, TIMES } from './core.js';
import { createArt, stageSheet, LOOKS } from './art.js';

/** 霓虹貪食蛇：規則在 core.js，圖在 art.js，這裡負責畫面、聲音和操作 */
const CELL = 24;
const PAD = 12;
const HUD = 48;
const RAINBOW = Array.from({ length: 72 }, (_, i) => `hsl(${i * 5}, 88%, ${i > 7 && i < 38 ? 56 : 64}%)`);
const ICE = Array.from({ length: 72 }, (_, i) => `hsl(${198 + 14 * Math.sin((i / 72) * Math.PI * 4)}, 88%, ${68 + 8 * Math.sin((i / 72) * Math.PI * 8)}%)`);
const TUNE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
const WHY = { wall: '撞到牆了！', self: '咬到自己了！', rock: '撞到障礙了！', crab: '被螃蟹夾到了！' };
const ITEM_TEXT = { slow: '慢慢來', magnet: '磁鐵', heart: '補一顆心', cut: '剪短尾巴' };

export function createSnakeGame(context) {
  const { container, onScore, onGameOver } = context;
  const { cols, rows } = pickBoard(container.clientWidth, container.clientHeight, (PAD * 2) / CELL, HUD / CELL);
  const BW = cols * CELL;
  const BH = rows * CELL;
  const W = BW + PAD * 2;
  const H = BH + PAD * 2 + HUD;
  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, W, H);
  const scale = canvas.width / W;
  const label = createLabels(ctx, scale, '#231a4a');
  const art = createArt(scale);
  const core = createCore({ cols, rows });
  const { s } = core;

  let floor = null; // 現在的場景圖
  let oldFloor = null; // 換關時淡出的舊場景
  let fade = 0;
  let time = 0;
  let look = 0;
  let hud = null;
  let hudKey = '';
  let angle = 0;
  let shake = 0;
  let banner = 0;
  let ending = 0;
  let mouth = 0;
  let shownScore = -1;
  let bits = [];
  let floats = [];
  let lumps = []; // 吃下去的水果在肚子裡往後移
  let dust = [];

  const px = (c) => ({ x: (c.x + 0.5) * CELL, y: (c.y + 0.5) * CELL });
  const paintFloor = (stage) => {
    look = (stage - 1) % STAGES.length;
    floor = stageSheet(look, cols, rows, CELL, PAD, scale);
    dust = Array.from({ length: 11 }, (_, i) => ({ x: Math.random() * BW, y: Math.random() * BH, k: Math.random() * 6.28, r: 1.2 + (i % 4) * 0.5, c: LOOKS[look].dust[i % LOOKS[look].dust.length] }));
  };

  function burst(at, colors, n = 12, power = 95) {
    const p = px(at);
    for (let i = 0; i < n && bits.length < 90; i++) {
      const a = Math.random() * 6.283;
      const v = power * (0.35 + Math.random() * 0.8);
      bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, r: 1.6 + Math.random() * 2.4, life: 0.6, color: colors[i % colors.length] });
    }
  }
  function say(at, text, color, size = 17) {
    const p = px(at);
    const half = Math.min(BW / 2 - 4, text.length * size * 0.5);
    const x = Math.max(half, Math.min(BW - half, p.x));
    let y = Math.max(24, p.y - 12);
    // 同時跳出好幾句時往上或往下排開，不要疊在一起
    const way = y > 90 ? -1 : 1;
    for (let i = floats.length - 1; i >= 0; i--) if (floats[i].life > 0.35 && Math.abs(floats[i].y - y) < 21 && Math.abs(floats[i].x - x) < 110) {
      y = floats[i].y + way * 22;
      i = floats.length;
      if (y < 20 || y > BH) break;
    }
    floats.push({ x, y, text, color, size, life: 1 });
    if (floats.length > 6) floats.shift();
  }

  /** 規則那邊發生的事，換成聲音和畫面 */
  function react() {
    for (const e of core.events.splice(0)) {
      if (e.type === 'eat') {
        lumps.push(0);
        mouth = 0.18;
        const n = Math.min(TUNE.length, e.combo) - 1;
        sfx.note(TUNE[n], 0.13, 0.07);
        burst(e.at, ['#ffffff', '#ffd34d', '#ff7a9a', '#7ee08a'], 10);
      } else if (e.type === 'score') {
        if (e.clear) say(e.at, `過關 +${e.n}`, '#ffe45c', 20);
        else if (e.gold) say(e.at, `旺來 +${e.n}`, '#ffd93b', 20);
        else say(e.at, e.combo > 1 ? `+${e.n} 連吃${e.combo}` : `+${e.n}`, e.combo > 1 ? '#ffb13d' : '#ffffff');
      } else if (e.type === 'gold') {
        sfx.powerup();
        burst(e.at, ['#ffe45c', '#ffffff', '#ffb13d'], 22, 140);
      } else if (e.type === 'item') {
        sfx.powerup();
        say(e.at, ITEM_TEXT[e.kind], '#9ff3ff');
        burst(e.at, ['#9ff3ff', '#ffffff'], 12);
        for (const c of e.cells) burst(c, ['#b7ff8a', '#ffffff'], 3, 60);
      } else if (e.type === 'hole') {
        sfx.jump();
        burst(e.at, ['#7df0ff', '#ffffff'], 10);
      } else if (e.type === 'stage') {
        sfx.win();
        oldFloor = floor;
        fade = 1;
        paintFloor(e.stage);
        banner = 2.2;
      } else if (e.type === 'crash') {
        sfx.hurt();
        shake = 0.3;
        say(e.at, WHY[e.kind], '#ff8f9f', 18);
        burst(e.at, ['#ff4d6d', '#ffffff', '#ffd34d'], 16, 120);
        for (const c of e.cells) burst(c, ['#8ff0c0', '#ffffff'], 4, 70);
      } else if (e.type === 'over') {
        sfx.explode();
        shake = 0.4;
        ending = 1;
        burst(e.at, ['#ff4d6d', '#ffffff', '#ffd34d'], 24, 150);
      }
    }
    if (s.score !== shownScore) onScore((shownScore = s.score));
  }

  function update(dt) {
    time += dt;
    core.update(dt);
    react();
    fade = Math.max(0, fade - dt * 1.8);
    if (!fade) oldFloor = null;
    shake = Math.max(0, shake - dt);
    banner = Math.max(0, banner - dt);
    mouth = Math.max(0, mouth - dt);
    for (const b of bits) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 240 * dt;
      b.life -= dt;
    }
    bits = bits.filter((b) => b.life > 0);
    for (const f of floats) {
      f.y -= 26 * dt;
      f.life -= dt * 1.05;
    }
    floats = floats.filter((f) => f.life > 0);
    lumps = lumps.map((l) => l + dt * 16).filter((l) => l < s.snake.length);
    const L = LOOKS[look];
    for (const d of dust) {
      d.k += dt;
      d.y = (d.y + L.fall * dt + BH) % BH;
      d.x = (d.x + Math.sin(d.k) * L.sway * dt + BW) % BW;
    }
    // 磁鐵吸水果、螃蟹走路時，畫面上慢慢移過去
    for (const f of [...s.fruits, s.gold]) if (f) {
      f.vx = f.vx === undefined ? f.x : f.vx + (f.x - f.vx) * Math.min(1, dt * 14);
      f.vy = f.vy === undefined ? f.y : f.vy + (f.y - f.vy) * Math.min(1, dt * 14);
    }
    for (const c of s.crabs) c.px += Math.max(-dt * 2.4, Math.min(dt * 2.4, c.x - c.px));
    const want = Math.atan2(s.dir.y, s.dir.x);
    angle += Math.atan2(Math.sin(want - angle), Math.cos(want - angle)) * Math.min(1, dt * 18);

    if (ending && (ending -= dt) <= 0) {
      ending = 0;
      loop.stop();
      render();
      onGameOver(s.score, `${WHY[s.over]}第 ${s.stage} 關，最長 ${s.best} 節`);
    }
  }

  // ---------- 畫面 ----------
  const stamp = (img, x, y, k = 1, w = art.size) => img && ctx.drawImage(img, x - (w * k) / 2, y - (w * k) / 2, w * k, w * k);

  function drawFruit(f) {
    const x = ((f.vx ?? f.x) + 0.5) * CELL;
    const y = ((f.vy ?? f.y) + 0.5) * CELL;
    const pop = Math.min(1, f.age * 5);
    const k = pop * (1 + Math.sin(time * 4 + f.x) * 0.05);
    ctx.fillStyle = 'rgba(20,14,50,.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + 11, 9 * pop, 3.2 * pop, 0, 0, 6.283);
    ctx.fill();
    const img = art.pics[f.kind];
    if (img) return stamp(img, x, y - 1 + Math.sin(time * 4 + f.x) * 1.2, k);
    ctx.fillStyle = '#ff6b7f';
    ctx.beginPath();
    ctx.arc(x, y, 9 * k, 0, 6.283);
    ctx.fill();
  }
  function ring(c, rate, color) {
    const p = px(c);
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20,14,50,.25)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, 6.283);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, -1.571, -1.571 + 6.283 * Math.max(0, rate));
    ctx.stroke();
  }
  function drawThings() {
    for (const h of s.holes?.at ?? []) {
      const p = px(h);
      ctx.globalAlpha = s.holes.open ? 1 : 0.35 + 0.3 * Math.sin(time * 14);
      stamp(art.hole, p.x, p.y, 0.86 + Math.sin(time * 3) * 0.04, 36);
      ctx.globalAlpha = 1;
    }
    for (const r of s.rocks) {
      const p = px(r);
      ctx.globalAlpha = r.solid ? 1 : 0.4 + 0.25 * Math.sin(time * 14);
      stamp(art.blocks[look], p.x, p.y, 0.96);
    }
    ctx.globalAlpha = 1;
    for (const f of s.fruits) drawFruit(f);
    if (s.gold) {
      const p = px(s.gold);
      stamp(art.glow, p.x, p.y, 0.8 + Math.sin(time * 6) * 0.08, 80);
      drawFruit({ ...s.gold, kind: 'pineapple' });
      ring(s.gold, s.gold.life / TIMES.gold, '#ffb400');
    }
    if (s.item && (s.item.life > 2.5 || Math.sin(time * 16) > -0.4)) {
      const p = px(s.item);
      stamp(art.items[s.item.kind], p.x, p.y + Math.sin(time * 3.4) * 1.4, Math.min(1, s.item.age * 5));
      ring(s.item, s.item.life / TIMES.item, '#4fd8ff');
    }
    for (const c of s.crabs) {
      ctx.globalAlpha = c.solid ? 1 : 0.4 + 0.25 * Math.sin(time * 14);
      stamp(art.crab, (c.px + 0.5) * CELL, (c.y + 0.5) * CELL + Math.abs(Math.sin(time * 9)) * -1.6, 1);
      ctx.globalAlpha = 1;
    }
  }

  /**
   * 蛇身一格一格畫：每格只從「進來的邊」畫到「出去的邊」，
   * 所以穿牆、鑽洞的時候不會拉出一條橫跨畫面的線。
   */
  function drawSnake() {
    const body = s.snake;
    const n = body.length;
    const t = Math.max(0, Math.min(1, s.acc / core.stepTime()));
    const last = body[n - 1];
    const still = s.tail.x === last.x && s.tail.y === last.y;
    const parts = [];
    const add = (i, x, y, ix, iy, ox, oy) => {
      // (ix, iy) 起點、(ox, oy) 終點，都是跟格子中心的距離（以格子為單位）
      parts.push({ i, cx: (x + 0.5) * CELL, cy: (y + 0.5) * CELL, ax: ix * CELL, ay: iy * CELL, bx: ox * CELL, by: oy * CELL });
    };
    if (!still && t < 0.5) add(n, s.tail.x, s.tail.y, last.dx * t, last.dy * t, last.dx * 0.5, last.dy * 0.5);
    for (let i = n - 1; i >= 0; i--) {
      const c = body[i];
      const front = body[i - 1];
      let from = 0.5;
      if (i === n - 1) from = still ? 0 : t < 0.5 ? 0.5 : 1 - t;
      if (i === 0) {
        if (t >= 0.5) add(0, c.x, c.y, -c.dx * 0.5, -c.dy * 0.5, -c.dx * (1 - t), -c.dy * (1 - t));
        continue;
      }
      const to = i === 1 && t < 0.5 ? t : 0.5;
      add(i, c.x, c.y, -c.dx * from, -c.dy * from, front.dx * to, front.dy * to);
    }
    const girth = (i) => {
      const end = n - i;
      let w = end < 5 ? 0.42 + end * 0.075 : 0.8;
      for (const l of lumps) w += Math.max(0, 0.2 - Math.abs(l - i) * 0.12);
      return w * CELL;
    };
    // 接得起來的就一筆連著畫，直的地方只畫一條直線：長蛇在慢手機上才會順
    let ex = -99;
    let ey = -99;
    const begin = () => {
      ctx.beginPath();
      ex = -99;
    };
    const path = (p) => {
      if (Math.abs(p.cx + p.ax - ex) > 0.5 || Math.abs(p.cy + p.ay - ey) > 0.5) ctx.moveTo(p.cx + p.ax, p.cy + p.ay);
      ex = p.cx + p.bx;
      ey = p.cy + p.by;
      if (Math.abs(p.ax * p.by - p.ay * p.bx) < 0.01) ctx.lineTo(ex, ey);
      else ctx.quadraticCurveTo(p.cx, p.cy, ex, ey);
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const flash = s.ghost > 0 && s.hold <= 0 && Math.sin(time * 26) > 0.2;
    if (flash) ctx.globalAlpha = 0.45;
    // 影子
    ctx.save();
    ctx.translate(0, 4);
    ctx.strokeStyle = 'rgba(20,14,50,.2)';
    ctx.lineWidth = CELL * 0.8;
    begin();
    parts.forEach(path);
    ctx.stroke();
    ctx.restore();
    // 深色外框，讓蛇在每種場景都看得清楚
    ctx.strokeStyle = '#1d1846';
    ctx.lineWidth = CELL * 0.8 + 4.5;
    begin();
    for (const p of parts) if (n - p.i >= 5) path(p);
    ctx.stroke();
    for (const p of parts) if (n - p.i < 5 || Math.abs(girth(p.i) - CELL * 0.8) > 0.1) {
      ctx.lineWidth = girth(p.i) + 4.5;
      begin();
      path(p);
      ctx.stroke();
    }
    const colors = s.slow > 0 ? ICE : RAINBOW;
    const shift = Math.floor(time * 14);
    const pair = n > 30 ? 3 : 2; // 每兩三節同一個顏色，少畫幾筆
    for (let i = 0; i < parts.length;) {
      const color = Math.floor(parts[i].i / pair);
      const w = girth(parts[i].i);
      ctx.strokeStyle = colors[(((color * pair * 2 - shift) % 72) + 72) % 72];
      ctx.lineWidth = w;
      begin();
      while (i < parts.length && Math.floor(parts[i].i / pair) === color && Math.abs(girth(parts[i].i) - w) < 0.1) path(parts[i++]);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(-2, -4.2);
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = 3.2;
    begin();
    for (const p of parts) if (n - p.i >= 3) path(p);
    ctx.stroke();
    ctx.restore();

    const h = body[0];
    const neck = body[1];
    if (t < 0.5) drawHead((neck.x + 0.5 + h.dx * t) * CELL, (neck.y + 0.5 + h.dy * t) * CELL, colors, shift);
    else drawHead((h.x + 0.5 - h.dx * (1 - t)) * CELL, (h.y + 0.5 - h.dy * (1 - t)) * CELL, colors, shift);
    ctx.globalAlpha = 1;
  }

  function drawHead(x, y, colors, shift) {
    const h = s.snake[0];
    let near = null;
    let close = 99;
    for (const f of [...s.fruits, s.gold]) if (f) {
      const d = Math.abs(f.x - h.x) + Math.abs(f.y - h.y);
      if (d < close) {
        close = d;
        near = f;
      }
    }
    const hurt = s.over || (s.ghost > 0 && s.hold > 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // 舌頭
    const lick = Math.sin(time * 5);
    if (lick > 0.55 && close > 2 && !hurt) {
      ctx.strokeStyle = '#ff3f62';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(18, 0);
      ctx.lineTo(21, -3);
      ctx.moveTo(18, 0);
      ctx.lineTo(21, 3);
      ctx.stroke();
    }
    ctx.fillStyle = '#1d1846';
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 15.4, 14, 0, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = colors[((-shift % 72) + 72) % 72];
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 13, 11.7, 0, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath();
    ctx.ellipse(-3, 0, 6, 8, 0, 0, 6.283);
    ctx.fill();
    // 水果靠近就張嘴
    if (close <= 2 || mouth > 0) {
      const open = mouth > 0 ? 2.4 : 5;
      ctx.fillStyle = '#6b1236';
      ctx.beginPath();
      ctx.ellipse(11, 0, 4, open, 0, 0, 6.283);
      ctx.fill();
    }
    const gaze = near ? Math.atan2(near.y - h.y, near.x - h.x) - angle : 0;
    for (const k of [-1, 1]) {
      ctx.fillStyle = 'rgba(255,90,130,.55)';
      ctx.beginPath();
      ctx.ellipse(8, 8.6 * k, 2.6, 1.9, 0, 0, 6.283);
      ctx.fill();
      if (hurt) {
        ctx.strokeStyle = '#1d1846';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 5.6 * k - 3);
        ctx.lineTo(6, 5.6 * k + 3);
        ctx.moveTo(6, 5.6 * k - 3);
        ctx.lineTo(0, 5.6 * k + 3);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(3, 5.8 * k, 4.9, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = '#1a1440';
      ctx.beginPath();
      ctx.arc(3 + Math.cos(gaze) * 1.8, 5.8 * k + Math.sin(gaze) * 1.8, 2.7, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(3.6 + Math.cos(gaze) * 1.8, 5.8 * k - 1 + Math.sin(gaze) * 1.8, 0.9, 0, 6.283);
      ctx.fill();
    }
    ctx.restore();
    if (hurt) for (let i = 0; i < 3; i++) label('★', x + Math.cos(time * 5 + i * 2.1) * 17, y - 12 + Math.sin(time * 5 + i * 2.1) * 6, 11, '#ffe45c');
  }

  function pill(x, y, w, h, color, g = ctx) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x + h / 2, y);
    g.arcTo(x + w, y, x + w, y + h, h / 2);
    g.arcTo(x + w, y + h, x, y + h, h / 2);
    g.arcTo(x, y + h, x, y, h / 2);
    g.arcTo(x, y, x + w, y, h / 2);
    g.fill();
  }
  /** 上排：文字很花時間，只有內容變了才重畫 */
  const busy = () => s.slow > 0 || s.magnet > 0;
  function paintHud(g) {
    const base = g.createLinearGradient(0, 0, 0, HUD);
    base?.addColorStop?.(0, LOOKS[look].bar);
    base?.addColorStop?.(1, look === 5 ? '#2a1f7a' : LOOKS[look].line);
    g.fillStyle = base;
    g.fillRect(0, 0, W, HUD + 14);
    for (let i = 0; i < 3; i++) g.drawImage(i < s.hearts ? art.heart : art.noHeart, 2 + i * 25, HUD / 2 - 16, 32, 32);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 15px sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText(`第 ${s.stage} 關　${core.theme().name}`, W / 2 + 14, 15);
    const w = 132;
    const x = W / 2 + 14 - w / 2;
    pill(x, 27, w, 12, 'rgba(255,255,255,.2)', g);
    if (s.got) pill(x, 27, Math.max(12, (w * s.got) / s.need), 12, '#ffc83d', g);
    g.font = '900 11px sans-serif';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(29,24,70,.85)';
    g.strokeText(`${s.got} / ${s.need}`, W / 2 + 14, 33.5);
    g.fillStyle = '#ffffff';
    g.fillText(`${s.got} / ${s.need}`, W / 2 + 14, 33.5);
    if (busy()) return;
    g.textAlign = 'right';
    g.font = '900 17px sans-serif';
    g.fillText(`${s.snake.length}`, W - 12, 18);
    g.font = '700 11px sans-serif';
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.fillText('長度', W - 12, 34);
  }
  function drawHud() {
    const key = [look, s.stage, s.hearts, s.got, busy() || s.snake.length].join();
    if (!hud) hud = createSheet(W, HUD + 14, scale, paintHud);
    else if (key !== hudKey) {
      const g = hud.getContext('2d');
      g.setTransform(scale, 0, 0, scale, 0, 0);
      paintHud(g);
    }
    hudKey = key;
    ctx.drawImage(hud, 0, 0, W, HUD + 14);
    // 正在作用的道具蓋在右邊
    let x = W - 20;
    for (const kind of ['slow', 'magnet']) if (s[kind] > 0) {
      stamp(art.items[kind], x, HUD / 2, 0.86);
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffe45c';
      ctx.beginPath();
      ctx.arc(x, HUD / 2, 14, -1.571, -1.571 + (6.283 * s[kind]) / TIMES[kind]);
      ctx.stroke();
      x -= 34;
    }
  }

  function drawMessages() {
    if (s.combo > 1 && s.comboLeft > 0) {
      // 連吃的剩餘時間，放在蛇頭上面一小條，不用移開視線
      const p = px(s.snake[0]);
      const x = Math.max(20, Math.min(BW - 20, p.x));
      const y = p.y > 40 ? p.y - 24 : p.y + 22;
      pill(x - 17, y, 34, 5, 'rgba(29,24,70,.55)');
      pill(x - 17, y, Math.max(5, (34 * s.comboLeft) / TIMES.combo), 5, '#ffb13d');
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2.4);
      label(f.text, f.x, f.y, f.size, f.color, 1 + Math.max(0, f.life - 0.85) * 2);
    }
    ctx.globalAlpha = 1;
    if (banner > 0) {
      const k = Math.min(1, (2.2 - banner) * 5, banner * 4);
      ctx.globalAlpha = Math.max(0, k);
      // 放在離蛇頭遠的那一頭，貼著邊，不要擋到路
      const y = s.snake[0].y > rows / 2 ? 24 : BH - 30;
      pill(BW / 2 - Math.min(138, BW / 2 - 6), y - 22, Math.min(276, BW - 12), 50, 'rgba(29,24,70,.55)');
      label(`第 ${s.stage} 關　${core.theme().name}`, BW / 2, y, 19, '#ffe45c');
      label(core.theme().tip, BW / 2, y + 20, 13, '#ffffff');
      ctx.globalAlpha = 1;
    }
    if (!s.started && s.hold > 0) {
      const p = px(s.snake[0]);
      const b = Math.sin(time * 8) * 3;
      for (const [dx, dy, ch] of [[1, 0, '▶'], [0, -1, '▲'], [0, 1, '▼']]) label(ch, p.x + dx * (34 + b), p.y + 6 + dy * (32 + b), 17, '#ffffff');
      label('滑一下或按方向鍵出發', BW / 2, BH * 0.28, 21, '#ffe45c');
      label(core.theme().tip, BW / 2, BH * 0.28 + 27, 15, '#ffffff');
    } else if (s.started && s.hold > 0.5) label('預備…', BW / 2, BH * 0.28, 26, '#ffe45c', 1 + Math.sin(time * 9) * 0.04);
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawHud();
    ctx.save();
    ctx.translate(shake > 0 ? Math.sin(time * 90) * shake * 12 : 0, HUD + (shake > 0 ? Math.cos(time * 77) * shake * 8 : 0));
    if (floor) ctx.drawImage(floor, 0, 0, W, BH + PAD * 2);
    if (oldFloor) {
      ctx.globalAlpha = fade;
      ctx.drawImage(oldFloor, 0, 0, W, BH + PAD * 2);
      ctx.globalAlpha = 1;
    }
    ctx.translate(PAD, PAD);
    ctx.save();
    ctx.beginPath();
    ctx.rect(s.wrap ? 0 : -PAD, s.wrap ? 0 : -PAD, BW + (s.wrap ? 0 : PAD * 2), BH + (s.wrap ? 0 : PAD * 2));
    ctx.clip();
    drawThings();
    drawSnake();
    for (const d of dust) {
      ctx.globalAlpha = LOOKS[look].fall ? 0.75 : 0.35 + 0.45 * Math.sin(d.k * 2.4);
      if (ctx.globalAlpha <= 0) continue;
      ctx.fillStyle = d.c;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const b of bits) {
      ctx.globalAlpha = Math.min(1, b.life * 3);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    drawMessages();
    ctx.restore();
    if (s.ghost > 0 && s.hold > 0 && s.started) {
      ctx.fillStyle = `rgba(255,60,90,${Math.min(0.28, s.hold * 0.6)})`;
      ctx.fillRect(0, HUD, W, H - HUD);
    }
  }

  // ---------- 操作 ----------
  // 除了方向鍵和滑動，也可以直接點：蛇會往點的那一側轉
  let press = null;
  const onDown = (e) => (press = { x: e.clientX, y: e.clientY });
  const onUp = (e) => {
    if (!press || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10 || !loop.isRunning() || loop.isPaused()) return (press = null);
    press = null;
    const p = toLocalCoords(e.clientX, e.clientY);
    const h = px(s.snake[0]);
    const dx = p.x - PAD - h.x;
    const dy = p.y - PAD - HUD - h.y;
    const d = s.queue.at(-1) ?? s.dir;
    if (d.x) Math.abs(dy) > CELL * 0.4 && core.turn(0, Math.sign(dy));
    else Math.abs(dx) > CELL * 0.4 && core.turn(Math.sign(dx), 0);
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);

  const loop = createGameLoop({ update, render });
  const WAYS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  return {
    start() {
      core.reset();
      bits = [];
      floats = [];
      lumps = [];
      oldFloor = null;
      fade = shake = banner = ending = mouth = angle = 0;
      shownScore = -1;
      paintFloor(1);
      react();
      loop.start();
    },
    pause() {
      loop.pause();
    },
    resume() {
      if (s.started && !s.over) core.ready(1); // 回來先停一秒，不會一繼續就撞上
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!pressed || !loop.isRunning() || loop.isPaused()) return;
      const way = WAYS[action];
      if (way) core.turn(...way);
      else if (action === 'action' && !s.started) core.ready(0.01), (s.hold = 0.01);
    }
  };
}
