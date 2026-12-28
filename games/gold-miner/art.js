/** 黃金礦工的圖：九份山城、礦坑的土層、礦工、鉤子和地底的寶物 */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
export const GROUND = 134;

const oval = (g, x, y, rx, ry, c, turn = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, 7);
  g.fill();
};
const round = (g, x, y, w, h, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const poly = (g, pts, c) => {
  g.fillStyle = c;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};

/** 背景：傍晚的海、基隆山、九份的房子和紅燈籠；下面是一層一層的土 */
export function drawMine(g, W, H) {
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(31);
  const sky = g.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#3b2a6b');
  sky.addColorStop(0.5, '#c4567a');
  sky.addColorStop(1, '#ffb868');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, GROUND);
  oval(g, 92, 104, 17, 17, '#ffe9a8');
  oval(g, 92, 104, 30, 30, 'rgba(255,233,168,.25)');
  // 海和遠山
  g.fillStyle = '#5a5f9e';
  g.fillRect(0, 108, W, 30);
  g.fillStyle = 'rgba(255,220,150,.5)';
  for (let i = 0; i < 7; i++) g.fillRect(92 - 20 + rnd() * 10 + i, 110 + i * 3.4, 40 - i * 4, 1.3);
  poly(g, [[-5, 112], [20, 96], [42, 108], [60, 114], [-5, 116]], '#4a4680');
  poly(g, [[118, 136], [156, 92], [186, 70], [214, 92], [250, 104], [W, 74], [W, 136]], '#4c3560');
  poly(g, [[172, 136], [216, 108], [262, 92], [306, 74], [W, 62], [W, 136]], '#38264c');
  // 山坡上的房子，窗戶亮著燈
  for (let i = 0; i < 25; i++) {
    const x = 224 + rnd() * 132;
    const y = 128 - (x - 210) * 0.36 * rnd() - 4;
    const w = 11 + rnd() * 8;
    round(g, x, y - 9, w, 12, 1, ['#6d4a5c', '#7d5a58', '#57405e'][i % 3]);
    poly(g, [[x - 2, y - 9], [x + w / 2, y - 14], [x + w + 2, y - 9]], '#2c1e38');
    round(g, x + 2.5, y - 6, 3, 4, 0.5, '#ffd873');
    if (w > 14) round(g, x + 8, y - 6, 3, 4, 0.5, '#ffb347');
  }
  // 一串紅燈籠
  g.strokeStyle = '#2c1e38';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(236, 58);
  g.quadraticCurveTo(300, 84, W, 60);
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const t = i / 5.4 + 0.04;
    const x = 236 + (W - 236) * t;
    const y = (1 - t) ** 2 * 58 + 2 * t * (1 - t) * 84 + t * t * 60 + 7;
    oval(g, x, y, 9, 8, 'rgba(255,110,60,.28)');
    oval(g, x, y, 5, 5.6, '#ff4433');
    oval(g, x, y, 2.2, 5.6, '#ff8a5a');
    round(g, x - 2.4, y - 6.6, 4.8, 1.8, 0.6, '#ffd873');
    round(g, x - 2.4, y + 4.8, 4.8, 1.8, 0.6, '#ffd873');
  }
  // 土層
  const soil = g.createLinearGradient(0, GROUND, 0, H);
  soil.addColorStop(0, '#8a5a34');
  soil.addColorStop(0.35, '#6b4128');
  soil.addColorStop(0.7, '#4c2d22');
  soil.addColorStop(1, '#33201f');
  g.fillStyle = soil;
  g.fillRect(0, GROUND, W, H - GROUND);
  for (let i = 0; i < 6; i++) {
    const y = GROUND + 46 + i * 78;
    g.fillStyle = i % 2 ? 'rgba(255,205,140,.075)' : 'rgba(20,6,6,.13)';
    g.beginPath();
    g.moveTo(-5, y);
    g.bezierCurveTo(90, y - 26 + rnd() * 40, 210, y + 30 - rnd() * 40, W + 5, y - 10 + rnd() * 24);
    g.lineTo(W + 5, y + 32);
    g.bezierCurveTo(230, y + 62, 100, y + 14, -5, y + 40);
    g.fill();
  }
  for (let i = 0; i < 150; i++) {
    const y = GROUND + 14 + rnd() * (H - GROUND - 14);
    oval(g, rnd() * W, y, 1.4 + rnd() * 4.5, 1 + rnd() * 2.8, rnd() > 0.5 ? 'rgba(255,220,170,.12)' : 'rgba(15,5,5,.2)', rnd() * 3);
  }
  // 細細的金脈
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    let x = rnd() * W;
    let y = GROUND + 60 + rnd() * 400;
    g.strokeStyle = 'rgba(255,205,80,.2)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) g.lineTo((x += 8 + rnd() * 9), (y += (rnd() - 0.45) * 17));
    g.stroke();
  }
  // 舊坑道的木架
  for (const [x, y] of [[-14, 330], [318, 452]]) {
    round(g, x, y, 62, 46, [18, 18, 3, 3], '#1f1212');
    round(g, x + 3, y + 5, 6, 41, 1, '#8a5a30');
    round(g, x + 50, y + 5, 6, 41, 1, '#8a5a30');
    round(g, x, y, 60, 7, 2, '#a26c3a');
    oval(g, x + 30, y + 18, 13, 13, 'rgba(255,180,70,.22)');
    round(g, x + 27, y + 12, 6, 9, 2, '#ffd36b');
  }
  // 地面和草
  round(g, -4, GROUND - 5, W + 8, 11, 4, '#5f7a3a');
  g.fillStyle = '#7f9c49';
  for (let x = 0; x < W; x += 5) {
    g.beginPath();
    g.moveTo(x, GROUND - 3);
    g.lineTo(x + 2, GROUND - 8 - rnd() * 4);
    g.lineTo(x + 4, GROUND - 3);
    g.fill();
  }
  // 架子：礦工站的木台
  for (const x of [118, 232]) round(g, x, 116, 9, 24, 2, '#7a4a24');
  round(g, 108, 110, 144, 9, 3, '#b87b42');
  round(g, 108, 110, 144, 3, 2, '#dba469');
  poly(g, [[122, 119], [132, 119], [120, 136]], '#6a3f1e');
  poly(g, [[238, 119], [228, 119], [240, 136]], '#6a3f1e');
}

