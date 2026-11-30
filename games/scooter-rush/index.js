import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 台北機車瀑布 (Taipei Scooter Rush — 靈感來自 9453 台灣在地熱門遊戲)
 * 3 線道高速通勤閃避！左／右切換車道閃避公車與三角錐，喝珍奶開啟無敵衝刺！
 */
export function createScooterRushGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 480;
  const LANES = [86, 180, 274];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let lane = 1;
  let playerX = LANES[1];
  let speed = 240;
  let distance = 0;
  let score = 0;
  let shield = 0;
  let turboTimer = 0;
  let scrollY = 0;
  let obstacles = [];
  let spawnTimer = 0.7;
  let floatTexts = [];
  const keyHeld = { left: false, right: false };

  function resetGame() {
    lane = 1;
    playerX = LANES[1];
    speed = 240;
    distance = 0;
    score = 0;
    shield = 1;
    turboTimer = 0;
    scrollY = 0;
    obstacles = [];
    floatTexts = [];
    spawnTimer = 0.6;
    keyHeld.left = false;
    keyHeld.right = false;
    onScore(0);
  }

  function shiftLane(delta) {
    if (!loop.isRunning() || loop.isPaused()) return;
    const next = Math.max(0, Math.min(2, lane + delta));
    if (next !== lane) {
      lane = next;
      sfx.blip();
    }
  }

  function spawnObstacle() {
    const pickLane = Math.floor(Math.random() * 3);
    const roll = Math.random();
    if (roll < 0.16) {
      obstacles.push({ lane: pickLane, y: -32, kind: 'boba', emoji: '🧋' });
    } else if (roll < 0.24) {
      obstacles.push({ lane: pickLane, y: -32, kind: 'helmet', emoji: '⛑️' });
    } else {
      const kinds = ['🚌', '🚕', '🚧', '🛵'];
      obstacles.push({
        lane: pickLane,
        y: -40,
        kind: 'hazard',
        emoji: kinds[Math.floor(Math.random() * kinds.length)],
        passed: false
      });
    }
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    const { x } = toLocalCoords(e.clientX, e.clientY);
    if (x < WIDTH / 2) shiftLane(-1);
    else shiftLane(1);
  };

  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    if (turboTimer > 0) turboTimer = Math.max(0, turboTimer - dt);

    const curSpeed = (turboTimer > 0 ? speed * 1.45 : speed);
    speed = Math.min(480, 240 + distance * 0.08);
    scrollY = (scrollY + curSpeed * dt) % 48;
    distance += (curSpeed * dt) / 10;
    score = Math.max(score, Math.floor(distance * 3));
    onScore(score);

    // Smooth lane slide
    playerX += (LANES[lane] - playerX) * Math.min(1, dt * 18);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      spawnTimer = Math.max(0.38, 0.92 - distance * 0.0003);
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      ob.y += curSpeed * dt;

      if (ob.y > HEIGHT + 40) {
        obstacles.splice(i, 1);
        continue;
      }

      const ox = LANES[ob.lane];
      const hit = Math.abs(playerX - ox) < 34 && Math.abs(HEIGHT - 84 - ob.y) < 30;
      if (hit) {
        if (ob.kind === 'boba') {
          turboTimer = 4.5;
          score += 150;
          onScore(score);
          floatTexts.push({ text: '🧋 珍奶無敵衝刺! +150', x: WIDTH / 2, y: HEIGHT - 120, color: '#facc15', life: 0.9 });
          sfx.powerup();
          obstacles.splice(i, 1);
        } else if (ob.kind === 'helmet') {
          shield = Math.min(3, shield + 1);
          score += 80;
          onScore(score);
          floatTexts.push({ text: '⛑️ 安全帽 +1', x: ox, y: ob.y, color: '#4ade80', life: 0.8 });
          sfx.coin();
          obstacles.splice(i, 1);
        } else {
          if (turboTimer > 0) {
            score += 50;
            onScore(score);
            floatTexts.push({ text: '💥 撞飛 +50', x: ox, y: ob.y, color: '#fb923c', life: 0.6 });
            sfx.hit();
            obstacles.splice(i, 1);
          } else {
            shield--;
            obstacles.splice(i, 1);
            sfx.hurt();
            if (shield < 0) {
              loop.stop();
              render();
              onGameOver(score, `台北橋通勤衝刺 ${Math.floor(distance)} 公尺`);
              return;
            }
            floatTexts.push({ text: '安全帽擋住一擊!', x: WIDTH / 2, y: HEIGHT - 120, color: '#f43f5e', life: 0.8 });
          }
        }
      }
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 28 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }
  }

  function render() {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Bridge side rails
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 36, HEIGHT);
    ctx.fillRect(WIDTH - 36, 0, 36, HEIGHT);

    // 3-lane dividers
    ctx.fillStyle = '#facc15';
    for (let y = -48 + scrollY; y < HEIGHT; y += 48) {
      ctx.fillRect(132, y, 4, 26);
      ctx.fillRect(224, y, 4, 26);
    }

    // Obstacles & pickups
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '30px sans-serif';
    for (const ob of obstacles) {
      ctx.fillText(ob.emoji, LANES[ob.lane], ob.y);
    }

    // Player scooter
    if (turboTimer > 0) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(playerX, HEIGHT - 84, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = '34px sans-serif';
    ctx.fillText('🛵', playerX, HEIGHT - 84);

    // Floating texts
    ctx.font = 'bold 13px sans-serif';
    for (const ft of floatTexts) {
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    // Top HUD
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, 0, WIDTH, 32);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.floor(distance)}m`, 12, 16);
    ctx.textAlign = 'right';
    ctx.fillText(turboTimer > 0 ? `🧋 無敵 ${turboTimer.toFixed(1)}s` : `⛑️x${Math.max(0, shield)}`, WIDTH - 12, 16);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('點擊左右半側螢幕或按 ← / → 切換車道！', WIDTH / 2, HEIGHT - 14);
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
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!(action in keyHeld)) return;
      if (!pressed) { keyHeld[action] = false; return; }
      if (keyHeld[action]) return;
      keyHeld[action] = true;
      if (action === 'left') shiftLane(-1);
      else if (action === 'right') shiftLane(1);
    }
  };
}
