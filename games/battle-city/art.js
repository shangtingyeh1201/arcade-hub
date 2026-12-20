/**
 * 坦克大戰 — 戰場地形、戰車與主視覺素材（全部向量自繪，預先畫成貼圖）
 */
const TAU = Math.PI * 2;
export const TILE = 28;
export const FIELD = TILE * 13;
const FONT = '"Arial Black", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';

/** 固定亂數：外觀每次一致，也不影響遊戲本身的亂數 */
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

/** 寬畫面把主視覺放右側；直式畫面改成上方橫幅，主視覺靠右 */
export function createLayout(wide) {
  return wide
    ? { wide, W: FIELD + 188, H: FIELD, fx: 0, fy: 0, panel: { x: FIELD + 4, y: 0, w: 184, h: FIELD } }
    : { wide, W: FIELD, H: FIELD + 78, fx: 0, fy: 78, panel: { x: 0, y: 0, w: FIELD, h: 74 } };
}

function dot(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, TAU);
  g.fill();
}

function poly(g, pts, fill) {
  g.beginPath();
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function grad(g, x0, y0, x1, y1, stops) {
  const m = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => m.addColorStop(i / (stops.length - 1), c));
  return m;
}

function glow(g, x, y, r, color) {
  const m = g.createRadialGradient(x, y, 0, x, y, r);
  m.addColorStop(0, color);
  m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---------- 地形 ----------

function paintBrick(g, cracked) {
  const T = TILE;
  g.fillStyle = '#4b4743';
  g.fillRect(0, 0, T, T);
  const rnd = seeded(41);
  const tones = [['#d4623a', '#a83c1e', '#7c2611'], ['#c75330', '#9a3318', '#70200d'], ['#de7446', '#b34a27', '#842b14']];
  for (let row = 0; row < 4; row++) {
    const y = row * 7;
    for (let k = -1; k < 2; k++) {
      const x0 = Math.max(0, k * 14 + (row % 2 ? 7 : 0));
      const x1 = Math.min(T, k * 14 + (row % 2 ? 7 : 0) + 13);
      if (x1 - x0 < 2) continue;
      const [hi, mid, lo] = tones[Math.floor(rnd() * 3)];
      g.fillStyle = lo;
      g.fillRect(x0, y + 0.5, x1 - x0, 6);
      g.fillStyle = mid;
      g.fillRect(x0, y + 0.5, x1 - x0 - 1, 5);
      g.fillStyle = hi;
      g.fillRect(x0, y + 0.5, x1 - x0 - 1, 1.4);
    }
  }
  if (!cracked) return;
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  poly(g, [[0, 0], [11, 0], [8, 5], [12, 9], [5, 11], [0, 8]]);
  g.fill();
  poly(g, [[28, 12], [28, 28], [17, 28], [19, 22], [14, 18], [21, 16]]);
  g.fill();
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(20,10,6,.85)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(12, 9); g.lineTo(15, 13); g.lineTo(14, 18); g.lineTo(8, 23);
  g.stroke();
}

function paintSteel(g) {
  for (const x of [0, 14]) {
    for (const y of [0, 14]) {
      g.fillStyle = '#4d5663';
      g.fillRect(x, y, 14, 14);
      g.fillStyle = '#f2f6fb';
      g.fillRect(x + 0.5, y + 0.5, 12.5, 12.5);
      g.fillStyle = '#7d8897';
      g.fillRect(x + 2.5, y + 2.5, 11, 11);
      g.fillStyle = grad(g, x, y, x + 13, y + 13, ['#e9eef5', '#b3bdcb', '#95a1b2']);
      g.fillRect(x + 2.5, y + 2.5, 9, 9);
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.fillRect(x + 3.5, y + 3.5, 4, 1.4);
    }
  }
}

function paintWater(g, frame) {
  g.fillStyle = grad(g, 0, 0, 0, TILE, ['#1f5fd6', '#2a77ea', '#1b55c4']);
  g.fillRect(0, 0, TILE, TILE);
  const shift = frame * 4.67;
  for (let row = 0; row < 4; row++) {
    const y = row * 7 + 3.5;
    g.strokeStyle = row % 2 ? 'rgba(205,236,255,.85)' : 'rgba(120,190,255,.75)';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let x = -14; x <= TILE + 14; x += 14) {
      const ox = x + ((shift + row * 5) % 14);
      g.moveTo(ox, y);
      g.quadraticCurveTo(ox + 3.5, y - 3, ox + 7, y);
    }
    g.stroke();
  }
}