/** 寶物的樣子；r 是半徑 */
export const LOOKS = {
  g1: (g, r) => nugget(g, r, 3),
  g2: (g, r) => nugget(g, r, 8),
  g3: (g, r) => nugget(g, r, 15),
  s1: (g, r) => stone(g, r, 5),
  s2: (g, r) => stone(g, r, 12),
  gem: (g, r) => {
    oval(g, 0, 0, r * 1.7, r * 1.7, 'rgba(150,240,255,.18)');
    poly(g, [[-r, -r * 0.35], [-r * 0.55, -r * 0.95], [r * 0.55, -r * 0.95], [r, -r * 0.35], [0, r]], '#6fd8f5');
    poly(g, [[-r, -r * 0.35], [-r * 0.4, -r * 0.35], [0, r]], '#3fb0dd');
    poly(g, [[r, -r * 0.35], [r * 0.4, -r * 0.35], [0, r]], '#2c93c7');
    poly(g, [[-r * 0.55, -r * 0.95], [0, -r * 0.95], [-r * 0.4, -r * 0.35]], '#e6fcff');
    poly(g, [[r * 0.55, -r * 0.95], [0, -r * 0.95], [r * 0.4, -r * 0.35]], '#a9ecff');
    g.strokeStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(-r, -r * 0.35);
    g.lineTo(r, -r * 0.35);
    g.stroke();
  },
  bag: (g, r) => {
    oval(g, 0, r * 0.24, r * 0.98, r * 0.8, '#7d1d2c');
    oval(g, 0, r * 0.18, r * 0.9, r * 0.74, '#d13a4e');
    poly(g, [[-r * 0.5, -r * 0.95], [r * 0.5, -r * 0.95], [r * 0.28, -r * 0.4], [-r * 0.28, -r * 0.4]], '#d13a4e');
    round(g, -r * 0.42, -r * 0.58, r * 0.84, r * 0.2, 2, '#ffd35a');
    g.fillStyle = '#ffe69a';
    g.font = `900 ${r * 0.98}px Arial,${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 0, r * 0.3);
  },
  taro: (g, r) => {
    // 一碗芋圓
    for (const [x, y, c] of [[-0.5, -0.32, '#a98bd8'], [-0.05, -0.46, '#f7b34f'], [0.42, -0.34, '#a98bd8'], [0.15, -0.2, '#8fce7c'], [-0.25, -0.16, '#f7b34f'], [0.62, -0.14, '#e8e0f7'], [-0.68, -0.1, '#8fce7c']]) oval(g, x * r, y * r, r * 0.27, r * 0.24, c);
    g.fillStyle = '#f4f7fb';
    g.beginPath();
    g.moveTo(-r, -r * 0.08);
    g.lineTo(r, -r * 0.08);
    g.quadraticCurveTo(r * 0.8, r * 0.86, 0, r * 0.86);
    g.quadraticCurveTo(-r * 0.8, r * 0.86, -r, -r * 0.08);
    g.fill();
    g.strokeStyle = '#3a78c9';
    g.lineWidth = r * 0.13;
    g.beginPath();
    g.moveTo(-r * 0.88, r * 0.2);
    g.quadraticCurveTo(0, r * 0.4, r * 0.88, r * 0.2);
    g.stroke();
  },
  tnt: (g, r) => {
    round(g, -r * 0.8, -r * 0.86, r * 1.6, r * 1.76, r * 0.3, '#8e1b14');
    round(g, -r * 0.72, -r * 0.78, r * 1.44, r * 1.6, r * 0.26, '#d9382b');
    round(g, -r * 0.8, -r * 0.62, r * 1.6, r * 0.17, 1, '#4c2a22');
    round(g, -r * 0.8, r * 0.5, r * 1.6, r * 0.17, 1, '#4c2a22');
    round(g, -r * 0.8, -r * 0.3, r * 1.6, r * 0.66, 1, '#fff0c9');
    g.fillStyle = '#8e1b14';
    g.font = `900 ${r * 0.62}px Arial,${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('TNT', 0, r * 0.06);
  }
};

function lump(g, r, seed) {
  // 一圈凹凸不平的外形
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(seed * 991 + 7);
  const n = 11;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i * Math.PI * 2) / n;
    const k = r * (0.84 + rnd() * 0.18);
    return [Math.cos(a) * k, Math.sin(a) * k * 0.92];
  });
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % n];
    if (!i) g.moveTo((x + pts[n - 1][0]) / 2, (y + pts[n - 1][1]) / 2);
    g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  });
  g.closePath();
  return rnd;
}

