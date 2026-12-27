import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createLabels } from '../_shared/label.js';
import { paintCity, paintCrowd, TIERS, TOWER_X, WATER } from './city.js';

/**
 * 跨年煙火 101 (New Year Fireworks)
 * - 手指按住，把同顏色的煙火彈連起來，放開就一起炸開
 * - 連越多顆分數越高；劃到別的顏色會提早炸開，炸開時旁邊的煙火彈會連鎖爆炸
 * - 彩虹彈可以接任何顏色；倒數 60 秒跨年，最後 10 秒分數兩倍
 */
export function createNewYearFireworksGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 560;
  const TOP = 42;
  const ROUND = 60;
  const HOLD = 3.4; // 連線最久可以撐幾秒
  const RAINBOW = 5;
  const COLORS = ['#ff4d5e', '#ffcf33', '#35d67c', '#4aa8ff', '#c77dff', '#ffffff'];
  const PALE = ['#ffc2c8', '#fff3bd', '#c4ffdc', '#cfe8ff', '#efd9ff', '#ffffff'];
  const MAX_SPARKS = 760;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';
  const scale = canvas.width / WIDTH;

  let score = 0;
  let left = ROUND;
  let shells = [];
  let chain = [];
  let chainColor = -1; // -1 是什麼顏色都可以接
  let chainT = 0;
  let fuse = []; // 等著爆炸的煙火彈
  let sparks = [];
  let floats = [];
  let flashes = [];
  let pen = null;
  let next = 0;
  let rainbowIn = 0;
  let links = 0;
  let longest = 0;
  let burst = 0;
  let cheer = 0;
  let phase = 'play'; // play、finale
  let finale = 0;
  let beep = 11;
  let time = 0;
  let fadeT = 0;
  let quiet = 0;
  let cursor = { x: 180, y: 260, on: false, hold: false };
  let held = { left: false, right: false, up: false, down: false };

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (n) => Math.floor(Math.random() * n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 跨到哪一年：下半年玩就是明年
  const now = new Date();
  const year = now.getFullYear() + (now.getMonth() > 5 ? 1 : 0);

  function resetGame() {
    score = 0;
    left = ROUND;
    shells = [];
    chain = [];
    chainColor = -1;
    fuse = [];
    sparks = [];
    floats = [];
    flashes = [];
    pen = null;
    next = 0.2;
    rainbowIn = 9;
    links = 0;
    longest = 0;
    burst = 0;
    cheer = 0;
    phase = 'play';
    finale = 0;
    beep = 11;
    cursor = { x: 180, y: 260, on: false, hold: false };
    held = { left: false, right: false, up: false, down: false };
    glow.getContext('2d').clearRect(0, 0, glow.width, glow.height);
    onScore(0);
  }

  function launch(x, tx, ty, c, wait = 0) {
    const g = 92 + (ROUND - left) * 0.75;
    const vy = -Math.sqrt(2 * g * (WATER + 6 - ty));
    const rise = -vy / g;
    shells.push({ x, y: WATER + 6, vx: (tx - x) / rise, vy, g, c, wait, life: rise + 1, r: 14, linked: false, px: x, py: WATER + 6 });
  }

  /** 一波一波往上放，顏色會有一種特別多 */
  function wave() {
    const gone = ROUND - left;
    const kinds = gone < 13 ? 3 : gone < 32 ? 4 : 5;
    const main = pick(kinds);
    const second = pick(kinds);
    const n = 5 + Math.floor(gone / 14) + pick(2);
    const color = () => (Math.random() < 0.56 ? main : Math.random() < 0.6 ? second : pick(kinds));
    const type = pick(4);
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) : 0.5;
      if (type === 0) launch(180 + (k - 0.5) * 70, 34 + k * 292, 118 + Math.abs(k - 0.5) * 150 + rand(-12, 12), color(), i * 0.05);
      else if (type === 1) launch(30 + k * 300, 30 + k * 300, rand(96, 150), color(), i * 0.07);
      else if (type === 2) launch(i % 2 ? 20 : 340, i % 2 ? 60 + k * 270 : 300 - k * 270, 100 + k * 190, color(), i * 0.09);
      else launch(rand(30, 330), rand(34, 326), rand(90, 330), color(), i * 0.12);
    }
    if (rainbowIn <= 0) {
      launch(rand(80, 280), rand(70, 290), rand(130, 260), RAINBOW, 0.3);
      rainbowIn = rand(7, 10);
    }
    next = Math.max(1.12, 2.05 - gone * 0.017);
  }

  const say = (str, x, y, color, size = 22, life = 1.1) => {
    if (floats.length > 9) floats.shift();
    floats.push({ str, x: clamp(x, 74, 286), y: clamp(y, 74, 440), color, size, life });
  };

  // ==================== 連線與爆炸 ====================
  function link(s) {
    s.linked = true;
    chain.push(s);
    if (chain.length === 1) chainT = HOLD;
    chainColor = s.c === RAINBOW ? -1 : s.c;
    const steps = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
    sfx.note(steps[Math.min(9, chain.length - 1)], 0.16, 0.09);
  }

  /** 手指從 (x0, y0) 劃到 (x1, y1)；劃到別的顏色就提早炸開，回傳 false */
  function touch(x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l2 = dx * dx + dy * dy || 1;
    const near = [];
    for (const s of shells) {
      if (s.linked || s.wait > 0) continue;
      const k = clamp(((s.x - x0) * dx + (s.y - y0) * dy) / l2, 0, 1);
      const d = Math.hypot(x0 + dx * k - s.x, y0 + dy * k - s.y);
      if (d < 25) near.push([k, s, d]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, s, d] of near) {
      if (!chain.length || chainColor < 0 || s.c === RAINBOW || s.c === chainColor) link(s);
      else if (d < 12.5) {
        // 別的顏色判定小一點，要真的劃到才算
        say('劃到別的顏色', s.x, s.y - 18, '#ffb8ad', 17, 0.8);
        sfx.hit();
        release();
        return false;
      }
    }
    return true;
  }

  function release() {
    pen = null;
    if (!chain.length) return;
    const n = chain.length;
    if (n < 2) {
      chain[0].linked = false; // 只有一顆不會炸，放回去
      chain[0].life = Math.max(chain[0].life, 0.7);
      chain = [];
      return;
    }
    const hot = left <= 10 ? 2 : 1;
    const pts = 10 * n * (n - 1) * hot;
    score += pts;
    onScore(score);
    links++;
    longest = Math.max(longest, n);
    const mx = chain.reduce((a, s) => a + s.x, 0) / n;
    const my = chain.reduce((a, s) => a + s.y, 0) / n;
    say(`${n} 連發 +${pts}`, mx, my, n >= 6 ? '#ffe066' : '#ffffff', Math.min(34, 19 + n * 2));
    if (n >= 5) say(['好漂亮！', '太美了！', '全場歡呼！'][Math.min(2, Math.floor((n - 5) / 2))], mx, my + 32, '#ffd9f0', 21);
    chain.forEach((s, i) => fuse.push({ s, t: i * 0.055, n, kind: n < 4 ? 0 : i === n - 1 ? Math.min(4, n - 3) : i % 2, reach: 20 + Math.min(10, n) * 4 }));
    cheer = Math.min(1.6, 0.3 + n * 0.16);
    if (n >= 6) sfx.cheer?.();
    chain = [];
  }

  function spark(x, y, vx, vy, c, life, drag, g, w) {
    if (sparks.length >= MAX_SPARKS) return;
    sparks.push({ x, y, vx, vy, c, life, max: life, drag, g, w });
  }

  /** 炸開的樣子：0 菊花、1 雙環、2 垂柳、3 愛心、4 笑臉 */
  function explode(x, y, c, kind, power = 1) {
    const hue = c === RAINBOW ? -1 : c;
    const col = (i) => (hue < 0 ? i % 5 : hue);
    if (kind === 1) {
      const tilt = rand(-0.6, 0.6);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.283;
        const u = Math.cos(a) * 250;
        const v = Math.sin(a) * 100;
        spark(x, y, (u * Math.cos(tilt) - v * Math.sin(tilt)) * power, (u * Math.sin(tilt) + v * Math.cos(tilt)) * power, (col(i) + 1) % 5, rand(0.7, 0.95), 2.6, 60, 2.2);
      }
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * 6.283;
        spark(x, y, Math.cos(a) * 140 * power, Math.sin(a) * 140 * power, col(i), rand(0.7, 1), 2.4, 60, 2.6);
      }
    } else if (kind === 2) {
      for (let i = 0; i < 42; i++) {
        const a = rand(0, 6.283);
        const v = 215 * Math.sqrt(Math.random()) * power;
        spark(x, y, Math.cos(a) * v, Math.sin(a) * v - 30, i % 3 ? 1 : col(i), rand(1.2, 1.75), 1.9, 92, 1.8);
      }
    } else if (kind === 3) {
      for (let i = 0; i < 44; i++) {
        const t = (i / 44) * 6.283;
        spark(x, y, 14 * 16 * Math.sin(t) ** 3 * power, -14 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * power, hue < 0 ? 0 : hue, rand(0.95, 1.1), 2.5, 34, 2.8);
      }
    } else if (kind === 4) {
      for (let i = 0; i < 34; i++) spark(x, y, Math.cos(i * 0.185) * 205 * power, Math.sin(i * 0.185) * 205 * power, 1, rand(1, 1.15), 2.5, 30, 2.8);
      for (const e of [-1, 1]) for (let i = 0; i < 5; i++) spark(x, y, (e * 76 + Math.cos(i * 1.26) * 15) * power, (-64 + Math.sin(i * 1.26) * 15) * power, 0, 1.1, 2.5, 30, 3);
      for (let i = 0; i < 12; i++) spark(x, y, Math.cos(0.35 + i * 0.222) * 118 * power, Math.sin(0.35 + i * 0.222) * 118 * power, 0, 1.1, 2.5, 30, 3);
    } else {
      for (let i = 0; i < 48; i++) {
        const z = rand(-1, 1);
        const a = rand(0, 6.283);
        const v = 226 * Math.sqrt(1 - z * z) * power;
        spark(x, y, Math.cos(a) * v, Math.sin(a) * v, col(i), rand(0.75, 1.15), 2.5, 58, 2.3);
      }
    }
    flashes.push({ x, y, c: c === RAINBOW ? 5 : c, t: 0 });
    if (flashes.length > 14) flashes.shift();
    if (quiet <= 0) {
      quiet = 0.05;
      if (sfx.boom) sfx.boom(rand(0.6, 1));
      else sfx.drum();
    }
  }

  function burn(dt) {
    for (const f of fuse) {
      f.t -= dt;
      if (f.t > 0) continue;
      f.done = true;
      const { s } = f;
      s.gone = true;
      if (phase === 'play') burst++;
      explode(s.x, s.y, s.c, f.kind, f.extra ? 0.8 : 1 + Math.min(0.35, f.n * 0.04));
      // 爆炸範圍裡的煙火彈跟著炸
      for (const o of shells) {
        if (o.gone || o.linked || o.wait > 0 || Math.hypot(o.x - s.x, o.y - s.y) > f.reach) continue;
        o.linked = true;
        fuse.push({ s: o, t: 0.13, n: 1, kind: o.c === RAINBOW ? 2 : 0, reach: 28, extra: true });
        const pts = left <= 10 ? 20 : 10;
        score += pts;
        onScore(score);
        say(`連鎖 +${pts}`, o.x, o.y - 12, PALE[o.c], 16, 0.7);
      }
    }
    fuse = fuse.filter((f) => !f.done);
    shells = shells.filter((s) => !s.gone);
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    fadeT += dt;
    quiet -= dt;
    cheer = Math.max(0, cheer - dt);

    if (phase === 'play') {
      left = Math.max(0, left - dt);
      rainbowIn -= dt;
      next -= dt;
      if (next <= 0 && left > 1.2) wave();
      const tick = Math.ceil(left);
      if (tick <= 10 && tick < beep && tick > 0) {
        beep = tick;
        sfx.countdown();
      }
      if (cursor.on) {
        const x0 = cursor.x;
        const y0 = cursor.y;
        cursor.x = clamp(x0 + ((held.right ? 1 : 0) - (held.left ? 1 : 0)) * 330 * dt, 12, 348);
        cursor.y = clamp(y0 + ((held.down ? 1 : 0) - (held.up ? 1 : 0)) * 330 * dt, 60, 460);
        if (cursor.hold && !touch(x0, y0, cursor.x, cursor.y)) cursor.hold = false;
      }
      // 手指不動，煙火彈自己飛過來也算碰到
      if (pen) touch(pen.x, pen.y, pen.x, pen.y);
      if (chain.length) {
        chainT -= dt;
        if (chainT <= 0) {
          release();
          cursor.hold = false;
        }
      }
      if (left <= 0) {
        release();
        cursor.on = false;
        // 天上剩下的也一起炸掉
        shells.forEach((s, i) => {
          if (s.linked || s.wait > 0) return;
          s.linked = true;
          fuse.push({ s, t: 0.1 + i * 0.07, n: 1, kind: i % 3, reach: 0, extra: true });
        });
        phase = 'finale';
        finale = 0;
        beep = 0;
        sfx.win();
        sfx.cheer?.();
      }
    } else {
      finale += dt;
      cheer = 1;
      if (finale < 3.5) {
        // 101 兩側一起噴煙火，天上再放大朵的
        for (const { y, half } of TIERS) {
          for (const d of [-1, 1]) {
            if (Math.random() < dt * 16) {
              const a = rand(-0.9, 0.15);
              const v = rand(130, 215);
              spark(TOWER_X + d * half, y - 20, d * Math.cos(a) * v, Math.sin(a) * v, (Math.floor(finale * 3) + pick(2)) % 5, rand(0.55, 0.9), 1.5, 120, 2);
            }
          }
        }
        while (beep < finale * 3.4) {
          beep++;
          explode(rand(40, 320), rand(86, 250), pick(5), [0, 2, 1, 3, 0, 4][Math.floor(beep) % 6], rand(1, 1.4));
        }
      }
      if (finale > 4.6) {
        loop.stop();
        render();
        onGameOver(score, `最長 ${longest} 連發 · 放了 ${burst} 朵煙火`);
        return;
      }
    }
    burn(dt);

    for (const s of shells) {
      if (s.wait > 0) {
        s.wait -= dt;
        if (s.wait <= 0) sfx.note(rand(300, 420), 0.05, 0.015);
        continue;
      }
      s.px = s.x;
      s.py = s.y;
      if (s.linked) {
        s.vx *= 1 - Math.min(1, dt * 7);
        s.vy *= 1 - Math.min(1, dt * 7);
      } else {
        s.vy += s.g * (s.vy > 0 ? 0.45 : 1) * dt;
        s.life -= dt;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0 && !s.linked) {
        s.gone = true;
        for (let i = 0; i < 5; i++) spark(s.x, s.y, rand(-26, 26), rand(-20, 26), s.c === RAINBOW ? i % 5 : s.c, 0.35, 2, 70, 1.4);
      }
    }
    shells = shells.filter((s) => !s.gone);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        sparks[i] = sparks[sparks.length - 1];
        sparks.pop();
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.g * dt;
      p.x0 = p.x;
      p.y0 = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (const f of flashes) f.t += dt;
    flashes = flashes.filter((f) => f.t < 0.3);
    for (const f of floats) {
      f.life -= dt;
      f.y -= 22 * dt;
    }
    floats = floats.filter((f) => f.life > 0);
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  // 描邊字只描一次，之後貼圖就好
  const label = createLabels(ctx, scale, '#0d1236');

  const layer = (w, h, k, draw) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * k);
    c.height = Math.ceil(h * k);
    const g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    draw?.(g);
    return c;
  };
  // 不會變的背景只畫一次；煙火畫在會慢慢變暗的一層，才有拖尾
  const city = layer(WIDTH, HEIGHT, scale, (g) => paintCity(g, WIDTH, HEIGHT));
  const crowd = layer(WIDTH, 90, scale, (g) => {
    g.translate(0, 90 - HEIGHT);
    paintCrowd(g, WIDTH, HEIGHT);
  });
  // 最後十秒的大數字
  const digits = Array.from({ length: 11 }, (_, n) =>
    layer(320, 240, Math.min(2, scale), (g) => {
      g.font = '900 240px sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.fillText(String(n), 160, 205);
    })
  );
  const glowScale = Math.min(1.5, scale);
  const glow = layer(WIDTH, HEIGHT, glowScale);

  /** 煙火彈：顏色之外再加記號，比較好分辨 */
  const balls = COLORS.map((color, c) =>
    layer(56, 56, scale, (g) => {
      const halo = g.createRadialGradient(28, 28, 6, 28, 28, 27);
      halo.addColorStop(0, color);
      halo.addColorStop(0.45, `${color}66`);
      halo.addColorStop(1, `${color}00`);
      g.fillStyle = halo;
      g.fillRect(0, 0, 56, 56);
      if (c === RAINBOW) {
        for (let i = 0; i < 5; i++) {
          g.fillStyle = COLORS[i];
          g.beginPath();
          g.moveTo(28, 28);
          g.arc(28, 28, 14, i * 1.2566 - 1.57, (i + 1) * 1.2566 - 1.55);
          g.fill();
        }
      } else {
        const body = g.createRadialGradient(23, 22, 2, 28, 28, 14);
        body.addColorStop(0, PALE[c]);
        body.addColorStop(0.55, color);
        body.addColorStop(1, color);
        g.fillStyle = body;
        g.beginPath();
        g.arc(28, 28, 14, 0, 7);
        g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(28, 28, 14, 0, 7);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.translate(28, 28);
      g.beginPath();
      if (c === 0) {
        g.moveTo(0, 7.5);
        g.bezierCurveTo(-13, -1, -6, -10, 0, -3.6);
        g.bezierCurveTo(6, -10, 13, -1, 0, 7.5);
      } else if (c === 1 || c === RAINBOW) {
        for (let i = 0; i < 10; i++) g.lineTo(Math.sin(i * 0.6283) * (i % 2 ? 3.6 : 8.4), -Math.cos(i * 0.6283) * (i % 2 ? 3.6 : 8.4));
      } else if (c === 2) {
        g.moveTo(0, -7.5);
        g.lineTo(7.4, 5.6);
        g.lineTo(-7.4, 5.6);
      } else if (c === 3) {
        g.moveTo(0, -8);
        g.lineTo(6.6, 0);
        g.lineTo(0, 8);
        g.lineTo(-6.6, 0);
      } else {
        for (let i = 0; i < 5; i++) {
          g.moveTo(Math.cos(i * 1.2566 - 1.57) * 4.6 + 3.4, Math.sin(i * 1.2566 - 1.57) * 4.6);
          g.arc(Math.cos(i * 1.2566 - 1.57) * 4.6, Math.sin(i * 1.2566 - 1.57) * 4.6, 3.4, 0, 7);
        }
      }
      g.fill();
    })
  );
  const flare = COLORS.map((color) =>
    layer(64, 64, 1, (g) => {
      const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      f.addColorStop(0, '#ffffff');
      f.addColorStop(0.18, `${color}cc`);
      f.addColorStop(1, `${color}00`);
      g.fillStyle = f;
      g.fillRect(0, 0, 64, 64);
    })
  );

  // 跨年的大字先描好，零點那一刻才不會停一下
  label(String(year), -999, -999, 82, '#ffe066');
  label('新年快樂！', -999, -999, 46, '#ffffff');

  function drawGlow() {
    const g = glow.getContext('2d');
    g.setTransform(glowScale, 0, 0, glowScale, 0, 0);
    if (fadeT > 0) {
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = `rgba(0,0,0,${clamp(1 - Math.exp(-fadeT * 4.6), 0.02, 1)})`;
      g.fillRect(0, 0, WIDTH, HEIGHT);
      fadeT = 0;
    }
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    // 同顏色、同亮度的火花一次畫完，手機才會順
    const groups = new Map();
    for (const p of sparks) {
      if (p.x0 === undefined || p.y0 > WATER) continue;
      const k = p.life / p.max;
      const bright = k > 0.88 ? 3 : k > 0.5 ? 2 : k > 0.22 ? 1 : 0;
      const key = p.c * 40 + bright * 10 + Math.round(p.w * 2);
      let list = groups.get(key);
      if (!list) groups.set(key, (list = []));
      list.push(p);
    }
    for (const [key, list] of groups) {
      const c = Math.floor(key / 40);
      const bright = Math.floor((key % 40) / 10);
      g.strokeStyle = bright === 3 ? PALE[c] : COLORS[c];
      g.globalAlpha = [0.3, 0.55, 0.8, 0.9][bright];
      g.lineWidth = (key % 10) / 2;
      g.beginPath();
      for (const p of list) {
        g.moveTo(p.x0, p.y0);
        g.lineTo(p.x + 0.01, p.y);
      }
      g.stroke();
    }
    g.globalAlpha = 0.55;
    g.lineWidth = 3;
    for (const s of shells) {
      if (s.wait > 0 || s.linked) continue;
      g.strokeStyle = COLORS[s.c];
      g.beginPath();
      g.moveTo(s.px, s.py + 9);
      g.lineTo(s.x, s.y + 9);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    drawGlow();
    ctx.drawImage(city, 0, 0, WIDTH, HEIGHT);
    if (phase === 'finale') {
      // 跨年那一刻，101 整棟亮起來
      TIERS.forEach(({ y, half }, i) => {
        ctx.fillStyle = COLORS[(i + Math.floor(finale * 8)) % 5];
        ctx.globalAlpha = 0.75;
        ctx.fillRect(TOWER_X - half + 3, y - 21, half * 2 - 6, 18);
      });
      ctx.globalAlpha = 1;
    }
    if (phase === 'play' && left <= 10 && left > 0) {
      const k = left - Math.floor(left);
      ctx.globalAlpha = 0.16 + k * 0.3;
      const z = 0.875 + k * 0.125;
      ctx.drawImage(digits[Math.ceil(left)], 180 - 160 * z, 330 - 205 * z, 320 * z, 240 * z);
      ctx.globalAlpha = 1;
    }

    ctx.globalCompositeOperation = 'lighter';
    for (const f of flashes) {
      ctx.globalAlpha = (1 - f.t / 0.3) * 0.75;
      const r = 40 + f.t * 260;
      ctx.drawImage(flare[f.c], f.x - r, f.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(glow, 0, 0, WIDTH, HEIGHT);
    // 河面倒影
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, WATER, WIDTH, HEIGHT - WATER);
    ctx.clip();
    ctx.globalAlpha = 0.34;
    ctx.translate(Math.sin(time * 2.4) * 1.5, WATER * 1.26);
    ctx.scale(1, -0.26);
    ctx.drawImage(glow, 0, 0, WIDTH, HEIGHT);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';

    // 連線：從第一顆連到手指
    if (chain.length) {
      const tip = pen || (cursor.on ? cursor : null);
      const path = () => {
        ctx.beginPath();
        chain.forEach((s, i) => (i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y)));
        if (tip) ctx.lineTo(tip.x, tip.y);
        ctx.stroke();
      };
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 11;
      ctx.strokeStyle = chainColor < 0 ? '#ffffff' : COLORS[chainColor];
      path();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = '#ffffff';
      path();
    }
    for (const s of shells) {
      if (s.wait > 0) continue;
      if (!s.linked && s.life < 0.55 && Math.sin(time * 34) > 0.2) continue; // 快熄掉時會閃
      const k = s.linked ? 1.22 + Math.sin(time * 14) * 0.05 : 1;
      ctx.drawImage(balls[s.c], s.x - 28 * k, s.y - 28 * k, 56 * k, 56 * k);
      if (s.linked) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 19.5, 0, 7);
        ctx.stroke();
      }
    }
    if (chain.length) {
      const s = chain.at(-1);
      ctx.strokeStyle = chainT < 1 ? '#ff6b5e' : '#ffe066';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 25, -1.57, -1.57 + 6.283 * clamp(chainT / HOLD, 0, 1));
      ctx.stroke();
      label(String(chain.length), s.x, s.y - 32, 24, '#ffe066');
    }
    if (cursor.on) {
      ctx.strokeStyle = cursor.hold ? '#ffe066' : '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cursor.x, cursor.y, 11, 0, 7);
      ctx.moveTo(cursor.x - 17, cursor.y);
      ctx.lineTo(cursor.x + 17, cursor.y);
      ctx.moveTo(cursor.x, cursor.y - 17);
      ctx.lineTo(cursor.x, cursor.y + 17);
      ctx.stroke();
    }
    const hop = Math.abs(Math.sin(time * 9)) * Math.min(1, cheer) * 9;
    ctx.drawImage(crowd, 0, HEIGHT - 90 - hop + 4, WIDTH, 90);

    // 上方時鐘
    ctx.fillStyle = '#0a0e2c';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`最長 ${longest} 連發`, 12, 28, 15.5, '#ffe066');
    const sec = Math.floor(ROUND - left);
    const clock = phase === 'finale' ? '00:00:00' : `23:59:${String(Math.min(59, sec)).padStart(2, '0')}`;
    text(clock, 180, 30, 23, left <= 10 ? '#ff7d6e' : '#ffffff', 'center', '900');
    text(left <= 10 && phase === 'play' ? '分數 2 倍！' : phase === 'finale' ? '新年快樂' : `剩 ${Math.ceil(left)} 秒`, 348, 28, 15.5, left <= 10 ? '#ff9d8a' : '#cfd8ff', 'right');

    if (phase === 'play' && left > ROUND - 5.5 && !links) {
      label('按住，連起同顏色的煙火', 180, 396, 23, '#ffffff');
      label('放開就一起炸開！', 180, 428, 21, '#ffe066');
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 3);
      label(f.str, f.x, f.y, f.size, f.color);
    }
    ctx.globalAlpha = 1;
    if (phase === 'finale') {
      const k = Math.min(1, finale / 0.35);
      label(String(year), 180, 196, 82, '#ffe066', 0.6 + 0.4 * k);
      label('新年快樂！', 180, 256, 46, '#ffffff', 0.6 + 0.4 * k);
      label(`${score} 分`, 180, 300, 26, '#ffd9f0');
    }
  }

  // ==================== 操作 ====================
  const loop = createGameLoop({ update, render });
  const active = () => loop.isRunning() && !loop.isPaused() && phase === 'play';
  const onPointerDown = (e) => {
    if (!active() || pen || e.button > 0) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    cursor.on = false;
    if (chain.length) release();
    pen = { id: e.pointerId, x: p.x, y: p.y };
    touch(p.x, p.y, p.x, p.y);
  };
  const onPointerMove = (e) => {
    if (!pen || e.pointerId !== pen.id || !active()) return;
    // 手指很快時，瀏覽器會把中間的點合併，要拿回來才不會漏連
    const points = e.getCoalescedEvents?.() || [];
    for (const q of points.length ? points : [e]) {
      const p = toLocalCoords(q.clientX, q.clientY);
      if (!touch(pen.x, pen.y, p.x, p.y)) return;
      pen.x = p.x;
      pen.y = p.y;
    }
  };
  const onPointerUp = (e) => {
    if (!pen || e.pointerId !== pen.id) return;
    if (active()) release();
    else pen = null;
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
      if (phase === 'play') release(); // 暫停時先把連好的炸掉，不會白連
      cursor.hold = false;
      held = { left: false, right: false, up: false, down: false };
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
      if (action in held) held[action] = isDown;
      if (!active() || pen) return;
      if (isDown) cursor.on = true;
      if (action !== 'action') return;
      if (isDown && !cursor.hold) {
        cursor.hold = true;
        touch(cursor.x, cursor.y, cursor.x, cursor.y);
      } else if (!isDown && cursor.hold) {
        cursor.hold = false;
        release();
      }
    }
  };
}