function paintBush(g) {
  const rnd = seeded(88);
  g.fillStyle = 'rgba(8,54,20,.9)';
  g.fillRect(0, 0, TILE, TILE);
  const tones = ['#0f6b2a', '#189239', '#2fb548', '#6fdc55'];
  for (let i = 0; i < 46; i++) {
    const x = rnd() * TILE;
    const y = rnd() * TILE;
    const tone = Math.min(3, Math.floor(i / 12));
    g.fillStyle = tones[tone];
    g.beginPath();
    g.ellipse(x, y, 4.4 - tone * 0.7, 2.6 - tone * 0.35, rnd() * 3, 0, TAU);
    g.fill();
  }
}

function paintEagle(g, ruined) {
  const c = TILE / 2;
  if (ruined) {
    g.fillStyle = '#3a332e';
    poly(g, [[2, 26], [5, 16], [10, 20], [14, 11], [18, 19], [23, 15], [26, 26]]);
    g.fill();
    g.fillStyle = '#ff7a2a';
    for (const [x, y, r] of [[8, 22, 3], [15, 19, 4], [21, 22, 3]]) dot(g, x, y, r);
    g.fillStyle = '#ffe07a';
    dot(g, 15, 20, 2);
    return;
  }
  g.fillStyle = '#2a2d36';
  rr(g, 1, 1, 26, 26, 4);
  g.fill();
  g.strokeStyle = '#8a6a22';
  g.lineWidth = 1.4;
  g.stroke();
  const gold = grad(g, 0, 3, 0, 25, ['#fff0a8', '#f0b73a', '#a5701a']);
  for (const m of [1, -1]) {
    // 展開的羽翼
    g.fillStyle = gold;
    g.beginPath();
    g.moveTo(c + m * 2, 10);
    g.lineTo(c + m * 11.5, 4.5);
    g.lineTo(c + m * 11, 9);
    g.lineTo(c + m * 11.5, 13);
    g.lineTo(c + m * 8.5, 13.5);
    g.lineTo(c + m * 8.5, 17);
    g.lineTo(c + m * 5.5, 16.5);
    g.lineTo(c + m * 5, 20);
    g.lineTo(c + m * 2, 18);
    g.closePath();
    g.fill();
  }
  g.beginPath();
  g.ellipse(c, 14.5, 3.4, 6, 0, 0, TAU);
  g.fill();
  poly(g, [[c - 4, 24.5], [c, 18], [c + 4, 24.5], [c, 23]]);
  g.fill();
  dot(g, c, 7.5, 3);
  g.fillStyle = '#e8622a';
  poly(g, [[c + 2, 6.6], [c + 5.4, 8.2], [c + 2, 9]]);
  g.fill();
  g.fillStyle = '#231a10';
  dot(g, c + 0.8, 7, 0.8);
}

// ---------- 戰車（朝上） ----------

const TANKS = {
  player: { hi: '#ffe98a', mid: '#e8b32c', lo: '#8f6410', track: '#6d5a2a', style: 'std' },
  elite: { hi: '#fff3b5', mid: '#f29a1f', lo: '#93410c', track: '#6b4a22', style: 'heavy', trim: '#ff3d3d' },
  normal: { hi: '#f7fafc', mid: '#aeb9c6', lo: '#596575', track: '#4a525e', style: 'std' },
  fast: { hi: '#c8fff4', mid: '#3fbfae', lo: '#14695f', track: '#2f5a58', style: 'slim' },
  armor: { hi: '#ffc2b5', mid: '#c73a35', lo: '#6b1417', track: '#51302f', style: 'heavy' },
  armorHurt: { hi: '#e7d3c8', mid: '#8d5a4c', lo: '#452019', track: '#4a3a36', style: 'heavy', hurt: true }
};

