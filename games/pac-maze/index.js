import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 5. 小精靈迷宮 (Pac-Maze 復刻版)
 * 點陣迷宮收集能量豆、吃大力丸反擊巡邏幽靈連擊加分
 */
export function createPacMazeGame(context) {
  const { container, onScore, onGameOver } = context;

  // 15x17 maze: # wall, . pellet, o power pellet, ' ' empty, - ghost gate
  const MAZE_TEMPLATE = [
    '###############',
    '#o.....#.....o#',
    '#.##.#.#.#.##.#',
    '#.............#',
    '#.##.#.###.#.##',
    '#....#..#..#..#',
    '####.## # ##.##',
    '   #.#     #.# ',
    '####.# -#- #.####'.slice(0, 15),
    '    .  # #  .  ',
    '####.# ### #.####'.slice(0, 15),
    '   #.#     #.# ',
    '####.# ### #.####'.slice(0, 15),
    '#......#......#',
    '#.##.#.#.#.##.#',
    '#o...#...#...o#',
    '###############'
  ];

  const ROWS = MAZE_TEMPLATE.length;
  const COLS = 15;
  const TILE = 24;
  const WIDTH = COLS * TILE;
  const HEIGHT = ROWS * TILE;

  const { canvas, ctx } = createRetroCanvas(container, WIDTH, HEIGHT);

  let grid = [];
  let pac = null;
  let ghosts = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let frightenedTimer = 0;
  let ghostCombo = 0;
  let mouthPhase = 0;

  const GHOST_COLORS = ['#ef4444', '#f472b6', '#38bdf8', '#fb923c'];

  function loadMaze() {
    grid = MAZE_TEMPLATE.map((row) => row.split(''));
    resetActors();
  }

  function resetActors() {
    pac = { r: 13, c: 7, x: 7 * TILE + TILE / 2, y: 13 * TILE + TILE / 2, dir: { x: 0, y: 0 }, nextDir: { x: -1, y: 0 } };
    ghosts = [
      { x: 7 * TILE + TILE / 2, y: 7 * TILE + TILE / 2, dir: { x: 1, y: 0 }, color: GHOST_COLORS[0], eaten: false },
      { x: 6 * TILE + TILE / 2, y: 9 * TILE + TILE / 2, dir: { x: 0, y: -1 }, color: GHOST_COLORS[1], eaten: false },
      { x: 8 * TILE + TILE / 2, y: 9 * TILE + TILE / 2, dir: { x: 0, y: -1 }, color: GHOST_COLORS[2], eaten: false },
      { x: 7 * TILE + TILE / 2, y: 9 * TILE + TILE / 2, dir: { x: -1, y: 0 }, color: GHOST_COLORS[3], eaten: false }
    ];
    frightenedTimer = 0;
    ghostCombo = 0;
  }

  function resetGame() {
    score = 0;
    lives = 3;
    level = 1;
    loadMaze();
    onScore(0);
  }

  function isWall(r, c) {
    if (r < 0 || r >= ROWS) return true;
    const wc = ((c % COLS) + COLS) % COLS;
    return grid[r][wc] === '#';
  }

  function canStep(x, y, dir, speedDt) {
    const nx = x + dir.x * speedDt;
    const ny = y + dir.y * speedDt;
    const margin = TILE * 0.42;
    const pts = [
      [nx - margin, ny - margin],
      [nx + margin, ny - margin],
      [nx - margin, ny + margin],
      [nx + margin, ny + margin]
    ];
    for (const [px, py] of pts) {
      const c = Math.floor(px / TILE);
      const r = Math.floor(py / TILE);
      if (isWall(r, c)) return false;
    }
    return true;
  }

  function snapCenter(val) {
    return Math.floor(val / TILE) * TILE + TILE / 2;
  }

  function update(dt) {
    mouthPhase += dt * 10;
    if (frightenedTimer > 0) {
      frightenedTimer -= dt;
      if (frightenedTimer <= 0) ghostCombo = 0;
    }

    const pacSpeed = 104 + Math.min(30, (level - 1) * 6);
    const centerX = snapCenter(pac.x);
    const centerY = snapCenter(pac.y);

    // Turn when near tile center
    if (Math.abs(pac.x - centerX) < 4 && Math.abs(pac.y - centerY) < 4) {
      if (canStep(centerX, centerY, pac.nextDir, 4)) {
        pac.x = centerX;
        pac.y = centerY;
        pac.dir = { ...pac.nextDir };
      }
    }

    if (canStep(pac.x, pac.y, pac.dir, pacSpeed * dt)) {
      pac.x += pac.dir.x * pacSpeed * dt;
      pac.y += pac.dir.y * pacSpeed * dt;
    }

    // Wrap horizontal tunnels
    if (pac.x < 0) pac.x += WIDTH;
    if (pac.x >= WIDTH) pac.x -= WIDTH;

    // Eat pellets
    const pr = Math.floor(pac.y / TILE);
    const pc = ((Math.floor(pac.x / TILE) % COLS) + COLS) % COLS;
    const cell = grid[pr]?.[pc];
    if (cell === '.') {
      grid[pr][pc] = ' ';
      score += 10;
      onScore(score);
      sfx.blip();
    } else if (cell === 'o') {
      grid[pr][pc] = ' ';
      score += 50;
      onScore(score);
      frightenedTimer = Math.max(3.5, 6.5 - (level - 1) * 0.4);
      ghostCombo = 0;
      sfx.powerup();
    }

    // Check pellets left
    let pelletsLeft = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] === '.' || grid[r][c] === 'o') pelletsLeft++;
      }
    }
    if (pelletsLeft === 0) {
      level++;
      score += 1000;
      onScore(score);
      sfx.win();
      loadMaze();
      return;
    }

    // Ghosts AI
    const gSpeed = (frightenedTimer > 0 ? 64 : 84 + Math.min(32, (level - 1) * 6));
    const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

    for (const g of ghosts) {
      const gx = snapCenter(g.x);
      const gy = snapCenter(g.y);
      const nearCenter = Math.abs(g.x - gx) < 3.5 && Math.abs(g.y - gy) < 3.5;

      if (nearCenter) {
        const valid = dirs.filter((d) => {
          if (d.x === -g.dir.x && d.y === -g.dir.y) return false;
          return canStep(gx, gy, d, 5);
        });
        if (valid.length > 0) {
          // Chase or flee pac
          valid.sort((a, b) => {
            const da = Math.hypot(gx + a.x * TILE - pac.x, gy + a.y * TILE - pac.y);
            const db = Math.hypot(gx + b.x * TILE - pac.x, gy + b.y * TILE - pac.y);
            return frightenedTimer > 0 ? db - da : da - db;
          });
          g.dir = Math.random() < 0.72 ? valid[0] : valid[Math.floor(Math.random() * valid.length)];
        } else {
          g.dir = { x: -g.dir.x, y: -g.dir.y };
        }
      }

      if (canStep(g.x, g.y, g.dir, gSpeed * dt)) {
        g.x += g.dir.x * gSpeed * dt;
        g.y += g.dir.y * gSpeed * dt;
      } else {
        g.dir = dirs[Math.floor(Math.random() * dirs.length)];
      }
      if (g.x < 0) g.x += WIDTH;
      if (g.x >= WIDTH) g.x -= WIDTH;

      // Collision with Pac
      if (Math.hypot(g.x - pac.x, g.y - pac.y) < TILE * 0.65) {
        if (frightenedTimer > 0) {
          ghostCombo++;
          const pts = 200 * Math.pow(2, Math.min(3, ghostCombo - 1));
          score += pts;
          onScore(score);
          sfx.coin();
          g.x = 7 * TILE + TILE / 2;
          g.y = 9 * TILE + TILE / 2;
        } else {
          lives--;
          sfx.hurt();
          if (lives <= 0) {
            loop.stop();
            render();
            onGameOver(score, `闖關至第 ${level} 關`);
            return;
          }
          resetActors();
          return;
        }
      }
    }
  }

  function render() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = grid[r][c];
        const x = c * TILE;
        const y = r * TILE;
        if (ch === '#') {
          ctx.fillStyle = '#1d4ed8';
          ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
        } else if (ch === '.') {
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(x + TILE / 2 - 2, y + TILE / 2 - 2, 4, 4);
        } else if (ch === 'o') {
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Pac-Man
    const mouth = 0.25 + Math.abs(Math.sin(mouthPhase)) * 0.35;
    const baseAngle =
      pac.dir.x > 0 ? 0 : pac.dir.x < 0 ? Math.PI : pac.dir.y > 0 ? Math.PI / 2 : -Math.PI / 2;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(pac.x, pac.y);
    ctx.arc(pac.x, pac.y, TILE * 0.42, baseAngle + mouth, baseAngle + Math.PI * 2 - mouth);
    ctx.closePath();
    ctx.fill();

    // Ghosts
    for (const g of ghosts) {
      const col = frightenedTimer > 0
        ? (frightenedTimer < 2 && Math.floor(frightenedTimer * 8) % 2 === 0 ? '#f8fafc' : '#2563eb')
        : g.color;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(g.x, g.y - 2, TILE * 0.38, Math.PI, 0);
      ctx.lineTo(g.x + TILE * 0.38, g.y + TILE * 0.38);
      ctx.lineTo(g.x - TILE * 0.38, g.y + TILE * 0.38);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fff';
      ctx.fillRect(g.x - 5, g.y - 4, 4, 4);
      ctx.fillRect(g.x + 1, g.y - 4, 4, 4);
    }

    // HUD
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`LV.${level}  ${'🟡'.repeat(Math.max(0, lives))}`, 8, 15);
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
      if (action === 'up') pac.nextDir = { x: 0, y: -1 };
      else if (action === 'down') pac.nextDir = { x: 0, y: 1 };
      else if (action === 'left') pac.nextDir = { x: -1, y: 0 };
      else if (action === 'right') pac.nextDir = { x: 1, y: 0 };
    }
  };
}
