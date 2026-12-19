import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 夜市抓偷吃鼠 (Night Market Mouse Catcher)
 * - 45 秒內敲打從蒸籠冒出來的偷吃鼠
 * - 鍋蓋鼠要敲兩下、黃金鼠高分但跑得快；店貓不能敲
 * - 連擊滿 10 進入 5 秒「狂熱時間」，分數加倍且店貓不會出現
 */
export function createNightMouseGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 45;
  const COLS = 3;
  const CELL_W = 112;
  const CELL_H = 130;
  const GRID_X = 12;
  const GRID_Y = 96;
  const FEVER_COMBO = 10;
  const FEVER_TIME = 5;
  const RISE = 0.13;

  const KINDS = {
    mouse: { points: 20, stay: 1.15, hp: 1 },
    lid: { points: 50, stay: 1.6, hp: 2 },
    gold: { points: 80, stay: 0.75, hp: 1 },
    cat: { points: 0, stay: 1.3, hp: 1 }
  };

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let caught = 0;
  let fever = 0;
  let feverCharge = 0;
  let spawnTimer = 0;
  let holes = [];
  let particles = [];
  let floats = [];
  let shake = 0;
  let time = 0;

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    combo = 0;
    maxCombo = 0;
    caught = 0;
    fever = 0;
    feverCharge = 0;
    spawnTimer = 0.6;
    shake = 0;
    particles = [];
    floats = [];
    holes = Array.from({ length: 9 }, (_, i) => ({
      x: GRID_X + (i % COLS) * CELL_W + CELL_W / 2,
      y: GRID_Y + Math.floor(i / COLS) * CELL_H + 92,
      guest: null,
      hammer: 0,
      rest: 0
    }));
    onScore(0);
  }

  function pickKind() {
    const r = Math.random();
    if (fever > 0) return r < 0.3 ? 'gold' : 'mouse';
    const progress = 1 - timeLeft / DURATION;
    const cat = 0.12 + progress * 0.1;
    if (r < cat) return 'cat';
    if (r < cat + 0.08) return 'gold';
    if (r < cat + 0.08 + 0.12 + progress * 0.12) return 'lid';
    return 'mouse';
  }

  function spawn() {
    const free = holes.filter((h) => !h.guest && h.rest <= 0);
    if (!free.length) return;
    const hole = free[Math.floor(Math.random() * free.length)];
    const kind = pickKind();
    const k = KINDS[kind];
    const speed = 1 - (1 - timeLeft / DURATION) * 0.35;
    hole.guest = { kind, hp: k.hp, t: 0, stay: k.stay * speed, state: 'up', hit: 0 };
  }

  function addFloat(text, hole, color) {
    floats.push({ text, color, life: 0.9, x: Math.max(60, Math.min(WIDTH - 60, hole.x)), y: hole.y - 62 });
  }

  function burst(hole, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 50 + Math.random() * 130;
      particles.push({ x: hole.x, y: hole.y - 34, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, color, life: 0.5 });
    }
  }

  function breakCombo() {
    combo = 0;
    feverCharge = 0;
  }

  function whack(index) {
    const hole = holes[index];
    if (!hole || !loop.isRunning() || loop.isPaused()) return;
    hole.hammer = 0.16;
    const g = hole.guest;

    if (!g || g.state === 'down') {
      // 剛逃走或剛被敲到的格子不算揮空
      if (!g && hole.rest <= 0) {
        breakCombo();
        sfx.tick();
      }
      return;
    }

    if (g.kind === 'cat') {
      score = Math.max(0, score - 60);
      onScore(score);
      breakCombo();
      shake = 0.25;
      g.state = 'down';
      g.t = 0;
      g.hit = 1;
      addFloat('別打店貓！-60', hole, '#fecaca');
      sfx.hurt();
      return;
    }

    g.hp--;
    if (g.hp > 0) {
      g.hit = 0.2;
      g.t = Math.max(RISE, g.t - 0.35); // 鍋蓋被敲飛後多停留一下，來得及補第二下
      burst(hole, '#cbd5e1', 8);
      sfx.hit();
      return;
    }

    combo++;
    caught++;
    maxCombo = Math.max(maxCombo, combo);
    const mult = (1 + Math.min(10, combo - 1) * 0.1) * (fever > 0 ? 2 : 1);
    const pts = Math.round(KINDS[g.kind].points * mult);
    score += pts;
    onScore(score);
    g.state = 'down';
    g.t = 0;
    g.hit = 1;
    addFloat(`+${pts}`, hole, g.kind === 'gold' ? '#fde047' : '#ffffff');
    burst(hole, g.kind === 'gold' ? '#fde047' : '#fdba74', g.kind === 'gold' ? 20 : 12);
    if (g.kind === 'gold') sfx.powerup();
    else sfx.coin();

    if (fever <= 0 && ++feverCharge >= FEVER_COMBO) {
      feverCharge = 0;
      fever = FEVER_TIME;
      spawnTimer = 0;
      // 店貓先離場，避免狂熱中誤敲
      for (const h of holes) {
        if (h.guest?.kind === 'cat' && h.guest.state === 'up') {
          h.guest.state = 'down';
          h.guest.t = 0;
        }
      }
      floats.push({ text: '狂熱時間！分數 x2', color: '#fde047', life: 1.4, x: WIDTH / 2, y: 250 });
      sfx.win();
    }
  }

  function update(dt) {
    time += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    fever = Math.max(0, fever - dt);
    shake = Math.max(0, shake - dt);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawn();
      const progress = 1 - timeLeft / DURATION;
      spawnTimer = fever > 0 ? 0.24 : 0.62 - progress * 0.26;
      if (fever <= 0 && progress > 0.2 && Math.random() < 0.3) spawn();
    }

    for (const h of holes) {
      h.hammer = Math.max(0, h.hammer - dt);
      h.rest = Math.max(0, h.rest - dt);
      const g = h.guest;
      if (!g) continue;
      g.t += dt;
      if (g.state === 'up') {
        g.hit = Math.max(0, g.hit - dt);
        if (g.t >= g.stay) {
          g.state = 'down';
          g.t = 0;
          if (g.kind !== 'cat') breakCombo(); // 老鼠偷吃成功，連擊中斷
        }
      } else if (g.t >= RISE + (g.hit ? 0.12 : 0)) {
        h.guest = null;
        h.rest = 0.25;
      }
    }

    for (const p of particles) {
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const f of floats) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (timeLeft <= 0) {
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `抓到 ${caught} 隻 · 最高連擊 ${maxCombo}`);
    }
  }

  function circle(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGuest(g) {
    // 原點在蒸籠口中央，身體往上
    const dazed = g.hit > 0 && g.state === 'down';
    const isCat = g.kind === 'cat';
    const body = isCat ? '#f59e0b' : g.kind === 'gold' ? '#facc15' : '#94a3b8';
    const belly = isCat ? '#fff7ed' : g.kind === 'gold' ? '#fef9c3' : '#e2e8f0';

    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(-27, -44, 54, 64, 26);
    ctx.fill();

    if (isCat) {
      for (const s of [-1, 1]) {
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.moveTo(s * 25, -30);
        ctx.lineTo(s * 24, -60);
        ctx.lineTo(s * 5, -43);
        ctx.fill();
      }
      ctx.fillStyle = '#b45309';
      for (const x of [-8, -1.5, 5]) ctx.fillRect(x, -43, 3, 9);
      // 紅項圈與鈴鐺，讓店貓一眼就能辨認
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-27, -5, 54, 7);
      circle(0, 1, 5, '#fde047');
    } else {
      for (const s of [-1, 1]) {
        circle(s * 22, -43, 13, body);
        circle(s * 22, -43, 7.5, '#f9a8d4');
      }
      ctx.fillStyle = belly;
      ctx.beginPath();
      ctx.ellipse(0, 4, 16, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#1e293b';
    ctx.fillStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      if (dazed) {
        ctx.beginPath();
        ctx.moveTo(s * 10 - 4, -30);
        ctx.lineTo(s * 10 + 4, -22);
        ctx.moveTo(s * 10 + 4, -30);
        ctx.lineTo(s * 10 - 4, -22);
        ctx.stroke();
      } else {
        circle(s * 10, -26, 4, '#1e293b');
        circle(s * 10 + 1.2, -27.5, 1.4, '#ffffff');
      }
    }
    circle(0, -17, 3.4, isCat ? '#9a3412' : '#ec4899');
    ctx.lineWidth = 1.4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 14, -17);
      ctx.lineTo(s * 26, -20);
      ctx.moveTo(s * 14, -14);
      ctx.lineTo(s * 26, -12);
      ctx.stroke();
    }

    if (g.kind === 'lid' && g.hp > 1) {
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(0, -36, 32, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-35, -38, 70, 6);
      circle(0, -70, 5, '#1e293b');
    }
  }

  function drawHole(h, index) {
    const { x, y } = h;
    // 蒸籠後緣與內部
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(x, y, 49, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#291507';
    ctx.beginPath();
    ctx.ellipse(x, y, 43, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    if (h.guest) {
      const g = h.guest;
      const up = g.state === 'up' ? Math.min(1, g.t / RISE) : 1 - Math.min(1, g.t / RISE);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 56, y - 100, 112, 100);
      ctx.ellipse(x, y, 43, 13, 0, 0, Math.PI);
      ctx.clip();
      ctx.translate(x + (g.hit > 0 && g.state === 'up' ? Math.sin(time * 70) * 3 : 0), y - 8 + (1 - up) * 78);
      drawGuest(g);
      ctx.restore();
    }

    // 蒸籠前緣
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(x - 49, y);
    ctx.lineTo(x - 49, y + 17);
    ctx.ellipse(x, y + 17, 49, 15, 0, Math.PI, 0, true);
    ctx.lineTo(x + 49, y);
    ctx.lineTo(x + 43, y);
    ctx.ellipse(x, y, 43, 13, 0, 0, Math.PI); // 內緣往下彎，露出洞口前半
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 49, 16, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.fillStyle = '#451a03';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(index + 1), x, y + 25);

    if (h.hammer > 0) {
      const k = h.hammer / 0.16;
      ctx.save();
      ctx.translate(x + 34, y - 30);
      ctx.rotate(-0.5 + k * 1.1);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-3, -8, 6, 46);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.roundRect(-32, -26, 46, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#fecaca';
      ctx.fillRect(-28, -23, 38, 4);
      ctx.restore();
    }
  }

  function render() {
    ctx.fillStyle = fever > 0 ? '#7f1d1d' : '#1e1b4b';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = fever > 0 ? '#991b1b' : '#312e81';
    ctx.fillRect(0, 84, WIDTH, HEIGHT - 84);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.quadraticCurveTo(WIDTH / 2, 78, WIDTH, 62);
    ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const lx = 24 + i * 52;
      const ly = 74 + Math.sin((i / 6) * Math.PI) * 7;
      circle(lx, ly, 8, i % 2 ? '#facc15' : '#f43f5e');
    }

    ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = timeLeft <= 10 ? '#fda4af' : '#f8fafc';
    ctx.fillText(`⏱ ${Math.ceil(timeLeft)}s`, 14, 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`連擊 ${combo}`, WIDTH - 14, 24);
    ctx.fillStyle = 'rgba(2,6,23,0.5)';
    ctx.beginPath();
    ctx.roundRect(98, 14, 150, 20, 10);
    ctx.fill();
    const ratio = fever > 0 ? fever / FEVER_TIME : feverCharge / FEVER_COMBO;
    if (ratio > 0) {
      ctx.fillStyle = fever > 0 ? '#facc15' : '#fb923c';
      ctx.beginPath();
      ctx.roundRect(101, 17, Math.max(14, 144 * ratio), 14, 7);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = fever > 0 ? '#451a03' : '#f8fafc';
    ctx.fillText(fever > 0 ? '狂熱 x2' : '狂熱', 173, 25);
    ctx.textBaseline = 'alphabetic';

    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    holes.forEach(drawHole);
    ctx.restore();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.5);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
    }
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    const c = Math.floor((x - GRID_X) / CELL_W);
    const r = Math.floor((y - GRID_Y) / CELL_H);
    if (c < 0 || c >= COLS || r < 0 || r >= 3) return;
    whack(r * COLS + c);
  };

  // 數字列 1–9 依畫面編號；九宮格數字鍵依實際位置對應
  const NUMPAD = [6, 7, 8, 3, 4, 5, 0, 1, 2];
  const onKeyDown = (e) => {
    if (e.repeat) return;
    const m = /^(Digit|Numpad)([1-9])$/.exec(e.code);
    if (!m) return;
    const n = Number(m[2]) - 1;
    whack(m[1] === 'Numpad' ? NUMPAD[n] : n);
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);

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
      window.removeEventListener('keydown', onKeyDown);
      canvas.remove();
    },
    handleInput() {}
  };
}