function paintTank(g, kind, frame) {
  const c = TANKS[kind];
  const heavy = c.style === 'heavy';
  const slim = c.style === 'slim';
  // 履帶
  for (const m of [-1, 1]) {
    const x = m === -1 ? -12.6 : 7.2;
    g.fillStyle = '#15171c';
    rr(g, x, -12, 5.4, 24, 1.8);
    g.fill();
    for (let i = 0; i < 7; i++) {
      const y = -11.5 + i * 3.6 + frame * 1.8;
      if (y > 9.8) continue;
      g.fillStyle = c.track;
      g.fillRect(x + 0.6, y, 4.2, 2.2);
      g.fillStyle = 'rgba(255,255,255,.28)';
      g.fillRect(x + 0.6, y, 4.2, 0.7);
    }
    g.fillStyle = c.lo;
    g.fillRect(m === -1 ? -8 : 7, -9.5, 1, 19);
  }
  // 車身
  const hw = slim ? 6 : 7.4;
  g.fillStyle = c.lo;
  poly(g, [[-hw, 11], [-hw, -8], [-hw + 2.5, -10.5], [hw - 2.5, -10.5], [hw, -8], [hw, 11]]);
  g.fill();
  g.fillStyle = grad(g, -hw, 0, hw, 0, [c.hi, c.mid, c.lo]);
  poly(g, [[-hw + 0.8, 10], [-hw + 0.8, -7.6], [-hw + 3, -9.6], [hw - 3, -9.6], [hw - 0.8, -7.6], [hw - 0.8, 10]]);
  g.fill();
  // 引擎散熱柵
  g.fillStyle = 'rgba(20,14,8,.55)';
  for (let i = 0; i < 3; i++) g.fillRect(-4, 6.6 + i * 1.5, 8, 0.8);
  // 車頭燈
  g.fillStyle = '#fff6c9';
  dot(g, -hw + 2, -7.8, 0.9);
  dot(g, hw - 2, -7.8, 0.9);
  // 砲管
  const bl = heavy ? -16 : -15;
  const bw = heavy ? 2 : 1.6;
  g.fillStyle = '#1c1e24';
  g.fillRect(-bw - 0.6, bl, (bw + 0.6) * 2, 16);
  g.fillStyle = grad(g, -bw, 0, bw, 0, [c.hi, c.mid, c.lo]);
  g.fillRect(-bw, bl + 0.4, bw * 2, 15);
  g.fillStyle = c.lo;
  g.fillRect(-bw - 1, bl, (bw + 1) * 2, 2.6);
  // 砲塔
  const tr = heavy ? 6 : slim ? 4.6 : 5.3;
  g.fillStyle = 'rgba(0,0,0,.4)';
  dot(g, 0.8, 1.6, tr + 0.4);
  g.fillStyle = c.lo;
  dot(g, 0, 0.6, tr);
  const m = g.createRadialGradient(-1.8, -1.4, 0.5, 0, 0.6, tr);
  m.addColorStop(0, '#ffffff');
  m.addColorStop(0.25, c.hi);
  m.addColorStop(1, c.mid);
  g.fillStyle = m;
  dot(g, 0, 0.4, tr - 0.9);
  g.fillStyle = c.lo;
  dot(g, 1.4, 1.8, 1.7);
  g.fillStyle = c.trim || c.hi;
  dot(g, 1.2, 1.6, 1);
  if (c.trim) {
    g.fillRect(-hw + 1.4, 3.6, 2, 5.4);
    g.fillRect(hw - 3.4, 3.6, 2, 5.4);
  }
  if (c.hurt) {
    g.strokeStyle = '#120806';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-6, -6); g.lineTo(-3, -3); g.lineTo(-5, 0);
    g.moveTo(5, 8); g.lineTo(3, 4); g.lineTo(6, 2);
    g.stroke();
    g.fillStyle = '#120806';
    dot(g, -4.4, 6, 1.6);
  }
}

function paintPower(g, type) {
  g.fillStyle = '#10141f';
  rr(g, -12, -12, 24, 24, 5);
  g.fill();
  g.fillStyle = grad(g, 0, -11, 0, 11, { star: ['#6d4bff', '#2d1c8f'], helmet: ['#2f9bff', '#0e3f8f'], shovel: ['#35b46a', '#0f5a35'], bomb: ['#ff6a4a', '#8f1d1d'] }[type]);
  rr(g, -11, -11, 22, 22, 4);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 1.3;
  g.stroke();
  if (type === 'star') {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 ? 3.4 : 8;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r + 0.6);
    }
    g.closePath();
    g.fillStyle = '#ffe14a';
    g.fill();
  } else if (type === 'helmet') {
    g.fillStyle = '#e9f3ff';
    g.beginPath();
    g.moveTo(0, -8); g.lineTo(7, -5.5); g.lineTo(6.4, 1.5);
    g.quadraticCurveTo(5, 6, 0, 8.5);
    g.quadraticCurveTo(-5, 6, -6.4, 1.5);
    g.lineTo(-7, -5.5);
    g.closePath();
    g.fill();
    g.fillStyle = '#58a6ff';
    g.fillRect(-1.3, -5, 2.6, 10);
    g.fillRect(-4.4, -2.2, 8.8, 2.6);
  } else if (type === 'shovel') {
    g.save();
    g.rotate(0.75);
    g.fillStyle = '#d99a4e';
    g.fillRect(-1.2, -9, 2.4, 11);
    g.fillRect(-3.4, -9.6, 6.8, 2);
    g.fillStyle = '#eef3f8';
    g.beginPath();
    g.moveTo(-4, 1); g.lineTo(4, 1); g.lineTo(4, 5);
    g.quadraticCurveTo(3, 9, 0, 10);
    g.quadraticCurveTo(-3, 9, -4, 5);
    g.fill();
    g.restore();
  } else {
    g.fillStyle = '#1b1f2a';
    dot(g, -1, 2, 6);
    g.fillRect(1, -6, 4, 4);
    g.strokeStyle = '#ffd98a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(4, -6);
    g.quadraticCurveTo(6, -9, 8, -7);
    g.stroke();
    g.fillStyle = '#ffe14a';
    dot(g, 8, -7, 1.7);
    g.fillStyle = 'rgba(255,255,255,.7)';
    dot(g, -3, 0, 1.6);
  }
}