function nugget(g, r, seed) {
  const c = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  c.addColorStop(0, '#fff3a6');
  c.addColorStop(0.45, '#ffc928');
  c.addColorStop(1, '#c67a06');
  g.save();
  const rnd = lump(g, r, seed);
  g.fillStyle = c;
  g.fill();
  g.strokeStyle = '#8f5200';
  g.lineWidth = Math.max(1.4, r * 0.09);
  g.stroke();
  g.clip();
  for (let i = 0; i < 6; i++) oval(g, (rnd() - 0.4) * r * 1.4, (rnd() - 0.2) * r * 1.4, r * 0.26, r * 0.18, 'rgba(160,90,0,.3)', rnd() * 3);
  oval(g, -r * 0.36, -r * 0.44, r * 0.3, r * 0.17, 'rgba(255,255,255,.85)', -0.6);
  g.restore();
}

function stone(g, r, seed) {
  const c = g.createLinearGradient(-r, -r, r, r);
  c.addColorStop(0, '#b9b3ae');
  c.addColorStop(1, '#5f5a5c');
  g.save();
  const rnd = lump(g, r, seed);
  g.fillStyle = c;
  g.fill();
  g.strokeStyle = '#3b3638';
  g.lineWidth = Math.max(1.4, r * 0.08);
  g.stroke();
  g.clip();
  poly(g, [[-r, -r], [r * 0.2, -r], [-r * 0.1, -r * 0.2], [-r * 0.7, 0]], 'rgba(255,255,255,.17)');
  g.strokeStyle = 'rgba(40,34,36,.55)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(-r * 0.1, -r * 0.2);
  g.lineTo(r * (0.2 + rnd() * 0.2), r * 0.2);
  g.lineTo(r * 0.1, r * 0.8);
  g.moveTo(r * 0.3, r * 0.2);
  g.lineTo(r, 0);
  g.stroke();
  g.restore();
}

