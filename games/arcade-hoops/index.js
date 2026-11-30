import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 夜市投籃機 (Arcade Hoops — 靈感來自 9453 投籃機模擬器)
 * 限時 45 秒！滑動或拖曳瞄準投籃，後 30 秒籃框移動，連續進球觸發 ON FIRE 雙倍分！
 */
export function createArcadeHoopsGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 45;
  const GRAVITY = 780;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let timeLeft = DURATION;
  let score = 0;
  let streak = 0;
  let madeShots = 0;
  let hoopX = WIDTH / 2;
  let hoopY = 136;
  let hoopDir = 1;
  let hoopW = 68;
  let ball = null;
  let dragStart = null;
  let dragCurr = null;
  let floatTexts = [];
  let particles = [];

  function spawnBall() {
    ball = {
      x: WIDTH / 2 + (Math.random() * 60 - 30),
      y: HEIGHT - 68,
      r: 18,
      vx: 0,
      vy: 0,
      thrown: false,
      scored: false,
      prevY: HEIGHT - 68
    };
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    streak = 0;
    madeShots = 0;
    hoopX = WIDTH / 2;
    hoopDir = 1;
    dragStart = null;
    dragCurr = null;
    floatTexts = [];
    particles = [];
    spawnBall();
    onScore(0);
  }

  function addFloat(text, x, y, color = '#facc15') {
    floatTexts.push({ text, x, y, color, life: 0.9 });
  }

  function spawnSparks(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 0.45 });
    }
  }

  function shootWithVelocity(vx, vy) {
    if (!ball || ball.thrown) return;
    ball.vx = Math.max(-360, Math.min(360, vx));
    ball.vy = Math.max(-790, Math.min(-420, vy));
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

    if (dy < -22) {
      // Swipe up to shoot
      shootWithVelocity(dx * 2.1, dy * 3.8 - 220);
    } else if (Math.hypot(dx, dy) < 15) {
      // Quick tap aims toward tap point
      const tx = end.x - ball.x;
      shootWithVelocity(tx * 1.45, -660);
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  function update(dt) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `共投進 ${madeShots} 球`);
      return;
    }

    // Move hoop in final 30s
    if (timeLeft < 30) {
      const spd = timeLeft < 15 ? 115 : 70;
      hoopX += hoopDir * spd * dt;
      if (hoopX < 74) { hoopX = 74; hoopDir = 1; }
      if (hoopX > WIDTH - 74) { hoopX = WIDTH - 74; hoopDir = -1; }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 28 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    if (!ball || !ball.thrown) return;

    ball.prevY = ball.y;
    ball.vy += GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Side walls
    if (ball.x - ball.r < 8) { ball.x = 8 + ball.r; ball.vx = Math.abs(ball.vx) * 0.7; }
    if (ball.x + ball.r > WIDTH - 8) { ball.x = WIDTH - 8 - ball.r; ball.vx = -Math.abs(ball.vx) * 0.7; }

    // Rim edges collision
    const rimLeft = hoopX - hoopW / 2;
    const rimRight = hoopX + hoopW / 2;
    for (const rx of [rimLeft, rimRight]) {
      const dx = ball.x - rx;
      const dy = ball.y - hoopY;
      const dist = Math.hypot(dx, dy);
      if (dist < ball.r + 4 && dist > 0.1) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = rx + nx * (ball.r + 5);
        ball.y = hoopY + ny * (ball.r + 5);
        const spd = Math.hypot(ball.vx, ball.vy) * 0.65;
        ball.vx = nx * spd;
        ball.vy = ny * spd;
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
      const isFinalBonus = timeLeft <= 10;
      const isFire = streak >= 3;
      const base = isFinalBonus ? 40 : 20;
      const pts = isFire ? base * 2 : base;
      score += pts;
      onScore(score);
      spawnSparks(hoopX, hoopY, isFire ? '#f97316' : '#facc15');
      addFloat(isFire ? `🔥 ON FIRE! +${pts}` : `SWISH! +${pts}`, hoopX, hoopY - 20, isFire ? '#fb923c' : '#4ade80');
      if (isFire) sfx.powerup();
      else sfx.coin();
    }

    if (ball.y > HEIGHT + 40) {
      if (!ball.scored) streak = 0;
      spawnBall();
    }
  }

  function render() {
    // Arcade court background
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top scoreboard
    ctx.fillStyle = '#090d16';
    ctx.fillRect(14, 12, WIDTH - 28, 42);
    ctx.strokeStyle = timeLeft <= 10 ? '#f43f5e' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 12, WIDTH - 28, 42);

    ctx.fillStyle = timeLeft <= 10 ? '#f43f5e' : '#facc15';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`⏱ ${Math.ceil(timeLeft)}s`, 26, 40);

    ctx.fillStyle = streak >= 3 ? '#fb923c' : '#38bdf8';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(
      timeLeft <= 10 ? '🔥 最後 10 秒 2X!' : streak >= 3 ? `🔥 連進 ${streak} 球 (2X)` : `已進 ${madeShots} 球`,
      WIDTH - 26,
      38
    );

    // Backboard
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.fillRect(hoopX - 52, hoopY - 56, 104, 62);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.strokeRect(hoopX - 52, hoopY - 56, 104, 62);
    ctx.strokeRect(hoopX - 22, hoopY - 30, 44, 28);

    // Net
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 4; i++) {
      const topX = hoopX - hoopW / 2 + (hoopW / 4) * i;
      const botX = hoopX - hoopW / 3 + ((hoopW * 2) / 3 / 4) * i;
      ctx.beginPath();
      ctx.moveTo(topX, hoopY);
      ctx.lineTo(botX, hoopY + 34);
      ctx.stroke();
    }

    // Rim
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hoopX - hoopW / 2, hoopY);
    ctx.lineTo(hoopX + hoopW / 2, hoopY);
    ctx.stroke();

    // Drag aim guide
    if (dragStart && dragCurr && ball && !ball.thrown) {
      const dx = dragCurr.x - dragStart.x;
      const dy = dragCurr.y - dragStart.y;
      if (dy < -10) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ball.x, ball.y);
        ctx.lineTo(ball.x + dx * 0.9, ball.y + dy * 1.1);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Basketball
    if (ball) {
      const grad = ctx.createRadialGradient(ball.x - 5, ball.y - 6, 2, ball.x, ball.y, ball.r);
      grad.addColorStop(0, '#fdba74');
      grad.addColorStop(0.55, '#ea580c');
      grad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ball.x - ball.r, ball.y);
      ctx.lineTo(ball.x + ball.r, ball.y);
      ctx.moveTo(ball.x, ball.y - ball.r);
      ctx.lineTo(ball.x, ball.y + ball.r);
      ctx.stroke();
    }

    // Particles & floating texts
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    for (const ft of floatTexts) {
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    if (ball && !ball.thrown) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('向上滑動投籃（或點擊籃框方向快投 / 按空白鍵）', WIDTH / 2, HEIGHT - 16);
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
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!pressed || !loop.isRunning() || loop.isPaused()) return;
      if (action === 'action' || action === 'up') {
        shootWithVelocity((hoopX - ball.x) * 1.4, -670);
      }
    }
  };
}
