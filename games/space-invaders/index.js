import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 6. 太空侵略者 (Galaga / Space Invaders 風格)
 * 編隊外星艦隊左右推進與俯衝射擊、4 座可損毀掩體與波次通關
 */
export function createSpaceInvadersGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 480;
  const PLAYER_Y = HEIGHT - 34;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let playerX = WIDTH / 2;
  let lives = 3;
  let wave = 1;
  let score = 0;
  let aliens = [];
  let alienDir = 1;
  let alienMoveTimer = 0;
  let diveTimer = 2.5;
  let ufo = null;
  let ufoTimer = 10;
  let playerBullets = [];
  let enemyBullets = [];
  let bunkers = [];
  let stars = [];
  let shootCooldown = 0;
  const input = { left: false, right: false };

  function initStars() {
    stars = Array.from({ length: 40 }, () => ({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      s: Math.random() < 0.5 ? 1 : 2
    }));
  }

  function initBunkers() {
    bunkers = [];
    const count = 4;
    const spacing = WIDTH / (count + 1);
    for (let i = 0; i < count; i++) {
      const bx = spacing * (i + 1) - 18;
      const by = HEIGHT - 92;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          if (r === 2 && (c === 2 || c === 3)) continue;
          bunkers.push({ x: bx + c * 6, y: by + r * 6, w: 6, h: 6, hp: 2 });
        }
      }
    }
  }

  function initWave() {
    aliens = [];
    const rows = 5;
    const cols = 9;
    const colors = ['#f43f5e', '#fb923c', '#facc15', '#22c55e', '#38bdf8'];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        aliens.push({
          homeX: 36 + c * 34,
          homeY: 54 + r * 28,
          x: 36 + c * 34,
          y: 54 + r * 28,
          w: 22,
          h: 16,
          row: r,
          pts: r === 0 ? 30 : r <= 2 ? 20 : 10,
          color: colors[r],
          alive: true,
          diving: false,
          diveVx: 0,
          diveVy: 0
        });
      }
    }
    alienDir = 1;
    alienMoveTimer = 0;
    diveTimer = Math.max(1.2, 3.0 - wave * 0.25);
    playerBullets = [];
    enemyBullets = [];
    ufo = null;
  }

  function resetGame() {
    score = 0;
    lives = 3;
    wave = 1;
    playerX = WIDTH / 2;
    input.left = false;
    input.right = false;
    initStars();
    initBunkers();
    initWave();
    onScore(0);
  }

  function firePlayer() {
    if (!loop.isRunning() || loop.isPaused()) return;
    if (shootCooldown > 0 || playerBullets.length >= 2) return;
    playerBullets.push({ x: playerX, y: PLAYER_Y - 12 });
    shootCooldown = 0.22;
    sfx.laser();
  }

  const onPointerMove = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    if (e.buttons > 0 || e.pointerType === 'touch') {
      const { x } = toLocalCoords(e.clientX, e.clientY);
      playerX = Math.max(18, Math.min(WIDTH - 18, x));
    }
  };

  const onPointerDown = (e) => {
    const { x } = toLocalCoords(e.clientX, e.clientY);
    playerX = Math.max(18, Math.min(WIDTH - 18, x));
    firePlayer();
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    if (shootCooldown > 0) shootCooldown -= dt;

    if (input.left) playerX -= 220 * dt;
    if (input.right) playerX += 220 * dt;
    playerX = Math.max(18, Math.min(WIDTH - 18, playerX));

    // Mystery UFO
    ufoTimer -= dt;
    if (!ufo && ufoTimer <= 0) {
      ufo = { x: -30, y: 24, vx: 95 };
      ufoTimer = 14 + Math.random() * 6;
    }
    if (ufo) {
      ufo.x += ufo.vx * dt;
      if (ufo.x > WIDTH + 35) ufo = null;
    }

    // Formation march
    const aliveAliens = aliens.filter((a) => a.alive);
    if (aliveAliens.length === 0) {
      wave++;
      score += 500;
      onScore(score);
      sfx.win();
      initWave();
      return;
    }

    const stepInterval = Math.max(0.14, 0.55 - wave * 0.04 - (45 - aliveAliens.length) * 0.008);
    alienMoveTimer += dt;
    if (alienMoveTimer >= stepInterval) {
      alienMoveTimer = 0;
      let hitEdge = false;
      for (const a of aliveAliens) {
        if (a.diving) continue;
        if ((alienDir > 0 && a.x + 12 >= WIDTH - 14) || (alienDir < 0 && a.x - 12 <= 14)) {
          hitEdge = true;
          break;
        }
      }
      for (const a of aliveAliens) {
        if (hitEdge) {
          a.homeY += 12;
          if (!a.diving) a.y += 12;
        } else {
          a.homeX += alienDir * 8;
          if (!a.diving) a.x += alienDir * 8;
        }
      }
      if (hitEdge) alienDir *= -1;
      sfx.tick();
    }

    // Galaga-style dive attack
    diveTimer -= dt;
    if (diveTimer <= 0) {
      diveTimer = Math.max(1.0, 2.8 - wave * 0.2);
      const candidates = aliveAliens.filter((a) => !a.diving);
      if (candidates.length > 0) {
        const diver = candidates[Math.floor(Math.random() * candidates.length)];
        diver.diving = true;
        diver.diveVx = (playerX - diver.x) * 0.45;
        diver.diveVy = 135 + wave * 12;
      }
    }

    for (const a of aliveAliens) {
      if (a.diving) {
        a.x += a.diveVx * dt;
        a.y += a.diveVy * dt;
        if (Math.random() < 0.025) {
          enemyBullets.push({ x: a.x, y: a.y + 10, vy: 190 });
        }
        if (a.y > HEIGHT + 20) {
          a.diving = false;
          a.x = a.homeX;
          a.y = a.homeY;
        }
      } else if (Math.random() < (0.0012 + wave * 0.0003)) {
        enemyBullets.push({ x: a.x, y: a.y + 10, vy: 170 + wave * 10 });
      }

      // Alien reached player line
      if (a.y + 8 >= PLAYER_Y - 6) {
        loop.stop();
        render();
        sfx.hurt();
        onGameOver(score, `外星艦隊登陸防線（第 ${wave} 波）`);
        return;
      }
    }

    // Player bullets
    for (let i = playerBullets.length - 1; i >= 0; i--) {
      const b = playerBullets[i];
      b.y -= 390 * dt;
      if (b.y < 0) {
        playerBullets.splice(i, 1);
        continue;
      }

      // Hit bunker
      let hit = false;
      for (let j = bunkers.length - 1; j >= 0; j--) {
        const bk = bunkers[j];
        if (b.x > bk.x && b.x < bk.x + bk.w && b.y > bk.y && b.y < bk.y + bk.h) {
          bk.hp--;
          if (bk.hp <= 0) bunkers.splice(j, 1);
          hit = true;
          break;
        }
      }
      if (hit) {
        playerBullets.splice(i, 1);
        continue;
      }

      // Hit UFO
      if (ufo && Math.abs(b.x - ufo.x) < 18 && Math.abs(b.y - ufo.y) < 10) {
        score += 100 + Math.floor(Math.random() * 3) * 100;
        onScore(score);
        sfx.powerup();
        ufo = null;
        playerBullets.splice(i, 1);
        continue;
      }

      // Hit alien
      for (const a of aliveAliens) {
        if (Math.abs(b.x - a.x) < 13 && Math.abs(b.y - a.y) < 10) {
          a.alive = false;
          score += a.diving ? a.pts * 2 : a.pts;
          onScore(score);
          sfx.explode();
          playerBullets.splice(i, 1);
          break;
        }
      }
    }

    // Enemy bullets
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const b = enemyBullets[i];
      b.y += b.vy * dt;
      if (b.y > HEIGHT) {
        enemyBullets.splice(i, 1);
        continue;
      }

      let hitBunker = false;
      for (let j = bunkers.length - 1; j >= 0; j--) {
        const bk = bunkers[j];
        if (b.x > bk.x && b.x < bk.x + bk.w && b.y > bk.y && b.y < bk.y + bk.h) {
          bk.hp--;
          if (bk.hp <= 0) bunkers.splice(j, 1);
          hitBunker = true;
          break;
        }
      }
      if (hitBunker) {
        enemyBullets.splice(i, 1);
        continue;
      }

      if (Math.abs(b.x - playerX) < 14 && Math.abs(b.y - PLAYER_Y) < 10) {
        enemyBullets.splice(i, 1);
        lives--;
        sfx.hurt();
        if (lives <= 0) {
          loop.stop();
          render();
          onGameOver(score, `戰機墜毀（第 ${wave} 波）`);
          return;
        }
      }
    }
  }

  function render() {
    ctx.fillStyle = '#060913';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (const s of stars) ctx.fillRect(s.x, s.y, s.s, s.s);

    // HUD
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`WAVE ${wave}`, 10, 18);
    ctx.textAlign = 'right';
    ctx.fillText('🚀'.repeat(Math.max(0, lives)), WIDTH - 10, 18);

    // UFO
    if (ufo) {
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(ufo.x - 14, ufo.y - 5, 28, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ufo.x - 8, ufo.y - 9, 16, 4);
    }

    // Bunkers
    for (const bk of bunkers) {
      ctx.fillStyle = bk.hp >= 2 ? '#22c55e' : '#15803d';
      ctx.fillRect(bk.x, bk.y, bk.w, bk.h);
    }

    // Aliens (8-bit pixel style)
    for (const a of aliens) {
      if (!a.alive) continue;
      ctx.fillStyle = a.color;
      ctx.fillRect(a.x - 9, a.y - 6, 18, 10);
      ctx.fillRect(a.x - 11, a.y - 2, 22, 6);
      ctx.fillStyle = '#060913';
      ctx.fillRect(a.x - 5, a.y - 3, 3, 3);
      ctx.fillRect(a.x + 2, a.y - 3, 3, 3);
    }

    // Player ship
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(playerX - 14, PLAYER_Y, 28, 8);
    ctx.fillRect(playerX - 4, PLAYER_Y - 7, 8, 7);

    // Bullets
    ctx.fillStyle = '#facc15';
    for (const b of playerBullets) ctx.fillRect(b.x - 1.5, b.y - 6, 3, 10);
    ctx.fillStyle = '#f43f5e';
    for (const b of enemyBullets) ctx.fillRect(b.x - 2, b.y - 4, 4, 8);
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
      else if ((action === 'action' || action === 'up') && pressed) firePlayer();
    }
  };
}
