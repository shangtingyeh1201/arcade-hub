import { createRetroCanvas } from '../_shared/canvas.js';
import { createChiptuneAudio } from './audio.js';
import { LEVELS, TILE, COLS, ROWS, WIDTH, HEIGHT } from './levels.js';
import { drawPixelSprite } from './sprites.js';

/**
 * 經典紅白機 8-bit 橫向平台動作過關遊戲：泡泡龍 (Bubble Bobble)
 * - 參考 D:\泡泡龍\js\arcade\：3D 立體像素磚牆、E-X-T-E-N-D 字母泡泡加命、全螢幕閃電光束、粒子爆破與掃描線
 */
export function createFcBubbleBobbleGame(context) {
  const { container, onScore, onGameOver, getHighScore } = context;

  const FIXED_DT = 1 / 60;
  const GRAVITY = 420;
  const MAX_FALL = 210;
  const EXTEND_LETTERS = ['E', 'X', 'T', 'E', 'N', 'D'];
  const EXTEND_COLORS = ['#39ff14', '#ffe600', '#ff4ca3', '#00d9ff', '#ff7300', '#c75cff'];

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
  let shakeTime = 0;
  let extendCollected = [false, false, false, false, false, false];
  let extendSpawnTimer = 9;

  let player = null;
  let enemies = [];
  let bubbles = [];
  let projectiles = [];
  let lightningBeams = [];
  let particles = [];
  let items = [];
  let popups = [];
  let ghost = null;

  let rafId = null;
  let lastTs = 0;
  let accumulator = 0;
  let paused = false;
  let running = false;

  const input = { left: false, right: false, up: false, fire: false };
  let jumpBuffer = 0;
  let gatherTimer = 0; // 清場後留給玩家撿水果的時間
  const touchDirs = new Map(); // pointerId -> 'left' | 'right'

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
    lightningBeams = [];
    particles = [];
    items = [];
    popups = [];
    extendSpawnTimer = 8;
    gatherTimer = 0;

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
    extendCollected = [false, false, false, false, false, false];
    screenState = 'playing';
    onScore(0);
    loadStage(0, false);
  }

  function addScore(pts, x = null, y = null, color = '#39ff14') {
    score += pts;
    if (score > highScore) highScore = score;
    onScore(score);
    if (x !== null && y !== null) {
      popups.push({ text: String(pts), x, y, color, ttl: 0.85 });
    }
  }

  function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 90;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 0.4 });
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
      phase: 'spit',
      spitTime: player.candy ? 0.52 : 0.36,
      ttl: 11,
      trapped: null,
      escapeTimer: 7.5,
      lightning: isLightning,
      extendIdx: -1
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

    if (ent.y > HEIGHT) ent.y = -ent.h + 2;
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
      spawnParticles(b.x, b.y, b.lightning ? '#facc15' : '#38bdf8', 6);
      if (b.extendIdx >= 0) {
        extendCollected[b.extendIdx] = true;
        addScore(500, b.x, b.y, EXTEND_COLORS[b.extendIdx]);
        audio.powerup();
        if (extendCollected.every(Boolean)) {
          lives++;
          extendCollected = [false, false, false, false, false, false];
          enemies = [];
          addScore(3000, WIDTH / 2, HEIGHT / 2, '#ffe600');
          screenState = 'clear';
          clearTimer = 1.8;
          audio.stopBgm();
          audio.clear();
        }
      } else if (b.lightning) {
        lightningBeams.push({ y: b.y, life: 0.25 });
        shakeTime = 0.22;
        projectiles.push({ kind: 'bolt', x: b.x, y: b.y, vx: -240, vy: 0, ttl: 1.4 });
        projectiles.push({ kind: 'bolt', x: b.x, y: b.y, vx: 240, vy: 0, ttl: 1.4 });
      }
      if (b.trapped) {
        enemyCount++;
        spawnFruitFromEnemy(b.x, b.y);
      } else if (b.extendIdx < 0) {
        addScore(10);
      }
    }

    if (enemyCount > 0) {
      const chainBonus = enemyCount >= 2 ? 1000 * Math.pow(2, Math.min(3, enemyCount - 2)) : 500;
      addScore(chainBonus, startBubble.x, startBubble.y, '#ffe600');
      if (enemyCount >= 2) shakeTime = 0.18;
      audio.pop(enemyCount);
    } else {
      audio.pop(1);
    }

    bubbles = bubbles.filter((b) => !popped.has(b));
  }

  function hurtPlayer() {
    if (!player || player.invuln > 0) return;
    lives--;
    shakeTime = 0.22;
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
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = lightningBeams.length - 1; i >= 0; i--) {
      lightningBeams[i].life -= dt;
      if (lightningBeams[i].life <= 0) lightningBeams.splice(i, 1);
    }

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

    // Spawn occasional E-X-T-E-N-D bubble from bottom wrap hole
    extendSpawnTimer -= dt;
    if (extendSpawnTimer <= 0) {
      extendSpawnTimer = 11;
      const missing = extendCollected.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      if (missing.length > 0) {
        const idx = missing[Math.floor(Math.random() * missing.length)];
        bubbles.push({
          x: WIDTH / 2 + (Math.random() * 40 - 20),
          y: HEIGHT - 16,
          r: 8,
          vx: 0,
          vy: 0,
          phase: 'float',
          spitTime: 0,
          ttl: 14,
          trapped: null,
          escapeTimer: 10,
          lightning: false,
          extendIdx: idx
        });
      }
    }

    if (gatherTimer === 0 && !hurryTriggered && stageTimer >= 28) {
      hurryTriggered = true;
      audio.hurry();
      audio.startBgm(true);
      enemies.forEach((e) => (e.angry = true));
    }
    if (gatherTimer === 0 && !ghostSpawned && stageTimer >= 42) {
      ghostSpawned = true;
      ghost = { x: WIDTH - 28, y: 24, w: 14, h: 14 };
      audio.hurry();
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 18 * dt;
      popups[i].ttl -= dt;
      if (popups[i].ttl <= 0) popups.splice(i, 1);
    }

    if (player) {
      if (player.invuln > 0) player.invuln -= dt;
      if (player.spitCooldown > 0) player.spitCooldown -= dt;
      if (input.fire) spitBubble();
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

        if (!b.trapped && b.extendIdx < 0) {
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
        b.x += (lvl.wind.x + (WIDTH / 2 - b.x) * 0.18) * dt;
        b.y += lvl.wind.y * dt;
        b.x = Math.max(TILE + b.r, Math.min(WIDTH - TILE - b.r, b.x));
        if (b.y < TILE + b.r) b.y = TILE + b.r + Math.sin(stageTimer * 4 + i) * 1.2;
      }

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

      // 剛吐出的泡泡還在飛行，不能被自己碰破
      if (player && b.phase !== 'spit') {
        const px = player.x + player.w / 2;
        const py = player.y + player.h / 2;
        if (Math.hypot(px - b.x, py - b.y) < 13) {
          if (!b.trapped && b.extendIdx < 0 && input.up && player.vy >= 0 && py < b.y + 2) {
            player.vy = -215;
            audio.jump();
          } else {
            popBubbleChain(b);
            break;
          }
        }
      }
    }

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
          if (Math.hypot(e.x + 7 - p.x, e.y + 7 - p.y) < 14) {
            spawnFruitFromEnemy(e.x, e.y);
            addScore(500, e.x, e.y, '#00d9ff');
            enemies.splice(j, 1);
          }
        }
      }
    }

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
          addScore(500, it.x, it.y, '#f472b6');
          audio.powerup();
        } else if (it.kind === 'candy') {
          player.candy = true;
          addScore(500, it.x, it.y, '#38bdf8');
          audio.powerup();
        } else {
          addScore(it.pts, it.x, it.y);
          audio.fruit();
        }
        items.splice(i, 1);
      }
    }

    const trappedCount = bubbles.filter((b) => b.trapped).length;
    if (enemies.length === 0 && trappedCount === 0 && screenState === 'playing') {
      if (gatherTimer === 0) {
        ghost = null;
        projectiles = projectiles.filter((p) => p.kind !== 'rock');
      }
      gatherTimer += dt;
      if (gatherTimer < 4 && items.some((it) => it.kind === 'fruit')) return;
      screenState = 'clear';
      clearTimer = 1.8;
      addScore(1000, WIDTH / 2, HEIGHT / 2, '#ffe600');
      audio.stopBgm();
      audio.clear();
    }
  }

  function draw3DBrick(x, y, h, br) {
    ctx.fillStyle = br.base;
    ctx.fillRect(x, y, TILE, h);
    ctx.fillStyle = br.hi;
    ctx.fillRect(x, y, TILE, 2);
    ctx.fillRect(x, y, 2, h);
    ctx.fillStyle = br.dark;
    ctx.fillRect(x, y + h - 2, TILE, 2);
    ctx.fillRect(x + TILE - 2, y, 2, h);
    ctx.fillStyle = br.inner;
    ctx.fillRect(x + 3, y + 3, TILE - 6, Math.max(2, h - 6));
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 4));
    }

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const lvl = LEVELS[stageIdx];

    // 3D pixel bricks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = lvl.map[r][c];
        if (ch === '.' || !ch) continue;
        draw3DBrick(c * TILE, r * TILE, ch === '=' ? 8 : TILE, lvl.brick);
      }
    }

    // Left border vertical E-X-T-E-N-D progress column
    for (let i = 0; i < EXTEND_LETTERS.length; i++) {
      ctx.fillStyle = extendCollected[i] ? EXTEND_COLORS[i] : 'rgba(255,255,255,0.18)';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(EXTEND_LETTERS[i], 8, 36 + i * 16);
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

    if (ghost) {
      drawPixelSprite(ctx, 'ghost', ghost.x, ghost.y, 16, 16);
    }

    if (player && (player.invuln <= 0 || Math.floor(player.invuln * 12) % 2 === 0)) {
      drawPixelSprite(ctx, 'bub', player.x, player.y, 14, 14, player.dir < 0);
    }

    // Lightning beams
    for (const beam of lightningBeams) {
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(TILE, beam.y);
      ctx.lineTo(WIDTH - TILE, beam.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Bubbles
    for (const b of bubbles) {
      ctx.save();
      let stroke = b.lightning ? '#facc15' : '#38bdf8';
      if (b.extendIdx >= 0) stroke = EXTEND_COLORS[b.extendIdx];
      else if (b.trapped) {
        stroke = b.escapeTimer < 2.5 && Math.floor(b.escapeTimer * 8) % 2 === 0 ? '#ef4444' : '#22c55e';
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.fillStyle = b.lightning ? 'rgba(250,204,21,0.22)' : 'rgba(56,189,248,0.18)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (b.extendIdx >= 0) {
        ctx.fillStyle = EXTEND_COLORS[b.extendIdx];
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(EXTEND_LETTERS[b.extendIdx], b.x, b.y + 0.5);
      } else if (b.trapped) {
        const spr = b.trapped === 'hopper' ? 'hopper' : b.trapped === 'maita' ? 'maita' : 'zenchan';
        drawPixelSprite(ctx, spr, b.x - 5, b.y - 5, 10, 10);
      } else if (b.lightning) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(b.x - 1, b.y - 4, 2, 8);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(b.x - 4, b.y - 4, 2, 2);
      }
      ctx.restore();
    }

    for (const p of projectiles) {
      ctx.fillStyle = p.kind === 'rock' ? '#e2e8f0' : '#facc15';
      ctx.fillRect(p.x - 3, p.y - 2, p.kind === 'rock' ? 6 : 10, 4);
    }

    for (const pt of particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - 1), Math.round(pt.y - 1), 2, 2);
    }

    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    for (const pop of popups) {
      ctx.fillStyle = '#000000';
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }

    // Subtle CRT scanlines
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < HEIGHT; y += 3) ctx.fillRect(0, y, WIDTH, 1);

    // Top HUD bar
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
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

    if (screenState === 'title') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
      ctx.fillRect(20, 32, WIDTH - 40, HEIGHT - 64);
      ctx.strokeStyle = '#36c924';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 32, WIDTH - 40, HEIGHT - 64);

      ctx.fillStyle = '#36c924';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BUBBLE BOBBLE', WIDTH / 2, 50);
      ctx.fillStyle = '#ffe600';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('1986 街機／FC 8-BIT 經典版', WIDTH / 2, 72);

      drawPixelSprite(ctx, 'bub', WIDTH / 2 - 12, 88, 24, 24);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '8px sans-serif';
      ctx.fillText('←→ / AD：移動　↑ / W：跳躍(按住踩泡高跳)', WIDTH / 2, 124);
      ctx.fillText('空白鍵 / Z / 點擊：吐泡困敵、集齊 EXTEND 加命', WIDTH / 2, 138);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('▶ 點擊畫面或按空白鍵開始 ◀', WIDTH / 2, 164);
    } else if (screenState === 'clear') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
      ctx.fillRect(52, 88, WIDTH - 104, 44);
      ctx.fillStyle = '#ffe600';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('STAGE CLEAR!', WIDTH / 2, 102);
    }

    ctx.restore();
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
    if (y < 40) spitBubble();
    else if (x < WIDTH * 0.33) {
      touchDirs.set(e.pointerId, 'left');
      input.left = true;
    } else if (x > WIDTH * 0.67) {
      touchDirs.set(e.pointerId, 'right');
      input.right = true;
    }
    else spitBubble();
  };

  // 只放開這根手指按住的方向，不影響虛擬按鍵或鍵盤
  const onPointerUp = (e) => {
    const dir = touchDirs.get(e.pointerId);
    if (!dir) return;
    touchDirs.delete(e.pointerId);
    if (![...touchDirs.values()].includes(dir)) input[dir] = false;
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

  // 暫停時顯示卡重新啟動會清空畫面，補畫最後的樣子（由 canvas.js 呼叫）
  canvas.redrawStill = () => {
    if (paused || !running) render();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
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
      input.fire = false;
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
      touchDirs.clear();
      input.left = false;
      input.right = false;
      input.fire = false;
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
      window.removeEventListener('pointercancel', onPointerUp);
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
      } else if (action === 'action') {
        input.fire = pressed; // 按住可連續吐泡
        if (pressed) spitBubble();
      }
    }
  };
}
