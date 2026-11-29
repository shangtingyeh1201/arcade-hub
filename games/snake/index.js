/**
 * 範例小遊戲 1：霓虹貪食蛇 (Neon Snake)
 * 符合 Arcade Hub 標準遊戲介面規範
 */

export function createSnakeGame(context) {
  const { container, onScore, onGameOver, sound } = context;

  const GRID_SIZE = 18;
  const CELL_PX = 20;
  const CANVAS_SIZE = GRID_SIZE * CELL_PX;

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_SIZE;
  canvas.height = CANVAS_SIZE;
  const ctx = canvas.getContext('2d');
  container.appendChild(canvas);

  let snake = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = { x: 10, y: 10 };
  let score = 0;
  let running = false;
  let paused = false;
  let rafId = null;
  let lastTick = 0;
  let stepMs = 135;

  function spawnFood() {
    const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
    const empty = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (!occupied.has(`${x},${y}`)) {
          empty.push({ x, y });
        }
      }
    }
    if (empty.length === 0) return null;
    return empty[Math.floor(Math.random() * empty.length)];
  }

  function resetState() {
    snake = [
      { x: 6, y: 9 },
      { x: 5, y: 9 },
      { x: 4, y: 9 }
    ];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score = 0;
    stepMs = 135;
    food = spawnFood();
    onScore(0);
  }

  function draw() {
    // Background
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Subtle grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID_SIZE; i++) {
      const pos = i * CELL_PX + 0.5;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, CANVAS_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(CANVAS_SIZE, pos);
      ctx.stroke();
    }

    // Food
    if (food) {
      const fx = food.x * CELL_PX + CELL_PX / 2;
      const fy = food.y * CELL_PX + CELL_PX / 2;
      ctx.save();
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(fx, fy, CELL_PX * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Snake
    snake.forEach((seg, idx) => {
      const isHead = idx === 0;
      const pad = isHead ? 1.5 : 2.5;
      const x = seg.x * CELL_PX + pad;
      const y = seg.y * CELL_PX + pad;
      const size = CELL_PX - pad * 2;

      ctx.save();
      if (isHead) {
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#38bdf8';
      } else {
        const ratio = 1 - idx / Math.max(snake.length + 4, 10);
        ctx.fillStyle = `rgba(34, 197, 94, ${Math.max(0.35, ratio)})`;
      }
      ctx.beginPath();
      ctx.roundRect(x, y, size, size, 5);
      ctx.fill();
      ctx.restore();
    });
  }

  function step() {
    dir = nextDir;
    const head = {
      x: snake[0].x + dir.x,
      y: snake[0].y + dir.y
    };

    // Wall collision
    if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
      finishGame('撞到邊界了！');
      return;
    }

    // Self collision：沒吃到食物時尾巴這一步會移走，所以走進尾巴原本的格子是安全的
    const willGrow = food && head.x === food.x && head.y === food.y;
    const body = willGrow ? snake : snake.slice(0, -1);
    if (body.some((seg) => seg.x === head.x && seg.y === head.y)) {
      finishGame('咬到自己了！');
      return;
    }

    snake.unshift(head);

    if (food && head.x === food.x && head.y === food.y) {
      score += 10;
      stepMs = Math.max(70, 135 - Math.floor(score / 30) * 6);
      sound.playScore();
      onScore(score);
      food = spawnFood();
      if (!food) {
        finishGame('太強了！你填滿了整個棋盤！');
        return;
      }
    } else {
      snake.pop();
    }
  }

  function finishGame(reason) {
    running = false;
    cancelLoop();
    draw();
    onGameOver(score, `${reason}（長度 ${snake.length}）`);
  }

  function loop(timestamp) {
    if (!running || paused) return;
    if (!lastTick) lastTick = timestamp;
    if (timestamp - lastTick >= stepMs) {
      lastTick = timestamp;
      step();
      if (!running) return;
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function cancelLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function setDirection(x, y) {
    // Prevent immediate 180-degree reversal
    if (dir.x === -x && dir.y === -y) return;
    nextDir = { x, y };
  }

  return {
    start() {
      cancelLoop();
      resetState();
      running = true;
      paused = false;
      lastTick = 0;
      draw();
      rafId = requestAnimationFrame(loop);
    },

    pause() {
      paused = true;
      cancelLoop();
    },

    resume() {
      if (!running || !paused) return;
      paused = false;
      lastTick = 0;
      rafId = requestAnimationFrame(loop);
    },

    destroy() {
      running = false;
      paused = false;
      cancelLoop();
      canvas.remove();
    },

    handleInput(action, pressed) {
      if (!pressed || !running || paused) return;
      if (action === 'up') setDirection(0, -1);
      else if (action === 'down') setDirection(0, 1);
      else if (action === 'left') setDirection(-1, 0);
      else if (action === 'right') setDirection(1, 0);
    }
  };
}
