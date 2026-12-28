import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';

/**
 * 經典俄羅斯方塊 (Retro Tetris)
 * 7-Bag 公平隨機、幽靈落點預覽、Next 預覽、Hold 暫存、軟降／硬降與消行升級
 */
export function createTetrisGame(context) {
  const { container, onScore, onGameOver, userNickname } = context;
  const canUseAi = String(userNickname || '').trim() === '葉尚庭';

  const COLS = 10;
  const ROWS = 20;
  const CELL = 20;
  const BOARD_Y = 8;
  const HEIGHT = BOARD_Y * 2 + ROWS * CELL; // 416

  // 寬畫面：HOLD 在左、NEXT 在右的三欄版面；手機：單一窄側欄，棋盤盡量放大
  const COMPACT = (container.clientWidth || 0) < (container.clientHeight || 0) * 1.02;
  const BOARD_X = COMPACT ? 8 : 106;
  const SIDE_X = BOARD_X + COLS * CELL + 12;
  const SIDE_W = COMPACT ? 60 : 86;
  const WIDTH = SIDE_X + SIDE_W + 4;
  const NEXT = { x: SIDE_X, y: 4, w: SIDE_W, h: COMPACT ? 138 : 190 };
  const HOLD = COMPACT ? { x: SIDE_X, y: 150, w: SIDE_W, h: 74 } : { x: 4, y: 4, w: 86, h: 84 };
  const STATS = { x: HOLD.x, y: HOLD.y + HOLD.h + 8, w: HOLD.w, h: 122 };
  const AI = { x: HOLD.x, y: STATS.y + STATS.h + 8, w: HOLD.w, h: 34 };

  const FONT = '-apple-system, "Segoe UI", "Noto Sans TC", "Microsoft JhengHei", sans-serif';

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  // 面板直接浮在遊戲主題背景上，不需要外層黑框
  canvas.style.background = 'transparent';
  canvas.style.border = 'none';
  canvas.style.boxShadow = 'none';

  const SHAPES = {
    I: { color: '#1fc8f5', mat: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
    O: { color: '#ffc81f', mat: [[1,1],[1,1]] },
    T: { color: '#b13df0', mat: [[0,1,0],[1,1,1],[0,0,0]] },
    S: { color: '#4fd126', mat: [[0,1,1],[1,1,0],[0,0,0]] },
    Z: { color: '#f0304f', mat: [[1,1,0],[0,1,1],[0,0,0]] },
    J: { color: '#2f5cf5', mat: [[1,0,0],[1,1,1],[0,0,0]] },
    L: { color: '#ff8a1a', mat: [[0,0,1],[1,1,1],[0,0,0]] }
  };
  const PIECE_KEYS = Object.keys(SHAPES);

  let board = [];
  let bag = [];
  let current = null;
  let nextKey = null;
  let holdKey = null;
  let holdUsed = false;
  const LOCK_DELAY = 0.6;
  const MAX_LOCK_RESETS = 12;

  let score = 0;
  let lines = 0;
  let level = 1;
  let dropTimer = 0;
  let lockTimer = 0;
  let lockResets = 0;
  let pieceSeq = 0;
  let flashRows = [];
  let flashTimer = 0;
  let floatText = null;
  // 純視覺效果
  const TRAIL_LIFE = 0.22;
  let particles = [];
  let trails = [];
  let bump = 0;
  let clock = 0;
  let dasTimer = 0;
  let dasDir = 0;
  let aiEnabled = false;
  let usedAi = false;
  let aiTimer = 0;
  let aiPlan = null; // { rot: 0..3, targetX: number }
  const input = { left: false, right: false, down: false };

  function finishGame() {
    loop.stop();
    render();
    sfx.hurt();
    onGameOver(score, `消除 ${lines} 行 · LV.${level}`);
  }

  function evaluateBoard(simBoard) {
    let completeLines = 0;
    const filtered = [];
    for (let r = 0; r < ROWS; r++) {
      if (simBoard[r].every((cell) => cell !== null)) completeLines++;
      else filtered.push(simBoard[r]);
    }
    while (filtered.length < ROWS) filtered.unshift(Array(COLS).fill(null));

    const heights = Array(COLS).fill(0);
    let holes = 0;
    for (let c = 0; c < COLS; c++) {
      let seenBlock = false;
      for (let r = 0; r < ROWS; r++) {
        if (filtered[r][c]) {
          if (!seenBlock) {
            heights[c] = ROWS - r;
            seenBlock = true;
          }
        } else if (seenBlock) {
          holes++;
        }
      }
    }
    const aggHeight = heights.reduce((a, b) => a + b, 0);
    let bumpiness = 0;
    for (let c = 0; c < COLS - 1; c++) bumpiness += Math.abs(heights[c] - heights[c + 1]);

    return completeLines * 0.76 - aggHeight * 0.51 - holes * 0.36 - bumpiness * 0.18;
  }

  function computeAiPlan(piece) {
    let bestScore = -Infinity;
    let best = { rot: 0, targetX: piece.x };
    let mat = piece.mat.map((r) => [...r]);

    for (let rot = 0; rot < 4; rot++) {
      for (let x = -2; x < COLS + 2; x++) {
        const test = { ...piece, mat, x, y: piece.y };
        if (collides(test, 0, 0, mat)) continue;
        while (!collides(test, 0, 1, mat)) test.y++;

        const sim = board.map((row) => [...row]);
        let valid = true;
        for (let r = 0; r < mat.length; r++) {
          for (let c = 0; c < mat[r].length; c++) {
            if (!mat[r][c]) continue;
            const ny = test.y + r;
            const nx = test.x + c;
            if (ny < 0 || ny >= ROWS || nx < 0 || nx >= COLS) {
              valid = false;
              break;
            }
            sim[ny][nx] = piece.color;
          }
        }
        if (!valid) continue;

        const val = evaluateBoard(sim);
        if (val > bestScore) {
          bestScore = val;
          best = { rot, targetX: x };
        }
      }
      mat = rotateMatrix(mat);
    }
    return best;
  }

  function toggleAi() {
    if (!canUseAi) return;
    aiEnabled = !aiEnabled;
    if (aiEnabled) {
      usedAi = true;
      aiPlan = null;
      aiTimer = 0;
      sfx.powerup();
    } else {
      aiPlan = null;
      sfx.blip();
    }
  }

  function resetLockDelayIfGrounded() {
    if (current && collides(current, 0, 1) && lockResets < MAX_LOCK_RESETS) {
      lockTimer = 0;
      lockResets++;
    }
  }

  function refillBag() {
    const arr = [...PIECE_KEYS];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    bag.push(...arr);
  }

  function popBag() {
    if (bag.length < 4) refillBag(); // 保留足夠數量供 NEXT 預覽
    return bag.shift();
  }

  function makePiece(key) {
    const def = SHAPES[key];
    return {
      key,
      color: def.color,
      mat: def.mat.map((r) => [...r]),
      x: Math.floor((COLS - def.mat[0].length) / 2),
      y: key === 'I' ? -1 : 0
    };
  }

  function collides(piece, ox = 0, oy = 0, mat = piece.mat) {
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat[r].length; c++) {
        if (!mat[r][c]) continue;
        const nx = piece.x + c + ox;
        const ny = piece.y + r + oy;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function spawnNext() {
    const key = nextKey || popBag();
    nextKey = popBag();
    current = makePiece(key);
    pieceSeq++;
    holdUsed = false;
    dropTimer = 0;
    lockTimer = 0;
    lockResets = 0;
    aiPlan = null;

    if (collides(current, 0, 0)) {
      finishGame();
    }
  }

  function resetGame() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    bag = [];
    refillBag();
    nextKey = popBag();
    holdKey = null;
    holdUsed = false;
    score = 0;
    lines = 0;
    level = 1;
    dropTimer = 0;
    lockTimer = 0;
    lockResets = 0;
    dasTimer = 0;
    dasDir = 0;
    aiEnabled = false;
    usedAi = false;
    aiPlan = null;
    aiTimer = 0;
    flashRows = [];
    flashTimer = 0;
    floatText = null;
    particles = [];
    trails = [];
    bump = 0;
    input.left = false;
    input.right = false;
    input.down = false;
    onScore(0);
    spawnNext();
  }

  function rotateMatrix(mat) {
    const n = mat.length;
    const res = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        res[c][n - 1 - r] = mat[r][c];
      }
    }
    return res;
  }

  function tryRotate() {
    if (!current || !loop.isRunning() || loop.isPaused()) return;
    const rotated = rotateMatrix(current.mat);
    // 先試左右位移，再試往上頂一格，貼地或靠牆時也轉得動
    const kicks = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]];
    for (const [kx, ky] of kicks) {
      if (ky && lockResets >= MAX_LOCK_RESETS) break; // 防止無限旋轉拖延
      if (!collides(current, kx, ky, rotated)) {
        current.mat = rotated;
        current.x += kx;
        current.y += ky;
        if (ky) lockResets++;
        resetLockDelayIfGrounded();
        sfx.blip();
        return;
      }
    }
  }

  function holdPiece() {
    if (!current || holdUsed || !loop.isRunning() || loop.isPaused()) return;
    const prevHold = holdKey;
    holdKey = current.key;
    holdUsed = true;
    sfx.blip();
    if (prevHold) {
      current = makePiece(prevHold);
      dropTimer = 0;
      lockTimer = 0;
      lockResets = 0;
      aiPlan = null;
      if (collides(current)) finishGame(); // 頂端沒有位置了，和一般出塊一樣算結束
    } else {
      spawnNext();
      holdUsed = true;
    }
  }

  function lockPiece() {
    for (let r = 0; r < current.mat.length; r++) {
      for (let c = 0; c < current.mat[r].length; c++) {
        if (!current.mat[r][c]) continue;
        const ny = current.y + r;
        const nx = current.x + c;
        if (ny < 0) {
          finishGame();
          return;
        }
        board[ny][nx] = current.color;
      }
    }

    // Clear full lines
    let cleared = 0;
    const fullRows = [];
    board.forEach((row, r) => {
      if (row.every((cell) => cell !== null)) fullRows.push(r);
    });
    for (const r of fullRows) {
      board[r].forEach((color, c) => {
        for (let i = 0; i < 3; i++) {
          particles.push({
            x: BOARD_X + (c + 0.5) * CELL,
            y: BOARD_Y + (r + 0.5) * CELL,
            vx: (Math.random() - 0.5) * 190,
            vy: -40 - Math.random() * 150,
            size: 4 + Math.random() * 6,
            life: 0.4 + Math.random() * 0.35,
            color
          });
        }
      });
    }
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((cell) => cell !== null)) {
        board.splice(r, 1);
        board.unshift(Array(COLS).fill(null));
        cleared++;
        r++;
      }
    }

    if (cleared > 0) {
      const ptsTable = [0, 100, 300, 500, 800];
      const pts = ptsTable[cleared] * level;
      score += pts;
      flashRows = fullRows;
      flashTimer = 0.22;
      floatText = { text: cleared === 4 ? `四行全消 +${pts}` : `+${pts}`, y: Math.max(BOARD_Y + 60, BOARD_Y + fullRows[0] * CELL), life: 0.9 };
      lines += cleared;
      const newLevel = 1 + Math.floor(lines / 10);
      if (newLevel > level) floatText = { ...floatText, text: `升到等級 ${newLevel}`, life: 1.2 };
      level = newLevel;
      onScore(score);
      vibrate(cleared === 4 ? [20, 40, 20] : 25);
      if (cleared === 4) sfx.powerup();
      else sfx.coin();
    } else {
      sfx.hit();
    }

    spawnNext();
  }

  function hardDrop() {
    if (!current || !loop.isRunning() || loop.isPaused()) return;
    const fromY = current.y;
    while (!collides(current, 0, 1)) current.y++;
    const dist = current.y - fromY;
    if (dist > 1) {
      for (let c = 0; c < current.mat[0].length; c++) {
        const top = current.mat.findIndex((row) => row[c]);
        if (top >= 0) trails.push({ x: current.x + c, y0: Math.max(0, fromY + top), y1: current.y + top, life: TRAIL_LIFE });
      }
      bump = 1;
    }
    score += dist * 2;
    onScore(score);
    vibrate(12);
    lockPiece();
  }

  function moveHoriz(dx) {
    if (!current) return false;
    if (!collides(current, dx, 0)) {
      current.x += dx;
      resetLockDelayIfGrounded();
      sfx.tick();
      return true;
    }
    return false;
  }

  function update(dt) {
    clock += dt;
    bump = Math.max(0, bump - dt * 9);
    flashTimer = Math.max(0, flashTimer - dt);
    for (const p of particles) {
      p.vy += 620 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const t of trails) t.life -= dt;
    trails = trails.filter((t) => t.life > 0);
    if (floatText) {
      floatText.y -= 26 * dt;
      floatText.life -= dt;
      if (floatText.life <= 0) floatText = null;
    }
    if (!current) return;

    // 🤖 高速 AI 自動示範模式
    if (aiEnabled) {
      aiTimer -= dt;
      if (aiTimer <= 0) {
        aiTimer = 0.045;
        if (!aiPlan) aiPlan = computeAiPlan(current);
        if (aiPlan.rot > 0) {
          tryRotate();
          aiPlan.rot--;
        } else if (current.x < aiPlan.targetX) {
          if (!moveHoriz(1)) hardDrop();
        } else if (current.x > aiPlan.targetX) {
          if (!moveHoriz(-1)) hardDrop();
        } else {
          hardDrop();
        }
      }
      return;
    }

    // Horizontal DAS
    const dir = input.left ? -1 : input.right ? 1 : 0;
    if (dir !== 0) {
      if (dir !== dasDir) {
        dasDir = dir;
        dasTimer = 0.16;
        moveHoriz(dir);
      } else {
        dasTimer -= dt;
        if (dasTimer <= 0) {
          dasTimer = 0.055;
          moveHoriz(dir);
        }
      }
    } else {
      dasDir = 0;
    }

    // 每升一級落速變快 10%（指數曲線），後期加速較平緩；最快 0.1 秒一格
    const baseInterval = Math.max(0.1, 0.72 * Math.pow(0.9, level - 1));
    const interval = input.down ? Math.min(0.05, baseInterval) : baseInterval;

    if (collides(current, 0, 1)) {
      // 著地鎖定延遲（Lock Delay）：給予 0.6 秒微調時間，移動或旋轉會重新計時
      dropTimer = 0;
      lockTimer += dt;
      if (lockTimer >= LOCK_DELAY) {
        lockPiece();
      }
    } else {
      lockTimer = 0;
      dropTimer += dt;
      if (dropTimer >= interval) {
        dropTimer = 0;
        current.y++;
        if (input.down) {
          score += 1;
          onScore(score);
        }
      }
    }
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
  }

  // ===== 稜面方塊：每種顏色預先畫成一張貼圖 =====
  const SPRITE = 72;
  const sprites = new Map();
  function getSprite(color) {
    if (sprites.has(color)) return sprites.get(color);
    const cv = createSheet(SPRITE, SPRITE, 1, (g) => paintSprite(g, color));
    sprites.set(color, cv);
    return cv;
  }

  function paintSprite(g, color) {
    const S = SPRITE;
    const e = S * 0.17;
    const face = (pts, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
    };
    g.save();
    roundRect(g, 1.5, 1.5, S - 3, S - 3, 7);
    g.clip();
    g.fillStyle = color;
    g.fillRect(0, 0, S, S);
    face([[0, 0], [S, 0], [S - e, e], [e, e]], 'rgba(255,255,255,0.62)');
    face([[0, 0], [e, e], [e, S - e], [0, S]], 'rgba(255,255,255,0.28)');
    face([[S, 0], [S, S], [S - e, S - e], [S - e, e]], 'rgba(0,0,0,0.26)');
    face([[0, S], [e, S - e], [S - e, S - e], [S, S]], 'rgba(0,0,0,0.46)');
    const shine = g.createLinearGradient(e, e, S - e, S - e);
    shine.addColorStop(0, 'rgba(255,255,255,0.34)');
    shine.addColorStop(0.5, 'rgba(255,255,255,0.04)');
    shine.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = shine;
    g.fillRect(e, e, S - e * 2, S - e * 2);
    g.restore();
  }

  function drawCell(px, py, size, color) {
    ctx.drawImage(getSprite(color), px, py, size, size);
  }

  function drawGhostCell(px, py, color) {
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = color;
    ctx.fillRect(px + 1.5, py + 1.5, CELL - 3, CELL - 3);
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px + 2, py + 2, CELL - 4, CELL - 4);
    ctx.globalAlpha = 1;
  }

  // 依實際佔用的格子置中，不受矩陣空白列影響
  function drawMiniPiece(key, cx, cy, sz, alpha = 1) {
    if (!key) return;
    const { mat, color } = SHAPES[key];
    const cells = [];
    mat.forEach((row, r) => row.forEach((v, c) => v && cells.push([c, r])));
    const xs = cells.map(([c]) => c);
    const ys = cells.map(([, r]) => r);
    const ox = cx - ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * sz;
    const oy = cy - ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * sz;
    ctx.globalAlpha = alpha;
    for (const [c, r] of cells) drawCell(ox + c * sz, oy + r * sz, sz, color);
    ctx.globalAlpha = 1;
  }

  // ===== 靜態機殼（發光外框、面板、格線）：只畫一次 =====
  const STRIP = 20;
  function paintHousing(g) {
    const k = canvas.width / WIDTH;
    g.setTransform(k, 0, 0, k, 0, 0);
    const bw = COLS * CELL;
    const bh = ROWS * CELL;

    const frame = (x, y, w, h, title) => {
      const grad = g.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, '#a6fff2');
      grad.addColorStop(0.5, '#35dfd8');
      grad.addColorStop(1, '#1a9fd6');
      g.save();
      g.shadowColor = 'rgba(70,240,235,0.75)';
      g.shadowBlur = 5 * k;
      g.fillStyle = grad;
      roundRect(g, x, y, w, h, 7);
      g.fill();
      g.restore();
      const top = title ? STRIP : 3;
      g.fillStyle = '#050b26';
      roundRect(g, x + 3, y + top, w - 6, h - top - 3, 4);
      g.fill();
      if (title) {
        g.fillStyle = '#05264a';
        g.font = `900 12px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(title, x + 8, y + 14.5);
      }
    };

    frame(NEXT.x, NEXT.y, NEXT.w, NEXT.h, 'NEXT');
    frame(HOLD.x, HOLD.y, HOLD.w, HOLD.h, 'HOLD');
    frame(STATS.x, STATS.y, STATS.w, STATS.h);
    frame(BOARD_X - 4, BOARD_Y - 4, bw + 8, bh + 8);

    if (!COMPACT) {
      g.fillStyle = '#05264a';
      roundRect(g, HOLD.x + HOLD.w - 24, HOLD.y + 3.5, 18, 14, 3.5);
      g.fill();
      g.fillStyle = '#a6fff2';
      g.font = `900 10px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('E', HOLD.x + HOLD.w - 15, HOLD.y + 14);
    }

    const bg = g.createLinearGradient(0, BOARD_Y, 0, BOARD_Y + bh);
    bg.addColorStop(0, '#03071c');
    bg.addColorStop(1, '#0a1a4a');
    g.fillStyle = bg;
    g.fillRect(BOARD_X, BOARD_Y, bw, bh);
    g.strokeStyle = 'rgba(120,190,255,0.15)';
    g.lineWidth = 0.7;
    g.beginPath();
    for (let c = 1; c < COLS; c++) {
      g.moveTo(BOARD_X + c * CELL, BOARD_Y);
      g.lineTo(BOARD_X + c * CELL, BOARD_Y + bh);
    }
    for (let r = 1; r < ROWS; r++) {
      g.moveTo(BOARD_X, BOARD_Y + r * CELL);
      g.lineTo(BOARD_X + bw, BOARD_Y + r * CELL);
    }
    g.stroke();
  }
  const housing = createSheet(canvas.width, canvas.height, 1, paintHousing);

  // ===== 全畫面動態背景：隨等級換色的光點海面 =====
  const PALETTES = [
    ['#04103f', '#0a49b0', '#17b9e0', '190,250,255'],
    ['#140a45', '#4a2bb8', '#b04fe0', '240,205,255'],
    ['#032f3c', '#05808a', '#2fd69a', '205,255,225'],
    ['#2c0a3d', '#a02a78', '#ff7a5c', '255,225,195'],
    ['#1b1040', '#7a2fa8', '#f0b03c', '255,240,190']
  ];
  const bgCanvas = document.createElement('canvas');
  const bgCtx = bgCanvas.getContext('2d');
  bgCanvas.setAttribute('aria-hidden', 'true');
  Object.assign(bgCanvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    maxWidth: 'none',
    maxHeight: 'none',
    zIndex: '-1',
    border: 'none',
    borderRadius: '0',
    boxShadow: 'none',
    pointerEvents: 'none'
  });
  container.appendChild(bgCanvas);
  const calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const drifters = Array.from({ length: 12 }, (_, i) => ({
    key: PIECE_KEYS[i % PIECE_KEYS.length],
    x: (i * 0.383 + 0.05) % 1,
    y: (i * 0.271) % 1,
    speed: 0.012 + (i % 4) * 0.006,
    size: 0.016 + (i % 3) * 0.008
  }));
  let bgSkip = 0;
  // 暫停時顯示卡重新啟動，背景也要補畫一次
  bgCanvas.addEventListener?.('contextrestored', () => {
    bgSkip = 0;
    canvas.refreshSoon?.();
  });

  function renderBackdrop() {
    if (bgSkip++ % 2) return; // 背景半速更新即可，減輕手機負擔
    // 低解析度繪製後由 CSS 放大，光點會自然柔化
    const ratio = Math.min(1, 960 / Math.max(window.innerWidth || 960, window.innerHeight || 960));
    const w = Math.max(2, Math.round((window.innerWidth || 960) * ratio));
    const h = Math.max(2, Math.round((window.innerHeight || 640) * ratio));
    if (bgCanvas.width !== w || bgCanvas.height !== h) {
      bgCanvas.width = w;
      bgCanvas.height = h;
    }
    const t = calm ? 0 : clock;
    const g = bgCtx;
    const [deep, mid, glow, dot] = PALETTES[(level - 1) % PALETTES.length];
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, deep);
    sky.addColorStop(0.6, mid);
    sky.addColorStop(1, glow);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    // 緩慢上浮的方塊剪影
    g.fillStyle = `rgba(${dot},0.1)`;
    const unit = Math.max(w, h);
    for (const d of drifters) {
      const y = h * (1.1 - ((d.y + t * d.speed) % 1.2));
      const x = w * d.x + Math.sin(t * 0.4 + d.y * 9) * 8;
      const s = unit * d.size;
      SHAPES[d.key].mat.forEach((row, r) => row.forEach((v, c) => v && g.fillRect(x + c * s, y + r * s, s - 1.5, s - 1.5)));
    }

    // 透視光點海面：越近越大，亮度隨波浪流動
    const horizon = h * 0.46;
    const rows = 15;
    for (let r = 0; r < rows; r++) {
      const z = (r + ((t * 0.35) % 1)) / rows;
      const depth = z * z;
      const gap = w * (0.028 + depth * 0.085);
      const rx = gap * 0.33;
      const cols = Math.ceil(w / gap / 2) + 1;
      for (let band = 0; band < 3; band++) {
        g.beginPath();
        for (let c = -cols; c <= cols; c++) {
          const wave = Math.sin(c * 0.55 + t * 1.3) + Math.sin(z * 9 - t * 1.7 + c * 0.2);
          const lv = wave > 0.7 ? 2 : wave > -0.5 ? 1 : 0;
          if (lv !== band) continue;
          const x = w / 2 + c * gap;
          const y = horizon + depth * h * 0.6 + Math.sin(c * 0.4 + t) * h * 0.008;
          g.moveTo(x + rx, y);
          g.ellipse(x, y, rx, rx * 0.5, 0, 0, Math.PI * 2);
        }
        g.fillStyle = `rgba(${dot},${(0.07 + band * 0.17) * Math.min(1, z * 2.5)})`;
        g.fill();
      }
    }
  }

  function drawStat(label, value, x, y) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fe9ea';
    ctx.font = `bold 10px ${FONT}`;
    ctx.fillText(label, x, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 22px ${FONT}`;
    ctx.fillText(String(value), x, y + 22);
  }

  function renderBoard() {
    const bw = COLS * CELL;
    const bh = ROWS * CELL;

    for (const t of trails) {
      const h = (t.y1 - t.y0) * CELL;
      const grad = ctx.createLinearGradient(0, BOARD_Y + t.y0 * CELL, 0, BOARD_Y + t.y0 * CELL + h);
      grad.addColorStop(0, 'rgba(150,245,255,0)');
      grad.addColorStop(1, 'rgba(150,245,255,0.4)');
      ctx.globalAlpha = t.life / TRAIL_LIFE;
      ctx.fillStyle = grad;
      ctx.fillRect(BOARD_X + t.x * CELL, BOARD_Y + t.y0 * CELL, CELL, h);
    }
    ctx.globalAlpha = 1;

    // 已落定的方塊略暗，讓正在操作的方塊跳出來
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!board[r][c]) continue;
        const x = BOARD_X + c * CELL;
        const y = BOARD_Y + r * CELL;
        drawCell(x, y, CELL, board[r][c]);
        ctx.fillStyle = 'rgba(4,10,40,0.2)';
        ctx.fillRect(x, y, CELL, CELL);
      }
    }

    if (current) {
      let drop = 0;
      while (!collides(current, 0, drop + 1)) drop++;
      const cells = [];
      current.mat.forEach((row, r) => row.forEach((v, c) => v && cells.push([current.x + c, current.y + r])));
      if (drop > 0) {
        for (const [c, r] of cells) {
          if (r + drop >= 0) drawGhostCell(BOARD_X + c * CELL, BOARD_Y + (r + drop) * CELL, current.color);
        }
      }
      // 外圍白光：先畫一圈較大的底
      ctx.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(clock * 5) * 0.15})`;
      for (const [c, r] of cells) {
        if (r >= 0) ctx.fillRect(BOARD_X + c * CELL - 1.3, BOARD_Y + r * CELL - 1.3, CELL + 2.6, CELL + 2.6);
      }
      for (const [c, r] of cells) {
        if (r >= 0) drawCell(BOARD_X + c * CELL, BOARD_Y + r * CELL, CELL, current.color);
      }
    }

    if (flashTimer > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(flashTimer / 0.22) * 0.85})`;
      for (const r of flashRows) ctx.fillRect(BOARD_X, BOARD_Y + r * CELL, bw, CELL);
    }
    for (const p of particles) {
      ctx.globalAlpha = Math.min(1, p.life * 2.5);
      drawCell(p.x - p.size / 2, p.y - p.size / 2, p.size, p.color);
    }
    ctx.globalAlpha = 1;

    // 疊太高：外框轉紅並閃爍
    if (board.slice(0, 5).some((row) => row.some(Boolean))) {
      ctx.strokeStyle = `rgba(255,60,80,${0.65 + Math.sin(clock * 7) * 0.35})`;
      ctx.lineWidth = 4;
      roundRect(ctx, BOARD_X - 2, BOARD_Y - 2, bw + 4, bh + 4, 6);
      ctx.stroke();
    }

    if (floatText) {
      ctx.globalAlpha = Math.min(1, floatText.life * 2);
      ctx.font = `900 24px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#061236';
      ctx.strokeText(floatText.text, BOARD_X + bw / 2, floatText.y);
      ctx.fillStyle = '#ffe14d';
      ctx.fillText(floatText.text, BOARD_X + bw / 2, floatText.y);
      ctx.globalAlpha = 1;
    }
  }

  function render() {
    renderBackdrop();
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    ctx.translate(0, bump * 3);
    ctx.drawImage(housing, 0, 0, WIDTH, HEIGHT);
    renderBoard();
    ctx.restore();

    // NEXT：第一個最大
    const ncx = NEXT.x + NEXT.w / 2;
    const ny = (f) => NEXT.y + STRIP + (NEXT.h - STRIP) * f;
    const big = COMPACT ? 12 : 17;
    drawMiniPiece(nextKey, ncx, ny(0.21), big);
    drawMiniPiece(bag[0], ncx, ny(0.54), big * 0.76);
    drawMiniPiece(bag[1], ncx, ny(0.82), big * 0.76);

    // HOLD：本回合已用過時變暗
    const hy = HOLD.y + STRIP + (HOLD.h - STRIP) / 2 - 1;
    if (holdKey) {
      drawMiniPiece(holdKey, HOLD.x + HOLD.w / 2, hy, big, holdUsed ? 0.35 : 1);
    } else {
      ctx.fillStyle = '#8fa6d8';
      ctx.font = `10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(COMPACT ? '點此暫存' : '尚未暫存', HOLD.x + HOLD.w / 2, hy + 4);
    }

    // 等級、行數與升級進度
    const sx = STATS.x + 10;
    const barW = STATS.w - 20;
    drawStat('等級', level, sx, STATS.y + 19);
    drawStat('行數', lines, sx, STATS.y + 61);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i < lines % 10 ? '#ffe14d' : 'rgba(143,233,234,0.2)';
      ctx.fillRect(sx + (barW / 10) * i, STATS.y + 93, barW / 10 - 1.5, 6);
    }
    ctx.fillStyle = '#b9c8ee';
    ctx.font = `10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(COMPACT ? `再 ${10 - (lines % 10)} 行` : `再 ${10 - (lines % 10)} 行升級`, sx, STATS.y + 113);

    if (canUseAi) {
      // 葉尚庭專屬 AI 示範切換鈕
      ctx.fillStyle = aiEnabled ? '#1f9d55' : '#0b2a66';
      roundRect(ctx, AI.x, AI.y, AI.w, AI.h, 7);
      ctx.fill();
      ctx.strokeStyle = aiEnabled ? '#a8ffc9' : '#35dfd8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(aiEnabled ? 'AI 執行中' : 'AI 示範', AI.x + AI.w / 2, AI.y + AI.h / 2 + 4);
    }
  }

  // ===== 手機觸控手勢：點擊旋轉、左右拖曳逐格移動、下拖軟降、快速下滑硬降、快速上滑暫存 =====
  let gesture = null;
  const vibrate = (ms) => {
    try {
      globalThis.navigator?.vibrate?.(ms);
    } catch {
      // ignore
    }
  };

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    const p = toLocalCoords(e.clientX, e.clientY);
    const inside = (b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    if (inside(HOLD)) {
      holdPiece();
      return;
    }
    if (canUseAi && inside(AI)) {
      toggleAi();
      return;
    }
    gesture = {
      id: e.pointerId,
      sx: p.x,
      sy: p.y,
      lastX: p.x,
      lastY: p.y,
      t: performance.now(),
      moved: false,
      seq: pieceSeq
    };
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
  };

  const onPointerMove = (e) => {
    if (!gesture || e.pointerId !== gesture.id || !current) return;
    if (!loop.isRunning() || loop.isPaused()) return;
    const p = toLocalCoords(e.clientX, e.clientY);
    const step = CELL * 0.85;
    while (p.x - gesture.lastX >= step) {
      moveHoriz(1);
      gesture.lastX += step;
      gesture.moved = true;
    }
    while (gesture.lastX - p.x >= step) {
      moveHoriz(-1);
      gesture.lastX -= step;
      gesture.moved = true;
    }
    while (p.y - gesture.lastY >= step) {
      // 方塊鎖定後，同一次拖曳不再影響下一塊
      if (gesture.seq === pieceSeq && current && !collides(current, 0, 1)) {
        current.y++;
        score += 1;
        onScore(score);
      }
      gesture.lastY += step;
      gesture.moved = true;
    }
  };

  const onPointerUp = (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    const p = toLocalCoords(e.clientX, e.clientY);
    const dt = performance.now() - gesture.t;
    const dx = p.x - gesture.sx;
    const dy = p.y - gesture.sy;
    const samePiece = gesture.seq === pieceSeq;
    const vertical = samePiece && Math.abs(dy) > Math.abs(dx) * 1.4;
    gesture = null;
    if (!loop.isRunning() || loop.isPaused()) return;

    if (dt < 260 && vertical && dy > CELL * 2.2) {
      hardDrop();
    } else if (dt < 320 && vertical && dy < -CELL * 2) {
      holdPiece();
    } else if (Math.hypot(dx, dy) < 12 && dt < 350) {
      tryRotate();
    }
  };

  const onPointerCancel = () => {
    gesture = null;
  };

  // E 為主鍵（左手自然落點；Shift 連按會觸發 Windows 相黏鍵，僅作相容保留）
  const HOLD_KEYS = ['KeyE', 'KeyQ', 'KeyC', 'ShiftLeft', 'ShiftRight'];

  const onKeyExtra = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!loop.isRunning() || loop.isPaused()) return;
    if (HOLD_KEYS.includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) holdPiece(); // 按住不放不會連續暫存下一塊
    } else if (e.code === 'KeyI') {
      e.preventDefault();
      toggleAi();
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyExtra);

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      input.left = false;
      input.right = false;
      input.down = false;
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyExtra);
      bgCanvas.remove();
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (!loop.isRunning() || loop.isPaused()) return;
      if (action === 'left') input.left = pressed;
      else if (action === 'right') input.right = pressed;
      else if (action === 'down') input.down = pressed;
      else if (action === 'up' && pressed) tryRotate();
      else if (action === 'action' && pressed) hardDrop();
      else if (action === 'hold' && pressed) holdPiece();
    }
  };
}
