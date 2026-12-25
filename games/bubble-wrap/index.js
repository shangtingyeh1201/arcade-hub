import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 捏捏泡泡紙 (Bubble Wrap)
 * - 一顆一顆捏破泡泡，整張捏完馬上換新的一張；兩隻手一起捏也可以
 * - 金泡泡 +50、星星泡泡會連周圍一起捏破；仙人掌會刺手，要避開
 * - 手感不斷會累積「紓壓值」，集滿後 5 秒分數加倍；60 秒倒數比總分
 */
export function createBubbleWrapGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const COLS = 6;
  const ROWS = 7;
  const R = 26;
  const CHARGE = 30;
  const FEVER = 5;

  const SHEETS = [
    { bg: '#bfe3f5', top: '#e9f7ff', mid: '#9fd0ea', dark: '#6ba9c9' },
    { bg: '#f9cfdd', top: '#fff0f5', mid: '#f3aac3', dark: '#d07a99' },
    { bg: '#cdebc6', top: '#f2ffee', mid: '#a5d79a', dark: '#74ad69' },
    { bg: '#ddd0f5', top: '#f7f1ff', mid: '#bda6e6', dark: '#8d74bd' },
    { bg: '#fbdcb5', top: '#fff6e8', mid: '#f2bd7e', dark: '#c98d49' }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let score = 0;
  let popped = 0;
  let sheet = 0;
  let cells = [];
  let charge = 0;
  let fever = 0;
  let idle = 0;
  let swap = 0;
  let queue = [];
  let floats = [];
  let bits = [];
  let cursor = null;
  let shake = 0;
  let time = 0;

  const cellPos = (c, r) => ({ x: 44 + c * 52 + (r % 2 ? 13 : -1), y: 122 + r * 54 });

  function newSheet() {
    cells = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) cells.push({ c, r, ...cellPos(c, r), kind: 'plain', pop: 0, t: 0, face: Math.random() });
    }
    const spots = [...cells].sort(() => Math.random() - 0.5);
    const cactus = Math.min(7, sheet + (sheet ? 1 : 0));
    spots.slice(0, 3).forEach((s) => (s.kind = 'gold'));
    spots.slice(3, 4 + (sheet > 1 ? 1 : 0)).forEach((s) => (s.kind = 'star'));
    spots.slice(6, 6 + cactus).forEach((s) => (s.kind = 'cactus'));
    swap = 0.28;
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    popped = 0;
    sheet = 0;
    charge = 0;
    fever = 0;
    idle = 0;
    queue = [];
    floats = [];
    bits = [];
    cursor = null;
    shake = 0;
    newSheet();
    swap = 0;
    onScore(0);
  }

  function addScore(n) {
    score = Math.max(0, score + n);
    onScore(score);
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      const v = 40 + Math.random() * 120;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35, color });
    }
  }

  function pop(cell, chained = false) {
    if (cell.pop) return;
    if (cell.kind === 'cactus') {
      if (chained) return; // 星星連鎖不會誤捏仙人掌
      charge = 0;
      addScore(-30);
      cell.t = 0.35;
      shake = 0.25;
      floats.push({ str: '好刺！-30', x: Math.max(60, Math.min(300, cell.x)), y: cell.y - 24, life: 0.8, color: '#ffb8ad' });
      sfx.hurt();
      return;
    }
    cell.pop = 1;
    cell.t = 0.16;
    popped++;
    idle = 0;
    const mult = fever > 0 ? 2 : 1;
    const pts = (cell.kind === 'gold' ? 50 : cell.kind === 'star' ? 20 : 10) * mult;
    addScore(pts);
    burst(cell.x, cell.y, cell.kind === 'gold' ? '#ffd23f' : '#ffffff', cell.kind === 'plain' ? 5 : 12);
    if (cell.kind !== 'plain') floats.push({ str: `+${pts}`, x: cell.x, y: cell.y - 20, life: 0.7, color: '#ffe066' });
    if (cell.kind === 'gold') sfx.coin();
    else if (cell.kind === 'star') {
      sfx.powerup();
      cells.filter((n) => n !== cell && Math.hypot(n.x - cell.x, n.y - cell.y) < 64).forEach((n, i) => queue.push({ cell: n, t: 0.05 + i * 0.045 }));
    } else sfx.hit();

    if (fever <= 0 && ++charge >= CHARGE) {
      charge = 0;
      fever = FEVER;
      floats.push({ str: '超紓壓！分數 ×2', x: 180, y: 270, life: 1.2, color: '#ffe066' });
      sfx.win();
    }
    if (cells.every((n) => n.pop || n.kind === 'cactus')) {
      const bonus = 150 * mult;
      addScore(bonus);
      floats.push({ str: `整張捏完 +${bonus}`, x: 180, y: 230, life: 1.2, color: '#9af0b4' });
      sfx.win();
      sheet++;
      queue = [];
      newSheet();
    }
  }

  function pressAt(x, y) {
    if (swap > 0.12) return;
    let best = null;
    let d = R + 3;
    for (const n of cells) {
      const q = Math.hypot(n.x - x, n.y - y);
      if (q < d) {
        best = n;
        d = q;
      }
    }
    if (best) pop(best);
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    swap = Math.max(0, swap - dt);
    shake = Math.max(0, shake - dt);
    fever = Math.max(0, fever - dt);
    idle += dt;
    if (idle > 0.9 && fever <= 0) charge = Math.max(0, charge - dt * 14); // 停太久紓壓值會掉
    for (const n of cells) n.t = Math.max(0, n.t - dt);
    const due = [];
    for (const q of queue) if ((q.t -= dt) <= 0) due.push(q.cell);
    queue = queue.filter((q) => q.t > 0);
    for (const c of due) if (cells.includes(c)) pop(c, true);

    for (const b of bits) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    bits = bits.filter((b) => b.life > 0);
    for (const f of floats) {
      f.y -= 24 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
    if (timeLeft <= 0) {
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `捏破 ${popped} 顆 · 捏完 ${sheet} 張`);
    }
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function oval(x, y, rx, ry, color, rot = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  function starPath(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const q = i % 2 ? r * 0.5 : r;
      ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    ctx.closePath();
  }

  function drawCell(n, S) {
    const { x, y } = n;
    if (n.kind === 'cactus') {
      const j = n.t > 0 ? Math.sin(time * 60) * 3 : 0;
      oval(x, y + 2, R - 1, R - 2, S.dark);
      oval(x, y, R - 3, R - 4, S.mid);
      ctx.save();
      ctx.translate(x + j, y);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#2c7a3f';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-12, -3);
      ctx.lineTo(-12, 3);
      ctx.lineTo(0, 5);
      ctx.moveTo(12, -8);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 2);
      ctx.stroke();
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 10);
      ctx.stroke();
      ctx.strokeStyle = '#d8f5c8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (const [a, b] of [[-3, -12], [3, -6], [-3, 11], [4, 12], [-13, -5], [13, -9]]) {
        ctx.moveTo(a - 2, b);
        ctx.lineTo(a + 2, b);
      }
      ctx.stroke();
      oval(-3, 1, 1.7, 2.1, '#16381f');
      oval(4, 1, 1.7, 2.1, '#16381f');
      oval(0, -18, 4, 3.4, '#ff7aa8');
      ctx.restore();
      return;
    }
    if (n.pop) {
      const k = n.t / 0.16;
      oval(x, y, R - 3 + k * 5, R - 3 + k * 5, S.mid);
      oval(x, y + 1, R - 6, R - 6, S.bg);
      ctx.strokeStyle = S.dark;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const a = n.face * 6;
      for (let i = 0; i < 3; i++) {
        const q = a + i * 2.1;
        ctx.moveTo(x + Math.cos(q) * 4, y + Math.sin(q) * 4);
        ctx.quadraticCurveTo(x + Math.cos(q + 0.5) * 11, y + Math.sin(q + 0.5) * 11, x + Math.cos(q + 0.2) * 16, y + Math.sin(q + 0.2) * 16);
      }
      ctx.stroke();
      return;
    }
    const gold = n.kind === 'gold';
    const star = n.kind === 'star';
    oval(x, y + 4, R - 1, R - 1, gold ? '#b87a00' : star ? '#5a4fcf' : S.dark);
    oval(x, y, R - 1, R - 1, gold ? '#ffc928' : star ? '#8b7ff5' : S.mid);
    oval(x - 1, y - 2, R - 6, R - 7, gold ? '#ffdf73' : star ? '#aba2ff' : S.top);
    oval(x - 8, y - 11, 8, 4.5, 'rgba(255,255,255,0.92)', -0.6);
    if (star) {
      starPath(x + 1, y + 2, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else if (gold || n.face < 0.16) {
      const ink = gold ? '#8a5a00' : S.dark;
      oval(x - 5, y + 2, 2, 2.6, ink);
      oval(x + 6, y + 2, 2, 2.6, ink);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x + 0.5, y + 6, 4, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    const S = SHEETS[sheet % SHEETS.length];
    ctx.fillStyle = fever > 0 ? '#ff9f5a' : '#7ec4b5';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = fever > 0 ? '#ffb27a' : '#8fd0c2';
    for (let i = -6; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 60, HEIGHT);
      ctx.lineTo(i * 60 + 30, HEIGHT);
      ctx.lineTo(i * 60 + 330, 42);
      ctx.lineTo(i * 60 + 300, 42);
      ctx.fill();
    }

    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    ctx.translate((swap / 0.28) ** 2 * 380, 0);
    ctx.fillStyle = 'rgba(30,70,65,0.25)';
    ctx.beginPath();
    ctx.roundRect(8, 90, 348, 402, 16);
    ctx.fill();
    ctx.fillStyle = S.bg;
    ctx.beginPath();
    ctx.roundRect(5, 86, 350, 400, 16);
    ctx.fill();
    for (const n of cells) drawCell(n, S);
    if (cursor) {
      const n = cells[cursor.r * COLS + cursor.c];
      ctx.strokeStyle = '#ff5a3c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(n.x, n.y, R + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#1f5a50';
    ctx.fillRect(0, 0, WIDTH, 42);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 28, 17, timeLeft <= 10 ? '#ffb3a7' : '#ffffff');
    text(`捏破 ${popped} 顆`, 346, 28, 16, '#ffffff', 'right');
    // 紓壓值
    ctx.fillStyle = '#1f5a50';
    ctx.beginPath();
    ctx.roundRect(12, 52, 336, 24, 12);
    ctx.fill();
    const k = fever > 0 ? fever / FEVER : charge / CHARGE;
    if (k > 0.02) {
      ctx.fillStyle = fever > 0 ? '#ffd23f' : '#ff9f7a';
      ctx.beginPath();
      ctx.roundRect(15, 55, Math.max(18, 330 * k), 18, 9);
      ctx.fill();
    }
    text(fever > 0 ? '超紓壓 ×2' : '紓壓值', 180, 69, 13, fever > 0 ? '#5b3a00' : '#ffffff', 'center');

    for (const b of bits) {
      ctx.globalAlpha = Math.min(1, b.life * 4);
      oval(b.x, b.y, 3, 3, b.color);
    }
    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2.4);
      ctx.font = '900 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#1f5a50';
      ctx.strokeText(f.str, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    cursor = null;
    const p = toLocalCoords(e.clientX, e.clientY);
    pressAt(p.x, p.y);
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
        cursor = { c: 0, r: 0 };
        if (action !== 'action') return;
      }
      if (action === 'left') cursor.c = (cursor.c + COLS - 1) % COLS;
      else if (action === 'right') cursor.c = (cursor.c + 1) % COLS;
      else if (action === 'up') cursor.r = (cursor.r + ROWS - 1) % ROWS;
      else if (action === 'down') cursor.r = (cursor.r + 1) % ROWS;
      else if (action === 'action' && swap <= 0.12) pop(cells[cursor.r * COLS + cursor.c]);
    }
  };
}