/** 地鼠：step 是走路的動作，gem 表示嘴裡咬著鑽石 */
export function drawMole(g, r, step, gem) {
  const s = Math.sin(step * Math.PI);
  oval(g, -r * 0.5 + s * 2, r * 0.62, r * 0.26, r * 0.15, '#ff9fa6');
  oval(g, r * 0.35 - s * 2, r * 0.62, r * 0.26, r * 0.15, '#ff9fa6');
  g.strokeStyle = '#ff9fa6';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-r * 0.9, r * 0.2);
  g.quadraticCurveTo(-r * 1.4, r * 0.1 + s * 2, -r * 1.35, -r * 0.4);
  g.stroke();
  oval(g, -r * 0.08, 0, r, r * 0.66, '#5c4a52');
  oval(g, -r * 0.1, -r * 0.16, r * 0.84, r * 0.4, '#7b656e');
  oval(g, r * 0.72, r * 0.04, r * 0.44, r * 0.4, '#6d5861');
  oval(g, r * 0.46, -r * 0.42, r * 0.2, r * 0.22, '#c98f98');
  oval(g, r * 1.14, 0, r * 0.13, r * 0.12, '#ff8490');
  oval(g, r * 0.8, -r * 0.1, r * 0.09, r * 0.1, '#17110f');
  if (gem) {
    g.save();
    g.translate(r * 1.22, r * 0.36);
    LOOKS.gem(g, r * 0.52);
    g.restore();
  }
}

/** 鉤子：open 0 合起來～1 張開；原點在繩子末端，往下 */
export function drawHook(g, open) {
  g.strokeStyle = '#2e2a30';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [w, c] of [[6.4, '#2e2a30'], [3.4, '#c9ced6']]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(0, -3);
    g.lineTo(0, 3);
    for (const k of [-1, 1]) {
      const o = 5 + open * 5.5;
      g.moveTo(0, 3);
      g.quadraticCurveTo(k * (o + 4), 4, k * (o + 3), 12);
      g.lineTo(k * (o - 3.5), 17);
    }
    g.stroke();
  }
  oval(g, 0, 1, 3.6, 3.6, '#ffc928');
}

