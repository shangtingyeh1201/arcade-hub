import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 台北機車瀑布 (Taipei Scooter Rush — 爽快升級版)
 * 3 線道高速通勤閃避！點擊左右或滑動切車道，貼身超車累積連擊，喝珍奶開啟無敵衝刺！
 */
export function createScooterRushGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 480;
  const LANES = [86, 180, 274];
  const PLAYER_Y = HEIGHT - 84;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  let lane = 1;
  let playerX = LANES[1];
  let leanAngle = 0;
  let speed = 245;
  let distance = 0;
  let score = 0;
  let bonusScore = 0;
  let shield = 1;
  let invulnTimer = 0;
  let turboTimer = 0;
  let turboMax = 4.8;
  let nearMissCombo = 0;
  let comboTimer = 0;
  let scrollY = 0;
  let obstacles = [];
  let spawnTimer = 0.7;
  let floatTexts = [];
  let particles = [];
  let speedLines = [];
  let trail = [];
  let shakeTimer = 0;
  let shakeAmp = 0;
  let flashAlpha = 0;
  let flashColor = '#f43f5e';
  let exhaustTimer = 0;
  let pointerStart = null;
  let lastSafeLane = 1;
  const keyHeld = { left: false, right: false };

  function resetGame() {
    lane = 1;
    playerX = LANES[1];
    leanAngle = 0;
    speed = 245;
    distance = 0;
    score = 0;
    bonusScore = 0;
    shield = 1;
    invulnTimer = 0;
    turboTimer = 0;
    nearMissCombo = 0;
    comboTimer = 0;
    scrollY = 0;
    obstacles = [];
    floatTexts = [];
    particles = [];
    speedLines = [];
    trail = [];
    shakeTimer = 0;
    shakeAmp = 0;
    flashAlpha = 0;
    exhaustTimer = 0;
    spawnTimer = 0.55;
    pointerStart = null;
    lastSafeLane = 1;
    keyHeld.left = false;
    keyHeld.right = false;
    onScore(0);
  }

  function triggerShake(amp = 6, dur = 0.22) {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeTimer = Math.max(shakeTimer, dur);
  }

  function triggerFlash(color, alpha = 0.35) {
    flashColor = color;
    flashAlpha = Math.max(flashAlpha, alpha);
  }

  function addFloat(text, x, y, color = '#facc15', scale = 1) {
    floatTexts.push({ text, x, y, color, life: 0.9, maxLife: 0.9, scale });
  }

  function spawnBurst(x, y, color, count = 12, spdMin = 50, spdMax = 180) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = spdMin + Math.random() * (spdMax - spdMin);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3.5,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }
  }

  function shiftLane(delta) {
    if (!loop.isRunning() || loop.isPaused()) return;
    const next = Math.max(0, Math.min(2, lane + delta));
    if (next !== lane) {
      lane = next;
      leanAngle = delta * 0.34;
      // Lane shift spark
      spawnBurst(playerX, PLAYER_Y + 14, turboTimer > 0 ? '#facc15' : '#38bdf8', 5, 30, 85);
      sfx.blip();
    }
  }

  function spawnWave() {
    const roll = Math.random();
    const kinds = ['🚌', '🚕', '🚧', '🛵', '🚚'];

    // Fair spawner: at most 2 hazards in a row so 1 lane is always open
    const twoLaneChance = Math.min(0.42, 0.14 + distance * 0.00022);
    if (roll < 0.16) {
      const pickLane = Math.floor(Math.random() * 3);
      obstacles.push({ lane: pickLane, y: -32, kind: 'boba', emoji: '🧋', pulse: 0 });
    } else if (roll < 0.23 && shield < 3) {
      const pickLane = Math.floor(Math.random() * 3);
      obstacles.push({ lane: pickLane, y: -32, kind: 'helmet', emoji: '⛑️', pulse: 0 });
    } else if (Math.random() < twoLaneChance) {
      // 安全車道每次最多偏移一線，避免連續兩波得橫跨三線才躲得過
      const options = [lastSafeLane - 1, lastSafeLane, lastSafeLane + 1].filter((l) => l >= 0 && l <= 2);
      const safeLane = options[Math.floor(Math.random() * options.length)];
      lastSafeLane = safeLane;
      for (let l = 0; l < 3; l++) {
        if (l === safeLane) continue;
        obstacles.push({
          lane: l,
          y: -40 - Math.random() * 14,
          kind: 'hazard',
          emoji: kinds[Math.floor(Math.random() * kinds.length)],
          nearMissed: false
        });
      }
    } else {
      const pickLane = Math.floor(Math.random() * 3);
      obstacles.push({
        lane: pickLane,
        y: -40,
        kind: 'hazard',
        emoji: kinds[Math.floor(Math.random() * kinds.length)],
        nearMissed: false
      });
    }
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    pointerStart = toLocalCoords(e.clientX, e.clientY);
  };

  // 滑動途中就換道，不必等手指離開；可一筆連續換兩道
  const onPointerMove = (e) => {
    if (!pointerStart || !loop.isRunning() || loop.isPaused()) return;
    const p = toLocalCoords(e.clientX, e.clientY);
    const dx = p.x - pointerStart.x;
    if (Math.abs(dx) < 26) return;
    shiftLane(dx < 0 ? -1 : 1);
    pointerStart = { ...p, swiped: true };
  };

  const onPointerUp = () => {
    if (!pointerStart || !loop.isRunning() || loop.isPaused()) {
      pointerStart = null;
      return;
    }
    if (!pointerStart.swiped) shiftLane(pointerStart.x < WIDTH / 2 ? -1 : 1);
    pointerStart = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  function update(dt) {
    if (turboTimer > 0) {
      turboTimer = Math.max(0, turboTimer - dt);
      if (turboTimer === 0) invulnTimer = Math.max(invulnTimer, 0.7); // 衝刺結束留一點緩衝
    }
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      if (shakeTimer <= 0) shakeAmp = 0;
    }
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.6);
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) nearMissCombo = 0;
    }

    speed = Math.min(520, 245 + distance * 0.09);
    const curSpeed = turboTimer > 0 ? speed * 1.52 : speed;
    scrollY = (scrollY + curSpeed * dt) % 48;
    distance += (curSpeed * dt) / 10;
    score = Math.floor(distance * 3) + bonusScore;
    onScore(score);

    // Smooth lane slide & lean recovery
    const prevX = playerX;
    playerX += (LANES[lane] - playerX) * Math.min(1, dt * 20);
    const vx = (playerX - prevX) / Math.max(0.001, dt);
    leanAngle += (Math.max(-0.32, Math.min(0.32, vx * 0.0008)) - leanAngle) * Math.min(1, dt * 14);

    // Scooter exhaust & turbo trail
    exhaustTimer -= dt;
    if (exhaustTimer <= 0) {
      exhaustTimer = turboTimer > 0 ? 0.025 : 0.07;
      particles.push({
        x: playerX + (Math.random() * 6 - 3),
        y: PLAYER_Y + 18,
        vx: (Math.random() - 0.5) * 24,
        vy: curSpeed * 0.35 + 40,
        size: turboTimer > 0 ? 4.5 : 3,
        color: turboTimer > 0 ? (Math.random() < 0.5 ? '#facc15' : '#fb923c') : 'rgba(203,213,225,0.65)',
        life: 0.25,
        maxLife: 0.25
      });
    }

    if (turboTimer > 0) {
      trail.push({ x: playerX, y: PLAYER_Y, alpha: 0.55 });
      if (trail.length > 7) trail.shift();
      if (Math.random() < 0.65) {
        speedLines.push({
          x: Math.random() < 0.5 ? 40 + Math.random() * 30 : WIDTH - 70 + Math.random() * 30,
          y: -30,
          len: 28 + Math.random() * 36,
          spd: curSpeed * 1.6
        });
      }
    }
    for (let i = trail.length - 1; i >= 0; i--) {
      trail[i].y += curSpeed * dt * 0.35;
      trail[i].alpha -= dt * 3.4;
      if (trail[i].alpha <= 0) trail.splice(i, 1);
    }
    for (let i = speedLines.length - 1; i >= 0; i--) {
      speedLines[i].y += speedLines[i].spd * dt;
      if (speedLines[i].y > HEIGHT + 40) speedLines.splice(i, 1);
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnWave();
      const baseGap = Math.max(0.36, 0.88 - distance * 0.00028);
      spawnTimer = turboTimer > 0 ? baseGap * 0.78 : baseGap;
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      ob.y += curSpeed * dt;
      if (ob.pulse !== undefined) ob.pulse += dt * 7;

      if (ob.y > HEIGHT + 44) {
        obstacles.splice(i, 1);
        continue;
      }

      const ox = LANES[ob.lane];
      const dx = Math.abs(playerX - ox);
      const dy = Math.abs(PLAYER_Y - ob.y);

      // Near-miss detection on adjacent lane hazards
      if (
        ob.kind === 'hazard' &&
        !ob.nearMissed &&
        turboTimer <= 0 &&
        ob.y > PLAYER_Y + 6 &&
        ob.y < PLAYER_Y + 46 &&
        Math.abs(ob.lane - lane) === 1
      ) {
        ob.nearMissed = true;
        nearMissCombo++;
        comboTimer = 2.8;
        const pts = 35 * Math.min(5, nearMissCombo);
        bonusScore += pts;
        score = Math.floor(distance * 3) + bonusScore;
        onScore(score);
        spawnBurst((playerX + ox) / 2, PLAYER_Y, '#38bdf8', 7, 40, 120);
        addFloat(
          nearMissCombo >= 2 ? `⚡ 貼身超車 x${nearMissCombo} +${pts}` : `⚡ 擦身 +${pts}`,
          playerX,
          PLAYER_Y - 26,
          '#38bdf8',
          nearMissCombo >= 3 ? 1.15 : 1
        );
        sfx.coin();
      }

      const hit = dx < 32 && dy < 28;
      if (hit) {
        if (ob.kind === 'boba') {
          turboTimer = turboMax;
          bonusScore += 150;
          score = Math.floor(distance * 3) + bonusScore;
          onScore(score);
          triggerShake(5, 0.18);
          triggerFlash('#facc15', 0.28);
          spawnBurst(ox, ob.y, '#facc15', 18, 70, 220);
          addFloat('🧋 珍奶無敵衝刺! +150', WIDTH / 2, PLAYER_Y - 38, '#facc15', 1.18);
          sfx.powerup();
          obstacles.splice(i, 1);
        } else if (ob.kind === 'helmet') {
          shield = Math.min(3, shield + 1);
          bonusScore += 80;
          score = Math.floor(distance * 3) + bonusScore;
          onScore(score);
          spawnBurst(ox, ob.y, '#4ade80', 14, 50, 160);
          addFloat('⛑️ 安全帽 +1 (+80)', ox, ob.y - 10, '#4ade80', 1.05);
          sfx.coin();
          obstacles.splice(i, 1);
        } else {
          if (turboTimer > 0) {
            bonusScore += 80;
            score = Math.floor(distance * 3) + bonusScore;
            onScore(score);
            triggerShake(6, 0.16);
            spawnBurst(ox, ob.y, '#fb923c', 16, 90, 240);
            addFloat('💥 撞飛 +80', ox, ob.y - 10, '#fb923c', 1.12);
            sfx.hit();
            obstacles.splice(i, 1);
          } else if (invulnTimer <= 0) {
            shield--;
            nearMissCombo = 0;
            comboTimer = 0;
            obstacles.splice(i, 1);
            triggerShake(9, 0.28);
            triggerFlash('#f43f5e', 0.42);
            spawnBurst(playerX, PLAYER_Y, '#f43f5e', 18, 70, 210);
            sfx.hurt();
            if (shield < 0) {
              loop.stop();
              render();
              onGameOver(score, `台北橋通勤衝刺 ${Math.floor(distance)} 公尺`);
              return;
            }
            invulnTimer = 1.0;
            addFloat('⛑️ 安全帽擋住一擊!', WIDTH / 2, PLAYER_Y - 38, '#fb7185', 1.1);
          }
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 34 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * shakeAmp * 2;
      const sy = (Math.random() - 0.5) * shakeAmp * 2;
      ctx.translate(sx, sy);
    }

    // Road asphalt
    ctx.fillStyle = turboTimer > 0 ? '#1c1f3a' : '#1e293b';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Bridge side rails with moving posts
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 36, HEIGHT);
    ctx.fillRect(WIDTH - 36, 0, 36, HEIGHT);
    ctx.fillStyle = '#475569';
    for (let y = -48 + scrollY; y < HEIGHT; y += 48) {
      ctx.fillRect(28, y, 8, 14);
      ctx.fillRect(WIDTH - 36, y, 8, 14);
    }
    // Red-white bridge curb stripes
    for (let y = -48 + scrollY; y < HEIGHT; y += 48) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(36, y, 4, 24);
      ctx.fillRect(WIDTH - 40, y, 4, 24);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(36, y + 24, 4, 24);
      ctx.fillRect(WIDTH - 40, y + 24, 4, 24);
    }

    // 3-lane yellow dividers
    ctx.fillStyle = '#facc15';
    for (let y = -48 + scrollY; y < HEIGHT; y += 48) {
      ctx.fillRect(132, y, 4, 26);
      ctx.fillRect(224, y, 4, 26);
    }

    // Turbo speed lines
    if (speedLines.length > 0) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.48)';
      ctx.lineWidth = 2;
      for (const sl of speedLines) {
        ctx.beginPath();
        ctx.moveTo(sl.x, sl.y);
        ctx.lineTo(sl.x, sl.y + sl.len);
        ctx.stroke();
      }
    }

    // Obstacles & glowing pickups
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ob of obstacles) {
      const ox = LANES[ob.lane];
      if (ob.kind === 'boba' || ob.kind === 'helmet') {
        const glowR = 20 + Math.sin(ob.pulse || 0) * 3;
        ctx.fillStyle = ob.kind === 'boba' ? 'rgba(250, 204, 21, 0.24)' : 'rgba(74, 222, 128, 0.24)';
        ctx.beginPath();
        ctx.arc(ox, ob.y, glowR, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Subtle vehicle shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.ellipse(ox, ob.y + 14, 18, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = '31px sans-serif';
      ctx.fillText(ob.emoji, ox, ob.y);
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

    // Turbo afterimages
    for (const t of trail) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, t.alpha * 0.55);
      ctx.font = '34px sans-serif';
      ctx.fillText('🛵', t.x, t.y);
      ctx.restore();
    }

    // Player scooter with lean + invulnerability blink + aura
    const blinkHide = invulnTimer > 0 && Math.floor(invulnTimer * 16) % 2 === 0;
    if (!blinkHide) {
      ctx.save();
      ctx.translate(playerX, PLAYER_Y);
      ctx.rotate(leanAngle);

      if (turboTimer > 0) {
        const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 30);
        aura.addColorStop(0, 'rgba(250, 204, 21, 0.45)');
        aura.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.stroke();
      } else if (shield > 0) {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.font = '35px sans-serif';
      ctx.fillText('🛵', 0, 0);
      ctx.restore();
    }

    // Floating texts
    for (const ft of floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `bold ${Math.round(13 * ft.scale)}px sans-serif`;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Hit / Turbo flash overlay
    if (flashAlpha > 0) {
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.globalAlpha = 1;
    }

    // Top HUD
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(0, 0, WIDTH, 36);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.floor(distance)}m`, 12, 18);

    if (nearMissCombo >= 2) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`⚡ 擦身連擊 x${nearMissCombo}`, WIDTH / 2, 18);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = turboTimer > 0 ? '#facc15' : '#4ade80';
    ctx.fillText(turboTimer > 0 ? `🧋 無敵 ${turboTimer.toFixed(1)}s` : `⛑️x${Math.max(0, shield)}`, WIDTH - 12, 18);

    // Turbo progress bar right beneath HUD
    if (turboTimer > 0) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.fillRect(0, 36, WIDTH, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 36, WIDTH * (turboTimer / turboMax), 4);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('點擊左右半側、滑動或按 ← / → 切換車道！', WIDTH / 2, HEIGHT - 14);
    ctx.restore();
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      keyHeld.left = false;
      keyHeld.right = false;
      pointerStart = null;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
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
