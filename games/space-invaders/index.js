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
  let invuln = 0;
  let marchFrame = 0;
  let particles = [];
  let floats = [];
  let firePointer = null;
  const input = { left: false, right: false, fire: false };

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
          returning: false,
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
    initBunkers();
  }

  function resetGame() {
    score = 0;
    lives = 3;
    wave = 1;
    playerX = WIDTH / 2;
    input.left = false;
    input.right = false;
    input.fire = false;
    firePointer = null;
    invuln = 0;
    shootCooldown = 0;
    ufoTimer = 10;
    particles = [];
    floats = [];
    initStars();
    initWave();
    onScore(0);
  }

  function burst(x, y, color, count = 9) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 100;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, life: 0.4 });
    }
  }

  /** 玩家受傷；回傳 true 代表遊戲結束 */
  function hurtPlayer() {
    if (invuln > 0) return false;
    lives--;
    invuln = 1.6;
    burst(playerX, PLAYER_Y, '#38bdf8', 18);
    sfx.hurt();
    if (lives > 0) return false;
    loop.stop();
    render();
    onGameOver(score, `戰機墜毀（第 ${wave} 波）`);
    return true;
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
    if (!loop.isRunning() || loop.isPaused()) return;
    const { x } = toLocalCoords(e.clientX, e.clientY);
    playerX = Math.max(18, Math.min(WIDTH - 18, x));
    firePointer = e.pointerId; // 按住畫面可邊拖曳邊連射
    firePlayer();
  };

  const onPointerEnd = (e) => {
    if (e.pointerId === firePointer) firePointer = null;
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerEnd);
  window.addEventListener('pointercancel', onPointerEnd);

  function update(dt) {
    if (shootCooldown > 0) shootCooldown -= dt;
    if (invuln > 0) invuln -= dt;
    if (input.fire || firePointer !== null) firePlayer();

    for (const s of stars) s.y = (s.y + s.s * 14 * dt) % HEIGHT;
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const f of floats) {
      f.y -= 22 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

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
      marchFrame ^= 1;
      let hitEdge = false;
      for (const a of aliveAliens) {
        // 俯衝中的也用編隊位置判斷，否則全部離隊時編隊會一路移到畫面外
        if ((alienDir > 0 && a.homeX + 12 >= WIDTH - 14) || (alienDir < 0 && a.homeX - 12 <= 14)) {
          hitEdge = true;
          break;
        }
      }
      for (const a of aliveAliens) {
        if (hitEdge) {
          a.homeY += 12;
          if (!a.diving && !a.returning) a.y += 12;
        } else {
          a.homeX += alienDir * 8;
          if (!a.diving && !a.returning) a.x += alienDir * 8;
        }
      }
      if (hitEdge) alienDir *= -1;
      sfx.tick();
    }

    // Galaga-style dive attack
    diveTimer -= dt;
    if (diveTimer <= 0) {
      diveTimer = Math.max(1.0, 2.8 - wave * 0.2);
      const candidates = aliveAliens.filter((a) => !a.diving && !a.returning);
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
        if (a.y < PLAYER_Y - 70 && Math.random() < 1.5 * dt) {
          enemyBullets.push({ x: a.x, y: a.y + 10, vy: 190 });
        }
        if (a.y > HEIGHT + 20) {
          // 沒擊落的俯衝機從上方繞回編隊
          a.diving = false;
          a.returning = true;
          a.y = -16;
        } else if (Math.abs(a.x - playerX) < 22 && Math.abs(a.y - PLAYER_Y) < 14 && invuln <= 0) {
          a.alive = false;
          burst(a.x, a.y, a.color);
          if (hurtPlayer()) return;
        }
        continue;
      }
      if (a.returning) {
        a.x = a.homeX;
        a.y += 150 * dt;
        if (a.y >= a.homeY) {
          a.y = a.homeY;
          a.returning = false;
        }
        continue;
      }
      if (Math.random() < (0.022 + wave * 0.012) * dt) {
        enemyBullets.push({ x: a.x, y: a.y + 10, vy: 170 + wave * 10 });
      }

      // 只有編隊推進到底才算登陸，俯衝機不算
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
        const pts = 100 + Math.floor(Math.random() * 3) * 100;
        score += pts;
        onScore(score);
        floats.push({ x: Math.max(24, Math.min(WIDTH - 24, ufo.x)), y: ufo.y + 14, text: `+${pts}`, life: 0.9 });
        burst(ufo.x, ufo.y, '#facc15', 16);
        sfx.powerup();
        ufo = null;
        playerBullets.splice(i, 1);
        continue;
      }

      // Hit alien
      for (const a of aliveAliens) {
        if (a.alive && Math.abs(b.x - a.x) < 13 && Math.abs(b.y - a.y) < 10) {
          a.alive = false;
          score += a.diving ? a.pts * 2 : a.pts;
          burst(a.x, a.y, a.color);
          if (a.diving) floats.push({ x: a.x, y: a.y, text: `+${a.pts * 2}`, life: 0.8 });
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
        if (hurtPlayer()) return;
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
      const leg = marchFrame ? 3 : 0;
      ctx.fillStyle = a.color;
      ctx.fillRect(a.x - 9, a.y - 6, 18, 10);
      ctx.fillRect(a.x - 11, a.y - 2, 22, 6);
      ctx.fillRect(a.x - 7, a.y - 9, 2, 3);
      ctx.fillRect(a.x + 5, a.y - 9, 2, 3);
      ctx.fillRect(a.x - 9 + leg, a.y + 4, 3, 4);
      ctx.fillRect(a.x + 6 - leg, a.y + 4, 3, 4);
      ctx.fillStyle = '#060913';
      ctx.fillRect(a.x - 5, a.y - 3, 3, 3);
      ctx.fillRect(a.x + 2, a.y - 3, 3, 3);
    }

    // Player ship
    if (invuln <= 0 || Math.floor(invuln * 10) % 2 === 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(playerX - 14, PLAYER_Y, 28, 8);
      ctx.fillRect(playerX - 4, PLAYER_Y - 7, 8, 7);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(playerX - 1.5, PLAYER_Y - 4, 3, 6);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(playerX - 8, PLAYER_Y + 8, 4, 3);
      ctx.fillRect(playerX + 4, PLAYER_Y + 8, 4, 3);
    }

    // Bullets
    ctx.fillStyle = '#facc15';
    for (const b of playerBullets) ctx.fillRect(b.x - 1.5, b.y - 6, 3, 10);
    ctx.fillStyle = '#f43f5e';
    for (const b of enemyBullets) ctx.fillRect(b.x - 2, b.y - 4, 4, 8);

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.4);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const f of floats) ctx.fillText(f.text, f.x, f.y);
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
      input.fire = false;
      firePointer = null;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action === 'left') input.left = pressed;
      else if (action === 'right') input.right = pressed;
      else if (action === 'action' || action === 'up') {
        input.fire = pressed;
        if (pressed) firePlayer();
      }
    }
  };
}
