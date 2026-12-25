import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 夜市橡皮筋 (Rubber Band)
 * - 往後拉再放開，把橡皮筋射向攤位架上的瓶罐、氣球和鈴鐺
 * - 一條打中好幾個有加倍，打到招財貓會扣分
 * - 清空一輪會補橡皮筋；橡皮筋用完就結束，比總分
 */
export function createRubberBandGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const TOP = 42;
  const FROM = { x: 180, y: 418 };
  const MAX_PULL = 110;
  const GRAVITY = 430;
  const ROWS = [128, 208, 288]; // 目標中心高度
  const ROW_POINTS = [120, 80, 50];
  const START_BANDS = 10;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let score = 0;
  let wave = 1;
  let bands = START_BANDS;
  let streak = 0;
  let hits = 0;
  let bestMulti = 0;
  let targets = [];
  let shots = [];
  let debris = [];
  let floats = [];
  let pull = null; // { sx, sy, x, y }
  let aim = { a: -Math.PI / 2, p: 0.6, on: false };
  let keys = { left: false, right: false, up: false, down: false };
  let cooldown = 0;
  let banner = 0;
  let time = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function setupWave() {
    targets = [];
    const r = Math.max(12.5, 18 - wave * 0.7);
    ROWS.forEach((y, row) => {
      const n = row === 0 ? 2 : 3;
      const move = wave >= 2 + (2 - row) * 0.5 ? Math.min(70, 14 + wave * 7) : 0;
      const speed = (0.7 + wave * 0.13) * (row % 2 ? -1 : 1);
      const phase = Math.random() * 6;
      for (let i = 0; i < n; i++) {
        const x = (WIDTH / (n + 1)) * (i + 1);
        targets.push({ kind: Math.random() < 0.35 ? 'balloon' : 'can', row, x, base: x, y, r, move, speed, phase, tint: Math.floor(Math.random() * 4) });
      }
    });
    targets[Math.floor(Math.random() * 2)].kind = 'bell';
    if (wave >= 3) {
      // 招財貓混進架上，別打牠
      const pick = targets.filter((t) => t.kind !== 'bell').sort(() => Math.random() - 0.5);
      for (let i = 0; i < Math.min(3, wave - 2); i++) pick[i].kind = 'cat';
    }
    banner = 1.2;
  }

  function resetGame() {
    score = 0;
    wave = 1;
    bands = START_BANDS;
    streak = 0;
    hits = 0;
    bestMulti = 0;
    shots = [];
    debris = [];
    floats = [];
    pull = null;
    aim = { a: -Math.PI / 2, p: 0.6, on: false };
    keys = { left: false, right: false, up: false, down: false };
    cooldown = 0;
    setupWave();
    onScore(0);
  }

  const velocity = (p) => 270 + 560 * p;

  /** 由拉動的位移算出角度與力道 */
  function pullAim() {
    if (!pull) return null;
    const dx = pull.sx - pull.x;
    const dy = pull.sy - pull.y;
    const len = Math.hypot(dx, dy);
    if (len < 16) return null;
    let a = Math.atan2(dy, dx);
    if (a > 0) a = a > Math.PI / 2 ? -Math.PI : 0;
    return { a: clamp(a, -Math.PI + 0.3, -0.3), p: Math.min(1, len / MAX_PULL) };
  }

  function fire({ a, p }) {
    if (bands < 1 || cooldown > 0) return;
    bands--;
    cooldown = 0.18;
    const v = velocity(p);
    shots.push({ x: FROM.x, y: FROM.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, n: 0, hit: false, spin: 0, trail: [] });
    sfx.laser();
  }

  function say(str, x, y, color, size = 18) {
    floats.push({ str, x: clamp(x, 60, 300), y, color, size, life: 0.95 });
  }

  function strike(s, t) {
    t.gone = true;
    s.hit = true;
    s.vx *= 0.5;
    s.vy *= 0.5;
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * 6.28;
      const v = 50 + Math.random() * 130;
      debris.push({ x: t.x, y: t.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.6, c: ['#ffe066', '#ff8fab', '#8be9fd', '#ffffff'][i % 4] });
    }
    if (t.kind === 'cat') {
      score = Math.max(0, score - 100);
      streak = 0;
      s.bad = true;
      say('打到招財貓 -100', t.x, t.y - 20, '#ffb8ad');
      sfx.hurt();
    } else {
      s.n++;
      hits++;
      bestMulti = Math.max(bestMulti, s.n);
      const base = t.kind === 'bell' ? 250 : ROW_POINTS[t.row] + (t.move ? 20 : 0);
      const pts = base * Math.min(3, s.n) + (s.n === 1 ? Math.min(100, streak * 10) : 0);
      if (s.n === 1) streak++;
      score += pts;
      say(s.n > 1 ? `連中 ${s.n} 個 +${pts}` : `+${pts}`, t.x, t.y - 18, s.n > 1 || t.kind === 'bell' ? '#ffe066' : '#ffffff', s.n > 1 ? 21 : 18);
      if (t.kind === 'bell') sfx.powerup();
      else if (t.kind === 'balloon') sfx.explode();
      else sfx.coin();
      if (t.kind !== 'balloon') debris.push({ body: t, x: t.x, y: t.y, vx: s.vx * 0.3, vy: -90, life: 1.4, rot: 0 });
    }
    onScore(score);
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    cooldown = Math.max(0, cooldown - dt);
    banner = Math.max(0, banner - dt);
    if (keys.left || keys.right || keys.up || keys.down) {
      aim.on = true;
      aim.a = clamp(aim.a + ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * 1.1 * dt, -Math.PI + 0.3, -0.3);
      aim.p = clamp(aim.p + ((keys.up ? 1 : 0) - (keys.down ? 1 : 0)) * 0.7 * dt, 0.1, 1);
    }
    for (const t of targets) t.x = t.base + Math.sin(time * t.speed + t.phase) * t.move;

    for (const s of shots) {
      // 分小段前進，速度快也不會穿過目標
      for (let k = 0; k < 4; k++) {
        const h = dt / 4;
        s.vy += GRAVITY * h;
        s.x += s.vx * h;
        s.y += s.vy * h;
        if (s.x < 10 || s.x > 350) {
          s.x = clamp(s.x, 10, 350);
          s.vx *= -0.75;
        }
        for (const t of targets) if (!t.gone && Math.hypot(t.x - s.x, t.y - s.y) < t.r + 8) strike(s, t);
        targets = targets.filter((t) => !t.gone);
      }
      s.spin += dt * 14;
      s.trail.unshift({ x: s.x, y: s.y });
      if (s.trail.length > 8) s.trail.length = 8;
      if (s.y > 470 && s.vy > 0) {
        s.done = true;
        if (!s.hit) streak = 0;
      }
    }
    shots = shots.filter((s) => !s.done);

    for (const d of debris) {
      d.vy += 520 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
      if (d.body) d.rot += dt * 7;
    }
    debris = debris.filter((d) => d.life > 0);
    for (const f of floats) {
      f.y -= 20 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (targets.every((t) => t.kind === 'cat')) {
      const more = Math.max(1, 7 - wave);
      const bonus = wave * 50;
      bands += more;
      score += bonus;
      onScore(score);
      say(`清空！+${bonus}　橡皮筋 +${more}`, 180, 250, '#9af0b4', 21);
      sfx.win();
      wave++;
      setupWave();
    } else if (bands < 1 && !shots.length) {
      loop.stop();
      render();
      sfx.explode();
      onGameOver(score, `第 ${wave} 輪 · 打中 ${hits} 個 · 一條最多 ${bestMulti} 個`);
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

  function drawTarget(t, x, y, rot = 0) {
    const r = t.r;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (t.kind === 'balloon') {
      const c = ['#ff5d73', '#4db5ff', '#ffc53d', '#7bd66f'][t.tint];
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, r);
      ctx.quadraticCurveTo(4, r + 5, 0, r + 9);
      ctx.stroke();
      oval(0, 0, r * 0.95, r * 1.08, c);
      oval(-r * 0.35, -r * 0.45, r * 0.22, r * 0.32, 'rgba(255,255,255,0.75)', 0.5);
    } else if (t.kind === 'bell') {
      ctx.fillStyle = '#ffcf33';
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.65);
      ctx.quadraticCurveTo(-r * 0.75, r * 0.3, -r * 0.7, -r * 0.2);
      ctx.quadraticCurveTo(-r * 0.6, -r, 0, -r);
      ctx.quadraticCurveTo(r * 0.6, -r, r * 0.7, -r * 0.2);
      ctx.quadraticCurveTo(r * 0.75, r * 0.3, r, r * 0.65);
      ctx.fill();
      oval(0, r * 0.8, r * 0.26, r * 0.26, '#c98a10');
      oval(-r * 0.3, -r * 0.4, r * 0.13, r * 0.32, '#fff3b8', 0.2);
    } else if (t.kind === 'cat') {
      ctx.fillStyle = '#fffaf0';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.9, -r * 0.1);
        ctx.lineTo(s * r * 0.8, -r * 1.1);
        ctx.lineTo(s * r * 0.1, -r * 0.75);
        ctx.fill();
      }
      oval(0, 0, r, r * 0.95, '#fffaf0');
      for (const s of [-1, 1]) oval(s * r * 0.36, -r * 0.1, r * 0.12, r * 0.17, '#3a2115');
      oval(0, r * 0.14, r * 0.1, r * 0.08, '#e0645a');
      ctx.fillStyle = '#d8342b';
      ctx.fillRect(-r * 0.62, r * 0.5, r * 1.24, r * 0.2);
      oval(0, r * 0.7, r * 0.2, r * 0.2, '#ffcf33');
    } else {
      const c = ['#e5484d', '#2f9e8f', '#f08c2e', '#7a5af0'][t.tint];
      ctx.fillStyle = '#c9d2da';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r, r * 1.44, r * 2, 4);
      ctx.fill();
      ctx.fillStyle = c;
      ctx.fillRect(-r * 0.72, -r * 0.7, r * 1.44, r * 1.4);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-r * 0.5, -r * 0.7, r * 0.24, r * 1.4);
      oval(r * 0.12, 0, r * 0.34, r * 0.34, '#ffffff');
    }
    ctx.restore();
  }

  function drawBand(x, y, rot, s = 1) {
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 3.6 * s;
    ctx.beginPath();
    ctx.ellipse(x, y, 10 * s, 6 * s, rot, 0, Math.PI * 2);
    ctx.stroke();
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#5a2338';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // 攤位背板與棚頂
    ctx.fillStyle = '#7c3049';
    ctx.fillRect(14, 60, 332, 268);
    ctx.fillStyle = '#87384f';
    for (let i = 0; i < 6; i++) ctx.fillRect(14 + i * 60, 60, 30, 268);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? '#fff3e0' : '#e5484d';
      ctx.beginPath();
      ctx.roundRect(i * 40, TOP, 40, 32, [0, 0, 14, 14]);
      ctx.fill();
    }
    for (const y of ROWS) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(14, y + 24, 332, 6);
      ctx.fillStyle = '#d9a066';
      ctx.fillRect(14, y + 18, 332, 8);
    }
    for (const t of targets) drawTarget(t, t.x, t.y);

    // 桌面
    ctx.fillStyle = '#b06a3b';
    ctx.fillRect(0, 336, WIDTH, HEIGHT - 336);
    ctx.fillStyle = '#c47d4a';
    ctx.fillRect(0, 336, WIDTH, 10);

    // 彈弓與瞄準
    const a = pullAim() || (aim.on ? aim : null);
    const back = a ? { x: FROM.x - Math.cos(a.a) * a.p * 52, y: FROM.y - Math.sin(a.a) * a.p * 52 } : { x: FROM.x, y: FROM.y + 6 };
    if (a && bands > 0) {
      const v = velocity(a.p);
      const span = wave <= 1 ? 0.85 : 0.38; // 第一輪預測線比較長
      for (let i = 1; i <= 14; i++) {
        const h = (span * i) / 14;
        const x = FROM.x + Math.cos(a.a) * v * h;
        const y = FROM.y + Math.sin(a.a) * v * h + 0.5 * GRAVITY * h * h;
        if (x < 6 || x > 354 || y < TOP) break;
        ctx.globalAlpha = 1 - i / 18;
        oval(x, y, 3.4, 3.4, '#ffffff');
      }
      ctx.globalAlpha = 1;
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#5b3219';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(180, 486);
    ctx.lineTo(180, 446);
    ctx.lineTo(156, 416);
    ctx.moveTo(180, 446);
    ctx.lineTo(204, 416);
    ctx.stroke();
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(156, 414);
    ctx.lineTo(back.x, back.y);
    ctx.lineTo(204, 414);
    ctx.stroke();
    if (bands > 0) drawBand(back.x, back.y, a ? a.a : 0, 0.9);

    for (const s of shots) {
      s.trail.forEach((p, i) => {
        ctx.globalAlpha = 0.35 * (1 - i / 8);
        oval(p.x, p.y, 5, 5, '#ffcf8a');
      });
      ctx.globalAlpha = 1;
      drawBand(s.x, s.y, s.spin);
    }
    for (const d of debris) {
      ctx.globalAlpha = Math.min(1, d.life * 2.4);
      if (d.body) drawTarget(d.body, d.x, d.y, d.rot);
      else {
        ctx.fillStyle = d.c;
        ctx.fillRect(d.x - 3, d.y - 3, 6, 6);
      }
    }
    ctx.globalAlpha = 1;

    // 剩餘橡皮筋
    text('剩下', 16, 372, 14, '#ffe3c4');
    text(`${bands} 條`, 16, 398, 23, bands <= 3 ? '#ffd0c8' : '#ffffff', 'left', '900');
    if (a) {
      text('力道', 344, 372, 14, '#ffe3c4', 'right');
      text(`${Math.round(a.p * 100)}`, 344, 398, 23, '#ffffff', 'right', '900');
    }

    ctx.fillStyle = '#35121f';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`第 ${wave} 輪`, 14, 28, 17, '#ffffff');
    text(`連中 ${streak}`, 346, 28, 17, streak >= 3 ? '#ffe066' : '#ffffff', 'right');
    if (wave >= 3) text('別打招財貓', 180, 28, 15, '#ffb8ad', 'center');

    if (banner > 0 && bands + shots.length > 0) {
      ctx.globalAlpha = Math.min(1, banner * 2);
      outlined(`第 ${wave} 輪`, 180, 190, 34, '#ffffff');
      if (wave === 1) outlined('往下拉，放開就射出去', 180, 372, 18, '#ffe066');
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
    ctx.strokeStyle = '#35121f';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const loop = createGameLoop({ update, render });
  const active = () => loop.isRunning() && !loop.isPaused();
  const onPointerDown = (e) => {
    if (!active()) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    pull = { sx: p.x, sy: p.y, x: p.x, y: p.y };
    aim.on = false;
  };
  const onPointerMove = (e) => {
    if (!pull || !active()) return;
    const p = toLocalCoords(e.clientX, e.clientY);
    pull.x = p.x;
    pull.y = p.y;
  };
  const onPointerUp = () => {
    if (!pull) return;
    const a = pullAim();
    pull = null;
    if (a && active()) fire(a);
  };
  const onPointerCancel = () => {
    pull = null;
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      pull = null;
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
      window.removeEventListener('pointercancel', onPointerCancel);
      canvas.remove();
    },
    handleInput(action, isDown) {
      if (action in keys) keys[action] = !!isDown;
      else if (action === 'action' && isDown && active()) {
        aim.on = true;
        fire(aim);
      }
    }
  };
}
