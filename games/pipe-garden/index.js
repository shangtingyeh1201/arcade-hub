import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 水管接接樂 (Pipe Garden)
 * - 點水管轉 90 度，把水從左邊水龍頭接到右邊的菜園
 * - 接通一關會補時間，關卡越後面格子越多、補得越少，最後不再補
 * - 時間用完就結束；剩越多時間、轉越少次分數越高
 */
export function createPipeGardenGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const TOP = 42;
  const BX = 34;
  const BY = 92;
  const BOARD = 292;
  const START_TIME = 40;
  const MAX_TIME = 60;
  // 開口：1 上、2 右、4 下、8 左
  const DIRS = [
    { bit: 1, back: 4, dr: -1, dc: 0 },
    { bit: 2, back: 8, dr: 0, dc: 1 },
    { bit: 4, back: 1, dr: 1, dc: 0 },
    { bit: 8, back: 2, dr: 0, dc: -1 }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let score = 0;
  let level = 1;
  let timeLeft = START_TIME;
  let size = 4;
  let grid = [];
  let from = 0;
  let to = 0;
  let need = 0; // 最少要轉幾次
  let turns = 0;
  let wet = new Map(); // 格子 → 離水龍頭幾格
  let solved = 0;
  let floats = [];
  let cursor = null;
  let time = 0;

  const rotate = (m) => ((m << 1) | (m >> 3)) & 15;
  const key = (r, c) => r * size + c;
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /** 隨機找一條從左邊到右邊的路 */
  function randomPath() {
    const seen = new Set([key(from, 0)]);
    const path = [[from, 0]];
    while (path.length) {
      const [r, c] = path[path.length - 1];
      if (r === to && c === size - 1) return path;
      const next = shuffle([...DIRS]).find((d) => {
        const nr = r + d.dr;
        const nc = c + d.dc;
        return nr >= 0 && nc >= 0 && nr < size && nc < size && !seen.has(key(nr, nc));
      });
      if (!next) path.pop();
      else {
        seen.add(key(r + next.dr, c + next.dc));
        path.push([r + next.dr, c + next.dc]);
      }
    }
    return [];
  }

  function flow() {
    wet = new Map();
    if (!(grid[from * size].mask & 8)) return false;
    const queue = [[from, 0]];
    wet.set(key(from, 0), 0);
    while (queue.length) {
      const [r, c] = queue.shift();
      const cur = grid[key(r, c)];
      for (const d of DIRS) {
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (!(cur.mask & d.bit) || nr < 0 || nc < 0 || nr >= size || nc >= size || wet.has(key(nr, nc))) continue;
        if (!(grid[key(nr, nc)].mask & d.back)) continue;
        wet.set(key(nr, nc), wet.get(key(r, c)) + 1);
        queue.push([nr, nc]);
      }
    }
    return wet.has(key(to, size - 1)) && Boolean(grid[key(to, size - 1)].mask & 2);
  }

  function setupLevel() {
    size = level < 3 ? 4 : level < 8 ? 5 : 6;
    from = Math.floor(Math.random() * size);
    to = Math.floor(Math.random() * size);
    let path = [];
    for (let i = 0; i < 14; i++) {
      const p = randomPath();
      if (p.length >= size + 2 && (!path.length || p.length < path.length)) path = p;
    }
    if (!path.length) path = randomPath();
    const masks = Array.from({ length: size * size }, () => (Math.random() < 0.55 ? 3 : Math.random() < 0.7 ? 5 : 7));
    path.forEach(([r, c], i) => {
      const prev = path[i - 1];
      const next = path[i + 1];
      let m = 0;
      for (const d of DIRS) {
        if (prev ? prev[0] === r + d.dr && prev[1] === c + d.dc : d.bit === 8) m |= d.bit;
        if (next ? next[0] === r + d.dr && next[1] === c + d.dc : d.bit === 2) m |= d.bit;
      }
      if (Math.random() < 0.12) m |= [1, 2, 4, 8][Math.floor(Math.random() * 4)];
      masks[key(r, c)] = m;
    });
    const answer = [...masks];
    let tries = 0;
    do {
      grid = answer.map((m) => {
        let mask = m;
        for (let i = Math.floor(Math.random() * 4); i > 0; i--) mask = rotate(mask);
        return { mask, spin: 0 };
      });
    } while (flow() && ++tries < 20);
    need = 0;
    for (const [r, c] of path) {
      let m = grid[key(r, c)].mask;
      while (m !== answer[key(r, c)]) {
        m = rotate(m);
        need++;
      }
    }
    turns = 0;
    solved = 0;
    if (cursor) cursor = { r: Math.min(cursor.r, size - 1), c: Math.min(cursor.c, size - 1) };
    flow();
  }

  function resetGame() {
    score = 0;
    level = 1;
    timeLeft = START_TIME;
    floats = [];
    cursor = null;
    setupLevel();
    onScore(0);
  }

  function turn(r, c) {
    if (!loop.isRunning() || loop.isPaused() || solved) return;
    const t = grid[key(r, c)];
    t.mask = rotate(t.mask);
    t.spin = 1;
    turns++;
    const before = wet.size;
    if (flow()) {
      const speed = Math.round(timeLeft);
      const neat = Math.max(0, 60 - Math.max(0, turns - need) * 5);
      const pts = 100 + level * 20 + speed + neat;
      score += pts;
      onScore(score);
      solved = 0.001;
      floats.push({ str: `接通了 +${pts}`, x: 180, y: 232, life: 1.1, color: '#ffe066', size: 28 });
      if (neat >= 55) floats.push({ str: '幾乎沒浪費！', x: 180, y: 266, life: 1.1, color: '#9af0b4', size: 19 });
      sfx.powerup();
    } else if (wet.size > before) sfx.coin();
    else sfx.tick();
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    for (const t of grid) t.spin = Math.max(0, t.spin - dt / 0.11);
    for (const f of floats) {
      f.y -= 16 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
    if (solved) {
      solved += dt;
      if (solved > 1.15) {
        const more = Math.max(0, (size === 4 ? 9 : size === 5 ? 13 : 17) - level * 0.65);
        timeLeft = Math.min(MAX_TIME, timeLeft + more);
        if (more >= 1) floats.push({ str: `時間 +${Math.round(more)} 秒`, x: 180, y: 78, life: 1, color: '#9af0b4', size: 18 });
        level++;
        setupLevel();
      }
      return; // 放水時不扣時間
    }
    timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0) {
      loop.stop();
      render();
      sfx.explode();
      onGameOver(score, `接通 ${level - 1} 關`);
    }
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size2, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size2}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function pipe(mask, s, wetNow) {
    const h = s / 2;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    for (const [w, color] of [[0.44, wetNow ? '#1766a6' : '#59636e'], [0.32, wetNow ? '#39b6f5' : '#a9b4be'], [0.08, wetNow ? '#c9efff' : '#e3e9ee']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = s * w;
      ctx.beginPath();
      for (const d of DIRS) {
        if (!(mask & d.bit)) continue;
        ctx.moveTo(-d.dc * s * w * 0.5, -d.dr * s * w * 0.5);
        ctx.lineTo(d.dc * h, d.dr * h);
      }
      ctx.stroke();
    }
  }

  function sprout(x, y, s, grown) {
    ctx.fillStyle = '#4c9e3f';
    ctx.beginPath();
    ctx.ellipse(x - 7 * s, y - 4 * s, 8 * s, 4.5 * s, 0.5, 0, Math.PI * 2);
    ctx.ellipse(x + 7 * s, y - 4 * s, 8 * s, 4.5 * s, -0.5, 0, Math.PI * 2);
    ctx.fill();
    if (!grown) return;
    ctx.fillStyle = '#79c95d';
    ctx.beginPath();
    ctx.arc(x, y - 8 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a6e384';
    ctx.beginPath();
    ctx.arc(x - 2 * s, y - 10 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // 天空、菜園、木板底只畫一次
  const scene = document.createElement('canvas');
  scene.width = canvas.width;
  scene.height = canvas.height;
  {
    const g = scene.getContext('2d');
    g.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    g.fillStyle = '#bfe7f7';
    g.fillRect(0, 0, WIDTH, HEIGHT);
    g.fillStyle = '#ffffff';
    for (const [x, y, r] of [[70, 74, 13], [88, 68, 17], [107, 75, 12], [262, 80, 11], [278, 74, 14], [294, 81, 10]]) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#8fcf6a';
    g.fillRect(0, 380, WIDTH, 40);
    g.fillStyle = '#8a5a34';
    g.fillRect(0, 404, WIDTH, HEIGHT - 404);
    g.fillStyle = '#a06c42';
    for (let i = 0; i < 4; i++) g.fillRect(0, 412 + i * 24, WIDTH, 10);
    g.fillStyle = '#6d4526';
    g.beginPath();
    g.roundRect(BX - 8, BY - 8, BOARD + 16, BOARD + 16, 14);
    g.fill();
    g.fillStyle = '#d9b382';
    g.beginPath();
    g.roundRect(BX, BY, BOARD, BOARD, 6);
    g.fill();
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.drawImage(scene, 0, 0, WIDTH, HEIGHT);
    const s = BOARD / size;
    const reach = solved ? solved * 26 : Infinity;

    // 水龍頭與菜園入口
    const fy = BY + (from + 0.5) * s;
    const ty = BY + (to + 0.5) * s;
    ctx.fillStyle = '#1766a6';
    ctx.fillRect(BX - 30, fy - s * 0.2, 32, s * 0.4);
    ctx.fillStyle = '#39b6f5';
    ctx.fillRect(BX - 30, fy - s * 0.13, 32, s * 0.26);
    ctx.fillStyle = '#d8342b';
    ctx.beginPath();
    ctx.arc(BX - 18, fy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(BX - 24, fy - 1.5, 12, 3);
    ctx.fillRect(BX - 19.5, fy - 6, 3, 12);
    const done = solved > 0.45;
    ctx.fillStyle = done ? '#1766a6' : '#59636e';
    ctx.fillRect(BX + BOARD - 2, ty - s * 0.2, 14, s * 0.4);
    ctx.fillStyle = done ? '#39b6f5' : '#a9b4be';
    ctx.fillRect(BX + BOARD - 2, ty - s * 0.13, 14, s * 0.26);
    sprout(BX + BOARD + 20, ty + 7, 0.85, done);

    grid.forEach((t, i) => {
      const r = Math.floor(i / size);
      const c = i % size;
      const x = BX + c * s;
      const y = BY + r * s;
      const isWet = wet.has(i) && wet.get(i) <= reach;
      ctx.fillStyle = isWet ? '#cfe9f5' : (r + c) % 2 ? '#e9cfa6' : '#e2c496';
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
      ctx.save();
      ctx.translate(x + s / 2, y + s / 2);
      if (t.spin) ctx.rotate((-Math.PI / 2) * t.spin);
      pipe(t.mask, s - (t.spin ? 4 : 0), isWet);
      ctx.restore();
    });
    if (cursor) {
      ctx.strokeStyle = '#ff5a3c';
      ctx.lineWidth = 4;
      ctx.strokeRect(BX + cursor.c * s + 2, BY + cursor.r * s + 2, s - 4, s - 4);
    }

    // 菜園：每接通一關多長一棵
    const grown = level - 1 + (done ? 1 : 0);
    for (let i = 0; i < 18; i++) sprout(26 + (i % 9) * 38.5, 436 + Math.floor(i / 9) * 32, 1, i < grown);

    ctx.fillStyle = '#1d4b63';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`第 ${level} 關`, 14, 28, 17, '#ffffff');
    text(`轉了 ${turns} 次`, 180, 28, 15, '#c9efff', 'center');
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 346, 28, 17, timeLeft <= 10 && Math.sin(time * 10) > 0 ? '#ff9a8d' : '#ffffff', 'right');
    ctx.fillStyle = '#16384b';
    ctx.fillRect(0, TOP, WIDTH, 6);
    ctx.fillStyle = timeLeft <= 10 ? '#ff7a66' : '#ffd23f';
    ctx.fillRect(0, TOP, (WIDTH * timeLeft) / MAX_TIME, 6);

    ctx.lineJoin = 'round';
    if (level === 1 && !turns) outlined('點水管，把水接到右邊的菜', 180, 78, 18, '#ffffff');
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      outlined(f.str, f.x, f.y, f.size, f.color);
    }
    ctx.globalAlpha = 1;
  }

  function outlined(str, x, y, size2, color) {
    ctx.font = `900 ${size2}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1d4b63';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const loop = createGameLoop({ update, render });
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    cursor = null;
    const p = toLocalCoords(e.clientX, e.clientY);
    const c = Math.floor(((p.x - BX) / BOARD) * size);
    const r = Math.floor(((p.y - BY) / BOARD) * size);
    if (r >= 0 && c >= 0 && r < size && c < size) turn(r, c);
  };
  canvas.addEventListener('pointerdown', onPointerDown);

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
    handleInput(action, isDown) {
      if (!isDown || !loop.isRunning() || loop.isPaused()) return;
      if (!cursor) {
        cursor = { r: from, c: 0 };
        if (action !== 'action') return;
      }
      if (action === 'left') cursor.c = (cursor.c + size - 1) % size;
      else if (action === 'right') cursor.c = (cursor.c + 1) % size;
      else if (action === 'up') cursor.r = (cursor.r + size - 1) % size;
      else if (action === 'down') cursor.r = (cursor.r + 1) % size;
      else if (action === 'action') turn(cursor.r, cursor.c);
    }
  };
}