/** 礦工，腳底在 (0, 0)。crank 是手搖的角度，mood：calm / pull / happy */
export function drawMiner(g, crank, mood, t) {
  const lean = mood === 'pull' ? Math.sin(crank) * 1.6 : 0;
  g.save();
  g.translate(lean, 0);
  round(g, -9, -13, 7, 13, 2, '#3a5a94');
  round(g, 2, -13, 7, 13, 2, '#3a5a94');
  round(g, -11, -4, 10, 5, 2.4, '#3b2a22');
  round(g, 1, -4, 10, 5, 2.4, '#3b2a22');
  round(g, -11.5, -31, 23, 21, 6, '#f4ead7');
  round(g, -9, -27, 18, 17, 3, '#4a72b8');
  round(g, -7.6, -31, 3, 7, 1, '#4a72b8');
  round(g, 4.6, -31, 3, 7, 1, '#4a72b8');
  oval(g, 0, -40, 11.5, 11, '#f0bd90');
  oval(g, -6, -36, 2.8, 1.9, 'rgba(255,110,80,.4)');
  oval(g, 6, -36, 2.8, 1.9, 'rgba(255,110,80,.4)');
  g.strokeStyle = '#33211a';
  g.lineWidth = 1.7;
  g.lineCap = 'round';
  for (const k of [-1, 1]) {
    g.beginPath();
    if (mood === 'happy') g.arc(k * 4.4, -40, 2.2, Math.PI, 0);
    else if (mood === 'pull') {
      g.moveTo(k * 6.4, -42.4);
      g.lineTo(k * 3, -40.6);
      g.lineTo(k * 6.4, -39);
    } else g.ellipse(k * 4.4, -40.4, 0.7, Math.sin(t * 0.9) > 0.98 ? 0.1 : 1.2, 0, 0, 7);
    g.stroke();
  }
  // 八字鬍
  g.fillStyle = '#5c3a26';
  g.beginPath();
  g.moveTo(0, -36);
  g.quadraticCurveTo(5, -38, 8, -33.6);
  g.quadraticCurveTo(3, -32.6, 0, -34.4);
  g.quadraticCurveTo(-3, -32.6, -8, -33.6);
  g.quadraticCurveTo(-5, -38, 0, -36);
  g.fill();
  // 安全帽和頭燈
  g.fillStyle = '#ffc928';
  g.beginPath();
  g.arc(0, -44, 12, Math.PI, 0);
  g.fill();
  round(g, -14, -46, 28, 4, 2, '#e39c0e');
  oval(g, 0, -50, 9, 9, 'rgba(255,250,200,.35)');
  oval(g, 0, -50, 3.8, 3.8, '#fff9d0');
  g.restore();
  // 絞盤和手
  const hx = 21 + Math.cos(crank) * 6;
  const hy = -15 + Math.sin(crank) * 6;
  g.strokeStyle = '#f4ead7';
  g.lineWidth = 5.4;
  g.beginPath();
  g.moveTo(9 + lean, -26);
  g.quadraticCurveTo(17, -24, hx, hy);
  g.stroke();
  round(g, 17, -15, 9, 15, 2, '#6a3f1e');
  oval(g, 21.5, -15, 7.5, 7.5, '#4a4e58');
  oval(g, 21.5, -15, 4.6, 4.6, '#8b92a0');
  g.strokeStyle = '#2e2a30';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(21.5, -15);
  g.lineTo(hx, hy);
  g.stroke();
  oval(g, hx, hy, 3.2, 3.2, '#f0bd90');
}

/** 旁邊看熱鬧的黑貓 */
export function drawCat(g, t, happy) {
  g.strokeStyle = '#1e1a24';
  g.lineWidth = 3.4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-7, -3);
  g.quadraticCurveTo(-17, -5, -15 + Math.sin(t * 2.2) * 3, -15);
  g.stroke();
  oval(g, 0, -7, 8, 8, '#1e1a24');
  oval(g, 3, -17, 7, 6.4, '#1e1a24');
  poly(g, [[-3.5, -19], [-2.6, -26], [2, -22]], '#1e1a24');
  poly(g, [[9.5, -19], [9, -26], [4.5, -22]], '#1e1a24');
  if (happy) {
    g.strokeStyle = '#ffd84d';
    g.lineWidth = 1.3;
    for (const x of [0.6, 6]) {
      g.beginPath();
      g.arc(x, -16.6, 1.6, Math.PI, 0);
      g.stroke();
    }
  } else {
    oval(g, 0.6, -17.5, 1.7, 1.9, '#ffd84d');
    oval(g, 6, -17.5, 1.7, 1.9, '#ffd84d');
    oval(g, 0.9, -17.3, 0.6, 1.5, '#1e1a24');
    oval(g, 6.3, -17.3, 0.6, 1.5, '#1e1a24');
  }
}