// ---------- 主視覺：夕陽戰場上的重型戰車 ----------

function tread(g, pts, n, dark, light) {
  // pts: 左上、右上、右下、左下；由上往下排列履帶板
  const [a, b, c, d] = pts;
  poly(g, pts, dark);
  const at = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  for (let i = 0; i < n; i++) {
    const t0 = (i + 0.14) / n;
    const t1 = (i + 0.82) / n;
    const l0 = at(a, d, t0);
    const r0 = at(b, c, t0);
    const l1 = at(a, d, t1);
    const r1 = at(b, c, t1);
    poly(g, [l0, r0, r1, l1], light);
    poly(g, [l0, r0, at(r0, r1, 0.3), at(l0, l1, 0.3)], 'rgba(255,214,150,.35)');
  }
}

/** 以 200×200 為基準繪製，再縮放到指定大小 */
function paintPoster(g) {
  g.fillStyle = grad(g, 0, 0, 0, 150, ['#4a1008', '#a92c0c', '#f2701a', '#ffc04a', '#ffe9a0']);
  g.fillRect(0, 0, 200, 200);
  glow(g, 150, 92, 100, 'rgba(255,246,190,.95)');

  // 橫向燃燒雲層
  const rnd = seeded(305);
  for (let i = 0; i < 26; i++) {
    const y = 8 + rnd() * 78;
    g.fillStyle = i % 3 ? `rgba(120,30,10,${0.18 + rnd() * 0.22})` : `rgba(255,200,90,${0.2 + rnd() * 0.3})`;
    g.beginPath();
    g.ellipse(rnd() * 200, y, 24 + rnd() * 46, 2 + rnd() * 4.5, -0.04, 0, TAU);
    g.fill();
  }
  // 遠方爆炸火球
  for (const [x, y, r, c] of [[160, 72, 22, '#c93a10'], [138, 80, 17, '#d8481a'], [180, 82, 18, '#b8300e'], [158, 92, 20, '#e0621c'], [150, 70, 15, '#ff9a34'], [168, 78, 14, '#ffb648'], [158, 84, 12, '#ffe48a'], [146, 86, 8, '#fff3c0']]) {
    g.fillStyle = c;
    dot(g, x, y, r);
  }
  // 左側濃煙
  for (const [x, y, r, a] of [[10, 70, 26, 0.75], [30, 48, 22, 0.6], [6, 34, 24, 0.7], [40, 24, 18, 0.45], [20, 10, 22, 0.55], [52, 72, 14, 0.4]]) {
    g.fillStyle = `rgba(44,24,20,${a})`;
    dot(g, x, y, r);
    g.fillStyle = `rgba(150,74,40,${a * 0.35})`;
    dot(g, x + r * 0.25, y - r * 0.2, r * 0.6);
  }
  // 廢墟剪影
  g.fillStyle = '#3a130c';
  poly(g, [[0, 112], [0, 86], [8, 86], [8, 78], [17, 78], [17, 92], [26, 92], [30, 84], [36, 90], [36, 104], [60, 104], [60, 112]]);
  g.fill();
  poly(g, [[120, 112], [120, 100], [128, 100], [128, 94], [140, 94], [140, 102], [152, 102], [152, 92], [160, 88], [166, 92], [166, 104], [178, 104], [178, 84], [186, 84], [188, 78], [194, 86], [200, 86], [200, 112]]);
  g.fill();
  g.fillStyle = '#ffb44a';
  for (const [x, y] of [[132, 98], [156, 96], [156, 101], [182, 90], [182, 97], [12, 84]]) g.fillRect(x, y, 2.4, 3);

  // 地面
  g.fillStyle = grad(g, 0, 108, 0, 200, ['#b4581c', '#5a240f', '#1d0c08']);
  g.fillRect(0, 108, 200, 92);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,170,80,.25)' : 'rgba(20,8,4,.4)';
    g.beginPath();
    g.ellipse(rnd() * 200, 112 + rnd() * 88, 3 + rnd() * 9, 0.8 + rnd() * 1.6, 0, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(10,4,2,.65)';
  g.beginPath();
  g.ellipse(100, 184, 98, 14, 0, 0, TAU);
  g.fill();

  // 履帶（左右前方）
  tread(g, [[8, 130], [44, 134], [46, 188], [14, 184]], 9, '#160c08', '#6b4526');
  tread(g, [[156, 134], [192, 130], [186, 184], [154, 188]], 9, '#160c08', '#553418');
  // 葉子板
  poly(g, [[2, 120], [10, 108], [50, 112], [48, 138], [6, 134]], grad(g, 0, 108, 0, 138, ['#e6ae5c', '#8f5a26', '#4a2a12']));
  poly(g, [[198, 120], [190, 108], [150, 112], [152, 138], [194, 134]], grad(g, 0, 108, 0, 138, ['#c88c42', '#774619', '#3a200d']));

  // 車體：上斜板與下斜板
  poly(g, [[40, 110], [160, 110], [170, 140], [30, 140]], grad(g, 30, 110, 170, 140, ['#f0bd6c', '#b87a36', '#6e4119']));
  poly(g, [[30, 140], [170, 140], [154, 170], [46, 170]], grad(g, 0, 140, 0, 170, ['#7d4d20', '#3f2410', '#241208']));
  // 反應裝甲塊
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      const y0 = 113 + row * 13;
      const spread = row ? 1.06 : 1;
      const x = 100 + (i - 4) * 14 * spread;
      const w = 12.4 * spread;
      g.fillStyle = '#4f2d11';
      g.fillRect(x, y0, w + 0.8, 11.4);
      g.fillStyle = grad(g, 0, y0, 0, y0 + 11, i < 4 ? ['#f3c67a', '#b67a36'] : ['#d79d52', '#8e5a25']);
      g.fillRect(x, y0, w, 10);
      g.fillStyle = 'rgba(60,32,10,.8)';
      dot(g, x + 2, y0 + 2, 0.8);
      dot(g, x + w - 2, y0 + 2, 0.8);
    }
  }
  // 拖鉤與頭燈
  g.strokeStyle = '#1b0e06';
  g.lineWidth = 3;
  for (const x of [66, 134]) {
    g.beginPath();
    g.arc(x, 152, 5, 0, TAU);
    g.stroke();
  }
  for (const [x, r] of [[54, 6], [146, 6]]) {
    g.fillStyle = '#2a170a';
    dot(g, x, 106, r + 2);
    g.fillStyle = '#fff3c4';
    dot(g, x, 106, r);
    g.fillStyle = '#ffffff';
    dot(g, x - 1.6, 104, r * 0.4);
  }
  g.save();
  g.globalCompositeOperation = 'lighter';
  glow(g, 54, 106, 22, 'rgba(255,220,140,.55)');
  glow(g, 146, 106, 22, 'rgba(255,220,140,.4)');
  g.restore();

  // 砲塔
  poly(g, [[46, 108], [52, 84], [70, 70], [122, 70], [142, 82], [152, 108]], '#2e1809');
  poly(g, [[49, 106], [55, 86], [72, 73], [120, 73], [139, 84], [148, 106]], grad(g, 50, 72, 148, 106, ['#ffd487', '#c18239', '#6a3d17']));
  for (let i = 0; i < 6; i++) {
    const x = 56 + i * 15;
    const y = 88 + Math.abs(i - 2.5) * 1.5;
    poly(g, [[x, y], [x + 13, y], [x + 12, y + 14], [x + 1, y + 14]], i < 3 ? '#a9702f' : '#80501f');
    poly(g, [[x, y], [x + 13, y], [x + 12.8, y + 3], [x + 0.2, y + 3]], i < 3 ? '#ffd990' : '#d39c53');
  }
  // 車長塔與觀測鏡
  g.fillStyle = '#3c210d';
  rr(g, 60, 61, 30, 13, 4);
  g.fill();
  g.fillStyle = grad(g, 60, 61, 90, 61, ['#eebb6a', '#8f5c28']);
  rr(g, 62, 62, 26, 10, 3);
  g.fill();
  g.fillStyle = '#1a2a3a';
  g.fillRect(66, 65, 7, 4);
  g.fillRect(76, 65, 7, 4);
  g.fillStyle = '#2a170a';
  dot(g, 62, 80, 9);
  g.fillStyle = '#ffe2a0';
  dot(g, 62, 80, 7);
  g.fillStyle = '#ff9c3a';
  dot(g, 63, 81, 4);
  g.strokeStyle = '#2a1508';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(84, 62); g.lineTo(78, 18);
  g.stroke();

  // 砲管：朝右上方，越靠近鏡頭越粗
  g.fillStyle = '#2e1809';
  dot(g, 104, 92, 15);
  g.fillStyle = grad(g, 92, 80, 116, 104, ['#f6c679', '#7d4c1e']);
  dot(g, 104, 92, 12.5);
  const barrel = (w0, w1, color) => {
    const [x0, y0, x1, y1] = [106, 90, 176, 30];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const nx = -(y1 - y0) / len;
    const ny = (x1 - x0) / len;
    poly(g, [[x0 + nx * w0, y0 + ny * w0], [x1 + nx * w1, y1 + ny * w1], [x1 - nx * w1, y1 - ny * w1], [x0 - nx * w0, y0 - ny * w0]], color);
  };
  barrel(8, 11.5, '#241207');
  barrel(6.6, 10, grad(g, 134, 52, 149, 69, ['#ffe0a0', '#d0924a', '#5f3613']));
  // 抽煙筒與砲口
  g.save();
  g.translate(146, 55.7);
  g.rotate(Math.atan2(-60, 70));
  g.fillStyle = '#2b1608';
  rr(g, -11, -12, 22, 24, 4);
  g.fill();
  g.fillStyle = grad(g, 0, -11, 0, 11, ['#ffdc98', '#b97c38', '#54300f']);
  rr(g, -9.5, -11, 19, 22, 3);
  g.fill();
  g.restore();
  g.save();
  g.translate(177, 29);
  g.rotate(-0.71);
  g.fillStyle = '#241207';
  g.beginPath();
  g.ellipse(0, 0, 8, 13.5, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#e9b061';
  g.beginPath();
  g.ellipse(1, 0, 6.6, 12, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#0d0604';
  g.beginPath();
  g.ellipse(1.6, 0, 4.4, 8.4, 0, 0, TAU);
  g.fill();
  g.restore();

  // 火星
  for (let i = 0; i < 34; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,226,130,.9)' : 'rgba(255,130,40,.9)';
    dot(g, rnd() * 200, 20 + rnd() * 170, 0.4 + rnd() * 1.1);
  }
}

