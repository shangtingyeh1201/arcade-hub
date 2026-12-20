/**
 * 泡泡龍 — 海島風畫面素材（全部以向量自繪，預先畫成貼圖以節省效能）
 */
const TAU = Math.PI * 2;
export const FONT = '"Arial Rounded MT Bold", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';

export const PALETTE = [
  { fill: '#ff4fb0', light: '#ffc9ea', dark: '#b3146f', motif: 'flower' },
  { fill: '#ffd91a', light: '#fff8b5', dark: '#c98a00', motif: 'star' },
  { fill: '#2f9bff', light: '#c3e8ff', dark: '#0d4fb8', motif: 'drop' },
  { fill: '#3fd23a', light: '#cbffb9', dark: '#13801f', motif: 'clover' },
  { fill: '#a670ff', light: '#e7d8ff', dark: '#5426ad', motif: 'moon' },
  { fill: '#ff8427', light: '#ffdcb5', dark: '#b84300', motif: 'sun' }
];
const RAINBOW = ['#ff5f7a', '#ffa53b', '#ffe24a', '#5fe06a', '#4cb8ff', '#b07cff'];

export function rr(g, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k);
  g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k);
  g.arcTo(x, y, x + w, y, k);
  g.closePath();
}

export function disc(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, TAU);
  g.fill();
}

function oval(g, x, y, rx, ry, a = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, a, 0, TAU);
  g.fill();
}

function burst(g, n, outer, inner, round) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n - Math.PI / 2;
    const d = i % 2 ? inner : outer;
    if (round && i > 0) {
      const m = a - Math.PI / n / 2;
      const q = ((outer + inner) / 2) * 0.86;
      g.quadraticCurveTo(Math.cos(m) * q, Math.sin(m) * q, Math.cos(a) * d, Math.sin(a) * d);
    } else g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  g.closePath();
}

/** 泡泡內的圖案，同時讓色弱玩家也能分辨 */
function motif(g, kind, s) {
  if (kind === 'flower') {
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5 - Math.PI / 2;
      oval(g, Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.46, s * 0.33, a);
    }
  } else if (kind === 'star') {
    burst(g, 4, s * 1.12, s * 0.46, true);
    g.fill();
  } else if (kind === 'drop') {
    g.beginPath();
    g.moveTo(0, -s * 1.12);
    g.bezierCurveTo(s * 0.35, -s * 0.45, s * 0.78, -s * 0.1, s * 0.78, s * 0.3);
    g.arc(0, s * 0.3, s * 0.78, 0, Math.PI);
    g.bezierCurveTo(-s * 0.78, -s * 0.1, -s * 0.35, -s * 0.45, 0, -s * 1.12);
    g.fill();
  } else if (kind === 'clover') {
    // 四葉幸運草：四片心形葉，葉間留縫
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * TAU) / 4 + Math.PI / 4);
      g.beginPath();
      g.moveTo(0, -s * 0.08);
      g.bezierCurveTo(-s * 0.85, -s * 0.5, -s * 0.5, -s * 1.3, 0, -s * 0.92);
      g.bezierCurveTo(s * 0.5, -s * 1.3, s * 0.85, -s * 0.5, 0, -s * 0.08);
      g.fill();
      g.restore();
    }
  } else if (kind === 'moon') {
    g.beginPath();
    g.arc(0, 0, s * 0.95, 0.5, Math.PI * 1.5 + 0.35);
    g.quadraticCurveTo(-s * 0.55, s * 0.1, Math.cos(0.5) * s * 0.95, Math.sin(0.5) * s * 0.95);
    g.fill();
  } else if (kind === 'sun') {
    burst(g, 8, s * 1.1, s * 0.72, false);
    g.fill();
  }
}

