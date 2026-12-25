import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 擺盪球投杯 (Pendulum Cup)
 * - 大粉圓吊在繩子上左右擺盪，看準時機放開，讓它飛進手搖杯
 * - 進杯 100 分、正中央再加 50 分，連續進杯加成越來越高
 * - 60 秒倒數比總分；杯子越來越窄，之後會颳風、杯子還會移動
 * - 沒進只會中斷連進；時間到時還在空中的球照樣算
 */
export function createPendulumCupGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const PIVOT = { x: 180, y: 66 };
  const SWING_G = 700;
  const FALL_G = 900;
  const BALL_R = 13;
  const RIM_Y = 402;
  const CUP_H = 66;
  const DURATION = 60;

  const { canvas, ctx } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let score = 0;
  let timeLeft = DURATION;
  let thrown = 0;
  let made = 0;
  let streak = 0;
  let bestStreak = 0;
  let state = 'swing'; // swing | fly | in | miss
  let stateT = 0;
  let swingT = 0;
  let rope = 130;
  let amp = 0.95;
  let wind = 0;
  let ball = null;
  let cup = null;
  let trail = [];
  let floats = [];
  let drops = [];
  let time = 0;
  let touchedRim = false;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function newRound(first = false) {
    const w = Math.max(42, 78 - Math.floor(made / 2) * 5);
    const last = cup ? cup.base : 180;
    let base;
    do base = 62 + Math.random() * 236;
    while (Math.abs(base - last) < 50);
    if (first) base = Math.random() < 0.5 ? 110 : 250;
    const range = made >= 9 ? Math.min(46, 18 + (made - 9) * 3) : 0;
    base = clamp(base, 44 + range, WIDTH - 44 - range);
    cup = { base, x: base, w, range, speed: 1 + Math.random() * 0.5, phase: Math.random() * 6.28, fill: 0, color: Math.floor(Math.random() * 4) };
    rope = made < 3 ? 130 : 105 + Math.random() * 50;
    amp = 0.92 + Math.min(0.2, made * 0.012);
    wind = made >= 5 ? Math.round((Math.random() * 2 - 1) * Math.min(5, 2 + (made - 5) * 0.4)) : 0;
    swingT = Math.random() < 0.5 ? 0 : Math.PI / Math.sqrt(SWING_G / rope);
    ball = pendulum();
    trail = [];
    touchedRim = false;
    setState('swing');
  }

  function setState(next) {
    state = next;
    stateT = 0;
  }

  function resetGame() {
    score = 0;
    timeLeft = DURATION;
    thrown = 0;
    made = 0;
    streak = 0;
    bestStreak = 0;
    floats = [];
    drops = [];
    cup = null;
    newRound(true);
    onScore(0);
  }

  /** 目前擺到的位置與速度 */
  function pendulum() {
    const w = Math.sqrt(SWING_G / rope);
    const a = amp * Math.sin(w * swingT);
    const da = amp * w * Math.cos(w * swingT);
    return {
      x: PIVOT.x + Math.sin(a) * rope,
      y: PIVOT.y + Math.cos(a) * rope,
      vx: Math.cos(a) * rope * da,
      vy: -Math.sin(a) * rope * da
    };
  }

  function release() {
    if (!loop.isRunning() || loop.isPaused() || state !== 'swing') return;
    ball = pendulum();
    thrown++;
    setState('fly');
    sfx.jump();
  }

  function stepBall(b, h) {
    b.vx += wind * 26 * h;
    b.vy += FALL_G * h;
    b.x += b.vx * h;
    b.y += b.vy * h;
    if (b.x < BALL_R) {
      b.x = BALL_R;
      b.vx = Math.abs(b.vx) * 0.65;
    } else if (b.x > WIDTH - BALL_R) {
      b.x = WIDTH - BALL_R;
      b.vx = -Math.abs(b.vx) * 0.65;
    }
  }

  function hitRim(b) {
    for (const s of [-1, 1]) {
      const rx = cup.x + (s * cup.w) / 2;
      const dx = b.x - rx;
      const dy = b.y - RIM_Y;
      const d = Math.hypot(dx, dy) || 0.01;
      const min = BALL_R + 2;
      if (d >= min) continue;
      const nx = dx / d;
      const ny = dy / d;
      b.x = rx + nx * min;
      b.y = RIM_Y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= 1.45 * vn * nx;
        b.vy -= 1.45 * vn * ny;
        if (!touchedRim) sfx.hit();
        touchedRim = true;
      }
    }
  }

  function scoreCup() {
    made++;
    streak++;
    bestStreak = Math.max(bestStreak, streak);
    const center = !touchedRim && Math.abs(ball.x - cup.x) < Math.max(7, cup.w * 0.15);
    const pts = 100 + (center ? 50 : 0) + Math.min(100, (streak - 1) * 20);
    score += pts;
    onScore(score);
    floats.push({ str: center ? `正中央 +${pts}` : `+${pts}`, color: center ? '#ffe066' : '#ffffff', x: clamp(cup.x, 80, 280), y: RIM_Y - 34, life: 1.1 });
    if (center) sfx.powerup();
    else sfx.coin();
    for (let i = 0; i < 14; i++) {
      drops.push({ x: ball.x, y: RIM_Y + 4, vx: (Math.random() - 0.5) * 190, vy: -110 - Math.random() * 150, life: 0.6 });
    }
    setState('in');
  }

  function miss() {
    streak = 0;
    floats.push({ str: '沒進…', color: '#ffc9c9', x: clamp(ball.x, 60, 300), y: 440, life: 1 });
    sfx.hurt();
    setState('miss');
  }

  function finish() {
    loop.stop();
    render();
    sfx.win();
    onGameOver(score, `投進 ${made} / ${thrown} 球 · 最高連進 ${bestStreak}`);
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    stateT += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0 && state === 'swing') return finish();
    if (cup.range && (state === 'swing' || state === 'fly')) {
      cup.phase += dt * cup.speed;
      cup.x = cup.base + Math.sin(cup.phase) * cup.range;
    }

    if (state === 'swing') {
      swingT += dt;
      ball = pendulum();
    } else if (state === 'fly') {
      const steps = 4;
      for (let i = 0; i < steps && state === 'fly'; i++) {
        const py = ball.y;
        stepBall(ball, dt / steps);
        hitRim(ball);
        if (py < RIM_Y && ball.y >= RIM_Y && Math.abs(ball.x - cup.x) < cup.w / 2) scoreCup();
        else if (ball.y > HEIGHT + 30) miss();
        else if (ball.y > RIM_Y + 4) {
          // 杯子外側擋住，不會從旁邊穿進去
          const half = cup.w / 2 + BALL_R;
          if (Math.abs(ball.x - cup.x) < half && ball.y < RIM_Y + CUP_H) {
            const s = ball.x < cup.x ? -1 : 1;
            ball.x = cup.x + s * half;
            ball.vx = s * Math.max(40, Math.abs(ball.vx) * 0.5);
          }
        }
      }
      trail.push({ x: ball.x, y: ball.y });
      if (trail.length > 16) trail.shift();
    } else if (state === 'in') {
      cup.fill = Math.min(1, stateT / 0.3);
      ball.x += (cup.x - ball.x) * Math.min(1, dt * 12);
      ball.y = Math.min(RIM_Y + CUP_H - BALL_R - 5, ball.y + 260 * dt);
      if (stateT > 0.5) {
        if (timeLeft <= 0) return finish();
        newRound();
      }
    } else if (state === 'miss' && stateT > 0.3) {
      if (timeLeft <= 0) return finish();
      newRound();
    }

    for (const d of drops) {
      d.vy += 520 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
    }
    drops = drops.filter((d) => d.life > 0);
    for (const f of floats) {
      f.y -= 22 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
  }

  // ==================== 繪圖 ====================
  const TEA = [
    ['#d9a06b', '#f5e3cc'],
    ['#8cbf6a', '#e6f3d6'],
    ['#e88aa2', '#fde3ea'],
    ['#b79be0', '#ece3fb']
  ];

  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function disc(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBall(x, y) {
    disc(x, y, BALL_R, '#24110a');
    disc(x, y - 0.8, BALL_R - 1.6, '#4a2414');
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(x - 4.5, y - 5.5, 3.8, 2.3, -0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  function cupPath(inset = 0) {
    const t = cup.w / 2 - inset;
    const b = cup.w * 0.37 - inset;
    ctx.beginPath();
    ctx.moveTo(cup.x - t, RIM_Y + inset);
    ctx.lineTo(cup.x + t, RIM_Y + inset);
    ctx.lineTo(cup.x + b, RIM_Y + CUP_H - 6);
    ctx.quadraticCurveTo(cup.x + b - 1, RIM_Y + CUP_H - inset, cup.x + b - 6, RIM_Y + CUP_H - inset);
    ctx.lineTo(cup.x - b + 6, RIM_Y + CUP_H - inset);
    ctx.quadraticCurveTo(cup.x - b + 1, RIM_Y + CUP_H - inset, cup.x - b, RIM_Y + CUP_H - 6);
    ctx.closePath();
  }

  function drawCupBack() {
    const [tea, milk] = TEA[cup.color];
    ctx.fillStyle = 'rgba(70,30,20,0.2)';
    ctx.beginPath();
    ctx.ellipse(cup.x, RIM_Y + CUP_H + 1, cup.w * 0.46, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    cupPath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.save();
    cupPath(3);
    ctx.clip();
    const top = RIM_Y + 24 - cup.fill * 8;
    ctx.fillStyle = tea;
    ctx.fillRect(cup.x - 60, top, 120, CUP_H);
    ctx.fillStyle = milk;
    ctx.beginPath();
    ctx.ellipse(cup.x, top, cup.w * 0.5, 4 + Math.sin(time * 9) * cup.fill * 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCupFront() {
    // 杯身半透明，看得到粉圓掉進去
    ctx.strokeStyle = '#7a3b2e';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    cupPath();
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cup.x - cup.w / 2, RIM_Y);
    ctx.lineTo(cup.x - cup.w / 2 + 3, RIM_Y);
    ctx.moveTo(cup.x + cup.w / 2, RIM_Y);
    ctx.lineTo(cup.x + cup.w / 2 - 3, RIM_Y);
    ctx.stroke();
    // 表情
    const y = RIM_Y + 40;
    ctx.fillStyle = ctx.strokeStyle = '#4a2414';
    ctx.lineWidth = 2;
    const happy = state === 'in';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      if (happy) {
        ctx.arc(cup.x + s * 8, y + 1, 3.2, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else {
        ctx.arc(cup.x + s * 8, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.beginPath();
    if (state === 'miss') ctx.arc(cup.x, y + 9, 3.2, Math.PI * 1.15, Math.PI * 1.85);
    else ctx.arc(cup.x, y + 4, happy ? 4 : 3, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#ffb385');
    bg.addColorStop(1, '#ffe3c2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // 牆面磁磚
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 1; i < 8; i++) {
      ctx.moveTo(0, 46 + i * 52);
      ctx.lineTo(WIDTH, 46 + i * 52);
      for (let k = 0; k < 5; k++) {
        const x = k * 90 + (i % 2) * 45;
        ctx.moveTo(x, 46 + (i - 1) * 52);
        ctx.lineTo(x, 46 + i * 52);
      }
    }
    ctx.stroke();
    // 吧台
    ctx.fillStyle = '#8a4a36';
    ctx.fillRect(0, RIM_Y + CUP_H, WIDTH, HEIGHT);
    ctx.fillStyle = '#a95f45';
    ctx.fillRect(0, RIM_Y + CUP_H, WIDTH, 6);

    // 上方資訊
    ctx.fillStyle = '#5c2a22';
    ctx.fillRect(0, 0, WIDTH, 44);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 28, 17, timeLeft <= 10 ? '#ffb3a7' : '#fff3e6');
    text(`投進 ${made} 杯`, 180, 28, 16, '#fff3e6', 'center');
    text(`連進 ${streak}`, 346, 28, 17, streak >= 3 ? '#ffe066' : '#fff3e6', 'right');

    // 風向
    if (wind) {
      const dir = Math.sign(wind);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.roundRect(10, 54, 90, 28, 14);
      ctx.fill();
      text(`風 ${dir > 0 ? '→' : '←'} ${Math.abs(wind)}`, 55, 74, 15, '#245a86', 'center');
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const p = (((time * dir * (50 + Math.abs(wind) * 26) + i * 67) % 420) + 420) % 420;
        const y = 116 + ((i * 97) % 270);
        ctx.beginPath();
        ctx.moveTo(p - 30, y);
        ctx.lineTo(p - 30 + 16 + Math.abs(wind) * 5, y);
        ctx.stroke();
      }
    }

    drawCupBack();
    if (state === 'swing') {
      // 杯口正中央的金線
      ctx.fillStyle = '#f2b705';
      ctx.fillRect(cup.x - cup.w * 0.15, RIM_Y - 3, cup.w * 0.3, 5);
    }

    // 前幾杯顯示落點提示，之後靠感覺
    if (state === 'swing' && made < 4) {
      const p = { ...ball };
      for (let i = 1; i <= 26; i++) {
        stepBall(p, 0.03);
        if (p.y > RIM_Y) break;
        if (i % 2) continue;
        ctx.globalAlpha = (1 - made * 0.2) * 0.75;
        disc(p.x, p.y, 3, '#7a3b2e');
      }
      ctx.globalAlpha = 1;
    }

    trail.forEach((p, i) => {
      if (state !== 'fly') return;
      ctx.globalAlpha = (i / trail.length) * 0.35;
      disc(p.x, p.y, BALL_R * (0.4 + (0.5 * i) / trail.length), '#4a2414');
    });
    ctx.globalAlpha = 1;

    // 橫桿與繩子
    ctx.fillStyle = '#7a3b2e';
    ctx.fillRect(110, 52, 140, 8);
    ctx.strokeStyle = '#7a3b2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PIVOT.x, PIVOT.y - 8);
    if (state === 'swing') ctx.lineTo(ball.x, ball.y);
    else {
      const k = Math.sin(time * 6) * 12;
      ctx.quadraticCurveTo(PIVOT.x + k, PIVOT.y + 30, PIVOT.x - k, PIVOT.y + 58);
    }
    ctx.stroke();
    disc(PIVOT.x, PIVOT.y - 6, 7, '#f2b705');
    if (ball.y < HEIGHT + 20) drawBall(ball.x, ball.y);
    drawCupFront();

    for (const d of drops) {
      ctx.globalAlpha = Math.min(1, d.life * 3);
      disc(d.x, d.y, 3.2, TEA[cup.color][0]);
    }
    ctx.globalAlpha = 1;

    if (state === 'swing') {
      text(made === 0 ? '點一下放開球' : cup.range ? '杯子會動，抓準時機' : wind ? '注意風向' : '點一下放開球', 180, 488, 15, '#ffe9da', 'center');
    }

    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = '900 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#5c2a22';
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
    release();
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
      if (isDown && (action === 'action' || action === 'down')) release();
    }
  };
}
