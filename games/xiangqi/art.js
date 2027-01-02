import { COLS, ROWS } from './rules.js';

/** 象棋的背景：老茶館的木桌，和刻著楚河漢界的大棋盤 */
const KAI = '"DFKai-SB","BiauKai","TW-Kai","KaiTi","STKaiti","Noto Serif TC","Noto Serif CJK TC",serif';

function dice(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function grain(g, x, y, w, h, rnd, count, color, alpha) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (let i = 0; i < count; i++) {
    const a = y + rnd() * h;
    g.strokeStyle = `rgba(${color},${alpha * (0.4 + rnd() * 0.9)})`;
    g.lineWidth = 0.6 + rnd() * 1.8;
    g.beginPath();
    g.moveTo(x, a);
    g.bezierCurveTo(x + w * 0.3, a + (rnd() - 0.5) * 16, x + w * 0.7, a + (rnd() - 0.5) * 16, x + w, a + (rnd() - 0.5) * 10);
    g.stroke();
  }
  g.restore();
}

/** L 是版面：W、H、棋盤左上交叉點 bx by、格子 cell、外框 pad */
export function drawRoom(g, L) {
  const rnd = dice(77);
  const wall = g.createLinearGradient(0, 0, 0, L.H);
  wall.addColorStop(0, '#5f2b1c');
  wall.addColorStop(1, '#341409');
  g.fillStyle = wall;
  g.fillRect(0, 0, L.W, L.H);
  grain(g, 0, 0, L.W, L.H, rnd, Math.round(L.H / 7), '255,190,120', 0.06);
  grain(g, 0, 0, L.W, L.H, rnd, Math.round(L.H / 9), '20,6,0', 0.2);
  // 燈光
  const lamp = g.createRadialGradient(L.mx, L.my, 40, L.mx, L.my, Math.max(L.W, L.H) * 0.62);
  lamp.addColorStop(0, 'rgba(255,205,130,.34)');
  lamp.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = lamp;
  g.fillRect(0, 0, L.W, L.H);
  drawBoard(g, L.bx, L.by, L.cell, L.pad, rnd);
}

export function drawBoard(g, bx, by, cell, pad, rnd) {
  const w = (COLS - 1) * cell;
  const h = (ROWS - 1) * cell;
  const k = cell / 40;
  g.fillStyle = 'rgba(15,5,0,.5)';
  g.beginPath();
  g.roundRect(bx - pad + 2 * k, by - pad + 7 * k, w + pad * 2, h + pad * 2, 8 * k);
  g.fill();
  g.fillStyle = '#8a4f1f';
  g.beginPath();
  g.roundRect(bx - pad, by - pad, w + pad * 2, h + pad * 2, 7 * k);
  g.fill();
  const rim = 4 * k;
  const X = bx - pad + rim;
  const Y = by - pad + rim;
  const wood = g.createLinearGradient(X, Y, X + w, Y + h);
  wood.addColorStop(0, '#f0c785');
  wood.addColorStop(0.5, '#e6b46c');
  wood.addColorStop(1, '#d79f55');
  g.fillStyle = wood;
  g.beginPath();
  g.roundRect(X, Y, w + (pad - rim) * 2, h + (pad - rim) * 2, 4 * k);
  g.fill();
  grain(g, X, Y, w + (pad - rim) * 2, h + (pad - rim) * 2, rnd, 90, '120,64,16', 0.13);

  g.strokeStyle = '#5b2c0c';
  g.lineCap = 'round';
  g.lineWidth = 2.4 * k;
  g.strokeRect(bx - 4.5 * k, by - 4.5 * k, w + 9 * k, h + 9 * k);
  g.lineWidth = 1.15 * k;
  g.beginPath();
  for (let r = 0; r < ROWS; r++) {
    g.moveTo(bx, by + r * cell);
    g.lineTo(bx + w, by + r * cell);
  }
  for (let c = 0; c < COLS; c++) {
    if (c === 0 || c === COLS - 1) {
      g.moveTo(bx + c * cell, by);
      g.lineTo(bx + c * cell, by + h);
      continue;
    }
    g.moveTo(bx + c * cell, by);
    g.lineTo(bx + c * cell, by + 4 * cell);
    g.moveTo(bx + c * cell, by + 5 * cell);
    g.lineTo(bx + c * cell, by + h);
  }
  // 九宮
  for (const r of [0, 7]) {
    g.moveTo(bx + 3 * cell, by + r * cell);
    g.lineTo(bx + 5 * cell, by + (r + 2) * cell);
    g.moveTo(bx + 5 * cell, by + r * cell);
    g.lineTo(bx + 3 * cell, by + (r + 2) * cell);
  }
  // 兵和炮的記號
  const a = 4 * k;
  const len = 7 * k;
  for (const [c, r] of [[1, 2], [7, 2], [1, 7], [7, 7], ...[0, 2, 4, 6, 8].flatMap((n) => [[n, 3], [n, 6]])]) {
    for (const sx of [-1, 1]) {
      if ((c === 0 && sx < 0) || (c === 8 && sx > 0)) continue;
      for (const sy of [-1, 1]) {
        const x = bx + c * cell + sx * a;
        const y = by + r * cell + sy * a;
        g.moveTo(x + sx * len, y);
        g.lineTo(x, y);
        g.lineTo(x, y + sy * len);
      }
    }
  }
  g.stroke();
  // 楚河漢界
  g.font = `700 ${cell * 0.66}px ${KAI}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [str, cx] of [['楚河', bx + 1.95 * cell], ['漢界', bx + 6.05 * cell]]) {
    [...str].forEach((t, i) => {
      const x = cx + (i - 0.5) * cell * 1.05;
      const y = by + 4.52 * cell;
      g.fillStyle = 'rgba(255,240,205,.6)';
      g.fillText(t, x + k, y + k);
      g.fillStyle = '#6d3711';
      g.fillText(t, x, y);
    });
  }
}