function title(g, x, y, size, align) {
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.font = `900 ${size}px ${FONT}`;
  g.lineWidth = size * 0.24;
  g.strokeStyle = '#250a04';
  g.strokeText('坦克大戰', x, y);
  g.fillStyle = grad(g, 0, y - size / 2, 0, y + size / 2, ['#fff6cf', '#ffc93c', '#e8590c']);
  g.fillText('坦克大戰', x, y);
}

// ---------- 組裝 ----------

export function createArt(L, K) {
  const make = (w, h, paint, centered) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * K);
    c.height = Math.ceil(h * K);
    const g = c.getContext('2d');
    g.setTransform(K, 0, 0, K, centered ? c.width / 2 : 0, centered ? c.height / 2 : 0);
    paint(g);
    return c;
  };
  const T = TILE;
  const tile = {
    brick: make(T, T, (g) => paintBrick(g, false)),
    cracked: make(T, T, (g) => paintBrick(g, true)),
    steel: make(T, T, paintSteel),
    bush: make(T, T, paintBush),
    eagle: make(T, T, (g) => paintEagle(g, false)),
    ruin: make(T, T, (g) => paintEagle(g, true)),
    water: [0, 1, 2].map((f) => make(T, T, (g) => paintWater(g, f)))
  };
  const TS = 34;
  const tanks = Object.fromEntries(Object.keys(TANKS).map((k) => [k, [0, 1].map((f) => make(TS, TS, (g) => paintTank(g, k, f), true))]));
  const powers = Object.fromEntries(['star', 'helmet', 'shovel', 'bomb'].map((k) => [k, make(26, 26, (g) => paintPower(g, k), true)]));

  // 戰場地面與主視覺底圖
  const base = make(L.W, L.H, (g) => {
    const rnd = seeded(2024);
    g.fillStyle = '#17130f';
    g.fillRect(0, 0, L.W, L.H);
    g.save();
    g.translate(L.fx, L.fy);
    g.beginPath();
    g.rect(0, 0, FIELD, FIELD);
    g.clip();
    g.fillStyle = '#14110e';
    g.fillRect(0, 0, FIELD, FIELD);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(120,96,66,.16)' : 'rgba(0,0,0,.35)';
      g.beginPath();
      g.ellipse(rnd() * FIELD, rnd() * FIELD, 0.6 + rnd() * 3, 0.5 + rnd() * 1.4, rnd() * 3, 0, TAU);
      g.fill();
    }
    g.restore();
    const { x, y, w, h } = L.panel;
    const artH = L.wide ? 172 : h;
    const artW = L.wide ? w : 168;
    const artX = L.wide ? x : w - artW;
    g.save();
    g.beginPath();
    g.rect(artX, y, artW, artH);
    g.clip();
    const k = Math.max(artW, artH) / 200;
    g.translate(artX, y - (L.wide ? (200 * k - artH) * 0.35 : 200 * k * 0.1));
    g.scale(k, k);
    paintPoster(g);
    g.restore();
    if (L.wide) {
      g.fillStyle = '#24262c';
      g.fillRect(x, y + artH, w, h - artH);
      g.fillStyle = 'rgba(255,255,255,.04)';
      for (let i = 0; i < 30; i += 1) g.fillRect(x, y + artH + i * 7, w, 1);
      g.strokeStyle = '#7b4a1c';
      g.lineWidth = 3;
      g.strokeRect(x + 1.5, y + 1.5, w - 3, artH - 3);
      title(g, x + w / 2, y + artH + 2, 35, 'center');
    } else {
      // 左側漸暗，讓資訊清楚
      g.fillStyle = grad(g, artX, 0, artX + 46, 0, ['#17130f', 'rgba(23,19,15,0)']);
      g.fillRect(artX, y, 46, h);
      g.fillStyle = '#7b4a1c';
      g.fillRect(0, y + h, w, 4);
      title(g, 10, 20, 25, 'left');
    }
    // 分隔鋼樑
    if (L.wide) {
      g.fillStyle = grad(g, FIELD, 0, FIELD + 4, 0, ['#8d97a5', '#39404b']);
      g.fillRect(FIELD, 0, 4, L.H);
    }
  });

  const draw = (g, img, x, y, w, h = w) => g.drawImage(img, x, y, w, h);

  return {
    base: (g) => draw(g, base, 0, 0, L.W, L.H),
    tile(g, name, x, y, frame = 0) {
      draw(g, name === 'water' ? tile.water[frame % 3] : tile[name], x, y, T);
    },
    tank(g, kind, cx, cy, dir, frame, scale = 1) {
      g.save();
      g.translate(cx, cy);
      g.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir]);
      const s = TS * scale;
      draw(g, tanks[kind][frame], -s / 2, -s / 2, s);
      g.restore();
    },
    power: (g, type, x, y, s) => draw(g, powers[type], x - s / 2, y - s / 2, s)
  };
}

