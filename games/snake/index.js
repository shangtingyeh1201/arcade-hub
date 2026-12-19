import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 霓虹貪食蛇 (Neon Snake)
 * - 平滑補間移動、轉向指令佇列（快速連按兩個方向不會漏掉）
 * - 連續快吃累積 COMBO；每吃 5 顆出現限時金色果實
 * - 道具：❄️ 緩速、🛡️ 護盾（抵擋一次撞擊）
 */
export function createSnakeGame(context) {
  const { container, onScore, onGameOver } = context;

  const GRID = 18;
  const CELL = 20;
  const BOARD = GRID * CELL;
  const HUD_H = 34;
  const WIDTH = BOARD;
  const HEIGHT = BOARD + HUD_H;

  const BASE_STEP = 0.135;
  const MIN_STEP = 0.07;
  const COMBO_WINDOW = 4;
  const GOLD_LIFE = 6;
  const ITEM_LIFE = 8;
  const SLOW_TIME = 6;
  const MAX_QUEUE = 2;

  const { canvas, ctx } = createRetroCanvas(container, WIDTH, HEIGHT);

  let snake = [];
  let prevTail = null;
  let dir = { x: 1, y: 0 };
  let queue = [];
  let food = null;
  let gold = null;
  let item = null;
  let score = 0;
  let eaten = 0;
  let combo = 0;
  let comboTimer = 0;
  let slowTimer = 0;
  let shield = false;
  let invuln = 0;
  let acc = 0;
  let time = 0;
  let particles = [];
  let floats = [];

  const same = (a, b) => Boolean(a && b && a.x === b.x && a.y === b.y);

  function randomEmptyCell() {
    const taken = new Set(snake.map((s) => s.y * GRID + s.x));
    for (const p of [food, gold, item]) if (p) taken.add(p.y * GRID + p.x);
    const empty = [];
    for (let i = 0; i < GRID * GRID; i++) if (!taken.has(i)) empty.push(i);
    if (!empty.length) return null;
    const i = empty[Math.floor(Math.random() * empty.length)];
    return { x: i % GRID, y: Math.floor(i / GRID) };
  }

  function stepTime() {
    const base = Math.max(MIN_STEP, BASE_STEP - Math.floor(eaten / 3) * 0.005);
    return slowTimer > 0 ? base * 1.5 : base;
  }

  function resetGame() {
    snake = [
      { x: 6, y: 9 },
      { x: 5, y: 9 },
      { x: 4, y: 9 }
    ];
    prevTail = { x: 3, y: 9 };
    dir = { x: 1, y: 0 };
    queue = [];
    food = null;
    gold = null;
    item = null;
    score = 0;
    eaten = 0;
    combo = 0;
    comboTimer = 0;
    slowTimer = 0;
    shield = false;
    invuln = 0;
    acc = 0;
    particles = [];
    floats = [];
    food = randomEmptyCell();
    onScore(0);
  }

  function burst(cell, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 90;
      particles.push({
        x: (cell.x + 0.5) * CELL,
        y: (cell.y + 0.5) * CELL,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.5,
        color
      });
    }
  }

  function addFloat(cell, text, color) {
    floats.push({
      x: Math.max(34, Math.min(BOARD - 34, (cell.x + 0.5) * CELL)),
      y: Math.max(18, cell.y * CELL),
      text,
      color,
      life: 0.9
    });
  }

  function addScore(points) {
    score += points;
    onScore(score);
  }

  function finishGame(reason) {
    loop.stop();
    acc = stepTime(); // 定格在補間終點，避免蛇頭在結束畫面退回上一格
    render();
    onGameOver(score, `${reason}（長度 ${snake.length}）`);
  }

  function isBlocked(cell, grows) {
    if (cell.x < 0 || cell.x >= GRID || cell.y < 0 || cell.y >= GRID) return 'wall';
    // 沒長大時尾巴這一步會移走，走進尾巴原本的格子是安全的
    const last = grows ? snake.length : snake.length - 1;
    for (let i = 0; i < last; i++) if (same(snake[i], cell)) return 'self';
    return null;
  }

  /** 護盾擋下撞擊後，自動轉向活動空間較大的一側 */
  function findEscape(head) {
    const options = [
      { x: -dir.y, y: dir.x },
      { x: dir.y, y: -dir.x }
    ];
    let best = null;
    let bestRoom = 0;
    for (const d of options) {
      let room = 0;
      let cell = { x: head.x + d.x, y: head.y + d.y };
      while (!isBlocked(cell, false)) {
        room++;
        cell = { x: cell.x + d.x, y: cell.y + d.y };
      }
      if (room > bestRoom) {
        bestRoom = room;
        best = d;
      }
    }
    return best;
  }

  function step() {
    if (queue.length) dir = queue.shift();

    let head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    let grows = same(head, food);
    const block = isBlocked(head, grows);

    if (block) {
      const escape = shield ? findEscape(snake[0]) : null;
      if (!escape) {
        sfx.explode();
        burst(snake[0], '#f43f5e', 20);
        finishGame(block === 'wall' ? '撞到邊界了！' : '咬到自己了！');
        return;
      }
      shield = false;
      invuln = 0.6;
      queue = [];
      dir = escape;
      sfx.hurt();
      burst(snake[0], '#a78bfa', 16);
      addFloat(snake[0], '護盾抵擋！', '#c4b5fd');
      head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      grows = same(head, food);
    }

    prevTail = { ...snake[snake.length - 1] };
    snake.unshift(head);
    if (!grows) snake.pop();

    if (same(head, gold)) {
      const pts = 30 + Math.ceil(gold.life) * 5;
      addScore(pts);
      addFloat(head, `+${pts}`, '#facc15');
      burst(head, '#facc15', 18);
      sfx.powerup();
      gold = null;
    }

    if (same(head, item)) {
      if (item.type === 'slow') {
        slowTimer = SLOW_TIME;
        addFloat(head, '緩速', '#7dd3fc');
      } else {
        shield = true;
        addFloat(head, '護盾', '#c4b5fd');
      }
      burst(head, item.type === 'slow' ? '#7dd3fc' : '#c4b5fd');
      sfx.powerup();
      item = null;
    }

    if (grows) {
      eaten++;
      combo = comboTimer > 0 ? combo + 1 : 1;
      comboTimer = COMBO_WINDOW;
      const pts = 10 + Math.min(5, combo - 1) * 2;
      addScore(pts);
      addFloat(head, combo > 1 ? `+${pts} x${combo}` : `+${pts}`, '#fda4af');
      burst(head, '#fb7185');
      sfx.coin();

      food = null;
      food = randomEmptyCell();
      if (!food) {
        sfx.win();
        finishGame('太強了！你填滿了整個棋盤！');
        return;
      }
      if (eaten % 5 === 0 && !gold) {
        const cell = randomEmptyCell();
        if (cell) gold = { ...cell, life: GOLD_LIFE };
      }
      if (eaten % 8 === 0 && !item) {
        const cell = randomEmptyCell();
        const type = shield || Math.random() < 0.5 ? 'slow' : 'shield';
        if (cell) item = { ...cell, type, life: ITEM_LIFE };
      }
    }
  }

  function update(dt) {
    time += dt;
    comboTimer = Math.max(0, comboTimer - dt);
    if (comboTimer === 0) combo = 0;
    slowTimer = Math.max(0, slowTimer - dt);
    invuln = Math.max(0, invuln - dt);

    if (gold && (gold.life -= dt) <= 0) gold = null;
    if (item && (item.life -= dt) <= 0) item = null;

    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const f of floats) {
      f.y -= 24 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    acc += dt;
    while (acc >= stepTime()) {
      acc -= stepTime();
      step();
      if (!loop.isRunning()) return;
    }
  }

  function drawOrb(cell, color, radius) {
    const x = (cell.x + 0.5) * CELL;
    const y = (cell.y + 0.5) * CELL;
    const r = radius * (1 + Math.sin(time * 5) * 0.08);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTimerRing(cell, color, ratio) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(
      (cell.x + 0.5) * CELL,
      (cell.y + 0.5) * CELL,
      CELL * 0.62,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * Math.max(0, ratio)
    );
    ctx.stroke();
  }

  function drawSnake() {
    // 頭尾依步進比例補間，中段維持在格點上，轉角不會被切斜
    const t = Math.min(1, acc / stepTime());
    const center = (c) => ({ x: (c.x + 0.5) * CELL, y: (c.y + 0.5) * CELL });
    const mix = (a, b) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

    const head = mix(center(snake[1]), center(snake[0]));
    const tail = mix(center(prevTail), center(snake[snake.length - 1]));
    const pts = [head, ...snake.slice(1).map(center), tail];

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    };
    ctx.strokeStyle = shield ? 'rgba(167,139,250,0.45)' : 'rgba(34,197,94,0.2)';
    ctx.lineWidth = CELL * 1.1;
    trace();
    for (let i = pts.length - 1; i > 0; i--) {
      const k = i / pts.length;
      ctx.strokeStyle = `hsl(${190 - k * 55}, 80%, ${60 - k * 18}%)`;
      ctx.lineWidth = CELL * (0.78 - k * 0.22);
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i - 1].x, pts[i - 1].y);
      ctx.stroke();
    }

    ctx.fillStyle = invuln > 0 && Math.floor(invuln * 12) % 2 === 0 ? '#ffffff' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(head.x, head.y, CELL * 0.48, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [-1, 1]) {
      const ex = head.x + dir.x * 3 - dir.y * side * 4.2;
      const ey = head.y + dir.y * 3 + dir.x * side * 4.2;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, ey, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex + dir.x, ey + dir.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, WIDTH, HUD_H);
    ctx.font = 'bold 13px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#86efac';
    ctx.fillText(`長度 ${snake.length}`, 12, HUD_H / 2);

    if (combo > 1) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fda4af';
      ctx.fillText(`COMBO x${combo}`, WIDTH / 2, HUD_H / 2 - 2);
      ctx.fillRect(WIDTH / 2 - 40, HUD_H - 7, 80 * (comboTimer / COMBO_WINDOW), 3);
    }

    const status = [];
    if (slowTimer > 0) status.push(`❄️ ${Math.ceil(slowTimer)}s`);
    if (shield) status.push('🛡️');
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(status.join('  '), WIDTH - 12, HUD_H / 2);
    ctx.textBaseline = 'alphabetic';
  }

  function render() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.save();
    ctx.translate(0, HUD_H);
    ctx.beginPath();
    ctx.rect(0, 0, BOARD, BOARD);
    ctx.clip();

    ctx.fillStyle = 'rgba(148,163,184,0.045)';
    for (let y = 0; y < GRID; y++) {
      for (let x = y % 2; x < GRID; x += 2) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
    ctx.strokeStyle = slowTimer > 0 ? 'rgba(125,211,252,0.7)' : 'rgba(56,189,248,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, BOARD - 2, BOARD - 2);

    if (food) drawOrb(food, '#fb7185', CELL * 0.36);
    if (gold) {
      drawOrb(gold, '#facc15', CELL * 0.4);
      drawTimerRing(gold, '#fde68a', gold.life / GOLD_LIFE);
    }
    if (item) {
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(item.type === 'slow' ? '❄️' : '🛡️', (item.x + 0.5) * CELL, (item.y + 0.5) * CELL + 1);
      ctx.textBaseline = 'alphabetic';
      drawTimerRing(item, '#c4b5fd', item.life / ITEM_LIFE);
    }

    drawSnake();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.5);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px sans-serif';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    drawHud();
  }

  function setDirection(x, y) {
    const last = queue.length ? queue[queue.length - 1] : dir;
    // 同方向或 180 度迴轉都忽略
    if (last.x === x || last.y === y) return;
    if (queue.length < MAX_QUEUE) queue.push({ x, y });
  }

  const loop = createGameLoop({ update, render });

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
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!pressed || !loop.isRunning() || loop.isPaused()) return;
      if (action === 'up') setDirection(0, -1);
      else if (action === 'down') setDirection(0, 1);
      else if (action === 'left') setDirection(-1, 0);
      else if (action === 'right') setDirection(1, 0);
    }
  };
}
