import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 獼猴盪盪盪 (Monkey Swing)
 * - 按住抓住前方的燈籠擺盪，放開就飛出去，一路盪過山城
 * - 60 秒倒數比總分：每前進 1 公尺 1 分，香蕉 +5、金香蕉 +20
 * - 掉進雲海不會結束，但要花時間回到燈籠上重新出發
 * - 越遠燈籠間隔越大、高低差越多，後段還會上下飄；同一條繩子抓太久會斷
 */
export function createMonkeySwingGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const G = 820;
  const REACH = 215;
  const PX_PER_M = 20;
  const VIEW_X = 118;
  const MAX_SPEED = 640;
  const DURATION = 60;

  const { canvas, ctx } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let falls = 0;
  let score = 0;
  let bananas = 0;
  let p = null;
  let hooks = [];
  let fruits = [];
  let rope = null;
  let holding = false;
  let started = false;
  let dead = 0;
  let cam = 0;
  let startX = 0;
  let farthest = 0;
  let puffs = [];
  let floats = [];
  let time = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const meters = () => Math.max(0, Math.floor((farthest - startX) / PX_PER_M));

  function addHook() {
    const last = hooks[hooks.length - 1];
    const hard = Math.min(1, (last.x - 100) / 9000);
    const far = clamp((last.x - 9000) / 26000, 0, 1); // 450 公尺後再慢慢加難
    const x = last.x + 138 + Math.random() * 26 + hard * 46 + far * Math.random() * 44;
    const y = clamp(last.base + (Math.random() - 0.5) * (50 + hard * 80), 84, 178);
    hooks.push({ x, y, base: y, drift: Math.random() < 0.3 + far * 0.6 ? far * 46 : 0, phase: Math.random() * 6.28, hue: Math.random() < 0.5 ? 0 : 1 });
    // 香蕉放在兩個燈籠之間的飛行路線上
    if (hooks.length > 2 && Math.random() < 0.62) {
      const gold = Math.random() < 0.16;
      fruits.push({ x: (last.x + x) / 2 + (Math.random() - 0.5) * 24, y: (last.y + y) / 2 + (gold ? 40 : 92) + Math.random() * 46, gold, got: false });
    }
  }

  function resetGame() {
    timeLeft = DURATION;
    falls = 0;
    score = 0;
    bananas = 0;
    hooks = [{ x: 150, y: 120, base: 120, drift: 0, phase: 0, hue: 0 }];
    fruits = [];
    while (hooks.length < 7) addHook();
    p = { x: 60, y: 236, vx: 0, vy: 0, spin: 0 };
    startX = farthest = 150;
    rope = null;
    holding = false;
    started = false;
    dead = 0;
    cam = p.x - VIEW_X;
    puffs = [];
    floats = [];
    grab(hooks[0]);
    onScore(0);
  }

  function setScore() {
    const next = meters() + bananas;
    if (next === score) return;
    score = next;
    onScore(score);
  }

  /** 下一個會抓到的燈籠：優先抓前方的，避免往回盪 */
  function target() {
    let best = null;
    let bestCost = Infinity;
    for (const h of hooks) {
      const dx = h.x - p.x;
      const d = Math.hypot(dx, h.y - p.y);
      if (dx < -10 || d > REACH || h.y > p.y - 20) continue;
      const cost = Math.abs(dx - 85);
      if (cost < bestCost) {
        best = h;
        bestCost = cost;
      }
    }
    return best;
  }

  function grab(h) {
    const len = Math.max(60, Math.hypot(p.x - h.x, p.y - h.y));
    // 繩子能撐的秒數，越遠越短
    const life = Math.max(1.5, 4 - meters() / 500);
    rope = { h, len, want: clamp(len, 80, 142), t: 0, life };
    if (!started) return;
    // 抓住時補一點往前的速度，盪起來才順
    const speed = Math.hypot(p.vx, p.vy);
    if (speed < 330) p.vx += 60;
    sfx.blip();
  }

  function press() {
    if (!loop.isRunning() || loop.isPaused() || dead) return;
    holding = true;
    if (!rope) {
      const h = target();
      if (h) grab(h);
    }
  }

  function letGo() {
    if (!loop.isRunning() || loop.isPaused() || !holding) return;
    holding = false;
    if (!rope) return;
    started = true;
    rope = null;
    // 順勢往上跳出去；往後盪時放開不加速
    if (p.vx > 0) {
      p.vx = p.vx * 1.06 + 34;
      p.vy = p.vy * 1.04 - 78;
    }
    p.spin = 0;
    sfx.jump();
  }

  function step(h) {
    p.vy += G * h;
    p.x += p.vx * h;
    p.y += p.vy * h;
    if (rope) {
      rope.len += (rope.want - rope.len) * Math.min(1, h * 3.2);
      const dx = p.x - rope.h.x;
      const dy = p.y - rope.h.y;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d > rope.len) {
        const nx = dx / d;
        const ny = dy / d;
        p.x = rope.h.x + nx * rope.len;
        p.y = rope.h.y + ny * rope.len;
        const vn = p.vx * nx + p.vy * ny;
        if (vn > 0) {
          p.vx -= vn * nx;
          p.vy -= vn * ny;
        }
        // 猴子自己會晃腳出力，維持擺盪幅度
        const tx = ny;
        const ty = -nx;
        const vt = p.vx * tx + p.vy * ty;
        const pump = started ? 420 : 300;
        if (Math.abs(vt) < pump && dy > 0) {
          const s = Math.sign(vt) || 1;
          p.vx += tx * s * 260 * h;
          p.vy += ty * s * 260 * h;
        }
      }
    }
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > MAX_SPEED) {
      p.vx *= MAX_SPEED / sp;
      p.vy *= MAX_SPEED / sp;
    }
    if (p.y < 24) {
      p.y = 24;
      p.vy = Math.max(0, p.vy);
    }
  }

  /** 掉下去後回到最近的燈籠，已經盪過的距離不會倒退 */
  function respawn() {
    const h = hooks.filter((k) => k.x <= p.x + 30).pop() || hooks[0];
    p = { x: h.x - 70, y: h.y + 100, vx: 0, vy: 0, spin: 0 };
    dead = 0;
    holding = false;
    grab(h);
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    // 第一次放開才開始倒數，讓人先看清楚玩法
    if (started) timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0) {
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `盪了 ${meters()} 公尺 · 香蕉加分 ${bananas} · 掉下去 ${falls} 次`);
      return;
    }
    if (dead) {
      dead += dt;
      p.y += 120 * dt;
      if (dead > 0.8) respawn();
    } else {
      for (const h of hooks) if (h.drift) h.y = clamp(h.base + Math.sin(time * 1.7 + h.phase) * h.drift, 70, 200);
      for (let i = 0; i < 4; i++) step(dt / 4);
      if (rope && started && (rope.t += dt) > rope.life) {
        rope = null;
        holding = false; // 斷了要重新按才能再抓
        floats.push({ str: '繩子斷了！', x: p.x, y: p.y - 40, life: 1, color: '#ffc9c9' });
        sfx.hurt();
      }
      if (holding && !rope && started) {
        const h = target();
        if (h) grab(h);
      }
      p.spin += dt * (rope ? 0 : 5);
      if (started) farthest = Math.max(farthest, p.x);
      for (const f of fruits) {
        if (f.got || Math.hypot(f.x - p.x, f.y - p.y) > 34) continue;
        f.got = true;
        bananas += f.gold ? 20 : 5;
        floats.push({ str: f.gold ? '+20' : '+5', x: f.x, y: f.y - 14, life: 0.9, color: f.gold ? '#ffe066' : '#ffffff' });
        if (f.gold) sfx.powerup();
        else sfx.coin();
      }
      if (p.y > HEIGHT - 34) {
        dead = 0.001;
        falls++;
        for (let i = 0; i < 12; i++) puffs.push({ x: p.x + (Math.random() - 0.5) * 60, y: HEIGHT - 40, vx: (Math.random() - 0.5) * 120, r: 10 + Math.random() * 12, life: 0.8 });
        sfx.hurt();
      }
      setScore();
      const look = p.x - VIEW_X;
      cam += (look - cam) * Math.min(1, dt * 7);
      cam = Math.max(cam, p.x - WIDTH + 90);
    }

    while (hooks[hooks.length - 1].x < cam + WIDTH + 220) addHook();
    hooks = hooks.filter((h) => h.x > cam - 200 || h === rope?.h);
    fruits = fruits.filter((f) => !f.got && f.x > cam - 60);
    for (const f of floats) {
      f.y -= 30 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
    for (const q of puffs) {
      q.x += q.vx * dt;
      q.y -= 26 * dt;
      q.r += 16 * dt;
      q.life -= dt;
    }
    puffs = puffs.filter((q) => q.life > 0);
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function oval(x, y, rx, ry, color, rot = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  // 固定種子的亂數，讓背景房子捲動時不會變形
  const noise = (n) => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };

  function drawTown(speed, base, color, roof, windowColor, seed) {
    const w = 74;
    const off = cam * speed;
    const first = Math.floor(off / w);
    for (let i = first; i < first + 7; i++) {
      const n = noise(i + seed);
      const x = i * w - off;
      const h = 60 + n * 90;
      const y = base - h;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w + 1, HEIGHT - y);
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 4);
      ctx.quadraticCurveTo(x + 12, y - 4, x + w / 2, y - 20);
      ctx.quadraticCurveTo(x + w - 12, y - 4, x + w + 8, y + 4);
      ctx.fill();
      ctx.fillStyle = windowColor;
      for (let k = 0; k < 4; k++) {
        if (noise(i * 7 + k + seed) < 0.35) continue;
        ctx.fillRect(x + 14 + (k % 2) * 28, y + 18 + Math.floor(k / 2) * 30, 16, 16);
      }
    }
  }

  function drawLantern(h, active) {
    const x = h.x - cam;
    if (active) {
      oval(x, h.y, 27, 27, 'rgba(255,238,170,0.28)');
      ctx.strokeStyle = '#fff3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, h.y, 23, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#5a1d1d';
    ctx.fillRect(x - 7, h.y - 17, 14, 5);
    ctx.fillRect(x - 7, h.y + 12, 14, 5);
    oval(x, h.y, 16, 13.5, h.hue ? '#f28c28' : '#e2382f');
    oval(x, h.y, 8, 13.5, h.hue ? '#ffb354' : '#ff6a55');
    ctx.strokeStyle = '#ffd36b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, h.y + 17);
    ctx.lineTo(x, h.y + 25);
    ctx.stroke();
  }

  function drawBanana(f) {
    const x = f.x - cam;
    const y = f.y + Math.sin(time * 3 + f.x) * 3;
    ctx.save();
    ctx.translate(x, y);
    if (f.gold) oval(0, 0, 19, 19, 'rgba(255,240,150,0.35)');
    ctx.rotate(-0.4);
    ctx.strokeStyle = '#8a5a00';
    ctx.lineCap = 'round';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(0, -8, 13, Math.PI * 0.12, Math.PI * 0.82);
    ctx.stroke();
    ctx.strokeStyle = f.gold ? '#fff07a' : '#ffd23f';
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawMonkey() {
    const x = p.x - cam;
    ctx.save();
    ctx.translate(x, p.y);
    let lean = clamp(p.vx / 900, -0.5, 0.5);
    if (rope) lean = Math.atan2(rope.h.x - p.x, p.y - rope.h.y);
    else if (!dead) lean = Math.sin(p.spin) * 0.5;
    ctx.rotate(lean);
    const fur = '#a9764a';
    const dark = '#7d5231';
    const face = '#f6c9a8';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 尾巴
    ctx.strokeStyle = dark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-7, 24);
    ctx.quadraticCurveTo(-28, 30 + Math.sin(time * 8) * 5, -25, 10);
    ctx.stroke();
    // 腳
    ctx.lineWidth = 7;
    const kick = rope ? clamp(p.vx / 40, -9, 9) : Math.sin(time * 14) * 7;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 6, 28);
      ctx.lineTo(s * 9 + kick, 42);
      ctx.stroke();
    }
    // 手
    ctx.strokeStyle = fur;
    ctx.beginPath();
    if (rope) {
      ctx.moveTo(-8, 14);
      ctx.lineTo(-1, -20);
      ctx.moveTo(8, 14);
      ctx.lineTo(1, -15);
    } else {
      ctx.moveTo(-8, 14);
      ctx.lineTo(-22, -2);
      ctx.moveTo(8, 14);
      ctx.lineTo(24, -4);
    }
    ctx.stroke();
    oval(0, 21, 12, 13, fur);
    oval(0, 23, 7.5, 9, '#e8c39e');
    // 頭
    for (const s of [-1, 1]) {
      oval(s * 15, -1, 5.5, 6, dark);
      oval(s * 15, -1, 3, 3.6, face);
    }
    oval(0, -2, 15.5, 14.5, fur);
    oval(-4.5, 0, 6.6, 7.6, face);
    oval(4.5, 0, 6.6, 7.6, face);
    oval(0, 5, 8.6, 6, face);
    ctx.strokeStyle = ctx.fillStyle = '#3a2115';
    ctx.lineWidth = 1.8;
    if (dead) {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 5 - 2.5, -3.5);
        ctx.lineTo(s * 5 + 2.5, 1.5);
        ctx.moveTo(s * 5 + 2.5, -3.5);
        ctx.lineTo(s * 5 - 2.5, 1.5);
        ctx.stroke();
      }
    } else {
      oval(-5, -1, 2.1, 2.6, '#3a2115');
      oval(5, -1, 2.1, 2.6, '#3a2115');
    }
    ctx.beginPath();
    if (rope || dead) ctx.arc(0, 5, 3.2, 0.2, Math.PI - 0.2);
    else ctx.ellipse(0, 7, 2.6, 3.2, 0, 0, Math.PI * 2);
    if (rope || dead) ctx.stroke();
    else ctx.fill();
    ctx.restore();
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, '#1f2a63');
    sky.addColorStop(0.55, '#7a4a8c');
    sky.addColorStop(1, '#f08a5d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    oval(290, 96, 25, 25, '#fff1c9');
    oval(281, 90, 22, 22, 'rgba(255,255,255,0.35)');
    // 遠山
    ctx.fillStyle = '#4d3b78';
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT);
    for (let x = 0; x <= WIDTH; x += 12) {
      const wx = x + cam * 0.06;
      ctx.lineTo(x, 268 + Math.sin(wx * 0.013) * 34 + Math.sin(wx * 0.031) * 12);
    }
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.fill();
    drawTown(0.2, 430, '#43306b', '#33244f', 'rgba(255,205,120,0.5)', 11);
    drawTown(0.45, 494, '#2e2150', '#4a1f35', 'rgba(255,196,96,0.85)', 57);

    // 電線串起燈籠
    ctx.strokeStyle = '#1b1435';
    ctx.lineWidth = 2;
    ctx.beginPath();
    hooks.forEach((h, i) => {
      const x = h.x - cam;
      const y = h.y - 17;
      if (!i) ctx.moveTo(x - 200, y - 20);
      const prev = hooks[i - 1];
      const mx = prev ? (prev.x - cam + x) / 2 : x - 100;
      const my = prev ? (prev.y - 17 + y) / 2 - 2 : y - 12;
      ctx.quadraticCurveTo(mx, my + 10, x, y);
    });
    ctx.stroke();

    const next = !dead && (!rope || !holding) ? (rope ? null : target()) : null;
    for (const h of hooks) drawLantern(h, h === next || h === rope?.h);
    fruits.forEach(drawBanana);
    if (next) {
      ctx.strokeStyle = 'rgba(255,243,184,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.moveTo(p.x - cam, p.y);
      ctx.lineTo(next.x - cam, next.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (rope) {
      const worn = started && rope.life - rope.t < 0.9;
      ctx.strokeStyle = worn && Math.sin(time * 30) > 0 ? '#ff6b5e' : '#f6e2b3';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(rope.h.x - cam, rope.h.y + 15);
      const dx = rope.h.x - p.x;
      const dy = rope.h.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      ctx.lineTo(p.x - cam + (dx / d) * 18, p.y + (dy / d) * 18);
      ctx.stroke();
    }
    drawMonkey();

    // 雲海
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer ? '#fff4ea' : 'rgba(255,224,206,0.75)';
      const sp = layer ? 1 : 0.7;
      const off = (((cam * sp + time * 12) % 56) + 56) % 56;
      ctx.beginPath();
      for (let x = -56 - off; x < WIDTH + 60; x += 28) {
        const yy = HEIGHT - 4 - layer * -6;
        ctx.moveTo(x + 24, yy);
        ctx.arc(x, yy, 24, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    for (const q of puffs) {
      ctx.globalAlpha = clamp(q.life, 0, 1);
      oval(q.x - cam, q.y, q.r, q.r, '#ffffff');
    }
    ctx.globalAlpha = 1;

    // 上方資訊
    ctx.fillStyle = 'rgba(20,14,48,0.72)';
    ctx.fillRect(0, 0, WIDTH, 40);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 27, 17, timeLeft <= 10 ? '#ffb3a7' : '#ffffff');
    text(`${meters()} 公尺`, WIDTH / 2, 27, 18, '#ffffff', 'center', '900');
    text(`香蕉 +${bananas}`, WIDTH - 14, 27, 16, '#ffe066', 'right');

    if (!started) {
      ctx.fillStyle = 'rgba(20,14,48,0.82)';
      ctx.beginPath();
      ctx.roundRect(48, 330, 264, 66, 16);
      ctx.fill();
      text('按住抓燈籠，放開飛出去', 180, 358, 18, '#ffffff', 'center', '900');
      text('第一次放開後開始倒數 60 秒', 180, 382, 14, '#ffe3b0', 'center');
    }

    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = '900 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#2e2150';
      ctx.strokeText(f.str, f.x - cam, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x - cam, f.y);
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });
  let pointer = null;

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    pointer = e.pointerId;
    press();
  };
  const onPointerUp = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    letGo();
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  return {
    start() {
      pointer = null;
      resetGame();
      loop.start();
    },
    pause() {
      loop.pause();
    },
    resume() {
      // 暫停時手指已離開：保持抓著，等玩家再按一次、放開才飛出去
      pointer = null;
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.remove();
    },
    handleInput(action, isDown) {
      if (action !== 'action' && action !== 'up') return;
      if (isDown) press();
      else letGo();
    }
  };
}
