import { createRetroCanvas } from '../_shared/canvas.js';
import { createChiptuneAudio } from './audio.js';
import { LEVELS, TILE, COLS, ROWS, WIDTH, HEIGHT } from './levels.js';
import { drawPixelSprite } from './sprites.js';

/**
 * 經典紅白機 8-bit 橫向平台動作過關遊戲：泡泡龍 (Bubble Bobble)
 * - 邏輯解析度 256x224 + pixelated 整數感縮放
 * - 固定時間步長 (1/60s) 物理更新
 * - 單向平台、垂直循環通道、踩泡高跳、困敵連鎖爆破、閃電泡泡、Hurry Up 幽靈與 8 關卡
 */
export function createFcBubbleBobbleGame(context) {
  const { container, onScore, onGameOver, getHighScore } = context;

  const FIXED_DT = 1 / 60;
  const GRAVITY = 420;
  const MAX_FALL = 210;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const audio = createChiptuneAudio();

  let screenState = 'title'; // 'title' | 'playing' | 'clear'
  let stageIdx = 0;
  let score = 0;
  let highScore = 0;
  let lives = 3;
  let stageTimer = 0;
  let hurryTriggered = false;
  let ghostSpawned = false;
  let clearTimer = 0;

  let player = null;
  let enemies = [];
  let bubbles = [];
  let projectiles = []; // enemy boulders & lightning bolts
  let items = []; // fruits & powerups
  let popups = []; // floating score texts
  let ghost = null;

  let rafId = null;
  let lastTs = 0;
  let accumulator = 0;
  let paused = false;
  let running = false;

  const input = { left: false, right: false, up: false };
  let jumpBuffer = 0;

  function tileAt(r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return '.';
    return LEVELS[stageIdx].map[r][c];
  }

  function isSolidWall(r, c) {
    return tileAt(r, c) === '#';
  }

  function isPlatform(r, c) {
    const ch = tileAt(r, c);
    return ch === '=' || ch === '#';
  }

  function spawnPlayer(keepPowerups = false) {
    const prevSpeed = keepPowerups && player ? player.speedMult : 1;
    const prevCandy = keepPowerups && player ? player.candy : false;
    player = {
      x: 32,
      y: HEIGHT - 34,
      w: 14,
      h: 14,
      vx: 0,
      vy: 0,
      dir: 1,
      onGround: false,
      invuln: 2.0,
      spitCooldown: 0,
      speedMult: prevSpeed,
      candy: prevCandy
    };
  }

  function loadStage(idx, keepPowerups = true) {
    stageIdx = idx % LEVELS.length;
    const lvl = LEVELS[stageIdx];
    stageTimer = 0;
    hurryTriggered = false;
    ghostSpawned = false;
    ghost = null;
    bubbles = [];
    projectiles = [];
    items = [];
    popups = [];

    spawnPlayer(keepPowerups);

    enemies = lvl.enemies.map((e) => ({
      type: e.type,
      x: e.x,
      y: e.y,
      w: 14,
      h: 14,
      vx: (Math.random() < 0.5 ? -1 : 1) * (e.type === 'hopper' ? 48 : 38),
      vy: 0,
      dir: 1,
      onGround: false,
      angry: false,
      aiTimer: 0.8 + Math.random() * 1.4,
      shootTimer: 1.8 + Math.random() * 1.5
    }));

    // Spawn a special powerup occasionally from stage 2+
    if (stageIdx >= 1) {
      items.push({
        kind: stageIdx % 2 === 1 ? 'shoe' : 'candy',
        x: WIDTH / 2 - 6,
        y: 64,
        vy: 0,
        ttl: 18
      });
    }

    audio.startBgm(false);
  }

  function startNewGame() {
    score = 0;
    highScore = Math.max(highScore, Number(getHighScore?.() || 0));
    lives = 3;
    screenState = 'playing';
    onScore(0);
    loadStage(0, false);
  }

  function addScore(pts, x = null, y = null) {
    score += pts;
    if (score > highScore) highScore = score;
    onScore(score);
    if (x !== null && y !== null) {
      popups.push({ text: String(pts), x, y, ttl: 0.75 });
    }
  }

  function spitBubble() {
    if (screenState === 'title') {
      startNewGame();
      return;
    }
    if (screenState !== 'playing' || !player || player.spitCooldown > 0) return;

    const isLightning = Math.random() < 0.12;
    bubbles.push({
      x: player.x + (player.dir > 0 ? 12 : -10),
      y: player.y + 1,
      r: 7,
      vx: player.dir * (player.candy ? 210 : 165),
      vy: 0,
      phase: 'spit', // 'spit' | 'float'
      spitTime: player.candy ? 0.52 : 0.36,
      ttl: 11,
      trapped: null,
      escapeTimer: 7.5,
      lightning: isLightning
    });
    player.spitCooldown = player.candy ? 0.16 : 0.28;
    audio.spit();
  }

  function moveEntityHorizontal(ent, dt) {
    ent.x += ent.vx * dt;
    const topR = Math.floor((ent.y + 2) / TILE);
    const botR = Math.floor((ent.y + ent.h - 2) / TILE);

    if (ent.vx < 0) {
      const col = Math.floor(ent.x / TILE);
      if (isSolidWall(topR, col) || isSolidWall(botR, col)) {
        ent.x = (col + 1) * TILE;
        return true;
      }
    } else if (ent.vx > 0) {
      const col = Math.floor((ent.x + ent.w) / TILE);
      if (isSolidWall(topR, col) || isSolidWall(botR, col)) {
        ent.x = col * TILE - ent.w;
        return true;
      }
    }
    return false;
  }

  function moveEntityVertical(ent, dt) {
    const prevBot = ent.y + ent.h;
    ent.vy = Math.min(MAX_FALL, ent.vy + GRAVITY * dt);
    ent.y += ent.vy * dt;
    ent.onGround = false;

    const leftC = Math.floor((ent.x + 2) / TILE);
    const rightC = Math.floor((ent.x + ent.w - 2) / TILE);

    if (ent.vy >= 0) {
      const nextBot = ent.y + ent.h;
      const r = Math.floor(nextBot / TILE);
      const prevR = Math.floor((prevBot - 1) / TILE);
      if (r !== prevR || nextBot >= HEIGHT) {
        if (isPlatform(r, leftC) || isPlatform(r, rightC)) {
          ent.y = r * TILE - ent.h;
          ent.vy = 0;
          ent.onGround = true;
        }
      }
    } else {
      const r = Math.floor(ent.y / TILE);
      if (isSolidWall(r, leftC) || isSolidWall(r, rightC)) {
        ent.y = (r + 1) * TILE;
        ent.vy = 0;
      }
    }

    // Classic vertical wrap-around channel
    if (ent.y > HEIGHT) {
      ent.y = -ent.h + 2;
    }
  }

  function spawnFruitFromEnemy(x, y) {
    const fruits = [
      { emoji: '🍒', pts: 200 },
      { emoji: '🍌', pts: 350 },
      { emoji: '🍉', pts: 500 },
      { emoji: '🍰', pts: 800 },
      { emoji: '💎', pts: 1200 }
    ];
    const pick = fruits[Math.floor(Math.random() * fruits.length)];
    items.push({
      kind: 'fruit',
      emoji: pick.emoji,
      pts: pick.pts,
      x: Math.max(18, Math.min(WIDTH - 30, x)),
      y: Math.max(20, Math.min(HEIGHT - 32, y)),
      vy: -90,
      ttl: 12
    });
  }

  function popBubbleChain(startBubble) {
    const queue = [startBubble];
    const popped = new Set([startBubble]);

    while (queue.length > 0) {
      const curr = queue.shift();
      for (const other of bubbles) {
        if (!popped.has(other) && Math.hypot(other.x - curr.x, other.y - curr.y) < 26) {
          if (other.trapped || curr.trapped) {
            popped.add(other);
            queue.push(other);
          }
        }
      }
    }

    let enemyCount = 0;
    for (const b of popped) {
      if (b.lightning) {
        projectiles.push({ kind: 'bolt', x: b.x, y: b.y, vx: -180, vy: 0, ttl: 1.5 });
        projectiles.push({ kind: 'bolt', x: b.x, y: b.y, vx: 180, vy: 0, ttl: 1.5 });
      }
      if (b.trapped) {
        enemyCount++;
        spawnFruitFromEnemy(b.x, b.y);
      } else {
        addScore(10);
      }
    }

    if (enemyCount > 0) {
      const chainBonus = enemyCount >= 2 ? 1000 * Math.pow(2, Math.min(3, enemyCount - 2)) : 500;
      addScore(chainBonus, startBubble.x, startBubble.y);
      audio.pop(enemyCount);
    } else {
      audio.pop(1);
    }

    bubbles = bubbles.filter((b) => !popped.has(b));
  }

  function hurtPlayer() {
    if (!player || player.invuln > 0) return;
    lives--;
    audio.hurt();
    if (lives <= 0) {
      running = false;
      audio.stopBgm();
      cancelLoop();
      render();
      onGameOver(score, `到達 ${LEVELS[stageIdx].name}`);
      return;
    }
    spawnPlayer(false);
  }

  function fixedUpdate(dt) {
    if (screenState === 'title') return;

    if (screenState === 'clear') {
      clearTimer -= dt;
      if (clearTimer <= 0) {
        screenState = 'playing';
        loadStage(stageIdx + 1, true);
      }
      return;
    }

    const lvl = LEVELS[stageIdx];
    stageTimer += dt;

    // Hurry Up! & Baron Von Blubba ghost
    if (!hurryTriggered && stageTimer >= 28) {
      hurryTriggered = true;
      audio.hurry();
      audio.startBgm(true);
      enemies.forEach((e) => (e.angry = true));
    }
    if (!ghostSpawned && stageTimer >= 42) {
      ghostSpawned = true;
      ghost = { x: WIDTH - 28, y: 24, w: 14, h: 14 };
      audio.hurry();
    }

    // Popups
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 18 * dt;
      popups[i].ttl -= dt;
      if (popups[i].ttl <= 0) popups.splice(i, 1);
    }

    // Player movement
    if (player) {
      if (player.invuln > 0) player.invuln -= dt;
      if (player.spitCooldown > 0) player.spitCooldown -= dt;
      if (jumpBuffer > 0) jumpBuffer -= dt;

      const moveSpeed = 94 * player.speedMult;
      if (input.left) {
        player.vx = -moveSpeed;
        player.dir = -1;
      } else if (input.right) {
        player.vx = moveSpeed;
        player.dir = 1;
      } else {
        player.vx = 0;
      }

      if ((input.up || jumpBuffer > 0) && player.onGround) {
        player.vy = -215;
        player.onGround = false;
        jumpBuffer = 0;
        audio.jump();
      }

      moveEntityHorizontal(player, dt);
      moveEntityVertical(player, dt);
    }

    // Ghost chasing player
    if (ghost && player) {
      const dx = player.x - ghost.x;
      const dy = player.y - ghost.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      ghost.x += (dx / dist) * 48 * dt;
      ghost.y += (dy / dist) * 48 * dt;
      if (Math.hypot(player.x - ghost.x, player.y - ghost.y) < 12) {
        hurtPlayer();
        if (!running) return;
      }
    }

    // Bubbles physics & collisions
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.ttl -= dt;

      if (b.phase === 'spit') {
        b.spitTime -= dt;
        b.x += b.vx * dt;
        if (b.x < TILE + b.r) {
          b.x = TILE + b.r;
          b.phase = 'float';
        } else if (b.x > WIDTH - TILE - b.r) {
          b.x = WIDTH - TILE - b.r;
          b.phase = 'float';
        }
        if (b.spitTime <= 0) b.phase = 'float';

        // Trap enemies during spit
        if (!b.trapped) {
          for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            if (Math.hypot(b.x - (e.x + 7), b.y - (e.y + 7)) < 13) {
              b.trapped = e.type;
              b.phase = 'float';
              b.escapeTimer = 7.5;
              enemies.splice(j, 1);
              audio.pop(1);
              break;
            }
          }
        }
      } else {
        // Wind field convergence
        b.x += (lvl.wind.x + (WIDTH / 2 - b.x) * 0.18) * dt;
        b.y += lvl.wind.y * dt;
        b.x = Math.max(TILE + b.r, Math.min(WIDTH - TILE - b.r, b.x));
        if (b.y < TILE + b.r) b.y = TILE + b.r + Math.sin(stageTimer * 4 + i) * 1.2;
      }

      // Trapped enemy escapes angry
      if (b.trapped) {
        b.escapeTimer -= dt;
        if (b.escapeTimer <= 0) {
          enemies.push({
            type: b.trapped,
            x: b.x - 7,
            y: b.y - 7,
            w: 14,
            h: 14,
            vx: 55,
            vy: -40,
            dir: 1,
            onGround: false,
            angry: true,
            aiTimer: 1,
            shootTimer: 1.5
          });
          bubbles.splice(i, 1);
          continue;
        }
      } else if (b.ttl <= 0) {
        bubbles.splice(i, 1);
        continue;
      }

      // Player interaction with bubble (Bounce or Pop)
      if (player) {
        const px = player.x + player.w / 2;
        const py = player.y + player.h / 2;
        if (Math.hypot(px - b.x, py - b.y) < 13) {
          if (!b.trapped && input.up && player.vy >= 0 && py < b.y + 2) {
            // Bubble Bounce!
            player.vy = -215;
            audio.jump();
          } else {
            popBubbleChain(b);
            break;
          }
        }
      }
    }

    // Enemies AI
    for (const e of enemies) {
      const spd = (e.type === 'hopper' ? 50 : 38) * (e.angry ? 1.55 : 1);
      e.vx = Math.sign(e.vx || 1) * spd;
      e.dir = Math.sign(e.vx);
      const hitWall = moveEntityHorizontal(e, dt);
      if (hitWall) e.vx *= -1;
      moveEntityVertical(e, dt);

      e.aiTimer -= dt;
      if (e.type === 'hopper' && e.onGround && e.aiTimer <= 0) {
        e.vy = -210;
        if (player) e.vx = (player.x < e.x ? -1 : 1) * spd;
        e.aiTimer = e.angry ? 0.9 : 1.5;
      } else if (e.onGround && e.aiTimer <= 0 && Math.random() < 0.4) {
        e.vy = -190;
        e.aiTimer = 1.6 + Math.random();
      }

      if (e.type === 'maita') {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && player) {
          const dir = player.x < e.x ? -1 : 1;
          projectiles.push({ kind: 'rock', x: e.x + 7, y: e.y + 7, vx: dir * 110, vy: 0, ttl: 3 });
          e.shootTimer = e.angry ? 1.5 : 2.6;
        }
      }

      if (player && Math.hypot(player.x - e.x, player.y - e.y) < 12) {
        hurtPlayer();
        if (!running) return;
      }
    }

    // Projectiles (rocks & lightning bolts)
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx * dt;
      p.ttl -= dt;
      if (p.ttl <= 0 || p.x < 0 || p.x > WIDTH) {
        projectiles.splice(i, 1);
        continue;
      }
      if (p.kind === 'rock' && player && Math.hypot(player.x + 7 - p.x, player.y + 7 - p.y) < 10) {
        projectiles.splice(i, 1);
        hurtPlayer();
        if (!running) return;
      } else if (p.kind === 'bolt') {
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (Math.hypot(e.x + 7 - p.x, e.y + 7 - p.y) < 13) {
            spawnFruitFromEnemy(e.x, e.y);
            addScore(500, e.x, e.y);
            enemies.splice(j, 1);
          }
        }
      }
    }

    // Items (fruits & powerups)
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.ttl -= dt;
      if (it.ttl <= 0) {
        items.splice(i, 1);
        continue;
      }
      const prevBot = it.y + 12;
      it.vy = Math.min(MAX_FALL, it.vy + GRAVITY * dt);
      it.y += it.vy * dt;
      const r = Math.floor((it.y + 12) / TILE);
      const prevR = Math.floor((prevBot - 1) / TILE);
      const c = Math.floor((it.x + 6) / TILE);
      if (it.vy >= 0 && r !== prevR && isPlatform(r, c)) {
        it.y = r * TILE - 12;
        it.vy = 0;
      }
      if (it.y > HEIGHT) it.y = 0;

      if (player && Math.hypot(player.x + 7 - (it.x + 6), player.y + 7 - (it.y + 6)) < 14) {
        if (it.kind === 'shoe') {
          player.speedMult = 1.35;
          addScore(500, it.x, it.y);
          audio.powerup();
        } else if (it.kind === 'candy') {
          player.candy = true;
          addScore(500, it.x, it.y);
          audio.powerup();
        } else {
          addScore(it.pts, it.x, it.y);
          audio.fruit();
        }
        items.splice(i, 1);
      }
    }

    // Check stage clear (all enemies & trapped bubbles cleared)
    const trappedCount = bubbles.filter((b) => b.trapped).length;
    if (enemies.length === 0 && trappedCount === 0) {
      screenState = 'clear';
      clearTimer = 1.8;
      addScore(1000, WIDTH / 2, HEIGHT / 2);
      audio.stopBgm();
      audio.clear();
    }
  }

  function render() {
    ctx.fillStyle = '#070a14';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const lvl = LEVELS[stageIdx];

    // Draw platforms & walls (pixel brick style)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = lvl.map[r][c];
        if (ch === '.' || !ch) continue;
        const x = c * TILE;
        const y = r * TILE;
        ctx.fillStyle = ch === '#' ? lvl.color : lvl.color;
        ctx.fillRect(x, y, TILE, ch === '=' ? 7 : TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(x, y + (ch === '=' ? 5 : TILE - 3), TILE, 2);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x + 1, y + 1, TILE - 2, 1);
      }
    }

    // Items
    for (const it of items) {
      if (it.kind === 'shoe') drawPixelSprite(ctx, 'shoe', it.x, it.y, 12, 10);
      else if (it.kind === 'candy') drawPixelSprite(ctx, 'candy', it.x, it.y, 14, 8);
      else {
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(it.emoji, it.x, it.y);
      }
    }

    // Enemies
    for (const e of enemies) {
      const spr =
        e.type === 'hopper' ? 'hopper' : e.type === 'maita' ? 'maita' : e.angry ? 'zenchanAngry' : 'zenchan';
      drawPixelSprite(ctx, spr, e.x, e.y, 14, 14, e.dir < 0);
    }

    // Ghost
    if (ghost) {
      drawPixelSprite(ctx, 'ghost', ghost.x, ghost.y, 16, 16);
    }

    // Player
    if (player && (player.invuln <= 0 || Math.floor(player.invuln * 12) % 2 === 0)) {
      drawPixelSprite(ctx, 'bub', player.x, player.y, 14, 14, player.dir < 0);
    }

    // Bubbles
    for (const b of bubbles) {
      ctx.save();
      let stroke = b.lightning ? '#facc15' : '#38bdf8';
      if (b.trapped) {
        stroke = b.escapeTimer < 2.5 && Math.floor(b.escapeTimer * 8) % 2 === 0 ? '#ef4444' : '#22c55e';
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.fillStyle = b.lightning ? 'rgba(250,204,21,0.22)' : 'rgba(56,189,248,0.18)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (b.trapped) {
        const spr = b.trapped === 'hopper' ? 'hopper' : b.trapped === 'maita' ? 'maita' : 'zenchan';
        drawPixelSprite(ctx, spr, b.x - 5, b.y - 5, 10, 10);
      } else if (b.lightning) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(b.x - 1, b.y - 4, 2, 8);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillRect(b.x - 4, b.y - 4, 2, 2);
      }
      ctx.restore();
    }

    // Projectiles
    for (const p of projectiles) {
      if (p.kind === 'rock') {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      } else {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(p.x - 6, p.y - 2, 12, 4);
      }
    }

    // Score popups
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    for (const pop of popups) {
      ctx.fillText(pop.text, pop.x, pop.y);
    }

    // Top HUD bar
    ctx.fillStyle = 'rgba(7, 10, 20, 0.78)';
    ctx.fillRect(0, 0, WIDTH, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${lvl.name}  ❤️${Math.max(0, lives)}`, 6, 3);
    ctx.textAlign = 'right';
    ctx.fillText(`HI ${highScore}`, WIDTH - 6, 3);

    if (hurryTriggered && screenState === 'playing') {
      ctx.fillStyle = Math.floor(stageTimer * 6) % 2 === 0 ? '#ef4444' : '#facc15';
      ctx.textAlign = 'center';
      ctx.fillText('HURRY UP!', WIDTH / 2, 3);
    }

    // Title screen overlay
    if (screenState === 'title') {
      ctx.fillStyle = 'rgba(7, 10, 20, 0.82)';
      ctx.fillRect(24, 34, WIDTH - 48, HEIGHT - 68);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 34, WIDTH - 48, HEIGHT - 68);

      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BUBBLE BOBBLE', WIDTH / 2, 54);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('FC 8-BIT 經典泡泡龍', WIDTH / 2, 76);

      drawPixelSprite(ctx, 'bub', WIDTH / 2 - 12, 92, 24, 24);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '8px sans-serif';
      ctx.fillText('←→ / AD：移動　↑ / W：跳躍(按住踩泡高跳)', WIDTH / 2, 128);
      ctx.fillText('空白鍵 / Z / 點擊：吐泡泡困敵並連鎖爆破', WIDTH / 2, 142);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('▶ 點擊畫面或按空白鍵開始 ◀', WIDTH / 2, 166);
    } else if (screenState === 'clear') {
      ctx.fillStyle = 'rgba(7, 10, 20, 0.72)';
      ctx.fillRect(52, 88, WIDTH - 104, 48);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('STAGE CLEAR!', WIDTH / 2, 104);
    }
  }

  function loop(ts) {
    if (!running || paused) return;
    if (!lastTs) lastTs = ts;
    const frameDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    accumulator += frameDt;
    while (accumulator >= FIXED_DT) {
      fixedUpdate(FIXED_DT);
      if (!running) return;
      accumulator -= FIXED_DT;
    }

    render();
    rafId = requestAnimationFrame(loop);
  }

  function cancelLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  const onPointerDown = (e) => {
    if (!running || paused) return;
    if (screenState === 'title') {
      startNewGame();
      return;
    }
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    if (y < 40) {
      spitBubble();
    } else if (x < WIDTH * 0.33) {
      input.left = true;
    } else if (x > WIDTH * 0.67) {
      input.right = true;
    } else {
      spitBubble();
    }
  };

  const onPointerUp = () => {
    input.left = false;
    input.right = false;
  };

  const onKeyExtra = (e) => {
    if (!running || paused) return;
    if (e.code === 'KeyZ') {
      e.preventDefault();
      spitBubble();
    } else if (e.code === 'KeyM') {
      audio.setMuted(!audio.isMuted());
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyExtra);

  return {
    start() {
      cancelLoop();
      audio.stopBgm();
      highScore = Number(getHighScore?.() || 0);
      screenState = 'title';
      stageIdx = 0;
      score = 0;
      lives = 3;
      input.left = false;
      input.right = false;
      input.up = false;
      running = true;
      paused = false;
      lastTs = 0;
      accumulator = 0;
      onScore(0);
      render();
      rafId = requestAnimationFrame(loop);
    },
    pause() {
      paused = true;
      input.left = false;
      input.right = false;
      input.up = false;
      audio.stopBgm();
      cancelLoop();
    },
    resume() {
      if (!running || !paused) return;
      paused = false;
      lastTs = 0;
      if (screenState === 'playing') audio.startBgm(hurryTriggered);
      rafId = requestAnimationFrame(loop);
    },
    destroy() {
      running = false;
      paused = false;
      audio.stopBgm();
      cancelLoop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyExtra);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!running || paused) return;
      if (screenState === 'title' && pressed && (action === 'action' || action === 'up')) {
        startNewGame();
        return;
      }
      if (action === 'left') input.left = pressed;
      else if (action === 'right') input.right = pressed;
      else if (action === 'up') {
        input.up = pressed;
        if (pressed) jumpBuffer = 0.12;
      } else if (action === 'action' && pressed) {
        spitBubble();
      }
    }
  };
}