/** 河岸：與非水格相鄰處畫出泥土邊緣 */
export function drawBank(g, x, y, open) {
  for (const [side, a, b, w, h] of [['up', 0, 0, TILE, 3], ['down', 0, TILE - 3, TILE, 3], ['left', 0, 0, 3, TILE], ['right', TILE - 3, 0, 3, TILE]]) {
    if (!open[side]) continue;
    g.fillStyle = '#7a5a34';
    g.fillRect(x + a, y + b, w, h);
    g.fillStyle = 'rgba(220,244,255,.55)';
    if (side === 'up') g.fillRect(x, y + 3, TILE, 1);
    else if (side === 'down') g.fillRect(x, y + TILE - 4, TILE, 1);
    else g.fillRect(side === 'left' ? x + 3 : x + TILE - 4, y, 1, TILE);
  }
}

export function drawShell(g, b) {
  const a = Math.atan2(b.vy, b.vx);
  g.save();
  g.translate(b.x, b.y);
  g.rotate(a);
  g.fillStyle = b.isPlayer ? 'rgba(255,196,70,.4)' : 'rgba(200,220,255,.3)';
  g.beginPath();
  g.moveTo(-14, 0); g.lineTo(-2, -2.6); g.lineTo(-2, 2.6);
  g.fill();
  g.fillStyle = b.isPlayer ? (b.power >= 2 ? '#ff7b2e' : '#ffd65a') : '#e9eef5';
  g.beginPath();
  g.moveTo(5, 0);
  g.quadraticCurveTo(3, -2.6, -3, -2.6);
  g.lineTo(-3, 2.6);
  g.quadraticCurveTo(3, 2.6, 5, 0);
  g.fill();
  g.fillStyle = '#fff';
  g.fillRect(-2, -1.4, 4, 1);
  g.restore();
}