function gloss(g, r) {
  // 邊緣暗圈 + 底部透光 + 左上高光，做出玻璃球感
  const rim = g.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, 'rgba(10,20,60,.34)');
  g.fillStyle = rim;
  disc(g, 0, 0, r);
  const low = g.createRadialGradient(r * 0.25, r * 0.6, 0, r * 0.25, r * 0.6, r * 0.7);
  low.addColorStop(0, 'rgba(255,255,255,.5)');
  low.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = low;
  disc(g, 0, 0, r * 0.97);
  g.fillStyle = 'rgba(255,255,255,.82)';
  oval(g, -r * 0.36, -r * 0.55, r * 0.34, r * 0.18, -0.6);
  g.fillStyle = 'rgba(255,255,255,.7)';
  disc(g, -r * 0.7, -r * 0.16, r * 0.075);
  g.strokeStyle = 'rgba(255,255,255,.5)';
  g.lineWidth = r * 0.07;
  g.beginPath();
  g.arc(0, 0, r * 0.9, 0.25, 1.35);
  g.stroke();
}

function paintBubble(g, key, r) {
  if (key === 'crate') {
    const s = r * 0.93;
    g.fillStyle = '#7a3f12';
    rr(g, -s, -s, s * 2, s * 2, r * 0.18);
    g.fill();
    const wood = g.createLinearGradient(0, -s, 0, s);
    wood.addColorStop(0, '#f0b45c');
    wood.addColorStop(1, '#c57b2c');
    g.fillStyle = wood;
    rr(g, -s * 0.9, -s * 0.9, s * 1.8, s * 1.8, r * 0.12);
    g.fill();
    g.fillStyle = '#9a5a1e';
    g.fillRect(-s * 0.62, -s * 0.62, s * 1.24, s * 1.24);
    g.save();
    g.beginPath();
    g.rect(-s * 0.62, -s * 0.62, s * 1.24, s * 1.24);
    g.clip();
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      g.save();
      g.rotate(a);
      g.fillStyle = '#7a3f12';
      g.fillRect(-s, -s * 0.2, s * 2, s * 0.4);
      g.fillStyle = '#e3a048';
      g.fillRect(-s, -s * 0.14, s * 2, s * 0.28);
      g.restore();
    }
    g.restore();
    g.fillStyle = '#6b3510';
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) disc(g, x * s * 0.76, y * s * 0.76, r * 0.07);
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.fillRect(-s * 0.8, -s * 0.86, s * 1.6, s * 0.08);
    return;
  }

  const pal = typeof key === 'number' ? PALETTE[key] : null;
  if (pal) {
    const body = g.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r);
    body.addColorStop(0, pal.light);
    body.addColorStop(0.48, pal.fill);
    body.addColorStop(1, pal.dark);
    g.fillStyle = body;
    disc(g, 0, 0, r);
    g.save();
    g.translate(r * 0.03, r * 0.1);
    g.fillStyle = pal.dark;
    g.globalAlpha = 0.45;
    motif(g, pal.motif, r * 0.52);
    g.translate(-r * 0.03, -r * 0.06);
    g.fillStyle = pal.light;
    g.globalAlpha = 0.92;
    motif(g, pal.motif, r * 0.48);
    g.restore();
    gloss(g, r);
    return;
  }

  // 特殊泡泡：彩虹外殼 + 各自的記號
  g.save();
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.clip();
  if (key === 'rainbow') {
    g.rotate(-0.5);
    RAINBOW.forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(-r, -r + (i * r * 2) / 6, r * 2, r / 3 + 1);
    });
  } else {
    const m = g.createLinearGradient(-r, -r, r, r);
    (key === 'bomb' ? ['#8dffb0', '#22c55e', '#0c7a4a'] : ['#fff6a8', '#ffb020', '#e8590c'])
      .forEach((c, i) => m.addColorStop(i / 2, c));
    g.fillStyle = m;
    g.fillRect(-r, -r, r * 2, r * 2);
  }
  g.restore();
  g.fillStyle = '#fff';
  g.strokeStyle = key === 'bomb' ? '#075e38' : key === 'rainbow' ? '#6d28d9' : '#9a3412';
  g.lineWidth = r * 0.16;
  g.lineJoin = 'round';
  if (key === 'bomb') {
    burst(g, 8, r * 0.68, r * 0.38, false);
  } else if (key === 'lightning') {
    g.beginPath();
    for (const [x, y] of [[-0.78, 0], [-0.4, -0.4], [-0.4, -0.15], [0.4, -0.15], [0.4, -0.4], [0.78, 0], [0.4, 0.4], [0.4, 0.15], [-0.4, 0.15], [-0.4, 0.4]]) g.lineTo(x * r, y * r);
    g.closePath();
  } else {
    burst(g, 5, r * 0.62, r * 0.3, false);
  }
  g.stroke();
  g.fill();
  gloss(g, r);
}