/** 商店裡的東西 */
export function drawGoods(g, id, r) {
  if (id === 'bomb') {
    for (const [x, a] of [[-5, -0.18], [5, 0.18], [0, 0]]) {
      g.save();
      g.rotate(a);
      round(g, x * 0.7 - r * 0.17, -r * 0.6, r * 0.34, r * 1.36, 3, '#d9382b');
      round(g, x * 0.7 - r * 0.17, -r * 0.6, r * 0.12, r * 1.36, 2, 'rgba(255,255,255,.3)');
      g.restore();
    }
    round(g, -r * 0.6, -r * 0.05, r * 1.2, r * 0.26, 2, '#4c2a22');
    g.strokeStyle = '#ffd36b';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -r * 0.6);
    g.quadraticCurveTo(r * 0.3, -r * 1.05, r * 0.6, -r * 0.8);
    g.stroke();
    oval(g, r * 0.62, -r * 0.8, 3, 3, '#fff3a6');
  } else if (id === 'power') {
    round(g, -r * 0.42, -r * 0.5, r * 0.84, r * 1.3, 4, '#7a4312');
    round(g, -r * 0.2, -r * 0.9, r * 0.4, r * 0.46, 2, '#7a4312');
    round(g, -r * 0.24, -r * 1, r * 0.48, r * 0.2, 2, '#ffc928');
    round(g, -r * 0.42, -r * 0.16, r * 0.84, r * 0.6, 0, '#fff0c9');
    g.fillStyle = '#c4161c';
    g.font = `900 ${r * 0.46}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('力', 0, r * 0.15);
  } else if (id === 'time') {
    LOOKS.taro(g, r * 0.95);
  } else if (id === 'stone') {
    round(g, -r * 0.7, -r * 0.8, r * 1.4, r * 1.6, 3, '#2f7d5b');
    round(g, -r * 0.7, -r * 0.8, r * 0.24, r * 1.6, 2, '#1f5a40');
    g.save();
    g.translate(r * 0.12, 0);
    stone(g, r * 0.45, 5);
    g.restore();
  } else if (id === 'aim') {
    g.save();
    g.rotate(-0.7);
    round(g, -r * 0.85, -r * 0.2, r * 1.1, r * 0.4, 4, '#39404d');
    round(g, r * 0.2, -r * 0.13, r * 0.2, r * 0.26, 2, '#9aa3b3');
    g.fillStyle = '#ff3b30';
    g.fillRect(r * 0.42, -1.4, r * 0.85, 2.8);
    g.restore();
  } else {
    LOOKS.gem(g, r * 0.66);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.beginPath();
    for (const [x, y] of [[-0.8, -0.7], [0.85, 0.3], [0.7, -0.85]]) {
      g.moveTo(x * r - 4, y * r);
      g.lineTo(x * r + 4, y * r);
      g.moveTo(x * r, y * r - 4);
      g.lineTo(x * r, y * r + 4);
    }
    g.stroke();
  }
}

/** 雜貨店的背景 */
export function drawShop(g, W, H) {
  const wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#4a2c22');
  wall.addColorStop(1, '#2b1814');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 30) {
    g.fillStyle = x % 60 ? 'rgba(255,200,140,.05)' : 'rgba(0,0,0,.13)';
    g.fillRect(x, 0, 28, H);
  }
  for (const x of [44, 316]) {
    oval(g, x, 78, 36, 36, 'rgba(255,120,60,.18)');
    g.strokeStyle = '#1c0f0c';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 58);
    g.stroke();
    oval(g, x, 78, 19, 18, '#ff4433');
    oval(g, x, 78, 9, 18, '#ff7a52');
    round(g, x - 9, 57, 18, 5, 2, '#ffd873');
    round(g, x - 9, 94, 18, 5, 2, '#ffd873');
  }
  round(g, 84, 56, 192, 46, 8, '#7a4a24');
  round(g, 88, 60, 184, 38, 6, '#b87b42');
}

export function write(g, str, x, y, size, color, align = 'center', weight = 900) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = color;
  g.fillText(str, x, y);
}