export function drawShieldRing(g, x, y, t, left) {
  if (left < 1 && Math.floor(t * 10) % 2) return;
  g.save();
  g.strokeStyle = '#7fe0ff';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i <= 8; i++) {
    const a = (i * TAU) / 8 + t * 2;
    const r = 17.5 + Math.sin(t * 9 + i * 2) * 0.8;
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.stroke();
  g.globalAlpha = 0.16;
  g.fillStyle = '#7fe0ff';
  dot(g, x, y, 17);
  g.restore();
}

/** 特效：boom 爆炸、flash 砲口火光、spawn 出場光芒、text 得分 */
export function drawFx(g, e) {
  const p = e.t;
  g.save();
  if (e.kind === 'boom') {
    const R = e.size;
    const k = 1 - (1 - p) ** 3;
    g.globalAlpha = Math.max(0, 1 - p);
    g.fillStyle = 'rgba(60,46,40,.7)';
    for (let i = 0; i < 6; i++) dot(g, e.x + Math.cos(i * 1.05 + 0.4) * R * 0.8 * k, e.y + Math.sin(i * 1.05 + 0.4) * R * 0.8 * k - p * 8, R * 0.45 * (0.6 + k));
    g.globalAlpha = Math.max(0, 1 - p * 1.25);
    for (const [c, s] of [['#e8410f', 1], ['#ff9a2a', 0.72], ['#fff0a0', 0.42]]) {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i < 18; i++) {
        const a = (i * TAU) / 18;
        const r = R * s * k * (i % 2 ? 0.72 : 1.06);
        g.lineTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
      }
      g.fill();
    }
  } else if (e.kind === 'flash') {
    g.globalAlpha = 1 - p;
    g.globalCompositeOperation = 'lighter';
    glow(g, e.x, e.y, 13, 'rgba(255,200,90,.95)');
    g.fillStyle = '#fff6cf';
    dot(g, e.x, e.y, 4 * (1 - p));
  } else if (e.kind === 'spawn') {
    const s = 8 + Math.abs(Math.sin(p * Math.PI * 3)) * 9;
    g.globalAlpha = Math.max(0, 1 - p * p);
    g.fillStyle = '#eaf6ff';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 ? s * 0.28 : s;
      g.lineTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
    }
    g.fill();
  } else {
    g.globalAlpha = Math.min(1, (1 - p) * 2.5);
    g.font = `900 12px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = '#1a0c06';
    const x = Math.max(24, Math.min(FIELD - 24, e.x));
    g.strokeText(e.text, x, e.y - p * 16);
    g.fillStyle = e.color || '#ffe27a';
    g.fillText(e.text, x, e.y - p * 16);
  }
  g.restore();
}

export function drawWaveBanner(g, wave, t) {
  g.save();
  g.globalAlpha = Math.max(0, Math.min(1, t * 6, (1.5 - t) * 4));
  g.fillStyle = 'rgba(16,10,6,.78)';
  g.fillRect(0, FIELD / 2 - 30, FIELD, 60);
  g.fillStyle = '#e8590c';
  g.fillRect(0, FIELD / 2 - 30, FIELD, 2);
  g.fillRect(0, FIELD / 2 + 28, FIELD, 2);
  g.font = `900 28px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd65a';
  g.fillText(`第 ${wave} 波　開戰！`, FIELD / 2, FIELD / 2 + 1);
  g.restore();
}