function paintRetro(g, key, r) {
  const pal = typeof key === 'number' ? PALETTE[key] : null;
  const special = { bomb: '#22c55e', lightning: '#f59e0b', rainbow: '#f8fafc', crate: '#b45309' };
  g.fillStyle = pal ? pal.fill : special[key];
  g.strokeStyle = pal ? pal.dark : '#1e293b';
  g.lineWidth = r * 0.15;
  if (key === 'crate') {
    g.fillRect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76);
    g.strokeRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
    return;
  }
  disc(g, 0, 0, r * 0.93);
  g.stroke();
  g.fillStyle = pal ? pal.light : '#0f172a';
  if (pal) motif(g, pal.motif, r * 0.45);
  else {
    g.font = `bold ${r}px monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText({ bomb: '*', lightning: '=', rainbow: '?' }[key], 0, r * 0.05);
  }
  g.fillStyle = '#fff';
  g.fillRect(-r * 0.5, -r * 0.6, r * 0.25, r * 0.25);
}

export function createBubbleSprites(r, scale) {
  const PAD = 2;
  const keys = [0, 1, 2, 3, 4, 5, 'bomb', 'rainbow', 'lightning', 'crate'];
  const sheets = {};
  for (const [name, paint] of [['island', paintBubble], ['retro', paintRetro]]) {
    sheets[name] = new Map(keys.map((key) => {
      const c = document.createElement('canvas');
      c.width = c.height = Math.ceil((r + PAD) * 2 * scale);
      const g = c.getContext('2d');
      g.setTransform(scale, 0, 0, scale, c.width / 2, c.height / 2);
      paint(g, key, r);
      return [key, c];
    }));
  }
  return (g, theme, cell, x, y, radius = r) => {
    const img = sheets[theme].get(cell.type === 'color' ? cell.color : cell.type);
    const s = (r + PAD) * 2 * (radius / r);
    if (s > 0) g.drawImage(img, x - s / 2, y - s / 2, s, s);
  };
}

function cloud(g, x, y, s, color) {
  g.fillStyle = color;
  // 單一路徑一次填色，半透明才不會出現重疊的圈痕
  g.beginPath();
  for (const [dx, dy, r] of [[-78, 34, 24], [-46, 8, 26], [-20, -12, 32], [16, -20, 36], [48, 2, 28], [80, 32, 24]]) {
    g.moveTo(x + (dx + r) * s, y + dy * s);
    g.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
  }
  g.rect(x - 102 * s, y + 34 * s, 206 * s, 200);
  g.rect(x - 60 * s, y, 120 * s, 60 * s);
  g.fill();
}

function leaf(g, x, y, s, a, color) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, -s);
  g.bezierCurveTo(s, -s * 0.8, s * 0.8, s * 0.5, 0, s);
  g.bezierCurveTo(-s * 0.8, s * 0.5, -s, -s * 0.8, 0, -s);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.3)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(0, -s * 0.6);
  g.lineTo(0, s * 0.7);
  g.stroke();
  g.restore();
}

function palm(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.strokeStyle = '#8a5a30';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(-2, -50, -20, -86);
  g.stroke();
  g.strokeStyle = '#6b431f';
  g.lineWidth = 1.5;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const px = -4 * t * (1 - t) - 20 * t * t;
    const py = -100 * t * (1 - t) - 86 * t * t;
    g.beginPath();
    g.moveTo(px - 4, py);
    g.lineTo(px + 4, py + 2);
    g.stroke();
  }
  for (const [dx, dy, c] of [[-58, 10, '#1d8f4e'], [44, 14, '#1d8f4e'], [-40, 40, '#17793f'], [26, 42, '#17793f'], [-46, -24, '#35b862'], [36, -22, '#35b862'], [2, -36, '#4ccb72']]) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(-20, -86);
    g.quadraticCurveTo(-20 + dx * 0.5, -86 + dy - 26, -20 + dx, -86 + dy);
    g.quadraticCurveTo(-20 + dx * 0.4, -86 + dy * 0.5 - 4, -20, -86);
    g.fill();
  }
  g.fillStyle = '#7a4a22';
  disc(g, -24, -80, 5);
  disc(g, -15, -79, 5);
  g.restore();
}

/** 靜態背景：天空、雲、海、沙灘與兩側藤蔓木柱 */
export function drawBackdrop(g, theme, W, H, wall, top, shore) {
  if (theme === 'retro') {
    g.fillStyle = '#050811';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#111c33';
    for (let i = 0; i < 50; i++) g.fillRect((i * 83) % W, top + ((i * 137) % (H - top)), 2, 2);
    for (const x of [0, W - wall]) {
      for (let y = 0, i = 0; y < H; y += 12, i++) {
        g.fillStyle = i % 2 ? '#334155' : '#475569';
        g.fillRect(x, y, wall, 11);
      }
    }
    g.fillStyle = '#0f172a';
    g.fillRect(wall, shore, W - wall * 2, H - shore);
    return;
  }

  const sky = g.createLinearGradient(0, 0, 0, shore);
  sky.addColorStop(0, '#15497f');
  sky.addColorStop(0.6, '#2f7f9f');
  sky.addColorStop(1, '#58b3b4');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  cloud(g, 70, 330, 0.95, 'rgba(150,190,212,.34)');
  cloud(g, 318, 356, 0.9, 'rgba(150,190,212,.34)');
  cloud(g, 196, 378, 0.85, 'rgba(176,212,224,.38)');

  // 海面
  const horizon = shore - 40;
  const sea = g.createLinearGradient(0, horizon, 0, shore + 20);
  sea.addColorStop(0, '#2aa0b4');
  sea.addColorStop(1, '#7fe3d8');
  g.fillStyle = sea;
  g.fillRect(0, horizon, W, H);
  g.fillStyle = 'rgba(255,255,255,.4)';
  for (let i = 0; i < 26; i++) g.fillRect((i * 67) % W, horizon + 4 + ((i * 11) % 34), 10 + (i % 4) * 6, 1.2);

  // 遠方小島
  g.fillStyle = '#e9d59a';
  oval(g, W - 62, horizon + 4, 46, 8);
  g.fillStyle = '#3f9e62';
  oval(g, W - 56, horizon, 26, 7);
  palm(g, W - 58, horizon + 2, 0.62);

  // 沙灘
  const sand = g.createLinearGradient(0, shore, 0, H);
  sand.addColorStop(0, '#ffeab4');
  sand.addColorStop(1, '#e2b56c');
  const beach = (dy) => {
    g.beginPath();
    g.moveTo(0, shore + 8 + dy);
    g.bezierCurveTo(W * 0.25, shore - 6 + dy, W * 0.4, shore + 18 + dy, W * 0.62, shore + 6 + dy);
    g.bezierCurveTo(W * 0.8, shore - 4 + dy, W * 0.9, shore + 8 + dy, W, shore + 2 + dy);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();
  };
  g.fillStyle = 'rgba(255,255,255,.85)';
  beach(-4);
  g.fillStyle = sand;
  beach(0);
  g.fillStyle = 'rgba(160,110,50,.25)';
  for (let i = 0; i < 44; i++) disc(g, (i * 53) % W, shore + 22 + ((i * 29) % (H - shore - 22)), 1);
  // 海星
  g.save();
  g.translate(W - 30, H - 16);
  g.rotate(0.3);
  g.fillStyle = '#ff8a5c';
  burst(g, 5, 9, 4.5, false);
  g.fill();
  g.restore();

  // 木柱與藤蔓
  for (const x of [0, W - wall]) {
    const bark = g.createLinearGradient(x, 0, x + wall, 0);
    bark.addColorStop(0, '#8a6a48');
    bark.addColorStop(0.45, '#cdb088');
    bark.addColorStop(1, '#6b4d30');
    g.fillStyle = bark;
    g.fillRect(x, 0, wall, H);
    g.strokeStyle = 'rgba(70,42,20,.4)';
    g.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const gx = x + 2 + ((i * 5) % (wall - 4));
      const gy = (i * 71) % H;
      g.beginPath();
      g.moveTo(gx, gy);
      g.quadraticCurveTo(gx + 2, gy + 12, gx, gy + 24);
      g.stroke();
    }
    g.strokeStyle = '#2f7d32';
    g.lineWidth = 2;
    g.beginPath();
    for (let y = top; y <= H; y += 4) g.lineTo(x + wall / 2 + Math.sin(y * 0.055 + (x ? 2 : 0)) * 5, y);
    g.stroke();
    for (let y = top + 14, i = 0; y < H; y += 19, i++) {
      const vx = x + wall / 2 + Math.sin(y * 0.055 + (x ? 2 : 0)) * 5;
      leaf(g, vx + (i % 2 ? 3 : -3), y, 4.6 + (i % 3) * 0.7, i % 2 ? 1 : -1, ['#3fae3c', '#2b8f35', '#6fcf45'][i % 3]);
    }
  }
}

/** 會隨天花板下降的草簷 */
export function drawCanopy(g, theme, W, wall, top, offset) {
  const y = top + offset;
  if (theme === 'retro') {
    g.fillStyle = '#475569';
    g.fillRect(wall, top, W - wall * 2, offset + 3);
    return;
  }
  if (offset > 0) {
    g.fillStyle = '#b98a55';
    g.fillRect(wall, top - 6, W - wall * 2, offset + 4);
    g.strokeStyle = 'rgba(84,48,20,.5)';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let py = y - 10; py > top - 6; py -= 12) {
      g.moveTo(wall, py);
      g.lineTo(W - wall, py);
    }
    g.stroke();
  }
  g.fillStyle = '#8d6238';
  g.fillRect(0, y - 8, W, 8);
  for (const [c, dy, step, s] of [['#2c8a34', 0, 11, 8], ['#4db83c', -4, 9, 7], ['#8be04e', -8, 12, 6]]) {
    g.fillStyle = c;
    g.beginPath();
    for (let x = -4, i = 0; x < W + 10; x += step, i++) {
      g.moveTo(x - s, y - 9 + dy);
      g.quadraticCurveTo(x - 2, y - 14 + dy, x + s, y - 9 + dy);
      g.quadraticCurveTo(x + s * 0.6, y + dy, x + (i % 2 ? 2 : -2), y + 3 + dy + (i % 3));
      g.quadraticCurveTo(x - s, y + dy, x - s, y - 9 + dy);
    }
    g.fill();
  }
}

/** 陶罐：放下一顆泡泡 */
export function drawPot(g, x, y) {
  g.fillStyle = 'rgba(90,50,10,.25)';
  oval(g, x, y + 20, 22, 5);
  const clay = g.createLinearGradient(x - 20, 0, x + 20, 0);
  clay.addColorStop(0, '#c8743a');
  clay.addColorStop(0.4, '#f0a868');
  clay.addColorStop(1, '#8e4620');
  g.fillStyle = clay;
  g.beginPath();
  g.moveTo(x - 18, y);
  g.quadraticCurveTo(x - 15, y + 20, x - 9, y + 20);
  g.lineTo(x + 9, y + 20);
  g.quadraticCurveTo(x + 15, y + 20, x + 18, y);
  g.fill();
  g.fillStyle = '#fff0d6';
  g.fillRect(x - 16, y + 7, 32, 3);
  g.fillStyle = clay;
  rr(g, x - 22, y - 4, 44, 8, 4);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)';
  rr(g, x - 18, y - 3, 22, 2, 1);
  g.fill();
}

/** 發射台：貝殼底座與箭頭 */
export function drawLauncher(g, x, y, angle, recoil) {
  g.save();
  g.translate(x, y);
  g.save();
  g.rotate(angle + Math.PI / 2);
  g.translate(0, recoil * 6);
  g.fillStyle = '#7a4118';
  g.beginPath();
  g.moveTo(0, -46);
  g.lineTo(12, -29);
  g.lineTo(6, -29);
  g.lineTo(6, -12);
  g.lineTo(-6, -12);
  g.lineTo(-6, -29);
  g.lineTo(-12, -29);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffd75e';
  g.beginPath();
  g.moveTo(0, -42);
  g.lineTo(8, -31);
  g.lineTo(3.5, -31);
  g.lineTo(3.5, -12);
  g.lineTo(-3.5, -12);
  g.lineTo(-3.5, -31);
  g.lineTo(-8, -31);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = 'rgba(90,50,10,.25)';
  oval(g, 0, 38, 36, 6);
  const shell = g.createLinearGradient(0, 2, 0, 38);
  shell.addColorStop(0, '#fff3ec');
  shell.addColorStop(1, '#f58fa6');
  g.fillStyle = shell;
  g.beginPath();
  g.moveTo(-34, 6);
  for (let i = 0; i < 6; i++) g.quadraticCurveTo(-34 + i * 11.33 + 5.6, -1, -34 + (i + 1) * 11.33, 6);
  g.quadraticCurveTo(28, 34, 12, 38);
  g.lineTo(-12, 38);
  g.quadraticCurveTo(-28, 34, -34, 6);
  g.fill();
  g.strokeStyle = 'rgba(190,60,95,.45)';
  g.lineWidth = 1.5;
  g.beginPath();
  for (const k of [-22, -11, 0, 11, 22]) {
    g.moveTo(k, 8);
    g.lineTo(k * 0.35, 36);
  }
  g.stroke();
  g.restore();
}

function eyes(g, x1, x2, y, r, mood, blink) {
  for (const x of [x1, x2]) {
    if (mood === 'cheer' || blink) {
      g.strokeStyle = '#2b2140';
      g.lineWidth = 1.8;
      g.lineCap = 'round';
      g.beginPath();
      if (mood === 'cheer') g.arc(x, y + 1.5, r * 0.7, Math.PI, TAU);
      else {
        g.moveTo(x - r * 0.7, y);
        g.lineTo(x + r * 0.7, y);
      }
      g.stroke();
      continue;
    }
    g.fillStyle = '#fff';
    oval(g, x, y, r * 0.85, r);
    g.fillStyle = '#2b2140';
    disc(g, x - 0.4, y + (mood === 'worry' ? 1 : -0.6), r * (mood === 'worry' ? 0.4 : 0.6));
    g.fillStyle = '#fff';
    disc(g, x - r * 0.3, y - r * 0.35, r * 0.22);
  }
}

/** 原創小海龜：歡呼、擔心、待機三種表情 */
export function drawTurtle(g, x, y, t, mood) {
  const hop = mood === 'cheer' ? Math.abs(Math.sin(t * 11)) * 9 : Math.sin(t * 2.4) * 0.8;
  const shiver = mood === 'worry' ? Math.sin(t * 34) * 0.8 : 0;
  g.fillStyle = 'rgba(90,50,10,.25)';
  oval(g, x, y + 21, 24 - hop * 0.6, 5);
  g.save();
  g.translate(x + shiver, y - hop);
  // 殼
  const sh = g.createRadialGradient(4, -6, 2, 6, 2, 24);
  sh.addColorStop(0, '#ffc26b');
  sh.addColorStop(1, '#c4622a');
  g.fillStyle = '#fff1cf';
  oval(g, 9, 8, 19, 14);
  g.fillStyle = sh;
  oval(g, 9, 4, 18, 16);
  g.strokeStyle = 'rgba(120,50,10,.5)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(8, -11); g.lineTo(14, -3); g.lineTo(11, 8);
  g.moveTo(14, -3); g.lineTo(25, -1);
  g.stroke();
  // 手腳
  g.fillStyle = '#35b7a0';
  oval(g, -2, 18, 7, 4.5);
  oval(g, 17, 18, 7, 4.5);
  const up = mood === 'cheer' ? -1 : 0.35;
  g.save();
  g.translate(2, 6);
  g.rotate(up);
  oval(g, 8, 0, 8, 4);
  g.restore();
  // 頭
  const skin = g.createRadialGradient(-14, -14, 2, -10, -8, 18);
  skin.addColorStop(0, '#9ff0d4');
  skin.addColorStop(1, '#35b7a0');
  g.fillStyle = skin;
  disc(g, -10, -7, 15);
  g.fillStyle = '#ff8fa3';
  g.globalAlpha = 0.75;
  oval(g, -20, -1, 3, 2);
  oval(g, 0, -1, 3, 2);
  g.globalAlpha = 1;
  eyes(g, -15.5, -4.5, -8, 5, mood, (t % 3.4) < 0.12);
  g.fillStyle = mood === 'cheer' ? '#c2334d' : 'transparent';
  g.strokeStyle = '#2b2140';
  g.lineWidth = 1.5;
  g.beginPath();
  if (mood === 'worry') g.arc(-10, 3, 2.6, Math.PI, TAU);
  else g.arc(-10, -1.5, mood === 'cheer' ? 4 : 2.8, 0, Math.PI);
  g.fill();
  g.stroke();
  // 頭上的小花
  g.fillStyle = '#fff';
  g.translate(-2, -20);
  motif(g, 'flower', 6);
  g.fillStyle = '#ffc928';
  disc(g, 0, 0, 2);
  g.restore();
}

/** 原創小螃蟹：躲在陶罐後面 */
export function drawCrab(g, x, y, t, mood) {
  const hop = mood === 'cheer' ? Math.abs(Math.cos(t * 11)) * 7 : 0;
  const wave = Math.sin(t * (mood === 'cheer' ? 14 : 3)) * 0.25;
  g.save();
  g.translate(x, y - hop);
  g.strokeStyle = '#d63f3f';
  g.lineWidth = 3;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 12, 8); g.lineTo(s * 19, 14);
    g.moveTo(s * 9, 10); g.lineTo(s * 14, 18);
    g.moveTo(s * 12, 2); g.lineTo(s * 19, -6);
    g.moveTo(s * 5, -4); g.lineTo(s * 5, -11);
    g.stroke();
    g.save();
    g.translate(s * 20, -9);
    g.rotate(s * (0.4 + wave));
    g.fillStyle = '#ff6a55';
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 7, -Math.PI / 2 + 0.45, Math.PI * 1.5 - 0.45);
    g.closePath();
    g.fill();
    g.restore();
  }
  const b = g.createLinearGradient(0, -8, 0, 14);
  b.addColorStop(0, '#ff9072');
  b.addColorStop(1, '#e2473f');
  g.fillStyle = b;
  oval(g, 0, 4, 16, 11);
  eyes(g, -5, 5, -12, 4, mood, (t + 1.3) % 4 < 0.12);
  g.strokeStyle = '#5b1620';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(0, mood === 'worry' ? 8 : 4, 3, mood === 'worry' ? Math.PI : 0, mood === 'worry' ? TAU : Math.PI);
  g.stroke();
  g.restore();
}

/** 橫排光束（t：0→1） */
export function drawBeam(g, x0, x1, originX, y, t) {
  const grow = Math.min(1, t / 0.28);
  const a = t < 0.55 ? 1 : Math.max(0, (1 - t) / 0.45);
  const l = originX + (x0 - originX) * grow;
  const r = originX + (x1 - originX) * grow;
  const h = 21 * (0.75 + 0.25 * Math.sin(t * 40)) * (0.4 + 0.6 * a);
  g.save();
  g.globalAlpha = a;
  g.globalCompositeOperation = 'lighter';
  for (const [k, c] of [[1.35, 'rgba(90,255,70,.25)'], [1, 'rgba(120,255,60,.55)']]) {
    g.fillStyle = c;
    rr(g, l - 6, y - h * k, r - l + 12, h * 2 * k, h * k);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#ffe566';
  g.lineWidth = 3;
  rr(g, l - 4, y - h, r - l + 8, h * 2, h * 0.7);
  g.stroke();
  g.fillStyle = 'rgba(255,255,240,.75)';
  rr(g, l, y - h * 0.35, r - l, h * 0.7, h * 0.35);
  g.fill();
  g.restore();
}

/** 炸彈爆風（t：0→1） */
export function drawBlast(g, x, y, t) {
  const a = Math.max(0, 1 - t);
  const k = 1 - (1 - t) ** 3;
  g.save();
  g.globalAlpha = a * 0.85;
  const gr = g.createRadialGradient(x, y, 2, x, y, 30 + 34 * k);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.5, '#a6ff8a');
  gr.addColorStop(1, 'rgba(48,220,70,.25)');
  g.fillStyle = gr;
  for (let i = 0; i < 6; i++) {
    const b = i * (TAU / 6) + 0.3;
    disc(g, x + Math.cos(b) * 26 * k, y + Math.sin(b) * 26 * k, 12 + 16 * k);
  }
  disc(g, x, y, 18 + 22 * k);
  g.restore();
}
