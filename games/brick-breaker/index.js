import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 霓虹打磚塊 (Neon Brick Breaker — 進階優化版)
 * - 霓虹光暈磚塊、球體尾跡、粒子火花、連擊浮動文字與微震動回饋
 * - 每關不同陣型與遞增難度（球速加快、滑板縮窄、多血量裝甲磚、爆炸磚、第 3 關起加入移動護盾磚）
 * - 道具系統：多球分裂、滑板加長、貫穿火球、額外生命
 */
export function createBrickBreakerGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const PADDLE_H = 12;
  const PADDLE_Y = HEIGHT - 36;
  const BALL_R = 6.5;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  const ROW_COLORS = [
    '#f43f5e',
    '#fb923c',
    '#facc15',
    '#4ade80',
    '#38bdf8',
    '#a855f7',
    '#ec4899'
  ];

  let paddleW = 84;
  let paddleX = (WIDTH - paddleW) / 2;
  let wideTimer = 0;
  let fireballTimer = 0;

  let balls = [];
  let bricks = [];
  let powerups = [];
  let particles = [];
  let floatTexts = [];
  let shakeTime = 0;
  let stageBannerTimer = 0;

  let score = 0;
  let combo = 0;
  let lives = 3;
  let level = 1;
  const inputState = { left: false, right: false };

  function basePaddleWidth() {
    return Math.max(54, 86 - (level - 1) * 4);
  }

  function baseBallSpeed() {
    return Math.min(470, 265 + (level - 1) * 32);
  }

  function buildStage() {
    bricks = [];
    const cols = 7;
    const rows = Math.min(8, 5 + Math.floor((level - 1) / 2));
    const padX = 12;
    const gap = 6;
    const bw = (WIDTH - padX * 2 - gap * (cols - 1)) / cols;
    const bh = 18;
    const pattern = (level - 1) % 4;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Stage shape variety
        if (pattern === 1 && Math.abs(c - 3) + Math.abs(r - Math.floor(rows / 2)) > 4) continue;
        if (pattern === 2 && c === 3 && r > 0 && r < rows - 1) continue;
        if (pattern === 3 && (r + c) % 2 === 1 && r === rows - 1) continue;

        let hp = 1;
        let kind = 'normal';
        const armorChance = Math.min(0.45, (level - 1) * 0.12);

        if (r === 0 && level >= 2) {
          hp = Math.min(3, 1 + Math.floor(level / 2));
          kind = 'armor';
        } else if (Math.random() < 0.08 && level >= 2) {
          kind = 'bomb';
          hp = 1;
        } else if (Math.random() < armorChance) {
          hp = 2;
          kind = 'armor';
        }

        bricks.push({
          x: padX + c * (bw + gap),
          y: 48 + r * (bh + gap),
          w: bw,
          h: bh,
          hp,
          maxHp: hp,
          kind,
          vx: 0,
          color: kind === 'bomb' ? '#ef4444' : kind === 'armor' ? '#e2e8f0' : ROW_COLORS[r % ROW_COLORS.length],
          points: (rows - r) * 15 + (hp - 1) * 25
        });
      }
    }

    // Level 3+: Add moving neon shield bricks below the formation!
    if (level >= 3) {
      const movers = Math.min(3, level - 2);
      for (let i = 0; i < movers; i++) {
        bricks.push({
          x: 40 + i * 95,
          y: 48 + rows * (bh + gap) + 14 + (i % 2) * 24,
          w: 56,
          h: 14,
          hp: 2,
          maxHp: 2,
          kind: 'mover',
          vx: (i % 2 === 0 ? 1 : -1) * (65 + level * 10),
          color: '#22d3ee',
          points: 80
        });
      }
    }
  }

  function resetBallOnPaddle() {
    paddleW = wideTimer > 0 ? Math.min(120, basePaddleWidth() + 30) : basePaddleWidth();
    paddleX = Math.max(0, Math.min(WIDTH - paddleW, paddleX));
    combo = 0;
    balls = [
      {
        x: paddleX + paddleW / 2,
        y: PADDLE_Y - BALL_R - 2,
        vx: 0,
        vy: 0,
        stuck: true,
        trail: []
      }
    ];
  }

  function launchStuckBalls() {
    let launched = false;
    const speed = baseBallSpeed();
    for (const b of balls) {
      if (b.stuck) {
        const angle = -Math.PI / 2 + (Math.random() * 0.55 - 0.275);
        b.vx = Math.cos(angle) * speed;
        b.vy = Math.sin(angle) * speed;
        b.stuck = false;
        launched = true;
      }
    }
    if (launched) sfx.blip();
  }

  function resetGame() {
    score = 0;
    lives = 3;
    level = 1;
    combo = 0;
    wideTimer = 0;
    fireballTimer = 0;
    powerups = [];
    particles = [];
    floatTexts = [];
    shakeTime = 0;
    stageBannerTimer = 1.4;
    paddleW = basePaddleWidth();
    paddleX = (WIDTH - paddleW) / 2;
    inputState.left = false;
    inputState.right = false;
    buildStage();
    resetBallOnPaddle();
    onScore(0);
  }

  function spawnSparks(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 170;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 0.42 });
    }
  }

  function addFloatText(text, x, y, color = '#facc15') {
    floatTexts.push({ text, x, y, color, life: 0.8 });
  }

  function maybeDropPowerup(b) {
    if (Math.random() > 0.2) return;
    const roll = Math.random();
    const kind = roll < 0.36 ? 'multi' : roll < 0.68 ? 'wide' : roll < 0.92 ? 'fire' : 'life';
    powerups.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vy: 115 + level * 5, kind });
  }

  function destroyBrick(b) {
    b.hp = 0;
    combo++;
    const mult = 1 + Math.min(5, Math.floor((combo - 1) / 2)) * 0.25;
    const pts = Math.round(b.points * mult);
    score += pts;
    onScore(score);
    spawnSparks(b.x + b.w / 2, b.y + b.h / 2, b.color, 10);
    addFloatText(combo >= 3 ? `+${pts} x${combo}` : `+${pts}`, b.x + b.w / 2, b.y, b.color);
    maybeDropPowerup(b);

    if (b.kind === 'bomb') {
      shakeTime = 0.22;
      sfx.explode();
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      for (const other of bricks) {
        if (other.hp > 0 && Math.hypot(other.x + other.w / 2 - cx, other.y + other.h / 2 - cy) < 76) {
          destroyBrick(other);
        }
      }
    } else {
      sfx.coin();
    }
  }

  function movePaddleByClientX(clientX) {
    if (!loop.isRunning() || loop.isPaused()) return;
    const { x } = toLocalCoords(clientX, 0);
    paddleX = Math.max(0, Math.min(WIDTH - paddleW, x - paddleW / 2));
    for (const b of balls) {
      if (b.stuck) b.x = paddleX + paddleW / 2;
    }
  }

  const onPointerDown = (e) => {
    movePaddleByClientX(e.clientX);
    launchStuckBalls();
  };

  const onPointerMove = (e) => {
    if (e.buttons > 0 || e.pointerType === 'touch') {
      movePaddleByClientX(e.clientX);
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  function update(dt) {
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (stageBannerTimer > 0) stageBannerTimer = Math.max(0, stageBannerTimer - dt);

    if (wideTimer > 0) {
      wideTimer -= dt;
      if (wideTimer <= 0) {
        paddleW = basePaddleWidth();
        paddleX = Math.min(WIDTH - paddleW, paddleX);
      }
    }
    if (fireballTimer > 0) fireballTimer = Math.max(0, fireballTimer - dt);

    const pSpeed = 340 + level * 12;
    if (inputState.left) paddleX -= pSpeed * dt;
    if (inputState.right) paddleX += pSpeed * dt;
    paddleX = Math.max(0, Math.min(WIDTH - paddleW, paddleX));

    // Moving shield bricks
    for (const b of bricks) {
      if (b.hp <= 0 || !b.vx) continue;
      b.x += b.vx * dt;
      if (b.x <= 8) {
        b.x = 8;
        b.vx = Math.abs(b.vx);
      } else if (b.x + b.w >= WIDTH - 8) {
        b.x = WIDTH - 8 - b.w;
        b.vx = -Math.abs(b.vx);
      }
    }

    // Particles & floating texts
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 26 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    // Powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const pu = powerups[i];
      pu.y += pu.vy * dt;
      if (pu.y > HEIGHT + 20) {
        powerups.splice(i, 1);
        continue;
      }
      if (
        pu.y + 10 >= PADDLE_Y &&
        pu.y - 10 <= PADDLE_Y + PADDLE_H &&
        pu.x >= paddleX - 10 &&
        pu.x <= paddleX + paddleW + 10
      ) {
        sfx.powerup();
        if (pu.kind === 'wide') {
          wideTimer = 12;
          paddleW = Math.min(126, basePaddleWidth() + 32);
          paddleX = Math.min(WIDTH - paddleW, paddleX);
          addFloatText('加長滑板!', pu.x, PADDLE_Y - 12, '#38bdf8');
        } else if (pu.kind === 'fire') {
          fireballTimer = 8;
          addFloatText('穿透火球!', pu.x, PADDLE_Y - 12, '#fb923c');
        } else if (pu.kind === 'life') {
          lives = Math.min(5, lives + 1);
          addFloatText('+1 生命!', pu.x, PADDLE_Y - 12, '#4ade80');
        } else if (pu.kind === 'multi') {
          const ref = balls.find((b) => !b.stuck) || balls[0];
          if (ref && balls.length < 6) {
            const spd = baseBallSpeed();
            balls.push({ x: ref.x, y: ref.y, vx: spd * 0.55, vy: -spd * 0.83, stuck: false, trail: [] });
            balls.push({ x: ref.x, y: ref.y, vx: -spd * 0.55, vy: -spd * 0.83, stuck: false, trail: [] });
          }
          addFloatText('多球分裂!', pu.x, PADDLE_Y - 12, '#facc15');
        }
        powerups.splice(i, 1);
      }
    }

    // Balls
    for (let i = balls.length - 1; i >= 0; i--) {
      const ball = balls[i];
      if (ball.stuck) {
        ball.x = paddleX + paddleW / 2;
        ball.y = PADDLE_Y - BALL_R - 2;
        continue;
      }

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 7) ball.trail.shift();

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
      if (ball.y - BALL_R <= 32) {
        ball.y = 32 + BALL_R;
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
        const hitRatio = Math.max(-1, Math.min(1, (ball.x - (paddleX + paddleW / 2)) / (paddleW / 2)));
        const speed = Math.min(500, Math.hypot(ball.vx, ball.vy) * 1.015);
        const angle = hitRatio * (Math.PI / 3);
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.cos(angle) * speed;
        ball.y = PADDLE_Y - BALL_R - 1;
        combo = 0;
        spawnSparks(ball.x, PADDLE_Y, '#38bdf8', 5);
        sfx.blip();
      }

      // Brick collisions (proper X vs Y overlap)
      for (const b of bricks) {
        if (b.hp <= 0) continue;
        if (
          ball.x + BALL_R > b.x &&
          ball.x - BALL_R < b.x + b.w &&
          ball.y + BALL_R > b.y &&
          ball.y - BALL_R < b.y + b.h
        ) {
          if (fireballTimer <= 0) {
            const overlapX = Math.min(ball.x + BALL_R - b.x, b.x + b.w - (ball.x - BALL_R));
            const overlapY = Math.min(ball.y + BALL_R - b.y, b.y + b.h - (ball.y - BALL_R));
            // 依球在磚塊的哪一側決定方向，避免移動磚讓球在磚內來回抖動
            if (overlapX < overlapY) ball.vx = Math.abs(ball.vx) * (ball.x < b.x + b.w / 2 ? -1 : 1);
            else ball.vy = Math.abs(ball.vy) * (ball.y < b.y + b.h / 2 ? -1 : 1);
          }

          if (fireballTimer > 0) {
            destroyBrick(b);
          } else {
            b.hp--;
            if (b.hp <= 0) {
              destroyBrick(b);
            } else {
              shakeTime = 0.08;
              spawnSparks(ball.x, ball.y, '#e2e8f0', 6);
              sfx.hit();
            }
          }
          if (fireballTimer <= 0) break;
        }
      }

      if (ball.y - BALL_R > HEIGHT) {
        balls.splice(i, 1);
      }
    }

    if (balls.length === 0) {
      lives--;
      wideTimer = 0;
      fireballTimer = 0;
      shakeTime = 0.2;
      sfx.hurt();
      if (lives <= 0) {
        loop.stop();
        render();
        onGameOver(score, `闖關至第 ${level} 關`);
        return;
      }
      resetBallOnPaddle();
      return;
    }

    // Stage clear -> harder next level!
    if (bricks.every((b) => b.hp <= 0)) {
      level++;
      const clearBonus = 200 * level;
      score += clearBonus;
      onScore(score);
      stageBannerTimer = 1.6;
      powerups = [];
      sfx.win();
      buildStage();
      resetBallOnPaddle();
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    }

    // Cyberpunk dark gradient background + subtle neon grid
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#070b14');
    bg.addColorStop(1, '#111827');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 24; x < WIDTH; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 32);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = 56; y < HEIGHT; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    // Top status bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(0, 0, WIDTH, 32);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.lineTo(WIDTH, 32);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`LV.${level}`, 12, 20);

    ctx.textAlign = 'center';
    if (fireballTimer > 0) {
      ctx.fillStyle = '#fb923c';
      ctx.fillText(`🔥 火球 ${Math.ceil(fireballTimer)}s`, WIDTH / 2, 20);
    } else if (wideTimer > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`↔️ 加長 ${Math.ceil(wideTimer)}s`, WIDTH / 2, 20);
    } else if (combo >= 2) {
      ctx.fillStyle = '#facc15';
      ctx.fillText(`COMBO x${combo}`, WIDTH / 2, 20);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('❤️'.repeat(Math.max(0, lives)), WIDTH - 10, 20);

    // Bricks
    for (const b of bricks) {
      if (b.hp <= 0) continue;
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = b.kind === 'bomb' ? 10 : 6;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 4);
      ctx.fill();

      // Inner neon highlight
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 3);

      // Armor / Bomb marker
      if (b.kind === 'bomb') {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💥', b.x + b.w / 2, b.y + 13);
      } else if (b.maxHp > 1) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(b.hp), b.x + b.w / 2, b.y + 13);
      }
      ctx.restore();
    }

    // Powerups
    const puIcon = { multi: '⚡', wide: '↔️', fire: '🔥', life: '❤️' };
    const puCol = { multi: '#facc15', wide: '#38bdf8', fire: '#fb923c', life: '#4ade80' };
    for (const pu of powerups) {
      ctx.save();
      ctx.fillStyle = puCol[pu.kind];
      ctx.shadowColor = puCol[pu.kind];
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.roundRect(pu.x - 14, pu.y - 9, 28, 18, 9);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(puIcon[pu.kind], pu.x, pu.y + 4);
      ctx.restore();
    }

    // Paddle
    ctx.save();
    const pCol = fireballTimer > 0 ? '#fb923c' : '#38bdf8';
    ctx.shadowColor = pCol;
    ctx.shadowBlur = 14;
    ctx.fillStyle = pCol;
    ctx.beginPath();
    ctx.roundRect(paddleX, PADDLE_Y, paddleW, PADDLE_H, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(paddleX + 8, PADDLE_Y + 2, paddleW - 16, 3);
    ctx.restore();

    // Balls + neon trails
    for (const ball of balls) {
      const bCol = fireballTimer > 0 ? '#fb923c' : '#f8fafc';
      for (let t = 0; t < ball.trail.length; t++) {
        const pt = ball.trail[t];
        const ratio = (t + 1) / ball.trail.length;
        ctx.fillStyle = fireballTimer > 0
          ? `rgba(251, 146, 60, ${ratio * 0.45})`
          : `rgba(56, 189, 248, ${ratio * 0.4})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_R * ratio * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.shadowColor = fireballTimer > 0 ? '#f97316' : '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.fillStyle = bCol;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sparks & floating texts
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    for (const ft of floatTexts) {
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    if (stageBannerTimer > 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(WIDTH / 2 - 90, HEIGHT * 0.46, 180, 44);
      ctx.strokeStyle = '#38bdf8';
      ctx.strokeRect(WIDTH / 2 - 90, HEIGHT * 0.46, 180, 44);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`STAGE ${level}`, WIDTH / 2, HEIGHT * 0.46 + 27);
    } else if (balls.some((b) => b.stuck)) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('點擊畫面或按「⚡ 動作」發球', WIDTH / 2, HEIGHT * 0.64);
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
      inputState.left = false;
      inputState.right = false;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action === 'left') inputState.left = pressed;
      else if (action === 'right') inputState.right = pressed;
      else if ((action === 'action' || action === 'up') && pressed) launchStuckBalls();
    }
  };
}