function flag(g, x, y, s) {
  g.fillStyle = '#d9dde4';
  g.fillRect(x, y - s, s * 0.16, s * 2);
  poly(g, [[x + s * 0.16, y - s], [x + s * 1.7, y - s * 0.35], [x + s * 0.16, y + s * 0.3]], '#ff8a2a');
}

/** info: {score, wave, enemies, lives, power, shield, fort} */
export function drawInfo(g, L, art, info) {
  const { x, y, w } = L.panel;
  const text = (s, tx, ty, size, color, align = 'left') => {
    g.font = `900 ${size}px ${FONT}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(s, tx, ty);
  };
  const status = [];
  if (info.power >= 2) status.push(['穿甲彈', '#ff9a4a']);
  if (info.shield > 0) status.push([`護盾 ${Math.ceil(info.shield)}`, '#7fe0ff']);
  if (info.fort > 0) status.push([`鋼牆 ${Math.ceil(info.fort)}`, '#d5dee9']);

  if (!L.wide) {
    flag(g, x + 12, y + 49, 8);
    text(String(info.wave), x + 30, y + 50, 15, '#fff');
    art.tank(g, 'player', x + 60, y + 50, 'up', 0, 0.62);
    text(`×${info.lives}`, x + 73, y + 50, 15, '#fff');
    art.tank(g, 'normal', x + 112, y + 50, 'up', 0, 0.62);
    text(`×${info.enemies}`, x + 125, y + 50, 15, '#fff');
    status.forEach(([s, c], i) => text(s, x + 126 + (i % 2) * 48, y + 14 + Math.floor(i / 2) * 15, 11, c));
    return;
  }
  const top = y + 172;
  text('分數', x + 12, top + 37, 12, '#b9a588');
  text(info.score.toLocaleString('en-US'), x + w - 12, top + 37, 19, '#ffd65a', 'right');
  flag(g, x + 13, top + 64, 8);
  text(`第 ${info.wave} 波`, x + 34, top + 64, 14, '#fff');
  art.tank(g, 'player', x + w - 48, top + 63, 'up', 0, 0.68);
  text(`×${info.lives}`, x + w - 12, top + 64, 15, '#fff', 'right');
  text('剩餘敵軍', x + 12, top + 89, 12, '#b9a588');
  text(String(info.enemies), x + w - 12, top + 89, 14, '#fff', 'right');
  const shown = Math.min(20, info.enemies);
  for (let i = 0; i < shown; i++) art.tank(g, 'normal', x + 19 + (i % 10) * 16.2, top + 109 + Math.floor(i / 10) * 20, 'up', 0, 0.5);
  status.forEach(([s, c], i) => {
    const bx = x + 8 + i * 57;
    g.fillStyle = 'rgba(0,0,0,.45)';
    rr(g, bx, top + 148, 54, 22, 5);
    g.fill();
    g.strokeStyle = c;
    g.lineWidth = 1.2;
    g.stroke();
    text(s, bx + 27, top + 160, 11, c, 'center');
  });
}
