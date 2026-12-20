import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import {
  FIELD, TILE, createArt, createLayout, drawBank, drawFx, drawInfo, drawShell, drawShieldRing, drawWaveBanner
} from './art.js';

/** 河流關：兩道河流只留幾個渡口（. 空地 B 磚牆 S 鋼板 W 河流 G 樹叢） */
const RIVER_MAP = [
  '..B..B.B..B..',
  'G.B..B.B..B..',
  'GG.....S.....',
  '.WWWW.S.WWWW.',
  '.B....B...SS.',
  'B..B.BB.G....',
  '..BB...GG.BB.',
  '.S...GGGG...B',
  'WW.WWW.WWW.WW',
  'GG..B.S.B....',
  'GGB......B.B.',
  '.BB..BBB..BB.',
  '.....B.B...S.'
];

/**
 * 3. 坦克大戰 (Battle City 風格)
 * 磚牆、鋼板、河流與樹叢地形、保護底部老鷹基地、多波次敵方坦克 AI 與強化道具
 * 寬畫面右側是主視覺與戰況；直式畫面改放上方橫幅（素材見 art.js）
 */
export function createBattleCityGame(context) {
  const { container, onScore, onGameOver } = context;

  const GRID = 13;
  const SIZE = FIELD; // 364x364
  const L = createLayout((container.clientWidth || 0) > (container.clientHeight || 1) * 1.1);

  // Tile types: 0 empty, 1 brick, 2 steel, 3 bush, 4 water, 5 cracked brick (基地圍牆受損), 9 eagle
  const { canvas, ctx } = createRetroCanvas(container, L.W, L.H);
  const art = createArt(L, canvas.width / L.W);
  const calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  let map = [];
  let player = null;
  let enemies = [];
  let bullets = [];
  let powerups = [];
  let score = 0;
  let lives = 3;
  let wave = 1;
  let enemiesToSpawn = 0;
  let spawnTimer = 0;
  let baseShieldTimer = 0;
  let firing = false;
  let particles = [];
  let effects = [];
  let time = 0;
  let waveAnim = 0;
  let shake = 0;
  let baseLost = false;
  let heldDirs = []; // 依按下順序，最後按的方向優先
  const input = { up: false, down: false, left: false, right: false };

  function releaseInput() {
    for (const k of Object.keys(input)) input[k] = false;
    heldDirs = [];
    firing = false;
  }

  const DIRS = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 }
  };

  function buildMap() {
    map = Array.from({ length: GRID }, () => Array(GRID).fill(0));
    const layout = (wave + 2) % 4; // 河流關開場，接著另外三種地形輪替
    if (layout === 3) {
      RIVER_MAP.forEach((row, r) => [...row].forEach((ch, c) => (map[r][c] = { B: 1, S: 2, G: 3, W: 4 }[ch] || 0)));
    }
    // Classic symmetric obstacles
    if (layout === 0) for (let r = 1; r <= 9; r++) {
      for (let c = 1; c < GRID - 1; c += 2) {
        if (r === 5 && (c === 5 || c === 7)) {
          map[r][c] = 2; // steel
        } else if (r === 4 && (c === 1 || c === 11)) {
          map[r][c] = 4; // water
        } else if (r === 7 && (c === 3 || c === 9)) {
          map[r][c] = 3; // bush
        } else if (r !== 4 && r !== 8 && (c !== 6 || r < 7)) {
          map[r][c] = 1; // brick
        }
      }
    }
    if (layout === 1) {
      // 橫向防線：每列留有開口
      for (const r of [2, 4, 6, 8]) {
        for (let c = 0; c < GRID; c++) {
          if (c % 4 === (r % 4 === 2 ? 1 : 3)) continue;
          map[r][c] = r === 6 && (c === 0 || c === 12) ? 2 : 1;
        }
      }
      for (const c of [3, 9]) map[5][c] = 3;
    } else if (layout === 2) {
      // 中央堡壘：兩側水池、草叢掩護
      for (let r = 2; r <= 9; r++) {
        for (let c = 1; c < GRID - 1; c++) {
          if ((r + c) % 2 === 0) map[r][c] = (r + c) % 6 === 0 ? 3 : 1;
        }
      }
      for (const [r, c] of [[5, 2], [6, 2], [5, 10], [6, 10]]) map[r][c] = 4;
      for (const [r, c] of [[5, 6], [4, 6]]) map[r][c] = 2;
    }
    // 中線鋼板：擋住敵坦從正上方出生點直射基地
    map[3][6] = 2;
    map[9][6] = 2;
    // Base eagle & brick fort
    map[12][6] = 9;
    setBaseFort(1);
  }

  function setBaseFort(tileType) {
    const coords = [[11, 5], [11, 6], [11, 7], [12, 5], [12, 7]];
    for (const [r, c] of coords) {
      // 有坦克壓在上面的格子先不蓋牆，避免把坦克封死在牆裡
      if ([player, ...enemies].some((t) => t && overlapsTile(t, r, c))) continue;
      map[r][c] = tileType;
    }
  }

  function overlapsTile(t, r, c) {
    return (
      t.x < (c + 1) * TILE && t.x + t.size > c * TILE && t.y < (r + 1) * TILE && t.y + t.size > r * TILE
    );
  }

  /** 沿行進方向移動，並把另一軸慢慢修正到格線，轉進窄道時不會卡角 */
  function driveTank(t, dir, dist) {
    const d = DIRS[dir];
    const axis = d.dx ? 'y' : 'x';
    const want = Math.round((t[axis] - 2) / TILE) * TILE + 2;
    const fix = Math.max(-dist, Math.min(dist, want - t[axis]));
    if (fix) {
      const fx = axis === 'x' ? t.x + fix : t.x;
      const fy = axis === 'y' ? t.y + fix : t.y;
      if (canMoveTo(fx, fy, t.size)) {
        t.x = fx;
        t.y = fy;
      }
    }
    const nx = t.x + d.dx * dist;
    const ny = t.y + d.dy * dist;
    if (!canMoveTo(nx, ny, t.size)) return false;
    t.x = nx;
    t.y = ny;
    return true;
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 90;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, life: 0.4 });
    }
  }

  function addFx(kind, x, y, dur, extra) {
    effects.push({ kind, x, y, t: 0, dur, ...extra });
  }

  /** 擊毀敵坦：爆炸與得分 */
  function wreck(e) {
    addFx('boom', e.x + 12, e.y + 12, 0.5, { size: 24 });
    addFx('text', e.x + 12, e.y + 8, 0.9, { text: String(e.pts) });
    shake = Math.max(shake, 0.12);
  }

  function spawnPlayer(power = 1) {
    player = {
      x: 4 * TILE + 2,
      y: 12 * TILE + 2,
      size: TILE - 4,
      dir: 'up',
      speed: 108,
      cooldown: 0,
      power, // >=2 can break steel
      shield: 2.5
    };
    addFx('spawn', player.x + 12, player.y + 12, 0.5);
  }

  function spawnEnemy() {
    const spots = [0, 6, 12];
    const col = spots[Math.floor(Math.random() * spots.length)];
    const roll = Math.random();
    const kind = roll < 0.25 ? 'armor' : roll < 0.55 ? 'fast' : 'normal';
    enemies.push({
      x: col * TILE + 2,
      y: 2,
      size: TILE - 4,
      dir: 'down',
      kind,
      hp: kind === 'armor' ? 2 : 1,
      speed: kind === 'fast' ? 115 : 75 + wave * 4,
      cooldown: 0.8 + Math.random(),
      turnTimer: 0.8 + Math.random() * 1.4,
      pts: kind === 'armor' ? 400 : kind === 'fast' ? 200 : 100
    });
    addFx('spawn', col * TILE + 14, 14, 0.5);
  }

  function startWave(power = 1) {
    player = null;
    enemies = [];
    bullets = [];
    powerups = [];
    enemiesToSpawn = 6 + wave * 2;
    spawnTimer = 0.5;
    baseShieldTimer = 0;
    waveAnim = 0;
    buildMap();
    spawnPlayer(power);
  }

  function resetGame() {
    score = 0;
    lives = 3;
    wave = 1;
    releaseInput();
    particles = [];
    effects = [];
    shake = 0;
    baseLost = false;
    startWave();
    onScore(0);
  }

  function canMoveTo(nx, ny, size) {
    if (nx < 0 || ny < 0 || nx + size > SIZE || ny + size > SIZE) return false;
    const corners = [
      [nx, ny],
      [nx + size, ny],
      [nx, ny + size],
      [nx + size, ny + size]
    ];
    for (const [cx, cy] of corners) {
      const c = Math.floor(cx / TILE);
      const r = Math.floor(cy / TILE);
      const t = map[r]?.[c];
      if (t === 1 || t === 2 || t === 4 || t === 5 || t === 9) return false;
    }
    return true;
  }

  function fireBullet(owner, isPlayer) {
    const d = DIRS[owner.dir];
    bullets.push({
      x: owner.x + owner.size / 2,
      y: owner.y + owner.size / 2,
      vx: d.dx * 250,
      vy: d.dy * 250,
      isPlayer,
      power: isPlayer ? owner.power : 1
    });
    addFx('flash', owner.x + owner.size / 2 + d.dx * 16, owner.y + owner.size / 2 + d.dy * 16, 0.12);
    if (isPlayer) sfx.laser();
  }

  function tryPlayerFire() {
    if (!player || player.cooldown > 0) return;
    fireBullet(player, true);
    player.cooldown = player.power >= 2 ? 0.25 : 0.4;
  }

  function maybeDropPowerup(x, y) {
    if (Math.random() > 0.35) return;
    const types = ['star', 'helmet', 'shovel', 'bomb'];
    powerups.push({
      x,
      y,
      type: types[Math.floor(Math.random() * types.length)],
      ttl: 10
    });
  }

  function update(dt) {
    time += dt;
    waveAnim += dt;
    shake = Math.max(0, shake - dt);
    for (const e of effects) e.t += dt / e.dur;
    effects = effects.filter((e) => e.t < 1);
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);

    if (baseShieldTimer > 0) {
      baseShieldTimer -= dt;
      if (baseShieldTimer <= 0) setBaseFort(1);
    }

    // Spawn enemies
    if (enemiesToSpawn > 0 && enemies.length < 4) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        enemiesToSpawn--;
        spawnTimer = 2.0;
      }
    }

    // Player movement
    if (player) {
      if (player.cooldown > 0) player.cooldown -= dt;
      if (player.shield > 0) player.shield -= dt;

      const moveDir = heldDirs[heldDirs.length - 1];
      if (moveDir) {
        player.dir = moveDir;
        driveTank(player, moveDir, player.speed * dt);
      }
      if (firing) tryPlayerFire();

      // Collect powerups
      for (let i = powerups.length - 1; i >= 0; i--) {
        const p = powerups[i];
        p.ttl -= dt;
        if (p.ttl <= 0) {
          powerups.splice(i, 1);
          continue;
        }
        if (Math.hypot(player.x + 12 - p.x, player.y + 12 - p.y) < 22) {
          sfx.powerup();
          score += 200;
          onScore(score);
          addFx('text', p.x, p.y, 1, { text: { star: '穿甲彈！', helmet: '護盾！', shovel: '鋼牆！', bomb: '全滅！' }[p.type], color: '#9ff0ff' });
          if (p.type === 'star') player.power = 2;
          else if (p.type === 'helmet') player.shield = 6;
          else if (p.type === 'shovel') {
            setBaseFort(2);
            baseShieldTimer = 10;
          } else if (p.type === 'bomb') {
            enemies.forEach((e) => {
              score += e.pts;
              burst(e.x + 12, e.y + 12, '#fb923c');
              wreck(e);
            });
            enemies = [];
            onScore(score);
            sfx.explode();
          }
          powerups.splice(i, 1);
        }
      }
    }

    // Enemy AI
    const dirKeys = ['up', 'down', 'left', 'right'];
    for (const e of enemies) {
      e.turnTimer -= dt;
      e.cooldown -= dt;
      if (e.turnTimer <= 0 || !driveTank(e, e.dir, e.speed * dt)) {
        e.dir = Math.random() < 0.45 ? 'down' : dirKeys[Math.floor(Math.random() * 4)];
        e.turnTimer = 0.7 + Math.random() * 1.3;
      }

      if (e.cooldown <= 0) {
        fireBullet(e, false);
        e.cooldown = 1.2 + Math.random() * 1.4;
      }
    }

    // 敵我砲彈相撞互相抵銷
    for (const a of bullets) {
      if (!a.isPlayer || a.dead) continue;
      const foe = bullets.find((b) => !b.isPlayer && !b.dead && Math.hypot(a.x - b.x, a.y - b.y) < 9);
      if (foe) {
        a.dead = foe.dead = true;
        burst(a.x, a.y, '#f8fafc', 5);
      }
    }
    bullets = bullets.filter((b) => !b.dead);

    // Bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < 0 || b.x > SIZE || b.y < 0 || b.y > SIZE) {
        bullets.splice(i, 1);
        continue;
      }

      const c = Math.floor(b.x / TILE);
      const r = Math.floor(b.y / TILE);
      const t = map[r]?.[c];
      if (t === 1 || t === 5) {
        const isFort = r >= 11 && c >= 5 && c <= 7;
        map[r][c] = t === 1 && isFort ? 5 : 0; // 基地圍牆要打兩下才會破
        bullets.splice(i, 1);
        burst(b.x, b.y, '#b45309', 6);
        sfx.hit();
        continue;
      } else if (t === 2) {
        if (b.power >= 2) {
          map[r][c] = 0;
          addFx('boom', b.x, b.y, 0.35, { size: 15 });
          sfx.explode();
        } else {
          sfx.hit();
        }
        bullets.splice(i, 1);
        continue;
      } else if (t === 9 && b.isPlayer) {
        // 自己的砲彈不會誤毀基地
        bullets.splice(i, 1);
        sfx.hit();
        continue;
      } else if (t === 9) {
        map[r][c] = 0;
        bullets.splice(i, 1);
        sfx.explode();
        baseLost = true;
        effects = [{ kind: 'boom', x: 6.5 * TILE, y: 12.5 * TILE, t: 0.3, dur: 1, size: 34 }];
        loop.stop();
        render();
        onGameOver(score, `基地老鷹被摧毀（第 ${wave} 波）`);
        return;
      }

      if (b.isPlayer) {
        let hitEnemy = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (b.x > e.x && b.x < e.x + e.size && b.y > e.y && b.y < e.y + e.size) {
            e.hp--;
            hitEnemy = true;
            if (e.hp <= 0) {
              score += e.pts;
              onScore(score);
              burst(e.x + 12, e.y + 12, '#fb923c', 16);
              wreck(e);
              sfx.explode();
              maybeDropPowerup(e.x + 12, e.y + 12);
              enemies.splice(j, 1);
            } else {
              sfx.hit();
            }
            break;
          }
        }
        if (hitEnemy) {
          bullets.splice(i, 1);
          continue;
        }
      } else if (player) {
        if (b.x > player.x && b.x < player.x + player.size && b.y > player.y && b.y < player.y + player.size) {
          bullets.splice(i, 1);
          if (player.shield > 0) {
            sfx.hit();
            continue;
          }
          burst(b.x, b.y, '#facc15', 16);
          addFx('boom', player.x + 12, player.y + 12, 0.6, { size: 28 });
          shake = 0.25;
          lives--;
          sfx.hurt();
          if (lives <= 0) {
            loop.stop();
            render();
            onGameOver(score, `戰車全毀（第 ${wave} 波）`);
            return;
          }
          spawnPlayer();
          continue;
        }
      }
    }

    // Wave clear
    if (enemiesToSpawn === 0 && enemies.length === 0) {
      wave++;
      score += 1000;
      onScore(score);
      sfx.win();
      startWave(player ? player.power : 1); // 過關保留星星升級
    }
  }

  function tankKind(t) {
    if (t === player) return t.power >= 2 ? 'elite' : 'player';
    return t.kind === 'armor' && t.hp < 2 ? 'armorHurt' : t.kind;
  }

  function drawTank(t) {
    const cx = t.x + t.size / 2;
    const cy = t.y + t.size / 2;
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.fillRect(t.x + 1, t.y + 3, t.size, t.size);
    // 履帶依移動距離換格
    art.tank(ctx, tankKind(t), cx, cy, t.dir, Math.floor((t.x + t.y) / 2.5) % 2);
    if (t === player && t.shield > 0) drawShieldRing(ctx, cx, cy, calm ? 0 : time, t.shield);
  }

  function render() {
    art.base(ctx);
    drawInfo(ctx, L, art, {
      score,
      wave,
      enemies: enemiesToSpawn + enemies.length,
      lives: Math.max(0, lives),
      power: player?.power || 1,
      shield: player?.shield || 0,
      fort: baseShieldTimer
    });

    ctx.save();
    ctx.beginPath();
    ctx.rect(L.fx, L.fy, SIZE, SIZE);
    ctx.clip();
    ctx.translate(L.fx, L.fy);
    if (shake > 0 && !calm) ctx.translate(Math.sin(time * 90) * shake * 12, Math.cos(time * 77) * shake * 12);

    const flow = calm ? 0 : Math.floor(time * 3);
    // 鋼牆快到期時閃爍提醒
    const fortBlink = baseShieldTimer > 0 && baseShieldTimer < 3 && Math.floor(time * 5) % 2;
    const isWater = (r, c) => r < 0 || c < 0 || r >= GRID || c >= GRID || map[r][c] === 4;
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const t = map[r][c];
        const x = c * TILE;
        const y = r * TILE;
        if (t === 1) art.tile(ctx, 'brick', x, y);
        else if (t === 5) art.tile(ctx, 'cracked', x, y);
        else if (t === 2) art.tile(ctx, fortBlink && r >= 11 && c >= 5 && c <= 7 ? 'brick' : 'steel', x, y);
        else if (t === 9) art.tile(ctx, 'eagle', x, y);
        else if (t === 4) {
          art.tile(ctx, 'water', x, y, flow);
          drawBank(ctx, x, y, { up: !isWater(r - 1, c), down: !isWater(r + 1, c), left: !isWater(r, c - 1), right: !isWater(r, c + 1) });
        }
      }
    }
    if (baseLost) art.tile(ctx, 'ruin', 6 * TILE, 12 * TILE);

    for (const e of enemies) drawTank(e);
    if (player) drawTank(player);
    for (const b of bullets) drawShell(ctx, b);

    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        if (map[r][c] !== 3) continue;
        // 略帶透明，躲在樹叢裡仍看得到輪廓
        ctx.globalAlpha = 0.76;
        art.tile(ctx, 'bush', c * TILE, r * TILE);
      }
    }
    ctx.globalAlpha = 1;

    for (const p of powerups) {
      if (p.ttl < 3 && Math.floor(p.ttl * 6) % 2) continue;
      art.power(ctx, p.type, p.x, p.y, 26 + (calm ? 0 : Math.sin(time * 5) * 1.5));
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.4);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    for (const e of effects) drawFx(ctx, e);
    if (waveAnim < 1.5) drawWaveBanner(ctx, wave, waveAnim);
    ctx.restore();
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      releaseInput();
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action in input) {
        if (input[action] === pressed) return; // 忽略鍵盤長按的重複事件
        input[action] = pressed;
        heldDirs = heldDirs.filter((d) => d !== action);
        if (pressed) heldDirs.push(action);
      } else if (action === 'action') {
        firing = pressed; // 按住可連續開火
        if (pressed) tryPlayerFire();
      }
    }
  };
}
