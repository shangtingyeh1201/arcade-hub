import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 2. 復古彈珠檯 (Retro Pinball)
 * 雙側擋板物理彈射、高分保險桿連擊、加倍通道與 3 顆生命球機制
 */
export function createRetroPinballGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 520;
  const BALL_R = 8;
  const GRAVITY = 560;
  const LANE_X = WIDTH - 32;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  const bumpers = [
    { x: 135, y: 150, r: 22, pts: 100, flash: 0, color: '#f43f5e' },
    { x: 215, y: 150, r: 22, pts: 100, flash: 0, color: '#38bdf8' },
    { x: 175, y: 215, r: 20, pts: 150, flash: 0, color: '#facc15' }
  ];

  const topLanes = [
    { x: 105, y: 72, lit: false },
    { x: 165, y: 72, lit: false },
    { x: 225, y: 72, lit: false }
  ];

  // Static walls (segments)
  const walls = [
    // Left outer & top arch
    { x1: 16, y1: 100, x2: 16, y2: 430 },
    { x1: 16, y1: 100, x2: 75, y2: 34 },
    { x1: 75, y1: 34, x2: 265, y2: 34 },
    { x1: 265, y1: 34, x2: 344, y2: 100 },
    { x1: 344, y1: 100, x2: 344, y2: 495 },
    // Plunger lane divider
    { x1: 312, y1: 135, x2: 312, y2: 495 },
    // Funnel slopes to flippers
    { x1: 16, y1: 400, x2: 96, y2: 452 },
    { x1: 312, y1: 400, x2: 232, y2: 452 },
    // Slingshots
    { x1: 46, y1: 320, x2: 88, y2: 392 },
    { x1: 282, y1: 320, x2: 240, y2: 392 }
  ];

  let ball = null;
  let ballsLeft = 3;
  let score = 0;
  let combo = 0;
  let multiplier = 1;
  let multTimer = 0;
  let plungerCharge = 0;
  let charging = false;
  let leftPressed = false;
  let rightPressed = false;
  let leftAngle = 0.42;
  let rightAngle = Math.PI - 0.42;

  function spawnBall() {
    ball = { x: 328, y: 455, vx: 0, vy: 0, inLane: true };
    plungerCharge = 0;
    charging = false;
    combo = 0;
  }

  function resetGame() {
    score = 0;
    ballsLeft = 3;
    multiplier = 1;
    multTimer = 0;
    topLanes.forEach((l) => (l.lit = false));
    leftPressed = false;
    rightPressed = false;
    spawnBall();
    onScore(0);
  }

  function addPoints(pts) {
    score += pts * multiplier;
    onScore(score);
  }

  function launchPlunger() {
    if (!ball || !ball.inLane) return;
    const power = Math.max(520, 520 + plungerCharge * 420);
    ball.vy = -power;
    ball.vx = -15;
    plungerCharge = 0;
    charging = false;
    sfx.jump();
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    const { x } = toLocalCoords(e.clientX, e.clientY);
    if (ball?.inLane) {
      charging = true;
      return;
    }
    if (x < WIDTH / 2) leftPressed = true;
    else rightPressed = true;
  };

  const onPointerUp = () => {
    if (charging && ball?.inLane) {
      launchPlunger();
    }
    leftPressed = false;
    rightPressed = false;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  function collideSegment(x1, y1, x2, y2, restitution = 0.72, extraKick = 0) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return false;
    const t = Math.max(0, Math.min(1, ((ball.x - x1) * dx + (ball.y - y1) * dy) / lenSq));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    const distX = ball.x - cx;
    const distY = ball.y - cy;
    const dist = Math.hypot(distX, distY);
    if (dist < BALL_R && dist > 0.0001) {
      const nx = distX / dist;
      const ny = distY / dist;
      ball.x = cx + nx * (BALL_R + 0.5);
      ball.y = cy + ny * (BALL_R + 0.5);
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= (1 + restitution) * vn * nx;
        ball.vy -= (1 + restitution) * vn * ny;
        if (extraKick > 0) {
          ball.vx += nx * extraKick;
          ball.vy += ny * extraKick;
        }
        return true;
      }
    }
    return false;
  }

  function update(dt) {
    if (multTimer > 0) {
      multTimer -= dt;
      if (multTimer <= 0) multiplier = 1;
    }

    if (charging && ball?.inLane) {
      plungerCharge = Math.min(1, plungerCharge + dt * 1.3);
    }

    // Flippers animation
    const targetL = leftPressed ? -0.52 : 0.42;
    const targetR = rightPressed ? Math.PI + 0.52 : Math.PI - 0.42;
    const prevL = leftAngle;
    const prevR = rightAngle;
    leftAngle += (targetL - leftAngle) * Math.min(1, dt * 24);
    rightAngle += (targetR - rightAngle) * Math.min(1, dt * 24);
    const lMovingUp = leftAngle < prevL - 0.01;
    const rMovingUp = rightAngle > prevR + 0.01;

    bumpers.forEach((b) => {
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 4);
    });

    if (!ball) return;

    const steps = 4;
    const subDt = dt / steps;
    for (let s = 0; s < steps; s++) {
      if (ball.inLane && ball.y >= 454 && ball.vy >= 0) {
        ball.y = 454;
        ball.vy = 0;
        ball.vx = 0;
      } else {
        ball.vy += GRAVITY * subDt;
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;
      }

      if (ball.inLane && ball.x < 306 && ball.y < 140) {
        ball.inLane = false;
      }

      // Walls
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        // One-way gate at top of lane
        if (i === 5 && ball.y < 140) continue;
        const isSling = i >= 8;
        if (collideSegment(w.x1, w.y1, w.x2, w.y2, isSling ? 1.15 : 0.68, isSling ? 160 : 0)) {
          if (isSling) {
            addPoints(50);
            sfx.hit();
          }
        }
      }

      // Bumpers
      for (const b of bumpers) {
        const dx = ball.x - b.x;
        const dy = ball.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < BALL_R + b.r && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x = b.x + nx * (BALL_R + b.r + 1);
          ball.y = b.y + ny * (BALL_R + b.r + 1);
          const speed = Math.max(340, Math.hypot(ball.vx, ball.vy));
          ball.vx = nx * speed;
          ball.vy = ny * speed;
          b.flash = 1;
          combo++;
          addPoints(b.pts + Math.min(200, combo * 25));
          sfx.coin();
        }
      }

      // Top multiplier lanes
      for (const lane of topLanes) {
        if (!lane.lit && Math.hypot(ball.x - lane.x, ball.y - lane.y) < 16) {
          lane.lit = true;
          addPoints(150);
          sfx.blip();
          if (topLanes.every((l) => l.lit)) {
            multiplier = 2;
            multTimer = 15;
            addPoints(500);
            sfx.powerup();
            topLanes.forEach((l) => (l.lit = false));
          }
        }
      }

      // Flippers
      const fLen = 54;
      const lx1 = 96;
      const ly1 = 452;
      const lx2 = lx1 + Math.cos(leftAngle) * fLen;
      const ly2 = ly1 + Math.sin(leftAngle) * fLen;
      if (collideSegment(lx1, ly1, lx2, ly2, lMovingUp ? 1.25 : 0.55, lMovingUp ? 360 : 0)) {
        if (lMovingUp) sfx.hit();
      }

      const rx1 = 232;
      const ry1 = 452;
      const rx2 = rx1 + Math.cos(rightAngle) * fLen;
      const ry2 = ry1 + Math.sin(rightAngle) * fLen;
      if (collideSegment(rx1, ry1, rx2, ry2, rMovingUp ? 1.25 : 0.55, rMovingUp ? 360 : 0)) {
        if (rMovingUp) sfx.hit();
      }

      // Cap max speed
      const spd = Math.hypot(ball.vx, ball.vy);
      if (spd > 820) {
        ball.vx = (ball.vx / spd) * 820;
        ball.vy = (ball.vy / spd) * 820;
      }

      // Drain
      if (ball.y > HEIGHT + 20) {
        ballsLeft--;
        sfx.hurt();
        if (ballsLeft <= 0) {
          loop.stop();
          render();
          onGameOver(score, '3 顆彈珠已用盡');
          return;
        }
        spawnBall();
        return;
      }
    }
  }

  function render() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Multiplier banner
    ctx.fillStyle = multiplier > 1 ? '#facc15' : '#64748b';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      multiplier > 1 ? `2X BONUS! ${Math.ceil(multTimer)}s` : '点亮3道=2X',
      24,
      22
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('⚪'.repeat(Math.max(0, ballsLeft)), WIDTH - 14, 22);

    // Top lanes
    for (const lane of topLanes) {
      ctx.fillStyle = lane.lit ? '#facc15' : 'rgba(148,163,184,0.22)';
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // Walls
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      ctx.strokeStyle = i >= 8 ? '#f43f5e' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
    }

    // Bumpers
    for (const b of bumpers) {
      ctx.save();
      ctx.fillStyle = b.flash > 0 ? '#ffffff' : b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Plunger spring
    const springH = 34 - plungerCharge * 20;
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(320, HEIGHT - springH - 8, 16, springH);

    // Flippers
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(96, 452);
    ctx.lineTo(96 + Math.cos(leftAngle) * 54, 452 + Math.sin(leftAngle) * 54);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(232, 452);
    ctx.lineTo(232 + Math.cos(rightAngle) * 54, 452 + Math.sin(rightAngle) * 54);
    ctx.stroke();

    // Ball
    if (ball) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ball.x - 3, ball.y - 4, 3, 3);
    }

    if (ball?.inLane) {
      ctx.fillStyle = 'rgba(248,250,252,0.75)';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('按住空白鍵/動作鍵蓄力發射', 164, 495);
    }
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      leftPressed = false;
      rightPressed = false;
      charging = false;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action === 'left') leftPressed = pressed;
      else if (action === 'right') rightPressed = pressed;
      else if (action === 'action' || action === 'up' || action === 'down') {
        if (ball?.inLane) {
          if (pressed) charging = true;
          else if (charging) launchPlunger();
        }
      }
    }
  };
}
