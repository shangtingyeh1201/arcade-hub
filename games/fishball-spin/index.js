import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 貓咪甩魚丸 (Fishball Spin)
 * - 貓咪拿繩子甩著大魚丸轉圈，點一下就反方向轉，把飛來的蒼蠅打飛
 * - 蒼蠅 10 分、金龜子 30 分，連擊加分越來越多；打到辣椒會被辣到扣分
 * - 蒼蠅碰到貓咪會扣分並中斷連擊，60 秒內比總分
 */
export function createFishballSpinGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const CX = 180;
  const CY = 274;
  const ORBIT = 88;
  const BALL_R = 20;
  const CAT_R = 30;
  const TOP = 44;
  const WARN = 0.75;

  const { canvas, ctx } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let hits = 0;
  let angle = 0;
  let dir = 1;
  let turn = 1; // 平滑後的轉向，反轉時有一點甩動感
  let foes = [];
  let spawnT = 0;
  let floats = [];
  let bits = [];
  let trail = [];
  let catMood = 'ok';
  let moodT = 0;
  let shake = 0;
  let time = 0;

  const progress = () => 1 - timeLeft / DURATION;
  const ballPos = () => ({ x: CX + Math.cos(angle) * ORBIT, y: CY + Math.sin(angle) * ORBIT });

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    combo = 0;
    maxCombo = 0;
    hits = 0;
    angle = -Math.PI / 2;
    dir = 1;
    turn = 1;
    foes = [];
    spawnT = 0.5;
    floats = [];
    bits = [];
    trail = [];
    catMood = 'ok';
    moodT = 0;
    shake = 0;
    onScore(0);
  }

  /** 從中心往某角度射線，找出碰到畫面邊緣的點 */
  function edgePoint(a, pad) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const tx = c > 0 ? (WIDTH + pad - CX) / c : c < 0 ? (-pad - CX) / c : Infinity;
    const ty = s > 0 ? (HEIGHT + pad - CY) / s : s < 0 ? (TOP - pad - CY) / s : Infinity;
    const t = Math.min(tx, ty);
    return { x: CX + c * t, y: CY + s * t };
  }

  function spawn() {
    const k = progress();
    const r = Math.random();
    const kind = r < 0.12 + k * 0.08 ? 'chili' : r < 0.24 + k * 0.1 ? 'gold' : 'fly';
    const a = Math.random() * Math.PI * 2;
    const from = edgePoint(a, 22);
    let to = { x: CX, y: CY };
    if (kind === 'chili') {
      // 辣椒從旁邊橫越魚丸的軌道，不會打到貓
      const side = (Math.random() < 0.5 ? -1 : 1) * (62 + Math.random() * 22);
      to = { x: CX - Math.sin(a) * side, y: CY + Math.cos(a) * side };
    }
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    const speed = (kind === 'gold' ? 132 : kind === 'chili' ? 112 : 100) * (1 + k * 0.6);
    foes.push({ kind, x: from.x, y: from.y, vx: ((to.x - from.x) / d) * speed, vy: ((to.y - from.y) / d) * speed, wait: WARN, r: kind === 'gold' ? 12 : 13, t: Math.random() * 6, warn: edgePoint(a, -14), a });
  }

  function flip() {
    if (!loop.isRunning() || loop.isPaused()) return;
    dir = -dir;
    sfx.tick();
  }

  function addScore(n) {
    score = Math.max(0, score + n);
    onScore(score);
  }

  function float(str, x, y, color) {
    floats.push({ str, color, x: Math.max(48, Math.min(WIDTH - 48, x)), y: Math.max(76, y), life: 0.9 });
  }

  function mood(m, t) {
    catMood = m;
    moodT = t;
  }

  function burst(x, y, colors, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      const v = 60 + Math.random() * 170;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: colors[i % colors.length], life: 0.5 });
    }
  }

  function strike(f, b) {
    if (f.kind === 'chili') {
      combo = 0;
      addScore(-15);
      float('好辣！-15', f.x, f.y - 18, '#ffc2b8');
      burst(f.x, f.y, ['#e5342b', '#ff8a5c'], 16);
      mood('spicy', 0.9);
      shake = 0.28;
      sfx.explode();
    } else {
      combo++;
      hits++;
      maxCombo = Math.max(maxCombo, combo);
      const near = Math.hypot(f.x - b.x, f.y - b.y) < 15;
      const pts = (f.kind === 'gold' ? 30 : 10) + (near ? 5 : 0) + Math.min(20, (combo - 1) * 2);
      addScore(pts);
      float(near ? `正中 +${pts}` : `+${pts}`, f.x, f.y - 18, f.kind === 'gold' ? '#ffe066' : '#ffffff');
      burst(f.x, f.y, f.kind === 'gold' ? ['#ffe066', '#fff7c2'] : ['#8fd3c1', '#ffffff'], f.kind === 'gold' ? 18 : 10);
      mood('happy', 0.35);
      if (f.kind === 'gold') sfx.powerup();
      else sfx.hit();
    }
    // 被打飛：沿魚丸前進方向彈出去
    const tx = -Math.sin(angle) * dir;
    const ty = Math.cos(angle) * dir;
    f.gone = 0.6;
    f.vx = tx * 330 + Math.cos(angle) * 190;
    f.vy = ty * 330 + Math.sin(angle) * 190;
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    shake = Math.max(0, shake - dt);
    if (moodT > 0 && (moodT -= dt) <= 0) catMood = 'ok';

    spawnT -= dt;
    if (spawnT <= 0 && timeLeft > 1.5) {
      spawn();
      spawnT = (1.05 - progress() * 0.5) * (0.8 + Math.random() * 0.4);
    }

    turn += (dir - turn) * Math.min(1, dt * 18);
    const speed = 4.1 + progress() * 1.5;
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      angle += turn * speed * h;
      const b = ballPos();
      for (const f of foes) {
        if (f.wait > 0) continue;
        f.x += f.vx * h;
        f.y += f.vy * h;
        if (!f.gone && Math.hypot(f.x - b.x, f.y - b.y) < BALL_R + f.r) strike(f, b);
      }
    }
    const b = ballPos();
    trail.push({ x: b.x, y: b.y });
    if (trail.length > 12) trail.shift();

    for (const f of foes) {
      f.t += dt;
      if (f.wait > 0) f.wait -= dt;
      if (f.gone) {
        f.gone -= dt;
        if (f.gone <= 0) f.dead = true;
      } else if (f.kind !== 'chili' && Math.hypot(f.x - CX, f.y - CY) < CAT_R) {
        f.dead = true;
        combo = 0;
        addScore(-10);
        float('被咬了 -10', CX, CY - 48, '#ffc2b8');
        mood('sad', 0.7);
        shake = 0.22;
        sfx.hurt();
      } else if (f.wait <= 0 && f.t > 1 && (f.x < -50 || f.x > WIDTH + 50 || f.y < TOP - 50 || f.y > HEIGHT + 50)) f.dead = true;
    }
    foes = foes.filter((f) => !f.dead);

    for (const q of bits) {
      q.vy += 300 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.life -= dt;
    }
    bits = bits.filter((q) => q.life > 0);
    for (const f of floats) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (timeLeft <= 0) {
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `打飛 ${hits} 隻 · 最高連擊 ${maxCombo}`);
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

  function drawFoe(f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.gone) {
      ctx.globalAlpha = Math.min(1, f.gone * 2.5);
      ctx.rotate(f.t * 14);
    } else ctx.rotate(Math.atan2(f.vy, f.vx));
    if (f.kind === 'chili') {
      ctx.rotate(Math.sin(f.t * 6) * 0.3);
      ctx.strokeStyle = '#8f1612';
      ctx.lineCap = 'round';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.quadraticCurveTo(4, 4, 14, -6);
      ctx.stroke();
      ctx.strokeStyle = '#ee3b2f';
      ctx.lineWidth = 11;
      ctx.stroke();
      oval(-15, 0, 6, 7, '#3f9a45');
      ctx.strokeStyle = '#3f9a45';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-24, -4);
      ctx.stroke();
      oval(-2, -2, 5, 1.8, 'rgba(255,255,255,0.55)', 0.2);
    } else {
      const flap = Math.sin(f.t * 60) * 0.35;
      const gold = f.kind === 'gold';
      for (const s of [-1, 1]) oval(-5, s * 11, 11, 6, gold ? 'rgba(255,250,214,0.9)' : 'rgba(228,244,255,0.88)', s * (0.7 + flap));
      oval(-2, 0, 13, 9.5, gold ? '#c98a00' : '#22343a');
      oval(-3, 0, 11, 8, gold ? '#ffcf33' : '#3f5b63');
      ctx.strokeStyle = gold ? '#c98a00' : '#22343a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();
      oval(10, -4.5, 4.6, 4.6, gold ? '#5b3b00' : '#e4553f');
      oval(10, 4.5, 4.6, 4.6, gold ? '#5b3b00' : '#e4553f');
      oval(11.5, -5.5, 1.5, 1.5, '#ffffff');
      oval(11.5, 3.5, 1.5, 1.5, '#ffffff');
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawCat(b) {
    ctx.save();
    ctx.translate(CX, CY + (catMood === 'happy' ? -3 : 0));
    const fur = catMood === 'spicy' ? '#ff9078' : '#fff6ea';
    const patch = catMood === 'spicy' ? '#e05a44' : '#f0a04b';
    oval(0, 34, 27, 8, 'rgba(60,20,10,0.22)');
    oval(0, 21, 19, 16, fur);
    // 舉著繩子的手
    const a = Math.atan2(b.y - CY, b.x - CX);
    ctx.strokeStyle = '#c9a98a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, 8 + Math.sin(a) * 10);
    ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32);
    ctx.stroke();
    ctx.strokeStyle = fur;
    ctx.lineWidth = 8;
    ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.fillStyle = s < 0 ? patch : fur;
      ctx.beginPath();
      ctx.moveTo(s * 25, -8);
      ctx.lineTo(s * 23, -33);
      ctx.lineTo(s * 5, -21);
      ctx.fill();
      ctx.fillStyle = '#f7a8a8';
      ctx.beginPath();
      ctx.moveTo(s * 21, -14);
      ctx.lineTo(s * 20, -26);
      ctx.lineTo(s * 11, -20);
      ctx.fill();
    }
    oval(0, -3, 27, 23, fur);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -3, 27, 23, 0, 0, Math.PI * 2);
    ctx.clip();
    oval(-19, -14, 17, 15, patch);
    ctx.restore();
    ctx.strokeStyle = '#4a2a1c';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    for (const s of [-1, 1]) {
      if (catMood === 'happy') {
        ctx.beginPath();
        ctx.arc(s * 10, -3, 4.5, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else if (catMood === 'sad' || catMood === 'spicy') {
        ctx.beginPath();
        ctx.moveTo(s * 14, -9);
        ctx.lineTo(s * 7, -5);
        ctx.lineTo(s * 14, -1);
        ctx.stroke();
      } else {
        // 眼睛看著魚丸
        oval(s * 10, -5, 4, 5, '#4a2a1c');
        oval(s * 10 + Math.cos(a) * 1.5, -5 + Math.sin(a) * 2, 1.6, 1.8, '#ffffff');
      }
      oval(s * 17, 4, 4, 2.6, 'rgba(244,120,110,0.45)');
    }
    oval(0, 3, 2.6, 2, '#e0726a');
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (catMood === 'spicy') ctx.ellipse(0, 11, 5, 4.5, 0, 0, Math.PI * 2);
    else {
      ctx.arc(-3, 5.5, 3, 0, Math.PI * 0.9);
      ctx.moveTo(6, 5.5);
      ctx.arc(3, 5.5, 3, 0, Math.PI * 0.9);
    }
    ctx.stroke();
    // 頭巾
    ctx.fillStyle = '#2f6fb3';
    ctx.beginPath();
    ctx.moveTo(-24, -15);
    ctx.quadraticCurveTo(0, -27, 24, -15);
    ctx.lineTo(23, -9);
    ctx.quadraticCurveTo(0, -20, -23, -9);
    ctx.fill();
    ctx.restore();
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#d4553d';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    // 桌巾格紋
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 6; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#f7e3c8' : '#f3d3ae';
        ctx.fillRect(x * 60, TOP + y * 60, 60, 60);
      }
    }
    // 大碗：魚丸的軌道就是碗緣
    oval(CX, CY + 6, 134, 134, 'rgba(120,60,30,0.2)');
    oval(CX, CY, 132, 132, '#2f6fb3');
    oval(CX, CY, 126, 126, '#ffffff');
    oval(CX, CY, 116, 116, '#ffd98f');
    oval(CX, CY, 108, 108, '#ffe4ab');
    ctx.strokeStyle = 'rgba(214,150,60,0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 10]);
    ctx.beginPath();
    ctx.arc(CX, CY, ORBIT, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [dx, dy, r] of [[-66, 44, 0.4], [58, 62, 1.8], [70, -34, 2.6], [-52, -66, 0.9], [6, 98, 0], [-94, -10, 1.2]]) {
      ctx.save();
      ctx.translate(CX + dx, CY + dy);
      ctx.rotate(r);
      ctx.strokeStyle = '#5da84d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const b = ballPos();
    trail.forEach((q, i) => {
      ctx.globalAlpha = (i / trail.length) * 0.4;
      oval(q.x, q.y, BALL_R * (0.5 + (0.5 * i) / trail.length), BALL_R * (0.5 + (0.5 * i) / trail.length), '#ffffff');
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#8a5a34';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(angle) * 30, CY + Math.sin(angle) * 30);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    drawCat(b);
    oval(b.x, b.y + 3, BALL_R, BALL_R, 'rgba(120,60,20,0.28)');
    oval(b.x, b.y, BALL_R, BALL_R, '#d9b98f');
    oval(b.x, b.y - 1, BALL_R - 2, BALL_R - 2, '#fffaf0');
    oval(b.x - 6, b.y - 7, 6, 3.6, '#ffffff', -0.6);
    oval(b.x + 5, b.y + 6, 2, 2, '#e6cfae');
    oval(b.x - 4, b.y + 9, 1.5, 1.5, '#e6cfae');
    // 旋轉方向箭頭
    ctx.strokeStyle = '#d4553d';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(angle + (dir * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(-3, -6);
    ctx.lineTo(5, 0);
    ctx.lineTo(-3, 6);
    ctx.stroke();
    ctx.restore();

    for (const f of foes) {
      if (f.wait <= 0) {
        drawFoe(f);
        continue;
      }
      // 邊緣預告
      if (Math.sin(f.wait * 22) < -0.5) continue;
      ctx.save();
      ctx.translate(f.warn.x, f.warn.y);
      ctx.rotate(f.a + Math.PI);
      ctx.fillStyle = f.kind === 'chili' ? '#e5342b' : f.kind === 'gold' ? '#f2b705' : '#33505a';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-9, -12);
      ctx.lineTo(-9, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
    for (const q of bits) {
      ctx.globalAlpha = Math.min(1, q.life * 3);
      oval(q.x, q.y, 3.5, 3.5, q.c);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    ctx.fillStyle = '#6d2219';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 29, 17, timeLeft <= 10 ? '#ffc2b8' : '#fff3e6');
    text(`打飛 ${hits} 隻`, CX, 29, 16, '#fff3e6', 'center');
    text(`連擊 ${combo}`, WIDTH - 14, 29, 17, combo >= 5 ? '#ffe066' : '#fff3e6', 'right');
    if (timeLeft > DURATION - 5) {
      ctx.fillStyle = 'rgba(109,34,25,0.9)';
      ctx.beginPath();
      ctx.roundRect(56, 450, 248, 34, 17);
      ctx.fill();
      text('點一下反轉，打蒼蠅、避開辣椒', CX, 472, 15, '#ffffff', 'center');
    }

    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#6d2219';
      ctx.strokeText(f.str, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    flip();
  };
  canvas.addEventListener('pointerdown', onPointerDown);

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
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.remove();
    },
    handleInput(action, isDown) {
      if (isDown && (action === 'action' || action === 'left' || action === 'right')) flip();
    }
  };
}
