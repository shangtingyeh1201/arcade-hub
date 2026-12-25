import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 母雞帶小雞 (Chick Home)
 * - 用手指帶著母雞走，碰到小雞牠就會排隊跟上，帶回雞舍得分
 * - 一次帶越多隻分數越高，但隊伍越長越容易被貓咪衝散
 * - 母雞被抓到扣 1 次機會，3 次用完結束；全部回家就進下一關
 */
export function createChickHomeGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const TOP = 42;
  const YARD = 128; // 這條線以上、雞舍旁邊是安全區
  const HEN_SPEED = 185;
  const GAP = 19;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let score = 0;
  let level = 1;
  let lives = 3;
  let saved = 0;
  let bestLine = 0;
  let houseX = 180;
  let hen = { x: 180, y: 112, face: 1, safe: 0, walk: 0 };
  let target = null;
  let keys = { left: false, right: false, up: false, down: false };
  let trail = [];
  let chicks = [];
  let line = []; // 跟在母雞後面的小雞，依序
  let cats = [];
  let floats = [];
  let banner = 0;
  let levelT = 0;
  let time = 0;
  let shake = 0;
  let flowers = [];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const inYard = (x, y) => y < YARD && Math.abs(x - houseX) < 62;

  function setupLevel() {
    houseX = level === 1 ? 180 : rand(80, 280);
    hen.x = houseX;
    hen.y = 112;
    hen.safe = 1.2;
    target = null;
    trail = [];
    line = [];
    const n = Math.min(9, 3 + level);
    chicks = [];
    for (let i = 0; i < n; i++) {
      let x = 0;
      let y = 0;
      for (let k = 0; k < 30; k++) {
        x = rand(28, 332);
        y = rand(180, 470);
        if (chicks.every((c) => Math.hypot(c.x - x, c.y - y) > 44)) break;
      }
      chicks.push({ x, y, state: 'idle', gold: level > 1 && i === 0, tx: x, ty: y, ph: Math.random() * 6 });
    }
    const speed = Math.min(165, 32 + level * 7);
    cats = [];
    const patrol = Math.min(5, 1 + Math.ceil(level * 0.45));
    for (let i = 0; i < patrol; i++) {
      cats.push({ kind: 'cat', x: rand(40, 320), y: 176 + ((i + 0.5) * 290) / patrol, base: 176 + ((i + 0.5) * 290) / patrol, dir: Math.random() < 0.5 ? -1 : 1, speed: speed * rand(0.85, 1.2), t: Math.random() * 6, tint: i % 3 });
    }
    const chasers = level < 3 ? 0 : level < 8 ? 1 : 2;
    for (let i = 0; i < chasers; i++) cats.push({ kind: 'fox', x: i ? 320 : 40, y: 450, dir: 1, speed: Math.min(142, 48 + level * 6), t: 0, wx: 180, wy: 380 });
    flowers = Array.from({ length: 16 }, () => ({ x: rand(10, 350), y: rand(140, 490), c: ['#ffffff', '#ffd54f', '#ff9eb5'][Math.floor(Math.random() * 3)] }));
    banner = 1.3;
    levelT = 0;
  }

  function resetGame() {
    score = 0;
    level = 1;
    lives = 3;
    saved = 0;
    bestLine = 0;
    floats = [];
    shake = 0;
    keys = { left: false, right: false, up: false, down: false };
    setupLevel();
    onScore(0);
  }

  function say(str, x, y, color = '#ffffff', size = 18) {
    floats.push({ str, x: clamp(x, 70, 290), y, color, size, life: 1 });
  }

  function scatter(from) {
    const lost = line.splice(from);
    for (const c of lost) {
      c.state = 'run';
      c.tx = clamp(c.x + rand(-110, 110), 28, 332);
      c.ty = clamp(c.y + rand(-60, 110), 180, 470);
    }
    return lost.length;
  }

  function deliver() {
    const n = line.length;
    let pts = 0;
    line.forEach((c, i) => {
      pts += 10 * (i + 1) + (c.gold ? 50 : 0);
      c.state = 'home';
    });
    line = [];
    saved += n;
    bestLine = Math.max(bestLine, n);
    score += pts;
    say(n > 1 ? `${n} 隻回家 +${pts}` : `+${pts}`, houseX, 142, n >= 4 ? '#ffe066' : '#ffffff', n >= 4 ? 22 : 18);
    if (n >= 4) sfx.powerup();
    else sfx.coin();
    if (chicks.every((c) => c.state === 'home')) {
      const bonus = 50 + Math.max(0, Math.round(60 - levelT * 2));
      score += bonus;
      say(`全部到家 +${bonus}`, 180, 250, '#9af0b4', 24);
      sfx.win();
      level++;
      setupLevel();
    }
    onScore(score);
  }

  function caught() {
    lives--;
    shake = 0.35;
    scatter(0);
    say('被抓到了！', hen.x, hen.y - 20, '#ffb8ad', 20);
    sfx.hurt();
    hen.x = houseX;
    hen.y = 112;
    hen.safe = 1.6;
    trail = [];
    target = null;
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    levelT += dt;
    banner = Math.max(0, banner - dt);
    shake = Math.max(0, shake - dt);
    hen.safe = Math.max(0, hen.safe - dt);

    // 母雞移動
    let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    let step = HEN_SPEED * dt;
    if (dx || dy) target = null;
    else if (target) {
      dx = target.x - hen.x;
      dy = target.y - hen.y;
      step = Math.min(step, Math.hypot(dx, dy));
    }
    const len = Math.hypot(dx, dy);
    if (len > 0.5) {
      hen.x = clamp(hen.x + (dx / len) * step, 18, 342);
      hen.y = clamp(hen.y + (dy / len) * step, 104, 482);
      if (Math.abs(dx) > 2 || !target) hen.face = dx < 0 ? -1 : dx > 0 ? 1 : hen.face;
      hen.walk += dt * 14;
      const last = trail[0];
      if (!last || Math.hypot(last.x - hen.x, last.y - hen.y) > 3) trail.unshift({ x: hen.x, y: hen.y });
      if (trail.length > 90) trail.length = 90;
    }

    // 小雞
    for (const c of chicks) {
      if (c.state === 'idle' && Math.hypot(c.x - hen.x, c.y - hen.y) < 25) {
        c.state = 'line';
        line.push(c);
        sfx.blip();
      } else if (c.state === 'run') {
        const d = Math.hypot(c.tx - c.x, c.ty - c.y);
        const s = 210 * dt;
        if (d <= s) c.state = 'idle';
        else {
          c.x += ((c.tx - c.x) / d) * s;
          c.y += ((c.ty - c.y) / d) * s;
        }
      }
    }
    line.forEach((c, i) => {
      // 沿著母雞走過的路跟上
      let need = GAP * (i + 1);
      let px = hen.x;
      let py = hen.y;
      let gx = px;
      let gy = py;
      for (const p of trail) {
        const d = Math.hypot(p.x - px, p.y - py);
        if (d >= need) {
          gx = px + ((p.x - px) * need) / d;
          gy = py + ((p.y - py) * need) / d;
          need = 0;
          break;
        }
        need -= d;
        px = p.x;
        py = p.y;
        gx = px;
        gy = py;
      }
      const k = Math.min(1, dt * 14);
      c.x += (gx - c.x) * k;
      c.y += (gy - c.y) * k;
    });

    // 貓與狐狸
    for (const c of cats) {
      c.t += dt;
      if (c.kind === 'cat') {
        c.x += c.dir * c.speed * dt;
        c.y = c.base + Math.sin(c.t * 1.3) * 16;
        if (c.x < 22) c.dir = 1;
        else if (c.x > 338) c.dir = -1;
      } else {
        const see = !inYard(hen.x, hen.y) && hen.safe <= 0 && Math.hypot(hen.x - c.x, hen.y - c.y) < 170;
        if (!see && Math.hypot(c.wx - c.x, c.wy - c.y) < 12) {
          c.wx = rand(40, 320);
          c.wy = rand(190, 460);
        }
        const gx = (see ? hen.x : c.wx) - c.x;
        const gy = (see ? hen.y : c.wy) - c.y;
        const d = Math.hypot(gx, gy) || 1;
        const s = c.speed * (see ? 1 : 0.6) * dt;
        c.x += (gx / d) * s;
        c.y = Math.max(YARD + 24, c.y + (gy / d) * s);
        c.dir = gx < 0 ? -1 : 1;
        c.see = see;
      }
      if (hen.safe <= 0 && !inYard(hen.x, hen.y) && Math.hypot(c.x - hen.x, c.y - hen.y) < 21) {
        caught();
        break;
      }
      const hit = line.findIndex((q) => !inYard(q.x, q.y) && Math.hypot(c.x - q.x, c.y - q.y) < 16);
      if (hit >= 0) {
        const n = scatter(hit);
        say(`嚇跑 ${n} 隻！`, c.x, c.y - 20, '#ffd9a0');
        sfx.hit();
      }
    }

    if (line.length && inYard(hen.x, hen.y)) deliver();
    for (const f of floats) {
      f.y -= 22 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (lives <= 0) {
      loop.stop();
      render();
      sfx.explode();
      onGameOver(score, `第 ${level} 關 · 帶回 ${saved} 隻 · 一次最多 ${bestLine} 隻`);
    }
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

  function tri(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.fill();
  }

  function drawHen() {
    if (hen.safe > 0 && Math.sin(time * 26) > 0.4) return;
    ctx.save();
    ctx.translate(hen.x, hen.y);
    ctx.scale(hen.face, 1);
    oval(0, 15, 17, 5, 'rgba(0,0,0,0.2)');
    const s = Math.sin(hen.walk) * 3;
    ctx.fillStyle = '#f08c1e';
    ctx.fillRect(-5 + s, 9, 3, 7);
    ctx.fillRect(4 - s, 9, 3, 7);
    tri([[-12, -2], [-25, -13], [-20, 6]], '#e8dfd0');
    oval(-1, 1, 17, 13, '#ffffff');
    oval(11, -10, 9.5, 9.5, '#ffffff');
    oval(-4, 2, 9, 6.5, '#e8dfd0', 0.2);
    oval(7, -20, 3.6, 4, '#e5383b');
    oval(12, -21, 3.6, 4.4, '#e5383b');
    tri([[19, -12], [27, -8], [19, -6]], '#f5a21b');
    oval(18, -3, 2.6, 4, '#e5383b');
    oval(14, -12, 1.9, 2.2, '#2b1a10');
    ctx.restore();
  }

  function drawChick(c) {
    const hop = c.state === 'idle' ? Math.abs(Math.sin(time * 3 + c.ph)) * 2 : Math.abs(Math.sin(time * 14 + c.ph)) * 4;
    const y = c.y - hop;
    oval(c.x, c.y + 9, 8, 3, 'rgba(0,0,0,0.18)');
    oval(c.x, y, 9.5, 9, c.gold ? '#ffb300' : '#ffe14d');
    oval(c.x - 1, y - 2, 7, 6, c.gold ? '#ffd257' : '#fff08a');
    oval(c.x - 3, y - 2, 1.4, 1.7, '#3a2a10');
    oval(c.x + 3, y - 2, 1.4, 1.7, '#3a2a10');
    tri([[c.x - 2.5, y + 0.8], [c.x + 2.5, y + 0.8], [c.x, y + 4]], '#f28c1a');
    if (c.gold) text('★', c.x, y - 9, 10, '#ffffff', 'center');
  }

  function drawCat(c) {
    const fox = c.kind === 'fox';
    const main = fox ? '#e8702a' : ['#7d8797', '#3f434d', '#e0a458'][c.tint];
    const dark = fox ? '#b34c12' : ['#5f6878', '#2a2d35', '#bd7f36'][c.tint];
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.dir, 1);
    oval(0, 14, 19, 5, 'rgba(0,0,0,0.2)');
    ctx.lineCap = 'round';
    ctx.strokeStyle = main;
    ctx.lineWidth = fox ? 9 : 5;
    ctx.beginPath();
    ctx.moveTo(-15, 3);
    ctx.quadraticCurveTo(-27, 0, -25, -13 + Math.sin(c.t * 6) * 3);
    ctx.stroke();
    if (fox) oval(-25, -14 + Math.sin(c.t * 6) * 3, 4.5, 5, '#fff3e4');
    ctx.strokeStyle = dark;
    ctx.lineWidth = 5;
    const s = Math.sin(c.t * 12) * 4;
    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.lineTo(-9 + s, 14);
    ctx.moveTo(7, 8);
    ctx.lineTo(7 - s, 14);
    ctx.stroke();
    oval(-2, 3, 17, 9.5, main);
    tri([[5, -9], [7, -22], [14, -13]], main);
    tri([[14, -13], [22, -21], [22, -7]], main);
    oval(14, -5, 11, 9.5, main);
    if (fox) oval(18, -1, 7, 4.6, '#fff3e4');
    oval(12, -7, 1.9, 2.5, fox || c.tint !== 1 ? '#1d1712' : '#ffe066');
    oval(19, -7, 1.9, 2.5, fox || c.tint !== 1 ? '#1d1712' : '#ffe066');
    oval(17, -2.5, 1.8, 1.3, '#ff9eb5');
    ctx.restore();
    if (c.see) text('!', c.x, c.y - 26, 20, '#ff3b30', 'center', '900');
  }

  function drawHouse() {
    const x = houseX;
    ctx.fillStyle = '#d9b98a';
    ctx.beginPath();
    ctx.roundRect(x - 62, 58, 124, YARD - 56, 12);
    ctx.fill();
    ctx.fillStyle = '#b5482f';
    ctx.fillRect(x - 32, 62, 64, 40);
    ctx.fillStyle = '#c95a3d';
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 32, 64 + i * 10, 64, 5);
    tri([[x - 42, 66], [x, 40], [x + 42, 66]], '#6e2f1d');
    ctx.fillStyle = '#3b1a10';
    ctx.beginPath();
    ctx.roundRect(x - 12, 76, 24, 26, [12, 12, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#fff6e0';
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) ctx.fillRect(x + s * (32 + i * 11) - 3, YARD - 14, 6, 17);
      ctx.fillRect(s < 0 ? x - 61 : x + 28, YARD - 8, 33, 4);
    }
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#86c95f';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#93d36b';
    for (let i = 0; i < 6; i++) ctx.fillRect(0, 90 + i * 72, WIDTH, 36);
    ctx.save();
    if (shake > 0) ctx.translate(rand(-4, 4), rand(-4, 4));
    for (const f of flowers) {
      for (let i = 0; i < 4; i++) oval(f.x + Math.cos(i * 1.57) * 3, f.y + Math.sin(i * 1.57) * 3, 2.2, 2.2, f.c);
      oval(f.x, f.y, 1.8, 1.8, '#f08c1e');
    }
    drawHouse();
    const things = [
      ...chicks.filter((c) => c.state !== 'home').map((c) => ({ y: c.y, f: () => drawChick(c) })),
      ...cats.map((c) => ({ y: c.y, f: () => drawCat(c) })),
      { y: hen.y + 1, f: drawHen }
    ].sort((a, b) => a.y - b.y);
    if (target && Math.hypot(target.x - hen.x, target.y - hen.y) > 14) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(target.x, target.y, 9 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    things.forEach((t) => t.f());
    ctx.restore();

    ctx.fillStyle = '#2c5a24';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`第 ${level} 關`, 14, 28, 17, '#ffffff');
    const left = chicks.filter((c) => c.state !== 'home').length;
    text(line.length ? `帶著 ${line.length} 隻` : `還有 ${left} 隻`, 180, 28, 16, line.length >= 4 ? '#ffe066' : '#e3f5d8', 'center');
    text('♥'.repeat(Math.max(0, lives)), 346, 29, 20, '#ff8a80', 'right');

    ctx.lineJoin = 'round';
    if (banner > 0 && lives > 0) {
      ctx.globalAlpha = Math.min(1, banner * 2);
      outlined(`第 ${level} 關`, 180, 300, 36, '#ffffff');
      if (level === 1) outlined('帶小雞回家，小心貓咪', 180, 334, 19, '#ffe066');
      else if (level === 3) outlined('狐狸會追母雞！', 180, 334, 19, '#ffb380');
      ctx.globalAlpha = 1;
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      outlined(f.str, f.x, f.y, f.size, f.color);
    }
    ctx.globalAlpha = 1;
  }

  function outlined(str, x, y, size, color) {
    ctx.font = `900 ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2c5a24';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const loop = createGameLoop({ update, render });
  const aim = (e) => {
    const p = toLocalCoords(e.clientX, e.clientY);
    target = { x: clamp(p.x, 18, 342), y: clamp(p.y, 104, 482) };
  };
  let dragging = false;
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    dragging = true;
    aim(e);
  };
  const onPointerMove = (e) => {
    if (dragging && loop.isRunning() && !loop.isPaused()) aim(e);
  };
  const onPointerUp = () => {
    dragging = false;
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
      dragging = false;
      keys = { left: false, right: false, up: false, down: false };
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
      if (action in keys) keys[action] = !!isDown;
    }
  };
}
