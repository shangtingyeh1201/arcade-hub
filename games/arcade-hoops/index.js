import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 夜市投籃機 (Arcade Hoops — 爽快升級版)
 * 限時 45 秒！滑動拋物線預覽瞄準投籃，空心 SWISH 額外加分、連進 3 球 ON FIRE 雙倍分！
 */
export function createArcadeHoopsGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 45;
  const GRAVITY = 780;
  const MIN_LIFT = -700; // 低於這個力道球到不了籃框高度
  const MAX_LIFT = -830;
  const TAP_LIFT = -735;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let timeLeft = DURATION;
  let score = 0;
  let streak = 0;
  let madeShots = 0;
  let swishCount = 0;
  let hoopX = WIDTH / 2;
  let hoopY = 136;
  let hoopDir = 1;
  let hoopW = 68;
  let netSway = 0;
  let netSwayVel = 0;
  let rimFlash = 0;
  let ball = null;
  let ballTrail = [];
  let dragStart = null;
  let dragCurr = null;
  let floatTexts = [];
  let particles = [];
  let shockwaves = [];
  let shakeTimer = 0;
  let shakeAmp = 0;
  let firePulse = 0;
  let lastCountdownSec = 10;

  function spawnBall() {
    ballTrail = [];
    ball = {
      x: WIDTH / 2 + (Math.random() * 68 - 34),
      y: HEIGHT - 68,
      r: 18,
      vx: 0,
      vy: 0,
      angle: 0,
      spin: 0,
      thrown: false,
      scored: false,
      hitRim: false,
      prevY: HEIGHT - 68,
      scalePop: 1.25
    };
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    streak = 0;
    madeShots = 0;
    swishCount = 0;
    hoopX = WIDTH / 2;
    hoopDir = 1;
    netSway = 0;
    netSwayVel = 0;
    rimFlash = 0;
    dragStart = null;
    dragCurr = null;
    floatTexts = [];
    particles = [];
    shockwaves = [];
    shakeTimer = 0;
    shakeAmp = 0;
    firePulse = 0;
    lastCountdownSec = 10;
    spawnBall();
    onScore(0);
  }

  function triggerShake(amp = 5, dur = 0.16) {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeTimer = Math.max(shakeTimer, dur);
  }

  function addFloat(text, x, y, color = '#facc15', scale = 1) {
    floatTexts.push({ text, x, y, color, life: 0.95, maxLife: 0.95, scale });
  }

  function spawnSparks(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 170;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        size: 2.5 + Math.random() * 3,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  function computeSwipeVelocity(dx, dy) {
    return {
      vx: Math.max(-360, Math.min(360, dx * 1.35)),
      vy: Math.max(MAX_LIFT, Math.min(MIN_LIFT, dy * 1.1 - 640))
    };
  }

  /** 以指定力道投球時，球落回籃框高度所需的時間 */
  function flightTime(vy) {
    const rise = ball.y - hoopY;
    return (-vy + Math.sqrt(Math.max(0, vy * vy - 2 * GRAVITY * rise))) / GRAVITY;
  }

  function shootAt(targetX) {
    shootWithVelocity((targetX - ball.x) / flightTime(TAP_LIFT), TAP_LIFT);
  }

  function shootWithVelocity(vx, vy) {
    if (!ball || ball.thrown) return;
    ball.vx = Math.max(-360, Math.min(360, vx));
    ball.vy = Math.max(MAX_LIFT, Math.min(MIN_LIFT, vy));
    ball.spin = (ball.vx * 0.028) + (ball.vx >= 0 ? 5 : -5);
    ball.thrown = true;
    sfx.jump();
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused() || !ball || ball.thrown) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    dragStart = p;
    dragCurr = p;
  };

  const onPointerMove = (e) => {
    if (!dragStart) return;
    dragCurr = toLocalCoords(e.clientX, e.clientY);
  };

  const onPointerUp = (e) => {
    if (!dragStart) return;
    const end = toLocalCoords(e.clientX, e.clientY);
    const dx = end.x - dragStart.x;
    const dy = end.y - dragStart.y;
    dragStart = null;
    dragCurr = null;

    if (dy < -20) {
      const vel = computeSwipeVelocity(dx, dy);
      shootWithVelocity(vel.vx, vel.vy);
    } else if (Math.hypot(dx, dy) < 16) {
      shootAt(end.x);
    }
  };

  const onPointerCancel = () => {
    dragStart = null;
    dragCurr = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);

  function update(dt) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `共投進 ${madeShots} 球 · 空心 ${swishCount} 球`);
      return;
    }

    // Subtle countdown beep in final 5 seconds
    const secCeil = Math.ceil(timeLeft);
    if (secCeil <= 5 && secCeil < lastCountdownSec) {
      lastCountdownSec = secCeil;
      sfx.blip();
    }

    firePulse += dt * 7;
    if (rimFlash > 0) rimFlash = Math.max(0, rimFlash - dt * 3);
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      if (shakeTimer <= 0) shakeAmp = 0;
    }

    // Spring physics for swishing net
    netSwayVel += (-netSway * 95 - netSwayVel * 7.5) * dt;
    netSway += netSwayVel * dt;

    // Move hoop in final 30s
    if (timeLeft < 30) {
      const spd = timeLeft < 15 ? 118 : 72;
      hoopX += hoopDir * spd * dt;
      if (hoopX < 74) { hoopX = 74; hoopDir = 1; }
      if (hoopX > WIDTH - 74) { hoopX = WIDTH - 74; hoopDir = -1; }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 240 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += 160 * dt;
      sw.life -= dt;
      if (sw.life <= 0) shockwaves.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 32 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    if (!ball) return;
    if (ball.scalePop > 1) {
      ball.scalePop = Math.max(1, ball.scalePop - dt * 2.2);
    }
    if (!ball.thrown) return;

    ball.prevY = ball.y;
    ball.vy += GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.angle += ball.spin * dt;

    // Ball comet trail
    ballTrail.push({ x: ball.x, y: ball.y, r: ball.r * 0.78, life: 0.22, maxLife: 0.22 });
    if (ballTrail.length > 14) ballTrail.shift();
    for (let i = ballTrail.length - 1; i >= 0; i--) {
      ballTrail[i].life -= dt;
      if (ballTrail[i].life <= 0) ballTrail.splice(i, 1);
    }

    // Flame particles while ON FIRE
    if (streak >= 3 && Math.random() < 0.7) {
      particles.push({
        x: ball.x + (Math.random() - 0.5) * 14,
        y: ball.y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 40,
        vy: -30 - Math.random() * 50,
        size: 3 + Math.random() * 3,
        color: Math.random() < 0.5 ? '#f97316' : '#facc15',
        life: 0.25,
        maxLife: 0.25
      });
    }

    // Side walls
    if (ball.x - ball.r < 8) { ball.x = 8 + ball.r; ball.vx = Math.abs(ball.vx) * 0.72; sfx.blip(); }
    if (ball.x + ball.r > WIDTH - 8) { ball.x = WIDTH - 8 - ball.r; ball.vx = -Math.abs(ball.vx) * 0.72; sfx.blip(); }

    // Rim edges collision
    const rimLeft = hoopX - hoopW / 2;
    const rimRight = hoopX + hoopW / 2;
    for (const rx of [rimLeft, rimRight]) {
      const dx = ball.x - rx;
      const dy = ball.y - hoopY;
      const dist = Math.hypot(dx, dy);
      // 上升途中球在籃框前方，落下時才會碰框
      if (ball.vy > 0 && dist < ball.r + 4 && dist > 0.1) {
        ball.hitRim = true;
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = rx + nx * (ball.r + 5);
        ball.y = hoopY + ny * (ball.r + 5);
        const spd = Math.hypot(ball.vx, ball.vy) * 0.66;
        ball.vx = nx * spd;
        ball.vy = ny * spd;
        ball.spin = -ball.spin * 0.8;
        spawnSparks(rx, hoopY, '#fdba74', 5);
        sfx.hit();
      }
    }

    // Score check: passing downward through hoop
    if (
      !ball.scored &&
      ball.vy > 0 &&
      ball.prevY <= hoopY &&
      ball.y >= hoopY &&
      ball.x > rimLeft + 6 &&
      ball.x < rimRight - 6
    ) {
      ball.scored = true;
      madeShots++;
      streak++;
      const isSwish = !ball.hitRim;
      if (isSwish) swishCount++;
      const isFinalBonus = timeLeft <= 10;
      const isFire = streak >= 3;
      let base = isFinalBonus ? 40 : 20;
      if (isSwish) base = Math.round(base * 1.5);
      const pts = isFire ? base * 2 : base;
      score += pts;
      onScore(score);

      // Juicy net swish, shockwave & sparks
      netSwayVel = (ball.vx >= 0 ? 1 : -1) * 95 + (isSwish ? 45 : 20);
      rimFlash = 1;
      shockwaves.push({
        x: hoopX,
        y: hoopY + 6,
        r: 18,
        color: isFire ? '#f97316' : isSwish ? '#34d399' : '#facc15',
        life: 0.36,
        maxLife: 0.36
      });
      spawnSparks(hoopX, hoopY + 4, isFire ? '#f97316' : isSwish ? '#4ade80' : '#facc15', isFire ? 20 : 14);
      triggerShake(isFire ? 6 : isSwish ? 4 : 2.5, 0.14);

      const label = isFire
        ? `🔥 ON FIRE!${isSwish ? ' 空心' : ''} +${pts}`
        : isSwish
          ? `✨ 空心 SWISH! +${pts}`
          : `進球! +${pts}`;
      addFloat(label, hoopX, hoopY - 22, isFire ? '#fb923c' : isSwish ? '#4ade80' : '#facc15', isFire ? 1.18 : 1.06);

      if (isFire || isSwish) sfx.powerup();
      else sfx.coin();
    }

    // Fast re-rack once ball clears hoop area or falls off screen
    if ((ball.scored && ball.y > hoopY + 135) || ball.y > HEIGHT + 36) {
      if (!ball.scored) streak = 0;
      spawnBall();
    }
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * shakeAmp * 2, (Math.random() - 0.5) * shakeAmp * 2);
    }

    // Arcade court background
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, streak >= 3 ? '#2c122e' : '#1e1b4b');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle arcade court spotlight
    const spot = ctx.createRadialGradient(hoopX, hoopY, 10, hoopX, hoopY, 175);
    spot.addColorStop(0, streak >= 3 ? 'rgba(249, 115, 22, 0.22)' : 'rgba(56, 189, 248, 0.14)');
    spot.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // ON FIRE pulsing border glow
    if (streak >= 3) {
      ctx.strokeStyle = `rgba(249, 115, 22, ${0.35 + Math.sin(firePulse) * 0.2})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, WIDTH - 6, HEIGHT - 6);
    }

    // Top scoreboard
    ctx.fillStyle = '#090d16';
    ctx.fillRect(14, 12, WIDTH - 28, 42);
    ctx.strokeStyle = timeLeft <= 10 ? '#f43f5e' : streak >= 3 ? '#f97316' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 12, WIDTH - 28, 42);

    ctx.fillStyle = timeLeft <= 10 ? '#f43f5e' : '#facc15';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`⏱ ${Math.ceil(timeLeft)}s`, 26, 40);

    ctx.fillStyle = streak >= 3 ? '#fb923c' : '#38bdf8';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(
      timeLeft <= 10 ? '🔥 最後 10 秒 2X!' : streak >= 3 ? `🔥 ON FIRE x${streak} (2X)` : `已進 ${madeShots} 球`,
      WIDTH - 26,
      38
    );

    // Backboard
    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.fillRect(hoopX - 52, hoopY - 56, 104, 62);
    ctx.strokeStyle = rimFlash > 0 ? '#facc15' : '#ef4444';
    ctx.lineWidth = 3;
    ctx.strokeRect(hoopX - 52, hoopY - 56, 104, 62);
    ctx.strokeRect(hoopX - 22, hoopY - 30, 44, 28);

    // Shockwaves
    for (const sw of shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Dynamic swishing net
    const swayOffset = Math.max(-14, Math.min(14, netSway));
    const stretch = Math.min(10, Math.abs(swayOffset) * 0.5);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i <= 5; i++) {
      const topX = hoopX - hoopW / 2 + (hoopW / 5) * i;
      const botX = hoopX - hoopW / 3 + ((hoopW * 2) / 3 / 5) * i + swayOffset;
      ctx.beginPath();
      ctx.moveTo(topX, hoopY);
      ctx.quadraticCurveTo((topX + botX) / 2 + swayOffset * 0.4, hoopY + 18, botX, hoopY + 36 + stretch);
      ctx.stroke();
    }
    // Cross net rings
    ctx.beginPath();
    ctx.moveTo(hoopX - hoopW * 0.44 + swayOffset * 0.35, hoopY + 13);
    ctx.lineTo(hoopX + hoopW * 0.44 + swayOffset * 0.35, hoopY + 13);
    ctx.moveTo(hoopX - hoopW * 0.38 + swayOffset * 0.72, hoopY + 25);
    ctx.lineTo(hoopX + hoopW * 0.38 + swayOffset * 0.72, hoopY + 25);
    ctx.stroke();

    // Rim
    ctx.strokeStyle = rimFlash > 0 ? '#fef08a' : streak >= 3 ? '#fb923c' : '#f97316';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hoopX - hoopW / 2, hoopY);
    ctx.lineTo(hoopX + hoopW / 2, hoopY);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Parabolic aim trajectory preview dots
    if (dragStart && dragCurr && ball && !ball.thrown) {
      const dx = dragCurr.x - dragStart.x;
      const dy = dragCurr.y - dragStart.y;
      if (dy < -16) {
        const vel = computeSwipeVelocity(dx, dy);
        for (let step = 1; step <= 14; step++) {
          const t = step * 0.055;
          const px = ball.x + vel.vx * t;
          const py = ball.y + vel.vy * t + 0.5 * GRAVITY * t * t;
          ctx.fillStyle = `rgba(250, 204, 21, ${0.85 - step * 0.05})`;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(2, 5.2 - step * 0.22), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Ball comet trail
    for (const tr of ballTrail) {
      const ratio = Math.max(0, tr.life / tr.maxLife);
      ctx.fillStyle = streak >= 3
        ? `rgba(249, 115, 22, ${ratio * 0.48})`
        : `rgba(251, 146, 60, ${ratio * 0.28})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.r * ratio, 0, Math.PI * 2);
      ctx.fill();
    }

    // Basketball
    if (ball) {
      if (!ball.thrown) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(ball.x, ball.y + ball.r + 6, ball.r * 0.9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.scale(ball.scalePop, ball.scalePop);
      ctx.rotate(ball.angle);

      const grad = ctx.createRadialGradient(-5, -6, 2, 0, 0, ball.r);
      grad.addColorStop(0, streak >= 3 ? '#fef08a' : '#fdba74');
      grad.addColorStop(0.55, streak >= 3 ? '#f97316' : '#ea580c');
      grad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-ball.r, 0);
      ctx.lineTo(ball.r, 0);
      ctx.moveTo(0, -ball.r);
      ctx.lineTo(0, ball.r);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating texts
    for (const ft of floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `bold ${Math.round(15 * ft.scale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    if (ball && !ball.thrown) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('向上滑動看拋物線瞄準（或點擊籃框方向 / 按空白鍵）', WIDTH / 2, HEIGHT - 16);
    }

    ctx.restore();
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      onPointerCancel();
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!pressed || !loop.isRunning() || loop.isPaused() || !ball || ball.thrown) return;
      if (action === 'action' || action === 'up') {
        // 對準籃框目前的位置並帶一點誤差；籃框移動時要自己抓提前量
        shootAt(hoopX + (Math.random() - 0.5) * 30);
      }
    }
  };
}
