import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 5. 小精靈迷宮 (Pac-Maze 優化版)
 * - 修正出生卡牆問題，改用流暢網格轉向與即時 180° 迴轉
 * - 霓虹迷宮牆、4 隻差異化 AI 幽靈、大力丸反擊連擊 (200/400/800/1600)、獎勵櫻桃與關卡加速
 */
export function createPacMazeGame(context) {
  const { container, onScore, onGameOver } = context;

  // 15x17 左右對稱、四通八達的經典迷宮（# 牆壁, . 能量豆, o 大力丸, ' ' 空地, = 幽靈屋出口門）
  const BOARD_LAYOUT = [
    '###############', // 0
    '#o.....#.....o#', // 1
    '#.##.#.#.#.##.#', // 2
    '#.............#', // 3
    '#.##.#.###.#.##', // 4
    '#....#..#..#..#', // 5
    '###.## # ##.###', // 6 (c=7 open)
    '###.#  =  #.###', // 7 (c=5..9 open, c=7 gate)
    '....... .......', // 8 (左右循環隧道，全列暢通！)
    '###.# ### #.###', // 9
    '###.#     #.###', // 10
    '###.#.###.#.###', // 11
    '#......#......#', // 12
    '#.##.#.#.#.##.#', // 13
    '#o..... .....o#', // 14 (r=14, c=7 Pac-Man 出生點)
    '#.............#', // 15
    '###############'  // 16
  ];

  const ROWS = BOARD_LAYOUT.length; // 17
  const COLS = 15;
  const TILE = 24;
  const TOP_HUD = 26;
  const WIDTH = COLS * TILE; // 360
  const HEIGHT = TOP_HUD + ROWS * TILE; // 434

  const { canvas, ctx } = createRetroCanvas(container, WIDTH, HEIGHT);

  let grid = [];
  let pac = null;
  let ghosts = [];
  let floatTexts = [];
  let bonusFruit = null;
  let pelletsEaten = 0;
  let score = 0;
  let lives = 3;
  let level = 1;
  let frightenedTimer = 0;
  let ghostCombo = 0;
  let mouthPhase = 0;
  let readyTimer = 0;
  let time = 0;

  const GHOST_DEFS = [
    { name: 'blinky', color: '#ef4444', col: 7, row: 6, delay: 0 },
    { name: 'pinky',  color: '#f472b6', col: 6, row: 8, delay: 1.5 },
    { name: 'inky',   color: '#38bdf8', col: 8, row: 8, delay: 3.0 },
    { name: 'clyde',  color: '#fb923c', col: 7, row: 8, delay: 4.5 }
  ];

  function tileCenter(c, r) {
    return {
      x: c * TILE + TILE / 2,
      y: TOP_HUD + r * TILE + TILE / 2
    };
  }

  function isWallTile(r, c, allowGate = false) {
    if (r < 0 || r >= ROWS) return true;
    const wc = ((c % COLS) + COLS) % COLS;
    const ch = grid[r][wc];
    if (ch === '#') return true;
    if (ch === '=' && !allowGate) return true;
    return false;
  }

  function loadMaze() {
    grid = BOARD_LAYOUT.map((row) => row.split(''));
    pelletsEaten = 0;
    bonusFruit = null;
    floatTexts = [];
    resetActors();
  }

  function resetActors() {
    const pStart = tileCenter(7, 14);
    pac = {
      x: pStart.x,
      y: pStart.y,
      dir: { x: -1, y: 0 },
      nextDir: { x: -1, y: 0 }
    };

    ghosts = GHOST_DEFS.map((gd) => {
      const pos = tileCenter(gd.col, gd.row);
      return {
        name: gd.name,
        color: gd.color,
        x: pos.x,
        y: pos.y,
        dir: { x: gd.col <= 7 ? -1 : 1, y: 0 },
        releaseTimer: gd.delay,
        scared: false, // 每隻幽靈各自記錄；被吃掉重生後不再受同一顆大力丸影響
        lastDecisionTile: ''
      };
    });

    frightenedTimer = 0;
    ghostCombo = 0;
    readyTimer = 0.9;
  }

  function resetGame() {
    score = 0;
    lives = 3;
    level = 1;
    loadMaze();
    onScore(0);
  }

  function addFloatText(text, x, y, color = '#facc15') {
    floatTexts.push({ text, x, y, color, life: 0.9 });
  }

  function moveActorOnGrid(actor, dir, dist, allowGate = false) {
    const nx = actor.x + dir.x * dist;
    const ny = actor.y + dir.y * dist;
    const col = Math.floor(actor.x / TILE);
    const row = Math.floor((actor.y - TOP_HUD) / TILE);
    const center = tileCenter(col, row);

    // 檢查前方下一格是否為牆
    const aheadX = nx + dir.x * (TILE * 0.45);
    const aheadY = ny + dir.y * (TILE * 0.45);
    const aheadC = Math.floor(aheadX / TILE);
    const aheadR = Math.floor((aheadY - TOP_HUD) / TILE);

    if (isWallTile(aheadR, aheadC, allowGate)) {
      actor.x = center.x;
      actor.y = center.y;
      return false;
    }

    actor.x = nx;
    actor.y = ny;

    // 水平隧道循環
    if (actor.x < 0) actor.x += WIDTH;
    if (actor.x >= WIDTH) actor.x -= WIDTH;
    return true;
  }

  function update(dt) {
    time += dt;
    mouthPhase += dt * 12;

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 24 * dt;
      floatTexts[i].life -= dt;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    if (readyTimer > 0) {
      readyTimer -= dt;
      return;
    }

    if (frightenedTimer > 0) {
      frightenedTimer -= dt;
      if (frightenedTimer <= 0) {
        ghostCombo = 0;
        for (const g of ghosts) g.scared = false;
      }
    }

    // ===== Pac-Man 移動與流暢轉彎 =====
    const pacSpeed = 112 + Math.min(36, (level - 1) * 7);
    const pCol = ((Math.floor(pac.x / TILE) % COLS) + COLS) % COLS;
    const pRow = Math.floor((pac.y - TOP_HUD) / TILE);
    const pCenter = tileCenter(pCol, pRow);

    // 即時 180° 迴轉
    if (pac.nextDir.x === -pac.dir.x && pac.nextDir.y === -pac.dir.y) {
      pac.dir = { ...pac.nextDir };
    } else if (pac.nextDir.x !== pac.dir.x || pac.nextDir.y !== pac.dir.y) {
      const nearX = Math.abs(pac.x - pCenter.x) <= 6;
      const nearY = Math.abs(pac.y - pCenter.y) <= 6;
      if (nearX && nearY && !isWallTile(pRow + pac.nextDir.y, pCol + pac.nextDir.x, false)) {
        pac.x = pCenter.x;
        pac.y = pCenter.y;
        pac.dir = { ...pac.nextDir };
      }
    }

    moveActorOnGrid(pac, pac.dir, pacSpeed * dt, false);

    // 吃豆子與大力丸
    const curCol = ((Math.floor(pac.x / TILE) % COLS) + COLS) % COLS;
    const curRow = Math.floor((pac.y - TOP_HUD) / TILE);
    const cell = grid[curRow]?.[curCol];
    if (cell === '.') {
      grid[curRow][curCol] = ' ';
      pelletsEaten++;
      score += 10;
      onScore(score);
      sfx.blip();
      if (pelletsEaten === 40 && !bonusFruit) {
        const fPos = tileCenter(7, 10);
        bonusFruit = { x: fPos.x, y: fPos.y, ttl: 12 };
      }
    } else if (cell === 'o') {
      grid[curRow][curCol] = ' ';
      pelletsEaten++;
      score += 50;
      onScore(score);
      frightenedTimer = Math.max(4.0, 7.0 - (level - 1) * 0.45);
      ghostCombo = 0;
      // 幽靈立刻反轉逃跑
      ghosts.forEach((g) => {
        g.scared = true;
        g.dir = { x: -g.dir.x, y: -g.dir.y };
        g.lastDecisionTile = '';
      });
      sfx.powerup();
    }

    // 獎勵櫻桃
    if (bonusFruit) {
      bonusFruit.ttl -= dt;
      if (bonusFruit.ttl <= 0) {
        bonusFruit = null;
      } else if (Math.hypot(pac.x - bonusFruit.x, pac.y - bonusFruit.y) < 16) {
        score += 300;
        onScore(score);
        addFloatText('+300 🍒', bonusFruit.x, bonusFruit.y, '#f43f5e');
        sfx.powerup();
        bonusFruit = null;
      }
    }

    // 檢查是否清盤過關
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

    // ===== 幽靈 AI =====
    const allDirs = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 }
    ];

    for (const g of ghosts) {
      const gSpeed = g.scared ? 64 : 84 + Math.min(36, (level - 1) * 7);
      if (g.releaseTimer > 0) {
        g.releaseTimer -= dt;
        continue;
      }

      const gc = ((Math.floor(g.x / TILE) % COLS) + COLS) % COLS;
      const gr = Math.floor((g.y - TOP_HUD) / TILE);
      const gCenter = tileCenter(gc, gr);
      const tileKey = `${gr},${gc}`;

      if (
        Math.abs(g.x - gCenter.x) <= 3.5 &&
        Math.abs(g.y - gCenter.y) <= 3.5 &&
        g.lastDecisionTile !== tileKey
      ) {
        g.lastDecisionTile = tileKey;
        const valid = allDirs.filter((d) => {
          if (d.x === -g.dir.x && d.y === -g.dir.y) return false;
          return !isWallTile(gr + d.y, gc + d.x, true);
        });

        if (valid.length > 0) {
          g.x = gCenter.x;
          g.y = gCenter.y;
          // 目標座標依幽靈性格區分
          let tx = pac.x;
          let ty = pac.y;
          if (g.name === 'pinky') {
            tx += pac.dir.x * TILE * 3;
            ty += pac.dir.y * TILE * 3;
          } else if (g.name === 'clyde' && Math.hypot(g.x - pac.x, g.y - pac.y) < TILE * 4) {
            tx = 0;
            ty = HEIGHT;
          }

          valid.sort((a, b) => {
            const da = Math.hypot(gCenter.x + a.x * TILE - tx, gCenter.y + a.y * TILE - ty);
            const db = Math.hypot(gCenter.x + b.x * TILE - tx, gCenter.y + b.y * TILE - ty);
            return g.scared ? db - da : da - db;
          });
          g.dir = Math.random() < 0.78 ? valid[0] : valid[Math.floor(Math.random() * valid.length)];
        } else {
          g.dir = { x: -g.dir.x, y: -g.dir.y };
        }
      }

      const moved = moveActorOnGrid(g, g.dir, gSpeed * dt, true);
      if (!moved) {
        g.lastDecisionTile = '';
        const open = allDirs.filter((d) => !isWallTile(gr + d.y, gc + d.x, true));
        if (open.length > 0) g.dir = open[Math.floor(Math.random() * open.length)];
      }

      // 碰撞判定
      if (Math.hypot(g.x - pac.x, g.y - pac.y) < TILE * 0.62) {
        if (g.scared) {
          g.scared = false;
          ghostCombo++;
          const pts = 200 * Math.pow(2, Math.min(3, ghostCombo - 1));
          score += pts;
          onScore(score);
          addFloatText(`+${pts}`, g.x, g.y, '#38bdf8');
          sfx.coin();
          const home = tileCenter(7, 8);
          g.x = home.x;
          g.y = home.y;
          g.releaseTimer = 2.0;
          g.lastDecisionTile = '';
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
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Top HUD
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, WIDTH, TOP_HUD);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`LV.${level}`, 10, 17);
    ctx.textAlign = 'center';
    if (frightenedTimer > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`反擊時間 ${Math.ceil(frightenedTimer)}s`, WIDTH / 2, 17);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('🟡'.repeat(Math.max(0, lives)), WIDTH - 10, 17);

    // Maze walls & pellets
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = grid[r][c];
        const x = c * TILE;
        const y = TOP_HUD + r * TILE;
        if (ch === '#') {
          ctx.fillStyle = '#1e3a8a';
          ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
          ctx.strokeStyle = '#3b82f6';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
        } else if (ch === '=') {
          ctx.fillStyle = '#f472b6';
          ctx.fillRect(x + 2, y + TILE / 2 - 2, TILE - 4, 4);
        } else if (ch === '.') {
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === 'o') {
          const pulse = 5.5 + Math.sin(time * 8) * 1.4;
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Bonus fruit
    if (bonusFruit) {
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🍒', bonusFruit.x, bonusFruit.y + 1);
      ctx.textBaseline = 'alphabetic'; // 還原，否則 HUD 與加分文字會跑位
    }

    // Pac-Man
    const mouth = 0.2 + Math.abs(Math.sin(mouthPhase)) * 0.4;
    const baseAngle =
      pac.dir.x > 0 ? 0 : pac.dir.x < 0 ? Math.PI : pac.dir.y > 0 ? Math.PI / 2 : -Math.PI / 2;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(pac.x, pac.y);
    ctx.arc(pac.x, pac.y, TILE * 0.44, baseAngle + mouth, baseAngle + Math.PI * 2 - mouth);
    ctx.closePath();
    ctx.fill();

    // Ghosts
    for (const g of ghosts) {
      const col =
        g.scared
          ? frightenedTimer < 2 && Math.floor(frightenedTimer * 8) % 2 === 0
            ? '#f8fafc'
            : '#2563eb'
          : g.color;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(g.x, g.y - 2, TILE * 0.4, Math.PI, 0);
      ctx.lineTo(g.x + TILE * 0.4, g.y + TILE * 0.4);
      ctx.lineTo(g.x + TILE * 0.15, g.y + TILE * 0.24);
      ctx.lineTo(g.x, g.y + TILE * 0.4);
      ctx.lineTo(g.x - TILE * 0.15, g.y + TILE * 0.24);
      ctx.lineTo(g.x - TILE * 0.4, g.y + TILE * 0.4);
      ctx.closePath();
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(g.x - 5, g.y - 5, 4, 4);
      ctx.fillRect(g.x + 1, g.y - 5, 4, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(g.x - 4 + g.dir.x, g.y - 4 + g.dir.y, 2, 2);
      ctx.fillRect(g.x + 2 + g.dir.x, g.y - 4 + g.dir.y, 2, 2);
    }

    // Floating score popups
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    for (const ft of floatTexts) {
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    if (readyTimer > 0) {
      ctx.fillStyle = 'rgba(6, 10, 20, 0.72)';
      ctx.fillRect(WIDTH / 2 - 64, TOP_HUD + 10 * TILE - 12, 128, 28);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('READY!', WIDTH / 2, TOP_HUD + 10 * TILE + 7);
    }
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
