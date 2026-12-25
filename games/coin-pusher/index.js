import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 夜市推幣機 (Coin Pusher)
 * - 點檯面上方決定從哪裡投幣，推板會把硬幣一路往前擠，掉下前緣就是你的
 * - 銅板 10 分、金幣 50 分、寶石 150 分、招財貓 500 分；一次掉很多枚有加分
 * - 60 秒倒數比總分；代幣每秒自動補 1 枚，最多存 12 枚
 */
export function createCoinPusherGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const LEFT = 36;
  const RIGHT = 324;
  const SHELF_TOP = 92;
  const LAND_Y = 176;
  const EDGE = 392;
  const MAX_TOKENS = 12;
  const REFILL = 1;
  const COOLDOWN = 0.16;

  const KINDS = {
    coin: { r: 13, points: 10 },
    gold: { r: 15, points: 50 },
    gem: { r: 13, points: 150 },
    cat: { r: 22, points: 500 }
  };

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let score = 0;
  let tokens = MAX_TOKENS;
  let refill = 0;
  let cooldown = 0;
  let coins = [];
  let dropping = [];
  let falling = [];
  let floats = [];
  let sparks = [];
  let pushT = 0;
  let aimX = 180;
  let aimDir = 0;
  let fallen = 0;
  let sinceGold = 0;
  let sincePrize = 0;
  let bestRush = 0;
  let rush = { n: 0, pts: 0, x: 0, t: 0 };
  let time = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** 推板前緣目前的位置 */
  const pusherY = () => 195 - Math.cos(pushT * 2.1) * 31;

  function make(kind, x, y) {
    return { kind, r: KINDS[kind].r, x, y, up: false, spin: Math.random() * 6.28, id: Math.random() };
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    tokens = MAX_TOKENS;
    refill = 0;
    cooldown = 0;
    coins = [];
    dropping = [];
    falling = [];
    floats = [];
    sparks = [];
    pushT = 0;
    aimX = 180;
    aimDir = 0;
    fallen = 0;
    sinceGold = 0;
    sincePrize = 0;
    bestRush = 0;
    rush = { n: 0, pts: 0, x: 0, t: 0 };
    coins.push(make('cat', 120 + Math.random() * 120, 300));
    for (let i = 0; i < 4; i++) coins.push(make('gold', LEFT + 40 + i * 66 + Math.random() * 20, 260 + Math.random() * 100));
    for (let i = 0; i < 2; i++) coins.push(make('gem', 90 + i * 150 + Math.random() * 40, 250 + Math.random() * 60));
    for (let i = 0; i < 58; i++) coins.push(make('coin', LEFT + 14 + Math.random() * (RIGHT - LEFT - 28), 180 + Math.random() * 200));
    // 先推幾輪把檯面整理好；這段掉下去的不算分，直接放回檯面
    for (let i = 0; i < 420; i++) {
      pushT += 1 / 60;
      settle();
      for (const c of coins) if (c.y > EDGE - 5) c.y = EDGE - 5 - Math.random() * 30;
    }
    onScore(0);
  }

  /** 硬幣只有被擠到才會動，像真的一樣有摩擦力 */
  function settle() {
    const front = pusherY();
    for (const c of coins) {
      if (c.up && front < c.y - 4) c.up = false; // 推板縮回，硬幣從板上掉到檯面
    }
    for (let k = 0; k < 6; k++) {
      for (let i = 0; i < coins.length; i++) {
        const a = coins[i];
        for (let j = i + 1; j < coins.length; j++) {
          const b = coins[j];
          if (a.up !== b.up) continue;
          const min = a.r + b.r;
          const dy = b.y - a.y;
          if (dy > min || dy < -min) continue;
          const dx = b.x - a.x;
          if (dx > min || dx < -min) continue;
          const d = Math.hypot(dx, dy) || 0.01;
          if (d >= min) continue;
          const push = Math.min(3, (min - d) * 0.42) / d;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
      for (const c of coins) {
        c.x = clamp(c.x, LEFT + c.r, RIGHT - c.r);
        if (c.up) c.y = clamp(c.y, SHELF_TOP + c.r, LAND_Y + 6);
        else if (c.y < front + c.r) c.y = front + c.r;
      }
    }
  }

  function drop(x) {
    if (!loop.isRunning() || loop.isPaused()) return;
    aimX = clamp(x, LEFT + 16, RIGHT - 16);
    if (cooldown > 0) return;
    if (tokens < 1) {
      sfx.tick();
      return;
    }
    tokens--;
    cooldown = COOLDOWN;
    dropping.push({ ...make('coin', aimX + (Math.random() - 0.5) * 5, LAND_Y), t: 0 });
    sfx.blip();
  }

  function collect(c) {
    fallen++;
    sinceGold++;
    sincePrize++;
    const pts = KINDS[c.kind].points;
    score += pts;
    onScore(score);
    rush.n++;
    rush.pts += pts;
    rush.x = rush.n === 1 ? c.x : (rush.x + c.x) / 2;
    rush.t = 0.55;
    falling.push({ ...c, vy: 60, life: 0.7 });
    if (c.kind === 'cat' || c.kind === 'gem') {
      for (let i = 0; i < (c.kind === 'cat' ? 36 : 18); i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
        const v = 110 + Math.random() * 210;
        sparks.push({ x: c.x, y: EDGE, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.9, c: ['#ffe066', '#ff8fab', '#8be9fd', '#ffffff'][i % 4] });
      }
      floats.push({ str: c.kind === 'cat' ? '招財貓 +500！' : '寶石 +150', x: clamp(c.x, 90, 270), y: 350, life: 1.4, color: '#ffe066', size: 22 });
      if (c.kind === 'cat') sfx.win();
      else sfx.powerup();
    } else sfx.coin();
  }

  function finishRush() {
    // 一口氣掉 4 枚以上另外加分
    const bonus = rush.n >= 4 ? rush.n * 10 : 0;
    bestRush = Math.max(bestRush, rush.n);
    if (bonus) {
      score += bonus;
      onScore(score);
      floats.push({ str: `一次 ${rush.n} 枚 +${bonus}`, x: 180, y: 318, life: 1.2, color: '#9af0b4', size: 20 });
      sfx.powerup();
    }
    rush = { n: 0, pts: 0, x: 0, t: 0 };
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    cooldown = Math.max(0, cooldown - dt);
    if (aimDir) aimX = clamp(aimX + aimDir * 220 * dt, LEFT + 16, RIGHT - 16);
    if (tokens < MAX_TOKENS) {
      refill += dt;
      if (refill >= REFILL) {
        refill -= REFILL;
        tokens++;
      }
    } else refill = 0;

    pushT += dt;
    settle();
    for (const d of dropping) {
      d.t += dt * 3.4;
      if (d.t < 1) continue;
      d.up = pusherY() > d.y - 4;
      coins.push({ kind: d.kind, r: d.r, x: d.x, y: d.y, up: d.up, spin: d.spin, id: d.id });
    }
    dropping = dropping.filter((d) => d.t < 1);

    for (const c of coins) {
      if (c.up || c.y <= EDGE) continue;
      c.gone = true;
      collect(c);
    }
    coins = coins.filter((c) => !c.gone);
    if (rush.n && (rush.t -= dt) <= 0) finishRush();

    if (sinceGold >= 7) {
      sinceGold = 0;
      dropping.push({ ...make('gold', LEFT + 40 + Math.random() * 208, LAND_Y), t: 0 });
    }
    if (sincePrize >= 22) {
      sincePrize = 0;
      const cat = !coins.some((c) => c.kind === 'cat');
      dropping.push({ ...make(cat ? 'cat' : 'gem', LEFT + 50 + Math.random() * 188, LAND_Y), t: 0 });
    }

    for (const f of falling) {
      f.vy += 700 * dt;
      f.y += f.vy * dt;
      f.life -= dt;
    }
    falling = falling.filter((f) => f.life > 0 && f.y < 452);
    for (const s of sparks) {
      s.vy += 420 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    sparks = sparks.filter((s) => s.life > 0);
    for (const f of floats) {
      f.y -= 20 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (timeLeft <= 0) {
      if (rush.n) finishRush();
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `推下 ${fallen} 枚 · 一次最多 ${bestRush} 枚`);
    }
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function oval(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCoin(c, x = c.x, y = c.y, scale = 1) {
    const r = c.r * scale;
    if (c.kind === 'gem') {
      oval(x, y + 4, r, r * 0.8, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = '#d6336c';
      ctx.beginPath();
      ctx.moveTo(x - r, y - r * 0.2);
      ctx.lineTo(x - r * 0.5, y - r * 0.85);
      ctx.lineTo(x + r * 0.5, y - r * 0.85);
      ctx.lineTo(x + r, y - r * 0.2);
      ctx.lineTo(x, y + r);
      ctx.fill();
      ctx.fillStyle = '#ff7aa8';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.45, y - r * 0.2);
      ctx.lineTo(x + r * 0.45, y - r * 0.2);
      ctx.lineTo(x, y + r);
      ctx.fill();
      ctx.fillStyle = '#ffd0e0';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.5, y - r * 0.85);
      ctx.lineTo(x + r * 0.5, y - r * 0.85);
      ctx.lineTo(x + r * 0.45, y - r * 0.2);
      ctx.lineTo(x - r * 0.45, y - r * 0.2);
      ctx.fill();
      return;
    }
    if (c.kind === 'cat') {
      oval(x, y + 5, r, r * 0.92, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = '#fffaf0';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + s * r * 0.85, y - r * 0.2);
        ctx.lineTo(x + s * r * 0.78, y - r * 1.05);
        ctx.lineTo(x + s * r * 0.15, y - r * 0.75);
        ctx.fill();
      }
      oval(x, y, r, r * 0.95, '#d9c3a5');
      oval(x, y - 1, r * 0.95, r * 0.9, '#fffaf0');
      for (const s of [-1, 1]) {
        oval(x + s * r * 0.36, y - r * 0.15, r * 0.11, r * 0.15, '#3a2115');
        oval(x + s * r * 0.6, y + r * 0.14, r * 0.15, r * 0.1, '#f7a6a0');
      }
      oval(x, y + r * 0.08, r * 0.09, r * 0.07, '#e0645a');
      ctx.fillStyle = '#d8342b';
      ctx.fillRect(x - r * 0.62, y + r * 0.42, r * 1.24, r * 0.18);
      oval(x, y + r * 0.6, r * 0.2, r * 0.2, '#ffcf33');
      return;
    }
    const gold = c.kind === 'gold';
    oval(x, y + 3.5, r, r, gold ? '#9a6200' : '#7c4a22');
    oval(x, y, r, r, gold ? '#ffcf33' : '#d99a5b');
    ctx.strokeStyle = gold ? '#e2a200' : '#b57438';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r - 3.6, 0, Math.PI * 2);
    ctx.stroke();
    if (gold) text('福', x, y + 5, 13, '#a86a00', 'center', '900');
    else {
      ctx.fillStyle = '#b57438';
      ctx.fillRect(x - 3, y - 3, 6, 6);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, r - 1.6, Math.PI * 1.08, Math.PI * 1.45);
    ctx.stroke();
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#5b2a86';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#3c1a5e';
    ctx.fillRect(0, 0, WIDTH, 42);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 28, 17, timeLeft <= 10 ? '#ffb3a7' : '#ffffff');
    text(`推下 ${fallen} 枚`, 346, 28, 16, '#ffe9b0', 'right');

    // 機台框與跑馬燈泡
    ctx.fillStyle = '#e0457b';
    ctx.beginPath();
    ctx.roundRect(18, 50, 324, 390, 18);
    ctx.fill();
    for (let i = 0; i < 13; i++) {
      const on = (i + Math.floor(time * 5)) % 3 === 0;
      oval(27, 76 + i * 28, 4, 4, on ? '#fff3a6' : '#a82a58');
      oval(333, 76 + i * 28, 4, 4, on ? '#fff3a6' : '#a82a58');
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(LEFT, 60, RIGHT - LEFT, 380);
    ctx.clip();
    ctx.fillStyle = '#1f8a70';
    ctx.fillRect(LEFT, 60, RIGHT - LEFT, EDGE - 56);
    ctx.fillStyle = '#239b7e';
    for (let i = 0; i < 5; i++) ctx.fillRect(LEFT + i * 64, 60, 32, EDGE - 56);

    for (const c of [...coins].filter((q) => !q.up).sort((a, b) => a.y - b.y)) drawCoin(c);
    // 推板
    const front = pusherY();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(LEFT, front, RIGHT - LEFT, 6);
    ctx.fillStyle = '#f0b429';
    ctx.fillRect(LEFT, 60, RIGHT - LEFT, front - 60);
    ctx.fillStyle = '#ffcf5c';
    ctx.fillRect(LEFT, 60, RIGHT - LEFT, front - 72);
    ctx.fillStyle = '#c98a10';
    for (let i = 0; i < 9; i++) ctx.fillRect(LEFT + 10 + i * 32, front - 9, 16, 5);
    for (const c of coins) if (c.up) drawCoin(c);

    // 上方投幣牆與投幣口
    ctx.fillStyle = '#7a1f4a';
    ctx.fillRect(LEFT, 60, RIGHT - LEFT, 38);
    ctx.fillStyle = '#5c1236';
    ctx.fillRect(LEFT, 92, RIGHT - LEFT, 6);
    for (const d of dropping) {
      const k = Math.min(1, d.t);
      drawCoin(d, d.x, 84 + (d.y - 84) * k * k, 1 + (1 - k) * 0.25);
    }
    // 前緣
    ctx.fillStyle = '#14614e';
    ctx.fillRect(LEFT, EDGE + 4, RIGHT - LEFT, 8);
    ctx.fillStyle = '#2b0f45';
    ctx.fillRect(LEFT, EDGE + 12, RIGHT - LEFT, 40);
    text('掉下來就是你的', 180, EDGE + 34, 14, '#c9a6e8', 'center');
    for (const f of falling) {
      ctx.globalAlpha = clamp(f.life * 3, 0, 1);
      drawCoin(f);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 投幣口游標
    ctx.fillStyle = tokens > 0 ? '#ffffff' : '#b796c4';
    ctx.beginPath();
    ctx.roundRect(aimX - 20, 64, 40, 22, 7);
    ctx.fill();
    ctx.fillStyle = '#3c1a5e';
    ctx.fillRect(aimX - 12, 73, 24, 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.moveTo(aimX, 100);
    ctx.lineTo(aimX, LAND_Y - 8);
    ctx.stroke();
    ctx.setLineDash([]);

    // 代幣存量
    ctx.fillStyle = '#3c1a5e';
    ctx.beginPath();
    ctx.roundRect(18, 448, 324, 44, 14);
    ctx.fill();
    text('代幣', 32, 476, 15, '#e9d5ff');
    for (let i = 0; i < MAX_TOKENS; i++) {
      const x = 80 + i * 21;
      oval(x, 470, 8.5, 8.5, i < tokens ? '#b57438' : '#532a7a');
      if (i < tokens) oval(x, 468.5, 8, 8, '#f0b877');
      else if (i === tokens) {
        ctx.strokeStyle = '#f0b877';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, 470, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (refill / REFILL));
        ctx.stroke();
      }
    }

    for (const s of sparks) {
      ctx.globalAlpha = Math.min(1, s.life * 2);
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
    }
    ctx.lineJoin = 'round';
    if (rush.n) {
      ctx.globalAlpha = 1;
      floatText(`+${rush.pts}`, clamp(rush.x, 70, 290), 384, 19, '#ffffff');
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      floatText(f.str, f.x, f.y, f.size, f.color);
    }
    ctx.globalAlpha = 1;
  }

  function floatText(str, x, y, size, color) {
    ctx.font = `900 ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#3c1a5e';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const loop = createGameLoop({ update, render });
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    drop(toLocalCoords(e.clientX, e.clientY).x);
  };
  const onPointerMove = (e) => {
    if (loop.isRunning() && !loop.isPaused() && e.pointerType === 'mouse') aimX = clamp(toLocalCoords(e.clientX, e.clientY).x, LEFT + 16, RIGHT - 16);
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      aimDir = 0;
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
    handleInput(action, isDown) {
      if (action === 'left' || action === 'right') {
        const d = action === 'left' ? -1 : 1;
        if (isDown) aimDir = d;
        else if (aimDir === d) aimDir = 0;
      } else if (isDown && (action === 'action' || action === 'down')) drop(aimX);
    }
  };
}
