/**
 * 範例小遊戲 2：霓虹打磚塊 (Neon Brick Breaker)
 * 符合 Arcade Hub 標準遊戲介面規範
 * 支援：鍵盤左右/空白鍵、手機底部左右/發球按鈕、直接在畫布拖曳滑板
 */

export function createBrickBreakerGame(context) {
  const { container, onScore, onGameOver, sound } = context;

  const WIDTH = 360;
  const HEIGHT = 480;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  container.appendChild(canvas);

  const PADDLE_W = 84;
  const PADDLE_H = 12;
  const PADDLE_Y = HEIGHT - 34;
  const PADDLE_SPEED = 320;
  const BALL_R = 7;

  const ROW_COLORS = ['#f43f5e', '#fb923c', '#facc15', '#4ade80', '#38bdf8'];

  let paddleX = (WIDTH - PADDLE_W) / 2;
  let ball = { x: WIDTH / 2, y: PADDLE_Y - BALL_R - 2, vx: 0, vy: 0, stuck: true };
  let bricks = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let running = false;
  let paused = false;
  let rafId = null;
  let lastTime = 0;

  const inputState = { left: false, right: false };

  function buildBricks() {
    bricks = [];
    const rows = 5;
    const cols = 6;
    const padX = 14;
    const gap = 8;
    const brickW = (WIDTH - padX * 2 - gap * (cols - 1)) / cols;
    const brickH = 20;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        bricks.push({
          x: padX + c * (brickW + gap),
          y: 52 + r * (brickH + gap),
          w: brickW,
          h: brickH,
          alive: true,
          color: ROW_COLORS[r % ROW_COLORS.length],
          points: (rows - r) * 10
        });
      }
    }
  }

  function resetBall() {
    ball = {
      x: paddleX + PADDLE_W / 2,
      y: PADDLE_Y - BALL_R - 2,
      vx: 0,
      vy: 0,
      stuck: true
    };
  }

  function launchBall() {
    if (!ball.stuck) return;
    const speed = 250 + (level - 1) * 28;
    const angle = -Math.PI / 2 + (Math.random() * 0.6 - 0.3);
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.stuck = false;
    sound.playClick();
  }

  function resetGame() {
    score = 0;
    lives = 3;
    level = 1;
    paddleX = (WIDTH - PADDLE_W) / 2;
    inputState.left = false;
    inputState.right = false;
    buildBricks();
    resetBall();
    onScore(0);
  }

  // Pointer drag directly on canvas for effortless mobile control
  function movePaddleByClientX(clientX) {
    if (!running || paused) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const localX = (clientX - rect.left) * scaleX;
    paddleX = Math.max(0, Math.min(WIDTH - PADDLE_W, localX - PADDLE_W / 2));
    if (ball.stuck) {
      ball.x = paddleX + PADDLE_W / 2;
    }
  }

  const onPointerDown = (e) => {
    movePaddleByClientX(e.clientX);
    if (ball.stuck && running && !paused) {
      launchBall();
    }
  };

  const onPointerMove = (e) => {
    if (e.buttons > 0 || e.pointerType === 'touch') {
      movePaddleByClientX(e.clientX);
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  function update(dt) {
    // Move paddle from buttons / keyboard
    if (inputState.left) paddleX -= PADDLE_SPEED * dt;
    if (inputState.right) paddleX += PADDLE_SPEED * dt;
    paddleX = Math.max(0, Math.min(WIDTH - PADDLE_W, paddleX));

    if (ball.stuck) {
      ball.x = paddleX + PADDLE_W / 2;
      ball.y = PADDLE_Y - BALL_R - 2;
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Wall bounce
    if (ball.x - BALL_R <= 0) {
      ball.x = BALL_R;
      ball.vx = Math.abs(ball.vx);
      sound.playHit();
    } else if (ball.x + BALL_R >= WIDTH) {
      ball.x = WIDTH - BALL_R;
      ball.vx = -Math.abs(ball.vx);
      sound.playHit();
    }

    if (ball.y - BALL_R <= 0) {
      ball.y = BALL_R;
      ball.vy = Math.abs(ball.vy);
      sound.playHit();
    }

    // Paddle bounce
    if (
      ball.vy > 0 &&
      ball.y + BALL_R >= PADDLE_Y &&
      ball.y - BALL_R <= PADDLE_Y + PADDLE_H &&
      ball.x >= paddleX - BALL_R &&
      ball.x <= paddleX + PADDLE_W + BALL_R
    ) {
      const hitRatio = (ball.x - (paddleX + PADDLE_W / 2)) / (PADDLE_W / 2);
      const speed = Math.hypot(ball.vx, ball.vy);
      const bounceAngle = hitRatio * (Math.PI / 3); // max 60 deg
      ball.vx = Math.sin(bounceAngle) * speed;
      ball.vy = -Math.cos(bounceAngle) * speed;
      ball.y = PADDLE_Y - BALL_R - 1;
      sound.playHit();
    }

    // Brick collisions
    let remaining = 0;
    for (const b of bricks) {
      if (!b.alive) continue;
      remaining++;
      if (
        ball.x + BALL_R > b.x &&
        ball.x - BALL_R < b.x + b.w &&
        ball.y + BALL_R > b.y &&
        ball.y - BALL_R < b.y + b.h
      ) {
        b.alive = false;
        remaining--;
        ball.vy = -ball.vy;
        score += b.points;
        onScore(score);
        sound.playScore();
        break;
      }
    }

    // Next level when all bricks cleared
    if (remaining === 0) {
      level += 1;
      score += 100;
      onScore(score);
      buildBricks();
      resetBall();
      return;
    }

    // Bottom out
    if (ball.y - BALL_R > HEIGHT) {
      lives -= 1;
      if (lives <= 0) {
        running = false;
        cancelLoop();
        draw();
        onGameOver(score, `闖關至第 ${level} 關`);
      } else {
        sound.playHit();
        resetBall();
      }
    }
  }

  function draw() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top status (Level & Lives)
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LV.${level}`, 14, 28);
    ctx.textAlign = 'right';
    ctx.fillText('❤️'.repeat(Math.max(0, lives)), WIDTH - 14, 28);

    // Bricks
    for (const b of bricks) {
      if (!b.alive) continue;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 5);
      ctx.fill();
    }

    // Paddle
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(paddleX, PADDLE_Y, PADDLE_W, PADDLE_H, 6);
    ctx.fill();
    ctx.restore();

    // Ball
    ctx.save();
    ctx.shadowColor = '#f8fafc';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hint when ball is stuck
    if (ball.stuck && running) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
      ctx.font = '600 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('點擊畫面或按「⚡ 發球」開始', WIDTH / 2, HEIGHT * 0.62);
    }
  }

  function loop(timestamp) {
    if (!running || paused) return;
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min(0.033, (timestamp - lastTime) / 1000);
    lastTime = timestamp;

    update(dt);
    if (!running) return;
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function cancelLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  return {
    start() {
      cancelLoop();
      resetGame();
      running = true;
      paused = false;
      lastTime = 0;
      draw();
      rafId = requestAnimationFrame(loop);
    },

    pause() {
      paused = true;
      inputState.left = false;
      inputState.right = false;
      cancelLoop();
    },

    resume() {
      if (!running || !paused) return;
      paused = false;
      lastTime = 0;
      rafId = requestAnimationFrame(loop);
    },

    destroy() {
      running = false;
      paused = false;
      cancelLoop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.remove();
    },

    handleInput(action, pressed) {
      if (!running || paused) return;
      if (action === 'left') inputState.left = pressed;
      else if (action === 'right') inputState.right = pressed;
      else if ((action === 'action' || action === 'up') && pressed) {
        launchBall();
      }
    }
  };
}
