import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 4. 復古打磚塊 (Arkanoid 風格)
 * 多層彩色磚塊關卡（含銀磚與金磚）、接球擋板與掉落道具（E 加長、D 多球分裂、L 雷射射擊）
 */
export function createArkanoidGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 480;
  const PADDLE_Y = HEIGHT - 34;
  const PADDLE_H = 12;
  const BALL_R = 6;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let paddleW = 76;
  let paddleX = (WIDTH - paddleW) / 2;
  let hasLaser = false;
  let laserCooldown = 0;
  let balls = [];
  let bricks = [];
  let capsules = [];
  let lasers = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  const input = { left: false, right: false };

  const ROW_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];

  function buildLevel() {
    bricks = [];
    const cols = 8;
    const rows = 6;
    const padX = 14;
    const gap = 4;
    const w = (WIDTH - padX * 2 - gap * (cols - 1)) / cols;
    const h = 16;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Leave patterns per level
        if (level % 2 === 0 && (r + c) % 2 === 1 && r > 1 && r < 5) continue;
        const isGold = r === 0 && level >= 2 && (c === 1 || c === 6);
        const isSilver = !isGold && r === 1;
        bricks.push({
          x: padX + c * (w + gap),
          y: 48 + r * (h + gap),
          w,
          h,
          hp: isGold ? Infinity : isSilver ? 2 : 1,
          color: isGold ? '#eab308' : isSilver ? '#cbd5e1' : ROW_COLORS[r % ROW_COLORS.length],
          pts: isSilver ? 120 : (rows - r) * 20,
          isGold
        });
      }
    }
  }

  function resetPaddleAndBall() {
    paddleW = 76;
    hasLaser = false;
    paddleX = (WIDTH - paddleW) / 2;
    capsules = [];
    lasers = [];
    balls = [
      {
        x: paddleX + paddleW / 2,
        y: PADDLE_Y - BALL_R - 1,
        vx: 0,
        vy: 0,
        stuck: true
      }
    ];
  }

  function resetGame() {
    score = 0;
    lives = 3;
    level = 1;
    input.left = false;
    input.right = false;
    buildLevel();
    resetPaddleAndBall();
    onScore(0);
  }

  function fireAction() {
    if (!loop.isRunning() || loop.isPaused()) return;
    let launched = false;
    for (const b of balls) {
      if (b.stuck) {
        const speed = 260 + (level - 1) * 20;
        const angle = -Math.PI / 2 + (Math.random() * 0.5 - 0.25);
        b.vx = Math.cos(angle) * speed;
        b.vy = Math.sin(angle) * speed;
        b.stuck = false;
        launched = true;
      }
    }
    if (launched) {
      sfx.blip();
      return;
    }
    if (hasLaser && laserCooldown <= 0) {
      lasers.push({ x: paddleX + 8, y: PADDLE_Y - 6 });
      lasers.push({ x: paddleX + paddleW - 8, y: PADDLE_Y - 6 });
      laserCooldown = 0.28;
      sfx.laser();
    }
  }

  function maybeDropCapsule(b) {
    if (Math.random() > 0.22) return;
    const kinds = ['E', 'D', 'L'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    capsules.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, kind, vy: 115 });
  }

  const onPointerMove = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    if (e.buttons > 0 || e.pointerType === 'touch' || e.pointerType === 'mouse') {
      const { x } = toLocalCoords(e.clientX, e.clientY);
      paddleX = Math.max(0, Math.min(WIDTH - paddleW, x - paddleW / 2));
      for (const b of balls) {
        if (b.stuck) b.x = paddleX + paddleW / 2;
      }
    }
  };

  const onPointerDown = (e) => {
    onPointerMove(e);
    fireAction();
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  function hitBrick(b) {
    if (b.isGold) {
      sfx.hit();
      return;
    }
    b.hp--;
    if (b.hp <= 0) {
      score += b.pts;
      onScore(score);
      sfx.coin();
      maybeDropCapsule(b);
    } else {
      sfx.hit();
    }
  }

  function update(dt) {
    if (laserCooldown > 0) laserCooldown -= dt;

    if (input.left) paddleX -= 320 * dt;
    if (input.right) paddleX += 320 * dt;
    paddleX = Math.max(0, Math.min(WIDTH - paddleW, paddleX));

    // Lasers
    for (let i = lasers.length - 1; i >= 0; i--) {
      const l = lasers[i];
      l.y -= 440 * dt;
      if (l.y < 0) {
        lasers.splice(i, 1);
        continue;
      }
      for (const b of bricks) {
        if (b.hp <= 0) continue;
        if (l.x > b.x && l.x < b.x + b.w && l.y > b.y && l.y < b.y + b.h) {
          hitBrick(b);
          lasers.splice(i, 1);
          break;
        }
      }
    }

    // Capsules
    for (let i = capsules.length - 1; i >= 0; i--) {
      const c = capsules[i];
      c.y += c.vy * dt;
      if (c.y > HEIGHT + 20) {
        capsules.splice(i, 1);
        continue;
      }
      if (
        c.y + 8 >= PADDLE_Y &&
        c.y - 8 <= PADDLE_Y + PADDLE_H &&
        c.x >= paddleX - 10 &&
        c.x <= paddleX + paddleW + 10
      ) {
        score += 100;
        onScore(score);
        sfx.powerup();
        if (c.kind === 'E') {
          paddleW = Math.min(126, paddleW + 26);
          paddleX = Math.min(WIDTH - paddleW, paddleX);
        } else if (c.kind === 'L') {
          hasLaser = true;
        } else if (c.kind === 'D') {
          const base = balls[0];
          if (base && !base.stuck && balls.length < 5) {
            balls.push({ x: base.x, y: base.y, vx: -base.vx || 140, vy: base.vy, stuck: false });
            balls.push({ x: base.x, y: base.y, vx: base.vx * 0.7 || -140, vy: base.vy * 1.05, stuck: false });
          }
        }
        capsules.splice(i, 1);
      }
    }

    // Balls
    for (let i = balls.length - 1; i >= 0; i--) {
      const ball = balls[i];
      if (ball.stuck) {
        ball.x = paddleX + paddleW / 2;
        ball.y = PADDLE_Y - BALL_R - 1;
        continue;
      }

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (ball.x - BALL_R <= 0) {
        ball.x = BALL_R;
        ball.vx = Math.abs(ball.vx);
        sfx.hit();
      } else if (ball.x + BALL_R >= WIDTH) {
        ball.x = WIDTH - BALL_R;
        ball.vx = -Math.abs(ball.vx);
        sfx.hit();
      }
      if (ball.y - BALL_R <= 28) {
        ball.y = 28 + BALL_R;
        ball.vy = Math.abs(ball.vy);
        sfx.hit();
      }

      // Paddle bounce
      if (
        ball.vy > 0 &&
        ball.y + BALL_R >= PADDLE_Y &&
        ball.y - BALL_R <= PADDLE_Y + PADDLE_H &&
        ball.x >= paddleX - BALL_R &&
        ball.x <= paddleX + paddleW + BALL_R
      ) {
        const hit = (ball.x - (paddleX + paddleW / 2)) / (paddleW / 2);
        const speed = Math.hypot(ball.vx, ball.vy);
        const angle = Math.max(-1.05, Math.min(1.05, hit)) * (Math.PI / 3);
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.cos(angle) * speed;
        ball.y = PADDLE_Y - BALL_R - 1;
        sfx.blip();
      }

      // Brick collision
      for (const b of bricks) {
        if (b.hp <= 0) continue;
        if (
          ball.x + BALL_R > b.x &&
          ball.x - BALL_R < b.x + b.w &&
          ball.y + BALL_R > b.y &&
          ball.y - BALL_R < b.y + b.h
        ) {
          const overlapX = Math.min(ball.x + BALL_R - b.x, b.x + b.w - (ball.x - BALL_R));
          const overlapY = Math.min(ball.y + BALL_R - b.y, b.y + b.h - (ball.y - BALL_R));
          if (overlapX < overlapY) ball.vx = -ball.vx;
          else ball.vy = -ball.vy;
          hitBrick(b);
          break;
        }
      }

      if (ball.y > HEIGHT + 16) {
        balls.splice(i, 1);
      }
    }

    if (balls.length === 0) {
      lives--;
      sfx.hurt();
      if (lives <= 0) {
        loop.stop();
        render();
        onGameOver(score, `闖關至第 ${level} 關`);
        return;
      }
      resetPaddleAndBall();
      return;
    }

    // Check clear (ignore indestructible gold bricks)
    const remaining = bricks.filter((b) => !b.isGold && b.hp > 0).length;
    if (remaining === 0) {
      level++;
      score += 500;
      onScore(score);
      sfx.win();
      buildLevel();
      resetPaddleAndBall();
    }
  }

  function render() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, WIDTH, 28);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`STAGE ${level}`, 10, 18);
    ctx.textAlign = 'right';
    ctx.fillText('❤️'.repeat(Math.max(0, lives)), WIDTH - 10, 18);

    // Bricks
    for (const b of bricks) {
      if (b.hp <= 0) continue;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(b.x, b.y, b.w, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(b.x, b.y + b.h - 3, b.w, 3);
    }

    // Capsules
    const capColors = { E: '#38bdf8', D: '#22c55e', L: '#f43f5e' };
    for (const c of capsules) {
      ctx.fillStyle = capColors[c.kind] || '#facc15';
      ctx.fillRect(c.x - 14, c.y - 7, 28, 14);
      ctx.fillStyle = '#090d16';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(c.kind, c.x, c.y + 4);
    }

    // Lasers
    ctx.fillStyle = '#f43f5e';
    for (const l of lasers) {
      ctx.fillRect(l.x - 1.5, l.y - 8, 3, 10);
    }

    // Paddle
    ctx.fillStyle = hasLaser ? '#f43f5e' : '#38bdf8';
    ctx.fillRect(paddleX, PADDLE_Y, paddleW, PADDLE_H);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(paddleX + 4, PADDLE_Y + 2, paddleW - 8, 4);

    // Balls
    ctx.fillStyle = '#f8fafc';
    for (const ball of balls) {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      input.left = false;
      input.right = false;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action === 'left') input.left = pressed;
      else if (action === 'right') input.right = pressed;
      else if ((action === 'action' || action === 'up') && pressed) fireAction();
    }
  };
}
