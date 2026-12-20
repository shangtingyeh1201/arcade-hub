import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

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
  const BOARD_X = 16;
  const BOARD_Y = 20;
  const SIDE_X = BOARD_X + COLS * CELL + 14;
  const HOLD_Y = 180;
  const AI_Y = 326;
  const WIDTH = 340;
  const HEIGHT = BOARD_Y * 2 + ROWS * CELL; // 440

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);

  const SHAPES = {
    I: { color: '#38bdf8', mat: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
    O: { color: '#facc15', mat: [[1,1],[1,1]] },
    T: { color: '#a855f7', mat: [[0,1,0],[1,1,1],[0,0,0]] },
    S: { color: '#22c55e', mat: [[0,1,1],[1,1,0],[0,0,0]] },
    Z: { color: '#ef4444', mat: [[1,1,0],[0,1,1],[0,0,0]] },
    J: { color: '#3b82f6', mat: [[1,0,0],[1,1,1],[0,0,0]] },
    L: { color: '#f97316', mat: [[0,0,1],[1,1,1],[0,0,0]] }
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
      floatText = { text: cleared === 4 ? `四行全消 +${pts}` : `+${pts}`, y: BOARD_Y + fullRows[0] * CELL, life: 0.9 };
      lines += cleared;
      level = 1 + Math.floor(lines / 10);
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
    let dist = 0;
    while (!collides(current, 0, 1)) {
      current.y++;
      dist++;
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
    flashTimer = Math.max(0, flashTimer - dt);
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

  function drawCell(px, py, size, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(px + 1, py + 1, size - 2, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(px + 1, py + size - 4, size - 2, 3);
    ctx.restore();
  }

  function drawMiniPiece(key, bx, by, sz = 14, boxH = 56) {
    if (!key) return;
    const def = SHAPES[key];
    const w = def.mat[0].length * sz;
    const h = def.mat.length * sz;
    const sx = bx + (78 - w) / 2;
    const sy = by + (boxH - h) / 2;
    for (let r = 0; r < def.mat.length; r++) {
      for (let c = 0; c < def.mat[r].length; c++) {
        if (def.mat[r][c]) {
          drawCell(sx + c * sz, sy + r * sz, sz, def.color);
        }
      }
    }
  }

  function render() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Playfield border & grid
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(BOARD_X, BOARD_Y, COLS * CELL, ROWS * CELL);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, COLS * CELL + 2, ROWS * CELL + 2);

    ctx.strokeStyle = 'rgba(148,163,184,0.07)';
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(BOARD_X + c * CELL, BOARD_Y);
      ctx.lineTo(BOARD_X + c * CELL, BOARD_Y + ROWS * CELL);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(BOARD_X, BOARD_Y + r * CELL);
      ctx.lineTo(BOARD_X + COLS * CELL, BOARD_Y + r * CELL);
      ctx.stroke();
    }

    // Locked blocks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c]) {
          drawCell(BOARD_X + c * CELL, BOARD_Y + r * CELL, CELL, board[r][c]);
        }
      }
    }

    // Ghost & Current piece
    if (current) {
      let ghostY = current.y;
      while (!collides(current, 0, ghostY - current.y + 1)) ghostY++;

      for (let r = 0; r < current.mat.length; r++) {
        for (let c = 0; c < current.mat[r].length; c++) {
          if (!current.mat[r][c]) continue;
          const gx = BOARD_X + (current.x + c) * CELL;
          const gy = BOARD_Y + (ghostY + r) * CELL;
          if (ghostY + r >= 0) {
            drawCell(gx, gy, CELL, current.color, 0.22);
          }
          const cy = BOARD_Y + (current.y + r) * CELL;
          if (current.y + r >= 0) {
            drawCell(gx, cy, CELL, current.color, 1);
          }
        }
      }
    }

    if (flashTimer > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(flashTimer / 0.22) * 0.7})`;
      for (const r of flashRows) ctx.fillRect(BOARD_X, BOARD_Y + r * CELL, COLS * CELL, CELL);
    }
    if (floatText) {
      ctx.globalAlpha = Math.min(1, floatText.life * 2);
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#090d16';
      ctx.strokeText(floatText.text, BOARD_X + (COLS * CELL) / 2, floatText.y);
      ctx.fillStyle = '#facc15';
      ctx.fillText(floatText.text, BOARD_X + (COLS * CELL) / 2, floatText.y);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
    }

    // Side panel: NEXT, HOLD, LINES, LEVEL
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';

    ctx.fillText('NEXT', SIDE_X, 32);
    ctx.fillStyle = '#172033';
    ctx.fillRect(SIDE_X, 38, 78, 118);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(SIDE_X, 38, 78, 118);
    drawMiniPiece(nextKey, SIDE_X, 38);
    drawMiniPiece(bag[0], SIDE_X, 90, 9, 32);
    drawMiniPiece(bag[1], SIDE_X, 122, 9, 32);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('HOLD (C)', SIDE_X, HOLD_Y - 6);
    ctx.fillStyle = '#172033';
    ctx.fillRect(SIDE_X, HOLD_Y, 78, 56);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(SIDE_X, HOLD_Y, 78, 56);
    drawMiniPiece(holdKey, SIDE_X, HOLD_Y);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('LEVEL', SIDE_X, 254);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(String(level), SIDE_X, 273);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('LINES', SIDE_X, 294);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(String(lines), SIDE_X, 313);

    if (canUseAi) {
      // 🤖 葉尚庭專屬 AI 示範切換鈕
      ctx.fillStyle = aiEnabled ? '#16a34a' : '#1e293b';
      ctx.fillRect(SIDE_X, AI_Y, 78, 28);
      ctx.strokeStyle = aiEnabled ? '#4ade80' : '#38bdf8';
      ctx.strokeRect(SIDE_X, AI_Y, 78, 28);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(aiEnabled ? '🤖 AI 執行中' : '🤖 AI 示範', SIDE_X + 39, AI_Y + 18);
    }

    ctx.fillStyle = '#64748b';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    const tips = ['點一下 旋轉', '左右拖 移動', '下拖 軟降', '下滑 硬降', '上滑 暫存'];
    tips.forEach((t, i) => ctx.fillText(t, SIDE_X, (canUseAi ? 372 : 340) + i * 14));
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
    if (p.x >= SIDE_X && p.y >= HOLD_Y - 14 && p.y <= HOLD_Y + 56) {
      holdPiece();
      return;
    }
    if (canUseAi && p.x >= SIDE_X && p.y >= AI_Y && p.y <= AI_Y + 28) {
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

  const onKeyExtra = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    if (e.code === 'KeyC' || e.code === 'ShiftLeft') {
      e.preventDefault();
      holdPiece();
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
