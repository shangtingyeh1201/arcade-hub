import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 小朋友上下樓梯 (精緻版 — NS-SHAFT & NS-TOWER 雙模式)
 * 經典懷舊雙玩法：
 *  - ⬇️ 下樓梯模式：頂部尖刺壓迫、12 格血量、6 種機關樓梯（一般/尖刺/彈簧/輸送帶/翻板/黃金）
 *  - ⬆️ 上樓梯模式：自動彈跳向上攀登、連跳加分、彈簧飛躍與動態天空高度變化
 */
export function createNsStairsGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const WALL_W = 16;
  const PLAY_LEFT = WALL_W;
  const PLAY_RIGHT = WIDTH - WALL_W;
  const HUD_H = 44;
  const SPIKE_H = 14;
  const PLAT_H = 14;
  const MAX_HP = 12;
  const MAX_DOWN_SHIFT = 150; // 下樓梯相鄰平台的最大水平位移，確保一定跳得到

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  // Mode: 'down' (下樓梯) | 'up' (上樓梯)
  let mode = 'down';
  let started = false;

  // Player state
  let player = null;
  let hp = MAX_HP;
  let invulnTimer = 0;
  let floorCount = 0;
  let score = 0;
  let bonusScore = 0;
  let scrollDist = 0;
  let wallScroll = 0;
  let camY = 0; // used in 'up' mode
  let highestY = 0;
  let nextPlatId = 1;
  let lastLandedId = -1;
  let combo = 0;

  let platforms = [];
  let particles = [];
  let floatTexts = [];
  let shakeTimer = 0;
  let shakeAmp = 0;
  let flashAlpha = 0;
  let flashColor = '#f43f5e';
  let animTime = 0;

  // Input state
  const input = { left: false, right: false };
  let pointerDir = 0; // -1 | 0 | 1
  let activePointerId = null;

  // Mode toggle pill hitboxes (top-right inside HUD & start overlay)
  const MODE_BTNS = {
    down: { x: 46, y: 266, w: 126, h: 42 },
    up: { x: 188, y: 266, w: 126, h: 42 },
    hudSwitch: { x: WIDTH - 94, y: 8, w: 82, h: 28 }
  };

  function triggerShake(amp = 6, dur = 0.18) {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeTimer = Math.max(shakeTimer, dur);
  }

  function triggerFlash(color, alpha = 0.32) {
    flashColor = color;
    flashAlpha = Math.max(flashAlpha, alpha);
  }

  function addFloat(text, x, y, color = '#facc15', scale = 1) {
    floatTexts.push({ text, x, y, color, life: 0.9, maxLife: 0.9, scale });
  }

  function spawnParticles(x, y, color, count = 10, vyBias = -40) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * 125;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + vyBias,
        size: 2 + Math.random() * 2.8,
        color,
        life: 0.32 + Math.random() * 0.24,
        maxLife: 0.56
      });
    }
  }

  function pickDownPlatformType(level) {
    const r = Math.random();
    const spikeRate = Math.min(0.24, 0.08 + level * 0.0022);
    const fakeRate = Math.min(0.22, 0.1 + level * 0.0018);
    const convRate = 0.16;
    const springRate = 0.14;
    const goldRate = 0.04;

    if (r < goldRate) return 'gold';
    if (r < goldRate + spikeRate) return 'spike';
    if (r < goldRate + spikeRate + fakeRate) return 'fragile';
    if (r < goldRate + spikeRate + fakeRate + springRate) return 'spring';
    if (r < goldRate + spikeRate + fakeRate + springRate + convRate) {
      return Math.random() < 0.5 ? 'convL' : 'convR';
    }
    return 'normal';
  }

  function pickUpPlatformType(level) {
    const r = Math.random();
    const movingRate = Math.min(0.28, 0.08 + level * 0.003);
    const fragileRate = Math.min(0.22, 0.1 + level * 0.002);
    const springRate = 0.16;
    const goldRate = 0.06;

    if (r < goldRate) return 'gold';
    if (r < goldRate + springRate) return 'spring';
    if (r < goldRate + springRate + movingRate) return 'moving';
    if (r < goldRate + springRate + movingRate + fragileRate) return 'fragile';
    return 'normal';
  }

  function createPlatform(y, forcedType = null) {
    const w = mode === 'down' ? 88 : 78;
    const minX = PLAY_LEFT + 6;
    const maxX = PLAY_RIGHT - w - 6;
    const prev = mode === 'down' ? platforms[platforms.length - 1] : null;
    const lo = prev ? Math.max(minX, prev.x - MAX_DOWN_SHIFT) : minX;
    const hi = prev ? Math.min(maxX, prev.x + MAX_DOWN_SHIFT) : maxX;
    const x = forcedType === 'start' ? WIDTH / 2 - w / 2 : lo + Math.random() * (hi - lo);
    const type =
      forcedType === 'start'
        ? 'normal'
        : forcedType || (mode === 'down' ? pickDownPlatformType(floorCount) : pickUpPlatformType(floorCount));

    return {
      id: nextPlatId++,
      x,
      y,
      w,
      h: PLAT_H,
      type,
      dir: Math.random() < 0.5 ? 1 : -1,
      moveSpd: 55 + Math.min(85, floorCount * 1.4),
      springAnim: 0,
      fragileTimer: 0,
      broken: false,
      usedGold: false,
      usedSpring: false,
      visited: forcedType === 'start'
    };
  }

  function resetGame(keepStarted = false) {
    started = keepStarted;
    hp = MAX_HP;
    invulnTimer = 0;
    floorCount = 0;
    score = 0;
    bonusScore = 0;
    scrollDist = 0;
    wallScroll = 0;
    camY = 0;
    combo = 0;
    lastLandedId = -1;
    nextPlatId = 1;
    platforms = [];
    particles = [];
    floatTexts = [];
    shakeTimer = 0;
    shakeAmp = 0;
    flashAlpha = 0;
    pointerDir = 0;
    activePointerId = null;
    input.left = false;
    input.right = false;

    if (mode === 'down') {
      // Starting safe platform near upper-middle
      const startPlat = createPlatform(164, 'start');
      platforms.push(startPlat);
      lastLandedId = startPlat.id;
      for (let y = 232; y <= HEIGHT + 40; y += 68) {
        const type = y < 320 ? 'normal' : null;
        platforms.push(createPlatform(y, type));
      }
      player = {
        x: WIDTH / 2,
        y: startPlat.y - 16,
        vx: 0,
        vy: 0,
        w: 22,
        h: 32,
        facing: 1,
        onGround: true,
        groundPlat: startPlat,
        walkPhase: 0,
        hurtFace: 0,
        squash: 0
      };
    } else {
      // 'up' mode: start near bottom, climb upward
      const basePlat = createPlatform(HEIGHT - 56, 'start');
      basePlat.w = 136;
      basePlat.x = WIDTH / 2 - 68;
      platforms.push(basePlat);
      lastLandedId = basePlat.id;
      for (let y = HEIGHT - 122; y >= -120; y -= 64) {
        platforms.push(createPlatform(y, y > HEIGHT - 200 ? 'normal' : null));
      }
      highestY = basePlat.y;
      player = {
        x: WIDTH / 2,
        y: basePlat.y - 16,
        vx: 0,
        vy: -430,
        w: 22,
        h: 32,
        facing: 1,
        onGround: false,
        groundPlat: null,
        walkPhase: 0,
        hurtFace: 0,
        squash: 0
      };
    }

    onScore(0);
  }

  function switchMode(nextMode) {
    if (mode === nextMode && !started) return;
    mode = nextMode;
    sfx.blip();
    resetGame(false);
  }

  function insideRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);

    // Top-right HUD mode switch pill
    if (insideRect(p, MODE_BTNS.hudSwitch)) {
      switchMode(mode === 'down' ? 'up' : 'down');
      return;
    }

    if (!started) {
      if (insideRect(p, MODE_BTNS.down)) {
        switchMode('down');
        return;
      }
      if (insideRect(p, MODE_BTNS.up)) {
        switchMode('up');
        return;
      }
      started = true;
      sfx.coin();
    }

    activePointerId = e.pointerId;
    pointerDir = p.x < WIDTH / 2 ? -1 : 1;
  };

  const onPointerMove = (e) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    if (!loop.isRunning() || loop.isPaused()) return;
    const p = toLocalCoords(e.clientX, e.clientY);
    pointerDir = p.x < WIDTH / 2 ? -1 : 1;
  };

  const onPointerUp = (e) => {
    if (activePointerId !== null && e.pointerId === activePointerId) {
      activePointerId = null;
      pointerDir = 0;
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function damagePlayer(amount, knockDown = false) {
    if (invulnTimer > 0) return;
    hp = Math.max(0, hp - amount);
    invulnTimer = 0.85;
    player.hurtFace = 0.55;
    combo = 0;
    triggerShake(7, 0.22);
    triggerFlash('#f43f5e', 0.4);
    spawnParticles(player.x, player.y, '#f43f5e', 14, -60);
    addFloat(`-${amount} HP`, player.x, player.y - 22, '#fb7185', 1.1);
    sfx.hurt();

    if (knockDown) {
      player.onGround = false;
      player.groundPlat = null;
      player.vy = 170;
      player.y = Math.max(player.y, HUD_H + SPIKE_H + player.h / 2 + 4);
    }

    if (hp <= 0) {
      loop.stop();
      render();
      onGameOver(score, `下樓梯挑戰到達地下 B${String(floorCount).padStart(3, '0')} 層`);
    }
  }

  function updateDownMode(dt) {
    const scrollSpeed = Math.min(185, 76 + floorCount * 1.15);
    scrollDist += scrollSpeed * dt;
    wallScroll = (wallScroll + scrollSpeed * dt) % 24;

    const newFloor = Math.floor(scrollDist / 68);
    if (newFloor > floorCount) {
      floorCount = newFloor;
      score = floorCount * 20 + bonusScore;
      onScore(score);
      if (floorCount > 0 && floorCount % 10 === 0) {
        addFloat(`🎉 突破 B${String(floorCount).padStart(3, '0')}F! +100`, WIDTH / 2, 110, '#38bdf8', 1.15);
        bonusScore += 100;
        score = floorCount * 20 + bonusScore;
        onScore(score);
        sfx.powerup();
      }
    }

    // Move platforms up
    for (let i = platforms.length - 1; i >= 0; i--) {
      const pl = platforms[i];
      pl.y -= scrollSpeed * dt;
      if (pl.springAnim > 0) pl.springAnim = Math.max(0, pl.springAnim - dt * 5);
      if (pl.fragileTimer > 0) {
        pl.fragileTimer -= dt;
        if (pl.fragileTimer <= 0) {
          pl.broken = true;
          spawnParticles(pl.x + pl.w / 2, pl.y + 6, '#d97706', 8, 20);
        }
      }
      if (pl.y < HUD_H - 24) {
        if (player.groundPlat === pl) {
          player.groundPlat = null;
          player.onGround = false;
        }
        platforms.splice(i, 1);
      }
    }

    // Spawn new platforms at bottom
    let maxY = 0;
    for (const pl of platforms) if (pl.y > maxY) maxY = pl.y;
    while (maxY < HEIGHT + 30) {
      maxY += 68;
      // Avoid 2 spike platforms in a row
      const prev = platforms[platforms.length - 1];
      let p = createPlatform(maxY);
      if (prev && prev.type === 'spike' && p.type === 'spike') p.type = 'normal';
      platforms.push(p);
    }

    // Horizontal control
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0) || pointerDir;
    const moveSpd = 215;
    let conveyorVx = 0;
    if (player.onGround && player.groundPlat) {
      if (player.groundPlat.type === 'convL') conveyorVx = -88;
      else if (player.groundPlat.type === 'convR') conveyorVx = 88;
    }

    player.vx = moveDir * moveSpd + conveyorVx;
    if (moveDir !== 0) {
      player.facing = moveDir;
      player.walkPhase += dt * 15;
    }

    const prevBottom = player.y + player.h / 2;
    player.x += player.vx * dt;
    player.x = Math.max(PLAY_LEFT + player.w / 2, Math.min(PLAY_RIGHT - player.w / 2, player.x));

    // Check if still on current platform
    if (player.onGround && player.groundPlat) {
      const gp = player.groundPlat;
      const offEdge = player.x + player.w * 0.42 < gp.x || player.x - player.w * 0.42 > gp.x + gp.w;
      if (gp.broken || offEdge) {
        player.onGround = false;
        player.groundPlat = null;
      } else {
        player.y = gp.y - player.h / 2;
        player.vy = 0;
      }
    }

    // Gravity & landing
    if (!player.onGround) {
      player.vy = Math.min(540, player.vy + 980 * dt);
      player.y += player.vy * dt;
      const currBottom = player.y + player.h / 2;

      if (player.vy > 0) {
        for (const pl of platforms) {
          if (pl.broken) continue;
          const withinX = player.x + player.w * 0.42 > pl.x && player.x - player.w * 0.42 < pl.x + pl.w;
          if (withinX && prevBottom <= pl.y + 8 && currBottom >= pl.y) {
            player.y = pl.y - player.h / 2;
            player.squash = 0.28;

            const isNewPlat = pl.id !== lastLandedId;
            lastLandedId = pl.id;

            if (pl.type === 'spike') {
              player.onGround = true;
              player.groundPlat = pl;
              player.vy = 0;
              damagePlayer(4, false);
              if (hp <= 0) return;
            } else if (pl.type === 'spring') {
              pl.springAnim = 1;
              player.onGround = false;
              player.groundPlat = null;
              player.vy = -340;
              spawnParticles(player.x, pl.y, '#4ade80', 10, -80);
              if (isNewPlat && hp < MAX_HP) hp = Math.min(MAX_HP, hp + 1);
              sfx.jump();
            } else {
              player.onGround = true;
              player.groundPlat = pl;
              player.vy = 0;
              if (pl.type === 'fragile' && pl.fragileTimer <= 0) {
                pl.fragileTimer = 0.34;
                sfx.blip();
              } else {
                spawnParticles(player.x, pl.y, '#cbd5e1', 5, -30);
              }
              if (pl.type === 'gold' && !pl.usedGold) {
                pl.usedGold = true;
                bonusScore += 100;
                hp = Math.min(MAX_HP, hp + 2);
                score = floorCount * 20 + bonusScore;
                onScore(score);
                spawnParticles(player.x, pl.y, '#facc15', 16, -70);
                addFloat('💎 +100 & +2HP!', player.x, player.y - 24, '#facc15', 1.12);
                sfx.powerup();
              } else if (isNewPlat) {
                if (hp < MAX_HP) {
                  hp = Math.min(MAX_HP, hp + 1);
                }
                sfx.blip();
              }
            }
            break;
          }
        }
      }
    }

    // Ceiling spikes check
    if (player.y - player.h / 2 <= HUD_H + SPIKE_H) {
      damagePlayer(5, true);
      if (hp <= 0) return;
    }

    // Fall off bottom -> Game Over
    if (player.y - player.h / 2 > HEIGHT + 14) {
      triggerShake(8, 0.25);
      sfx.hurt();
      loop.stop();
      render();
      onGameOver(score, `下樓梯挑戰到達地下 B${String(floorCount).padStart(3, '0')} 層`);
    }
  }

  /** 上樓梯的加分馬上算進總分，掉下去時才不會漏掉 */
  function addBonus(points) {
    bonusScore += points;
    score = floorCount * 25 + bonusScore;
    onScore(score);
  }

  function updateUpMode(dt) {
    // Horizontal control
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0) || pointerDir;
    const moveSpd = 235;
    player.vx = moveDir * moveSpd;
    if (moveDir !== 0) {
      player.facing = moveDir;
      player.walkPhase += dt * 15;
    }

    const prevBottom = player.y + player.h / 2;
    player.x += player.vx * dt;
    player.x = Math.max(PLAY_LEFT + player.w / 2, Math.min(PLAY_RIGHT - player.w / 2, player.x));

    // Gravity
    player.vy = Math.min(620, player.vy + 960 * dt);
    player.y += player.vy * dt;
    const currBottom = player.y + player.h / 2;

    // Update platforms
    for (const pl of platforms) {
      if (pl.springAnim > 0) pl.springAnim = Math.max(0, pl.springAnim - dt * 5);
      if (pl.type === 'moving' && !pl.broken) {
        pl.x += pl.dir * pl.moveSpd * dt;
        if (pl.x < PLAY_LEFT + 6) { pl.x = PLAY_LEFT + 6; pl.dir = 1; }
        if (pl.x + pl.w > PLAY_RIGHT - 6) { pl.x = PLAY_RIGHT - 6 - pl.w; pl.dir = -1; }
      }
    }

    // Landing & auto-bounce upward
    if (player.vy > 0) {
      for (const pl of platforms) {
        if (pl.broken) continue;
        const withinX = player.x + player.w * 0.44 > pl.x && player.x - player.w * 0.44 < pl.x + pl.w;
        if (withinX && prevBottom <= pl.y + 10 && currBottom >= pl.y) {
          player.y = pl.y - player.h / 2;
          player.squash = 0.3;

          if (pl.type === 'spring') {
            pl.springAnim = 1;
            player.vy = -670;
            combo++;
            // 每個彈簧只加分一次，否則原地彈跳就能無限加分
            if (!pl.usedSpring) {
              pl.usedSpring = true;
              addBonus(40);
              addFloat('🚀 超級彈跳! +40', player.x, pl.y - 18, '#4ade80', 1.12);
            }
            spawnParticles(player.x, pl.y, '#4ade80', 14, -100);
            triggerShake(4, 0.12);
            sfx.powerup();
          } else if (pl.type === 'gold') {
            player.vy = -740;
            combo++;
            if (!pl.usedGold) {
              pl.usedGold = true;
              addBonus(120);
              spawnParticles(player.x, pl.y, '#facc15', 18, -120);
              addFloat('💎 黃金飛衝! +120', player.x, pl.y - 20, '#facc15', 1.18);
              triggerShake(5, 0.15);
              sfx.powerup();
            } else {
              sfx.jump();
            }
          } else {
            player.vy = -465;
            if (pl.type === 'fragile') {
              pl.broken = true;
              spawnParticles(pl.x + pl.w / 2, pl.y + 6, '#d97706', 10, 30);
            } else {
              spawnParticles(player.x, pl.y, '#e2e8f0', 6, -30);
            }
            // 連跳只算第一次踩到的平台，在兩塊平台間來回跳不會一直加分
            if (!pl.visited) {
              combo++;
              if (combo >= 5 && combo % 5 === 0) {
                addBonus(50);
                addFloat(`🔥 連跳 x${combo}! +50`, player.x, pl.y - 16, '#fb923c', 1.08);
              }
            }
            sfx.jump();
          }
          pl.visited = true;
          lastLandedId = pl.id;
          break;
        }
      }
    }

    // Camera follows player upward
    const targetCam = Math.max(camY, 210 - player.y);
    camY += (targetCam - camY) * Math.min(1, dt * 10);
    wallScroll = ((-camY) % 24 + 24) % 24;

    if (player.y < highestY) {
      highestY = player.y;
      const newFloor = Math.max(0, Math.floor((HEIGHT - 56 - highestY) / 64));
      if (newFloor > floorCount) {
        floorCount = newFloor;
        score = floorCount * 25 + bonusScore;
        onScore(score);
        if (floorCount > 0 && floorCount % 10 === 0) {
          addFloat(`🏆 登上 ${floorCount}F! +100`, WIDTH / 2, player.y - 34, '#38bdf8', 1.15);
          bonusScore += 100;
          score = floorCount * 25 + bonusScore;
          onScore(score);
          sfx.powerup();
        }
      }
    }

    // Spawn higher platforms & prune below camera
    let minY = Infinity;
    for (const pl of platforms) if (pl.y < minY) minY = pl.y;
    const topWorldY = -camY - 120;
    while (minY > topWorldY) {
      minY -= 62 + Math.random() * 10;
      platforms.push(createPlatform(minY));
    }
    const bottomWorldY = HEIGHT - camY + 50;
    for (let i = platforms.length - 1; i >= 0; i--) {
      if (platforms[i].y > bottomWorldY) platforms.splice(i, 1);
    }

    // Fall off bottom -> Game Over
    if (player.y + camY > HEIGHT + 24) {
      triggerShake(8, 0.25);
      sfx.hurt();
      loop.stop();
      render();
      onGameOver(score, `上樓梯挑戰登上 ${floorCount}F 高空`);
    }
  }

  function update(dt) {
    animTime += dt;
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (player && player.hurtFace > 0) player.hurtFace = Math.max(0, player.hurtFace - dt);
    if (player && player.squash > 0) player.squash = Math.max(0, player.squash - dt * 2.6);
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      if (shakeTimer <= 0) shakeAmp = 0;
    }
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.8);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 280 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 30 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    if (!started) return;

    if (mode === 'down') updateDownMode(dt);
    else updateUpMode(dt);
  }

  function drawPlatform(pl) {
    if (pl.broken) return;
    ctx.save();
    const shakeX = pl.fragileTimer > 0 ? Math.sin(animTime * 65) * 2.5 : 0;
    const x = pl.x + shakeX;
    const y = pl.y;
    const w = pl.w;
    const h = pl.h;

    if (pl.type === 'normal' || pl.type === 'moving') {
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, pl.type === 'moving' ? '#38bdf8' : '#60a5fa');
      grad.addColorStop(1, pl.type === 'moving' ? '#0369a1' : '#1d4ed8');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(x + 4, y + 2, w - 8, 3);
      // Brick joints
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 1;
      for (let bx = x + 22; bx < x + w - 8; bx += 22) {
        ctx.beginPath();
        ctx.moveTo(bx, y + 2);
        ctx.lineTo(bx, y + h - 1);
        ctx.stroke();
      }
    } else if (pl.type === 'spike') {
      // Metal base + sharp silver spikes
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(x, y + 4, w, h - 4, 3);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x + 3, y + h - 3, w - 6, 2);
      const count = Math.floor(w / 11);
      const step = w / count;
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(x + i * step + 1, y + 5);
        ctx.lineTo(x + i * step + step / 2, y - 5);
        ctx.lineTo(x + (i + 1) * step - 1, y + 5);
        ctx.closePath();
        ctx.fill();
      }
    } else if (pl.type === 'spring') {
      const compress = pl.springAnim * 5;
      // Coils
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 14, y + h);
      ctx.lineTo(x + 22, y + 5 + compress);
      ctx.lineTo(x + w - 22, y + h);
      ctx.lineTo(x + w - 14, y + 5 + compress);
      ctx.stroke();
      // Bouncy green pad
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(x, y + compress, w, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#bbf7d0';
      ctx.fillRect(x + 6, y + 1 + compress, w - 12, 2);
    } else if (pl.type === 'convL' || pl.type === 'convR') {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Animated chevrons
      const dir = pl.type === 'convR' ? 1 : -1;
      const offset = ((animTime * 48 * dir) % 18 + 18) % 18;
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let cx = x + 10 + offset * 0.5; cx < x + w - 8; cx += 18) {
        ctx.fillText(dir > 0 ? '▸' : '◂', cx, y + h / 2 + 0.5);
      }
    } else if (pl.type === 'fragile') {
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h - 2, 3);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x + 4, y + 2, w - 8, 3);
      // Cracks
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.45, y + 1);
      ctx.lineTo(x + w * 0.52, y + 6);
      ctx.lineTo(x + w * 0.47, y + h - 3);
      ctx.stroke();
    } else if (pl.type === 'gold') {
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, '#fde047');
      grad.addColorStop(0.5, '#f59e0b');
      grad.addColorStop(1, '#fef08a');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawKid(p) {
    const blinkHide = invulnTimer > 0 && Math.floor(invulnTimer * 18) % 2 === 0;
    if (blinkHide) return;

    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.squash > 0) {
      const sx = 1 + p.squash * 0.28;
      const sy = 1 - p.squash * 0.25;
      ctx.translate(0, p.h / 2);
      ctx.scale(sx, sy);
      ctx.translate(0, -p.h / 2);
    }

    const step = p.onGround ? Math.sin(p.walkPhase) * 4 : 3;

    // Shoes / legs
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-8 + step * 0.4, 10, 7, 6, 2);
    ctx.roundRect(1 - step * 0.4, 10, 7, 6, 2);
    ctx.fill();

    // Blue shorts
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.roundRect(-8, 4, 16, 8, 2);
    ctx.fill();

    // Red-white striped shirt
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(-9, -4, 18, 10, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-8, -1, 16, 2.5);

    // Arms (raised when falling fast)
    const armUp = !p.onGround && p.vy > 120 ? -8 : 0;
    ctx.strokeStyle = '#fed7aa';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9, -1);
    ctx.lineTo(-13, 4 + armUp);
    ctx.moveTo(9, -1);
    ctx.lineTo(13, 4 + armUp);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -10, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Red cap
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, -12, 8.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(p.facing > 0 ? -2 : -11, -14, 13, 3.2);

    // Eyes (look in movement direction, X_X when hurt)
    const ex = p.facing * 2.2;
    ctx.fillStyle = '#0f172a';
    if (p.hurtFace > 0) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4 + ex, -11); ctx.lineTo(-1 + ex, -8);
      ctx.moveTo(-1 + ex, -11); ctx.lineTo(-4 + ex, -8);
      ctx.moveTo(2 + ex, -11); ctx.lineTo(5 + ex, -8);
      ctx.moveTo(5 + ex, -11); ctx.lineTo(2 + ex, -8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-2.5 + ex, -9.5, 1.5, 0, Math.PI * 2);
      ctx.arc(3 + ex, -9.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Rosy cheeks
      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.beginPath();
      ctx.arc(-5 + ex, -7.2, 1.6, 0, Math.PI * 2);
      ctx.arc(5.5 + ex, -7.2, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * shakeAmp * 2, (Math.random() - 0.5) * shakeAmp * 2);
    }

    // Background gradient
    const bg = ctx.createLinearGradient(0, HUD_H, 0, HEIGHT);
    if (mode === 'down') {
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#1e293b');
    } else {
      if (floorCount < 15) {
        bg.addColorStop(0, '#0369a1');
        bg.addColorStop(1, '#38bdf8');
      } else if (floorCount < 35) {
        bg.addColorStop(0, '#4c1d95');
        bg.addColorStop(1, '#f97316');
      } else {
        bg.addColorStop(0, '#090d16');
        bg.addColorStop(1, '#312e81');
      }
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Side brick walls
    ctx.fillStyle = mode === 'down' ? '#334155' : '#475569';
    ctx.fillRect(0, HUD_H, WALL_W, HEIGHT - HUD_H);
    ctx.fillRect(WIDTH - WALL_W, HUD_H, WALL_W, HEIGHT - HUD_H);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.5;
    for (let y = HUD_H - 24 + wallScroll; y < HEIGHT; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y); ctx.lineTo(WALL_W, y);
      ctx.moveTo(WIDTH - WALL_W, y); ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    // World space (camera offset in 'up' mode)
    ctx.save();
    if (mode === 'up') ctx.translate(0, Math.round(camY));

    for (const pl of platforms) drawPlatform(pl);
    if (player) drawKid(player);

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
    ctx.textAlign = 'center';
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
    ctx.restore();

    // Ceiling metallic spikes in 'down' mode
    if (mode === 'down') {
      const spikeW = 14;
      for (let sx = PLAY_LEFT; sx < PLAY_RIGHT; sx += spikeW) {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(sx, HUD_H);
        ctx.lineTo(sx + spikeW / 2, HUD_H + SPIKE_H);
        ctx.lineTo(sx + spikeW, HUD_H);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(sx + spikeW / 2, HUD_H);
        ctx.lineTo(sx + spikeW / 2, HUD_H + SPIKE_H);
        ctx.lineTo(sx + spikeW, HUD_H);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Hit flash
    if (flashAlpha > 0) {
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.globalAlpha = 1;
    }

    // Top HUD bar
    ctx.fillStyle = 'rgba(9, 13, 22, 0.94)';
    ctx.fillRect(0, 0, WIDTH, HUD_H);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.fillRect(0, HUD_H - 1, WIDTH, 1);

    // Floor indicator
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      mode === 'down' ? `B${String(floorCount).padStart(3, '0')}F` : `${String(floorCount).padStart(3, '0')}F`,
      12,
      22
    );

    // HP Bar (down mode) or Combo (up mode)
    if (mode === 'down') {
      const barX = 76;
      const barY = 16;
      const segW = 10;
      for (let i = 0; i < MAX_HP; i++) {
        ctx.fillStyle = i < hp ? (hp <= 4 ? '#f43f5e' : '#4ade80') : 'rgba(148, 163, 184, 0.22)';
        ctx.beginPath();
        ctx.roundRect(barX + i * (segW + 2), barY, segW, 12, 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = combo >= 5 ? '#fb923c' : '#38bdf8';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(combo >= 2 ? `🔥 連跳 x${combo}` : '⬆️ 向上挑戰模式', WIDTH / 2 - 14, 22);
    }

    // Top-right Mode Switch Pill
    const hb = MODE_BTNS.hudSwitch;
    ctx.fillStyle = mode === 'down' ? '#0284c7' : '#f97316';
    ctx.beginPath();
    ctx.roundRect(hb.x, hb.y, hb.w, hb.h, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(mode === 'down' ? '切⬆️上樓' : '切⬇️下樓', hb.x + hb.w / 2, hb.y + hb.h / 2 + 0.5);

    // Start overlay (lets player pick mode or tap to begin)
    if (!started) {
      ctx.fillStyle = 'rgba(9, 13, 22, 0.72)';
      ctx.fillRect(0, HUD_H, WIDTH, HEIGHT - HUD_H);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🪜 小朋友上下樓梯', WIDTH / 2, 178);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '13px sans-serif';
      ctx.fillText(
        mode === 'down' ? '閃避尖刺與翻板，一路挑戰地下百層！' : '自動彈跳往上衝，踩彈簧與黃金梯飛上星空！',
        WIDTH / 2,
        212
      );
      ctx.fillText('按住畫面左／右半側或 ← / → 移動', WIDTH / 2, 236);

      // Mode selector buttons
      const drawModeBtn = (rect, label, active, color) => {
        ctx.fillStyle = active ? color : 'rgba(30, 41, 59, 0.9)';
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
        ctx.fill();
        ctx.strokeStyle = active ? '#ffffff' : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = active ? 2 : 1;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
      };
      drawModeBtn(MODE_BTNS.down, '⬇️ 下樓梯', mode === 'down', '#0284c7');
      drawModeBtn(MODE_BTNS.up, '⬆️ 上樓梯', mode === 'up', '#f97316');

      const pulse = 0.65 + 0.35 * Math.sin(animTime * 5);
      ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('點擊空白處或按方向鍵開始！', WIDTH / 2, 354);
    }

    ctx.restore();
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame(false);
      loop.start();
    },
    pause() {
      input.left = false;
      input.right = false;
      pointerDir = 0;
      activePointerId = null;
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
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (action === 'left' || action === 'right') {
        input[action] = pressed;
        if (pressed && !started && loop.isRunning() && !loop.isPaused()) {
          started = true;
          sfx.coin();
        }
      } else if (action === 'action' && pressed && !started && loop.isRunning() && !loop.isPaused()) {
        started = true;
        sfx.coin();
      }
    }
  };
}
