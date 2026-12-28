/**
 * 彈珠檯 — 星際立體檯面素材（全部向量自繪）
 * 物理仍是 360×780 的平面世界；這裡只負責把它投影成斜視的 3D 檯面。
 */
const TAU = Math.PI * 2;
export const WORLD_W = 360;
export const WORLD_H = 780;
const CX = 180;
const FONT = '"Arial Rounded MT Bold", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';
const MONO = '"Consolas", "Courier New", "PingFang TC", "Microsoft JhengHei", monospace';

/** 固定亂數，讓背景每次都長一樣，也不影響遊戲的亂數 */
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

// ---------- 版面與投影 ----------

export function createLayout(wide) {
  const L = wide
    ? { wide, W: 640, H: 600, tableCx: 203, top: 30, bottom: 588, panel: { x: 416, y: 14, w: 212, h: 572 } }
    : { wide, W: 400, H: 640, tableCx: 200, top: 82, bottom: 630, panel: { x: 6, y: 5, w: 388, h: 56 } };
  // 鏡頭距離決定上窄下寬的程度
  const D0 = 1900;
  const depth = (y) => D0 + (WORLD_H - y);
  const F = 1.075 * D0;
  const A = (L.bottom - L.top) / (1 / depth(776) - 1 / depth(8));
  const B = L.bottom - A / depth(776);
  L.scale = (y) => F / depth(y);
  L.squash = (y) => A / (depth(y) * depth(y));
  L.px = (x, y) => L.tableCx + (x - CX) * L.scale(y);
  L.py = (y, z = 0) => B + A / depth(y) - z * L.scale(y) * 0.72;
  L.worldY = (sy) => WORLD_H + D0 - A / (sy - B);
  return L;
}

function path(g, L, pts, z = 0, close = true) {
  g.beginPath();
  for (const [x, y] of pts) g.lineTo(L.px(x, y), L.py(y, z));
  if (close) g.closePath();
}

/** 檯面上的圓（投影後為橢圓） */
function ring(g, L, x, y, r, z = 0) {
  g.beginPath();
  g.ellipse(L.px(x, y), L.py(y, z), Math.max(0, r * L.scale(y)), Math.max(0, r * L.squash(y)), 0, 0, TAU);
}

function dot(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, TAU);
  g.fill();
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

function glow(g, x, y, r, color) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---------- 檯面平面圖（世界座標） ----------

function planet(g, x, y, r, colors, ringColor) {
  const halo = g.createRadialGradient(x, y, r * 0.9, x, y, r * 1.5);
  halo.addColorStop(0, 'rgba(120,170,255,.35)');
  halo.addColorStop(1, 'rgba(120,170,255,0)');
  g.fillStyle = halo;
  dot(g, x, y, r * 1.5);
  const half = (from, to) => {
    if (!ringColor) return;
    g.strokeStyle = ringColor;
    for (const [k, w] of [[1.72, 0.1], [1.5, 0.16]]) {
      g.lineWidth = r * w;
      g.beginPath();
      g.ellipse(x, y, r * k, r * k * 0.27, -0.32, from, to);
      g.stroke();
    }
  };
  half(Math.PI, TAU);
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.clip();
  const body = g.createLinearGradient(x - r, y - r, x + r, y + r);
  colors.forEach((c, i) => body.addColorStop(i / (colors.length - 1), c));
  g.fillStyle = body;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.translate(x, y);
  g.rotate(-0.32);
  for (let i = -3; i <= 3; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.11)' : 'rgba(20,10,60,.16)';
    g.fillRect(-r, (i * r) / 3.4, r * 2, r * 0.17);
  }
  g.restore();
  const shade = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.2, x, y, r * 1.05);
  shade.addColorStop(0, 'rgba(255,255,255,.22)');
  shade.addColorStop(0.45, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,20,.72)');
  g.fillStyle = shade;
  dot(g, x, y, r);
  half(0, Math.PI);
}

function comet(g, x, y, len, a, color) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const tail = g.createLinearGradient(0, 0, len, 0);
  tail.addColorStop(0, color);
  tail.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = tail;
  g.beginPath();
  g.moveTo(0, -7);
  g.lineTo(len, -2);
  g.lineTo(len * 0.7, 0);
  g.lineTo(len, 3);
  g.lineTo(0, 7);
  g.arc(0, 0, 7, Math.PI / 2, Math.PI * 1.5);
  g.fill();
  g.fillStyle = '#fff6d8';
  dot(g, 0, 0, 4);
  g.restore();
}

function chevron(g, x, y, s, a, color) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = '#141432';
  g.beginPath();
  g.moveTo(0, -s * 1.25); g.lineTo(s * 1.2, s); g.lineTo(-s * 1.2, s);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, -s * 0.8); g.lineTo(s * 0.8, s * 0.7); g.lineTo(-s * 0.8, s * 0.7);
  g.fill();
  g.restore();
}

function paintPlayfield(g) {
  const rnd = seeded(7331);
  const sky = g.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#171040');
  sky.addColorStop(0.45, '#12245e');
  sky.addColorStop(0.8, '#1b1a58');
  sky.addColorStop(1, '#2c1250');
  g.fillStyle = sky;
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  for (const [x, y, r, c] of [[70, 120, 150, 'rgba(214,58,160,.32)'], [270, 230, 150, 'rgba(34,170,210,.28)'], [60, 420, 150, 'rgba(58,120,255,.28)'], [280, 560, 150, 'rgba(150,60,230,.34)'], [40, 620, 120, 'rgba(20,180,190,.22)']]) glow(g, x, y, r, c);
  for (let i = 0; i < 230; i++) {
    g.fillStyle = `rgba(${200 + rnd() * 55 | 0},${215 + rnd() * 40 | 0},255,${0.2 + rnd() * 0.7})`;
    dot(g, rnd() * WORLD_W, rnd() * WORLD_H, 0.4 + rnd() * 0.9);
  }

  planet(g, 165, 186, 62, ['#ffc37a', '#e0637e', '#6a35a8'], 'rgba(255,214,150,.6)');
  planet(g, 268, 392, 17, ['#8ff0d8', '#2d8fb0', '#174a80'], null);
  comet(g, 66, 398, 60, -0.65, 'rgba(90,220,255,.85)');

  // 星座連線
  g.strokeStyle = 'rgba(140,190,255,.32)';
  g.lineWidth = 1;
  for (const pts of [[[112, 366], [140, 384], [172, 372], [206, 392], [236, 372]], [[96, 560], [128, 590], [165, 580], [202, 590], [234, 560]]]) {
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x, y));
    g.stroke();
    g.fillStyle = '#d8e8ff';
    pts.forEach(([x, y]) => dot(g, x, y, 2));
  }

  // 中央反應爐圖騰
  const core = g.createRadialGradient(165, 485, 4, 165, 485, 84);
  core.addColorStop(0, '#7fe9ff');
  core.addColorStop(0.45, '#1c6fb8');
  core.addColorStop(0.78, '#122a66');
  core.addColorStop(1, 'rgba(18,30,90,0)');
  g.fillStyle = core;
  dot(g, 165, 485, 84);
  g.strokeStyle = 'rgba(120,220,255,.75)';
  g.lineWidth = 2;
  for (const r of [80, 58]) {
    g.beginPath();
    g.arc(165, 485, r, 0, TAU);
    g.stroke();
  }

  // 底部：行星地平線與日出光芒
  g.save();
  g.beginPath();
  g.moveTo(12, 646); g.lineTo(92, 704); g.lineTo(238, 704); g.lineTo(318, 646); g.lineTo(318, 780); g.lineTo(12, 780);
  g.clip();
  for (let i = 0; i < 18; i++) {
    const a = Math.PI + (i + 0.5) * (Math.PI / 18);
    g.fillStyle = i % 2 ? 'rgba(255,160,60,.62)' : 'rgba(255,80,140,.5)';
    g.beginPath();
    g.moveTo(165, 800);
    g.lineTo(165 + Math.cos(a - 0.087) * 230, 800 + Math.sin(a - 0.087) * 230);
    g.lineTo(165 + Math.cos(a + 0.087) * 230, 800 + Math.sin(a + 0.087) * 230);
    g.fill();
  }
  glow(g, 165, 780, 130, 'rgba(255,225,140,.95)');
  g.fillStyle = '#160a30';
  g.beginPath();
  g.ellipse(165, 812, 210, 60, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#ffd98a';
  g.lineWidth = 2;
  g.stroke();
  g.restore();

  // 導引箭頭
  for (const [x, y, a, c] of [[36, 312, 2.2, '#d7d13c'], [294, 312, -2.2, '#d7d13c'], [30, 560, Math.PI, '#ffb03a'], [30, 590, Math.PI, '#ffb03a'], [300, 560, Math.PI, '#ffb03a'], [300, 590, Math.PI, '#ffb03a'], [78, 440, -0.75, '#ff6fb8'], [94, 424, -0.75, '#ff6fb8'], [265, 250, 0.9, '#58d8ff'], [265, 276, 0.9, '#58d8ff']]) chevron(g, x, y, 6, a, c);

  // 發射道
  const lane = g.createLinearGradient(318, 0, 348, 0);
  lane.addColorStop(0, '#3a2430');
  lane.addColorStop(0.5, '#a8674a');
  lane.addColorStop(1, '#3a2030');
  g.fillStyle = lane;
  g.fillRect(318, 100, 30, 680);
  g.fillStyle = 'rgba(0,0,0,.24)';
  for (let y = 140; y < 700; y += 26) g.fillRect(318, y, 30, 12);
  for (let y = 190; y < 690; y += 78) chevron(g, 333, y, 6, 0, '#ffd84a');

  // 貼牆暗影，讓牆面有落差感
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(12, 770); g.lineTo(12, 92); g.lineTo(68, 26); g.lineTo(274, 26); g.lineTo(348, 92);
  g.stroke();
}

// ---------- 立體牆面 ----------

/** 一段有高度的橡膠護欄 */
export function drawWall(g, L, w, z = 13) {
  const { x1, y1, x2, y2 } = w;
  const base = [[x1, y1], [x2, y2]];
  g.beginPath();
  g.moveTo(L.px(x1, y1), L.py(y1));
  g.lineTo(L.px(x2, y2), L.py(y2));
  g.lineTo(L.px(x2, y2), L.py(y2, z));
  g.lineTo(L.px(x1, y1), L.py(y1, z));
  g.closePath();
  g.fillStyle = w.sling ? 'rgba(150,24,50,.85)' : 'rgba(80,22,70,.82)';
  g.fill();
  const s = L.scale((y1 + y2) / 2);
  g.lineCap = 'round';
  for (const [c, lw, dz] of [['#4a0d22', 6.5, 0], ['#e8324f', 4.2, 0], ['#ffb3bd', 1.2, 0.8]]) {
    g.strokeStyle = c;
    g.lineWidth = lw * s;
    path(g, L, base, z + dz, false);
    g.stroke();
  }
}

function post(g, L, x, y, z = 15) {
  const s = L.scale(y);
  const sx = L.px(x, y);
  const y0 = L.py(y);
  const y1 = L.py(y, z);
  const m = g.createLinearGradient(sx - 4 * s, 0, sx + 4 * s, 0);
  m.addColorStop(0, '#5a6078');
  m.addColorStop(0.35, '#f4f7ff');
  m.addColorStop(1, '#3a3f55');
  g.fillStyle = m;
  g.fillRect(sx - 3.4 * s, y1, 6.8 * s, y0 - y1);
  g.fillStyle = '#eef2ff';
  g.beginPath();
  g.ellipse(sx, y1, 4.4 * s, 3.2 * s, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#8a90a8';
  dot(g, sx, y1, 1.5 * s);
}

function slab(g, L, pts, z, top, side) {
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    g.beginPath();
    g.moveTo(L.px(x1, y1), L.py(y1));
    g.lineTo(L.px(x2, y2), L.py(y2));
    g.lineTo(L.px(x2, y2), L.py(y2, z));
    g.lineTo(L.px(x1, y1), L.py(y1, z));
    g.closePath();
    g.fillStyle = side;
    g.fill();
  }
  path(g, L, pts, z);
  g.fillStyle = top;
  g.fill();
}

/** 靜態畫面：星空背景、機檯外框、投影後的檯面與所有固定牆面 */
export function paintStatic(g, L, K, walls) {
  const rnd = seeded(99);
  g.fillStyle = '#04030c';
  g.fillRect(0, 0, L.W, L.H);
  glow(g, L.W * 0.1, L.H * 0.25, 170, 'rgba(90,40,160,.45)');
  glow(g, L.W * 0.95, L.H * 0.4, 190, 'rgba(20,80,160,.4)');
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(220,228,255,${0.25 + rnd() * 0.6})`;
    dot(g, rnd() * L.W, rnd() * L.H, 0.4 + rnd() * 0.8);
  }

  // 機檯外框
  const frame = g.createLinearGradient(0, 0, 0, L.H);
  frame.addColorStop(0, '#70768a');
  frame.addColorStop(1, '#3c4054');
  path(g, L, [[-3, 4], [363, 4], [363, 779], [-3, 779]], 22);
  g.fillStyle = frame;
  g.fill();
  path(g, L, [[7, 14], [353, 14], [353, 779], [7, 779]], 20);
  g.fillStyle = '#0a0a18';
  g.fill();

  // 平面圖逐列縮放成梯形
  const T = 2;
  const tex = document.createElement('canvas');
  tex.width = WORLD_W * T;
  tex.height = WORLD_H * T;
  const t = tex.getContext('2d');
  t.setTransform(T, 0, 0, T, 0, 0);
  paintPlayfield(t);
  g.save();
  path(g, L, [[12, 779], [12, 92], [68, 26], [274, 26], [348, 92], [348, 779]]);
  g.clip();
  const y0 = L.py(20);
  const y1 = L.py(779);
  const stepPx = 1 / K;
  for (let sy = y0; sy < y1; sy += stepPx) {
    const wy = L.worldY(sy);
    const wh = L.worldY(sy + stepPx) - wy;
    const sw = WORLD_W * L.scale(wy);
    g.drawImage(tex, 0, wy * T, tex.width, Math.max(1, wh * T), L.px(0, wy), sy, sw, stepPx * 1.6);
  }
  g.restore();

  // 上方兩角的飾板與燈
  for (const pts of [[[9, 14], [64, 14], [12, 88]], [[351, 14], [278, 14], [348, 88]]]) slab(g, L, pts, 18, '#1d1638', '#100b22');
  for (const [x, y] of [[26, 34], [330, 34]]) {
    glow(g, L.px(x, y), L.py(y, 18), 26, 'rgba(255,150,90,.8)');
    g.fillStyle = '#fff0d0';
    dot(g, L.px(x, y), L.py(y, 18), 2.6);
  }
  // 左右內壁
  for (const [x, xo] of [[12, 7], [348, 353]]) {
    g.beginPath();
    g.moveTo(L.px(x, 92), L.py(92));
    g.lineTo(L.px(x, 779), L.py(779));
    g.lineTo(L.px(xo, 779), L.py(779, 20));
    g.lineTo(L.px(xo, 92), L.py(92, 20));
    g.closePath();
    g.fillStyle = '#2a2444';
    g.fill();
  }

  // 下層擋板外側的飾板（球到不了的三角區）
  const plate = g.createLinearGradient(0, L.py(650), 0, L.py(779));
  plate.addColorStop(0, '#3b1d63');
  plate.addColorStop(1, '#170a30');
  for (const m of [1, -1]) {
    const X = (x) => (m === 1 ? x : 330 - x);
    slab(g, L, [[X(13), 652], [X(84), 705], [X(84), 779], [X(13), 779]], 9, plate, '#0f0722');
    g.fillStyle = '#ffce4a';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 ? 5 : 12;
      const wx = X(42) + Math.cos(a) * r;
      const wy = 728 + Math.sin(a) * r;
      g.lineTo(L.px(wx, wy), L.py(wy, 9));
    }
    g.fill();
  }

  walls.forEach((w) => !w.sling && drawWall(g, L, w));

  // 三角彈射器
  for (const m of [1, -1]) {
    const X = (x) => (m === 1 ? x : 330 - x);
    const tri = [[X(44), 565], [X(84), 635], [X(45), 612]];
    const s = L.scale(600);
    slab(g, L, tri, 12, '#243fa8', '#101b52');
    g.strokeStyle = '#8fe4ff';
    g.lineWidth = 1.8 * s;
    g.beginPath();
    for (const [x, y] of [[48, 576], [52, 592], [49, 600], [58, 608], [56, 612], [72, 625]]) g.lineTo(L.px(X(x), y), L.py(y, 12));
    g.stroke();
    tri.forEach(([x, y]) => post(g, L, x, y, 16));
  }
  walls.forEach((w) => w.sling && drawWall(g, L, w));

  for (const [x, y] of [[12, 92], [68, 26], [274, 26], [348, 92], [318, 128], [12, 278], [318, 278], [12, 646], [318, 646]]) post(g, L, x, y, 17);

  // 前緣護板
  const lip = g.createLinearGradient(0, L.py(779, 14), 0, L.H);
  lip.addColorStop(0, '#858ba0');
  lip.addColorStop(1, '#2c3042');
  g.fillStyle = lip;
  g.fillRect(L.px(-3, 779), L.py(779, 5), 366 * L.scale(779), L.H - L.py(779, 5));
}

// ---------- 動態機關 ----------

export function drawLight(g, L, x, y, r, color, on) {
  ring(g, L, x, y, r + 2);
  g.fillStyle = '#0b0a20';
  g.fill();
  ring(g, L, x, y, r);
  g.fillStyle = color;
  g.globalAlpha = on ? 1 : 0.45;
  g.fill();
  g.globalAlpha = 1;
  if (!on) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  glow(g, L.px(x, y), L.py(y), r * 3 * L.scale(y), color);
  g.restore();
  ring(g, L, x - r * 0.2, y - r * 0.2, r * 0.45);
  g.fillStyle = 'rgba(255,255,255,.85)';
  g.fill();
}

export function drawLabel(g, L, text, x, y, size, color, z = 0) {
  g.save();
  g.translate(L.px(x, y), L.py(y, z));
  g.scale(1, 0.86);
  g.fillStyle = color;
  g.font = `900 ${size * L.scale(y)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 0, 0);
  g.restore();
}

/** 蘑菇型彈力柱 */
export function drawBumper(g, L, b) {
  const { x, y, r } = b;
  const hit = b.flash;
  const lamp = ['#3b7bff', '#ffd23a', '#ff4fa0'][b.state];
  ring(g, L, x + 4, y + 5, r * 1.1);
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.fill();
  ring(g, L, x, y, r * 1.02);
  g.fillStyle = '#c9cede';
  g.fill();
  ring(g, L, x, y, r * 0.9, 3);
  g.fillStyle = lamp;
  g.globalAlpha = 0.55 + hit * 0.45;
  g.fill();
  g.globalAlpha = 1;
  // 柱身
  const s = L.scale(y);
  const sx = L.px(x, y);
  const zTop = 22 - hit * 7;
  const body = g.createLinearGradient(sx - r * 0.6 * s, 0, sx + r * 0.6 * s, 0);
  body.addColorStop(0, '#7d849c');
  body.addColorStop(0.4, '#ffffff');
  body.addColorStop(1, '#5c6380');
  g.fillStyle = body;
  g.fillRect(sx - r * 0.6 * s, L.py(y, zTop), r * 1.2 * s, L.py(y, 2) - L.py(y, zTop));
  // 帽蓋：紅白放射紋
  ring(g, L, x, y, r * 0.98, zTop - 3);
  g.fillStyle = '#8f1d2c';
  g.fill();
  ring(g, L, x, y, r * 0.98, zTop);
  g.fillStyle = '#fffaf0';
  g.fill();
  const n = 8;
  g.fillStyle = '#e0323e';
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n + 0.2;
    path(g, L, [
      [x + Math.cos(a - 0.2) * r * 0.5, y + Math.sin(a - 0.2) * r * 0.5],
      [x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92],
      [x + Math.cos(a + 0.2) * r * 0.5, y + Math.sin(a + 0.2) * r * 0.5]
    ], zTop);
    g.fill();
  }
  ring(g, L, x, y, r * 0.44, zTop + 1);
  g.fillStyle = '#14204e';
  g.fill();
  ring(g, L, x, y, r * 0.34, zTop + 2);
  g.fillStyle = lamp;
  g.fill();
  ring(g, L, x - r * 0.1, y - r * 0.12, r * 0.12, zTop + 2);
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.fill();
  if (hit > 0) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = hit;
    glow(g, sx, L.py(y, 14), r * 2.6 * s, lamp);
    g.restore();
    ring(g, L, x, y, r * (1.1 + (1 - hit) * 0.9));
    g.strokeStyle = `rgba(255,255,255,${hit * 0.8})`;
    g.lineWidth = 2;
    g.stroke();
  }
}

/** 立靶：亮起 / 倒下 */
export function drawTarget(g, L, x, y, hw, hh, z, on, colors) {
  const pts = [[x - hw, y - hh], [x + hw, y - hh], [x + hw, y + hh], [x - hw, y + hh]];
  slab(g, L, pts, z, on ? colors[0] : colors[1], on ? colors[2] : colors[3]);
  path(g, L, pts, z);
  g.strokeStyle = on ? 'rgba(255,255,255,.85)' : 'rgba(170,185,230,.35)';
  g.lineWidth = 1;
  g.stroke();
  if (on) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.4;
    glow(g, L.px(x, y), L.py(y, z), 22 * L.scale(y), colors[0]);
    g.restore();
  }
}

/** 小外星人目標：未救援時在膠囊裡，命中後探頭 */
export function drawAlien(g, L, x, y, out, t) {
  const s = L.scale(y);
  const sx = L.px(x, y);
  const sy = L.py(y, 4);
  ring(g, L, x, y, 11);
  g.fillStyle = out ? '#1f7a4a' : '#2a2f5c';
  g.fill();
  g.strokeStyle = out ? '#8dffb0' : '#8fa0e8';
  g.lineWidth = 1.5;
  g.stroke();
  const hop = out ? Math.abs(Math.sin(t * 5 + y)) * 3 * s : 0;
  g.fillStyle = out ? '#7dff9a' : '#5d6bb5';
  g.beginPath();
  g.ellipse(sx, sy - 3 * s - hop, 7 * s, 8 * s, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#10142e';
  for (const k of [-1, 1]) {
    g.beginPath();
    if (out) g.ellipse(sx + k * 2.9 * s, sy - 4 * s - hop, 1.7 * s, 2.7 * s, k * 0.35, 0, TAU);
    else g.rect(sx + k * 2.9 * s - 1.7 * s, sy - 4 * s, 3.4 * s, 1);
    g.fill();
  }
  if (!out) {
    g.fillStyle = 'rgba(190,220,255,.28)';
    g.beginPath();
    g.ellipse(sx, sy - 3 * s, 10 * s, 11 * s, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(230,240,255,.8)';
    g.lineWidth = 1.4 * s;
    g.beginPath();
    g.arc(sx, sy - 3 * s, 8 * s, Math.PI * 1.05, Math.PI * 1.45);
    g.stroke();
  }
}

/** 蟲洞（獎勵關入口） */
export function drawWormhole(g, L, x, y, t, ready) {
  g.save();
  g.globalAlpha = ready ? 1 : 0.4;
  ring(g, L, x, y, 19);
  g.fillStyle = '#7a3cff';
  g.fill();
  ring(g, L, x, y, 15.5);
  g.fillStyle = '#05020f';
  g.fill();
  g.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    g.strokeStyle = ['#ff7ad0', '#8f7bff', '#58e0ff'][k];
    g.beginPath();
    for (let i = 0; i <= 16; i++) {
      const q = i / 16;
      const a = t * 3 + (k * TAU) / 3 + q * 4;
      const wy = y + Math.sin(a) * q * 14;
      g.lineTo(L.px(x + Math.cos(a) * q * 14, wy), L.py(wy));
    }
    g.stroke();
  }
  g.restore();
  drawLabel(g, L, '蟲洞', x, y + 27, 10, ready ? '#ffd0f0' : '#7d74a8');
}

function icon(g, kind, s) {
  if (kind === 0) {
    // 火箭
    g.fillStyle = '#ff9a3a';
    g.beginPath();
    g.moveTo(-3 * s, 6 * s); g.lineTo(0, 11 * s); g.lineTo(3 * s, 6 * s);
    g.fill();
    g.fillStyle = '#f2444f';
    g.beginPath();
    g.moveTo(-7 * s, 7 * s); g.lineTo(0, -2 * s); g.lineTo(7 * s, 7 * s);
    g.fill();
    g.fillStyle = '#f4f7ff';
    g.beginPath();
    g.moveTo(0, -11 * s);
    g.quadraticCurveTo(6 * s, -3 * s, 4 * s, 6 * s);
    g.lineTo(-4 * s, 6 * s);
    g.quadraticCurveTo(-6 * s, -3 * s, 0, -11 * s);
    g.fill();
    g.fillStyle = '#2f8dff';
    dot(g, 0, -2 * s, 2.2 * s);
  } else if (kind === 1) {
    // 環星
    g.fillStyle = '#ff9d5c';
    dot(g, 0, 0, 6.5 * s);
    g.strokeStyle = '#ffe6a8';
    g.lineWidth = 2 * s;
    g.beginPath();
    g.ellipse(0, 0, 11 * s, 3.4 * s, -0.4, 0, TAU);
    g.stroke();
  } else if (kind === 2) {
    g.fillStyle = '#ffdf3f';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = (i % 2 ? 4.4 : 10) * s;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
  } else {
    g.fillStyle = '#c9d8ff';
    g.beginPath();
    g.arc(0, 0, 8.5 * s, 0.6, Math.PI * 1.5 + 0.3);
    g.quadraticCurveTo(-5 * s, 2 * s, Math.cos(0.6) * 8.5 * s, Math.sin(0.6) * 8.5 * s);
    g.fill();
  }
}

/** 中央反應爐：外圈跑馬燈＋三格轉輪 */
export function drawReactor(g, L, reels, spinning, boost, t) {
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n;
    const head = Math.floor(t * (spinning ? 26 : 5)) % n;
    const on = boost ? Math.floor(t * 6) % 2 === i % 2 : (i - head + n) % n < (spinning ? 5 : 2);
    drawLight(g, L, 165 + Math.cos(a) * 69, 485 + Math.sin(a) * 69, 4.2, boost ? '#5dff9a' : i % 2 ? '#ff9a3a' : '#4ab4ff', on);
  }
  const box = [[106, 464], [224, 464], [224, 507], [106, 507]];
  slab(g, L, box, 9, '#b9c0d6', '#4c5370');
  const s = L.scale(485);
  for (let i = 0; i < 3; i++) {
    const x = 132 + i * 33;
    path(g, L, [[x - 14, 469], [x + 14, 469], [x + 14, 502], [x - 14, 502]], 9);
    g.fillStyle = '#0b0c24';
    g.fill();
    g.strokeStyle = spinning ? '#ffe14a' : '#5a678f';
    g.lineWidth = 1.4;
    g.stroke();
    g.save();
    g.translate(L.px(x, 485.5), L.py(485.5, 9));
    g.scale(1, 0.92);
    icon(g, reels[i], s);
    g.restore();
  }
}

export function drawShield(g, L, x, y, t, left) {
  const a = left < 3 && Math.floor(t * 8) % 2 ? 0.45 : 1;
  g.save();
  g.globalAlpha = a;
  ring(g, L, x, y, 16);
  g.fillStyle = '#0e5f3a';
  g.fill();
  const s = L.scale(y);
  const sx = L.px(x, y);
  const m = g.createLinearGradient(sx - 13 * s, 0, sx + 13 * s, 0);
  m.addColorStop(0, '#16a35c');
  m.addColorStop(0.4, '#c9ffdf');
  m.addColorStop(1, '#0d7a43');
  g.fillStyle = m;
  g.fillRect(sx - 13 * s, L.py(y, 15), 26 * s, 12 * s);
  ring(g, L, x, y, 13.5, 15);
  g.fillStyle = '#5dffa4';
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 1.5;
  g.stroke();
  g.globalCompositeOperation = 'lighter';
  glow(g, sx, L.py(y, 10), 34 * s, 'rgba(60,255,150,.55)');
  g.restore();
}

/** 錐形擋板 */
export function drawFlipper(g, L, x, y, ang, len) {
  const pts = [];
  const R0 = 7.5;
  const R1 = 4.6;
  for (let i = 0; i <= 8; i++) {
    const a = ang + Math.PI / 2 + (i * Math.PI) / 8;
    pts.push([x + Math.cos(a) * R0, y + Math.sin(a) * R0]);
  }
  const ex = x + Math.cos(ang) * len;
  const ey = y + Math.sin(ang) * len;
  for (let i = 0; i <= 8; i++) {
    const a = ang - Math.PI / 2 + (i * Math.PI) / 8;
    pts.push([ex + Math.cos(a) * R1, ey + Math.sin(a) * R1]);
  }
  path(g, L, pts.map(([px, py]) => [px + 3, py + 5]));
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fill();
  slab(g, L, pts, 9, '#e4e8f4', '#a3243a');
  g.lineJoin = 'round';
  path(g, L, pts, 9);
  g.strokeStyle = '#f0405a';
  g.lineWidth = 2.4 * L.scale(y);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.9)';
  g.lineWidth = 2 * L.scale(y);
  g.lineCap = 'round';
  path(g, L, [[x + Math.cos(ang) * 9, y + Math.sin(ang) * 9 - 1.5], [ex - Math.cos(ang) * 6, ey - Math.sin(ang) * 6 - 1]], 9, false);
  g.stroke();
  ring(g, L, x, y, 4, 10);
  g.fillStyle = '#39415f';
  g.fill();
}

export function drawPlunger(g, L, charge) {
  const s = L.scale(750);
  const top = 733 + charge * 16;
  g.lineCap = 'round';
  for (const [c, w] of [['#1b1420', 4.4], ['#d6dcec', 2.4]]) {
    g.strokeStyle = c;
    g.lineWidth = w * s;
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const y = top + ((776 - top) * i) / 8;
      g.lineTo(L.px(i % 2 ? 340 : 326, y), L.py(y, 4));
    }
    g.stroke();
  }
  slab(g, L, [[325, top - 3], [341, top - 3], [341, top + 3], [325, top + 3]], 8, charge > 0 ? '#ffcf3a' : '#ff5a5a', '#7a1a24');
  if (charge <= 0) return;
  // 蓄力光柱
  const h = 120 * charge;
  path(g, L, [[321, 712 - h], [345, 712 - h], [345, 712], [321, 712]]);
  const m = g.createLinearGradient(0, L.py(712 - h), 0, L.py(712));
  m.addColorStop(0, 'rgba(255,90,60,.75)');
  m.addColorStop(1, 'rgba(255,230,90,.08)');
  g.fillStyle = m;
  g.fill();
}

export function drawBall(g, L, x, y, r, trail) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  trail.forEach(([tx, ty], i) => {
    g.globalAlpha = ((i + 1) / trail.length) * 0.22;
    g.fillStyle = '#7fc4ff';
    dot(g, L.px(tx, ty), L.py(ty, r), r * L.scale(ty) * (0.35 + (0.55 * (i + 1)) / trail.length));
  });
  g.restore();
  ring(g, L, x + 4, y + 5, r * 1.05);
  g.fillStyle = 'rgba(0,0,0,.5)';
  g.fill();
  const s = r * L.scale(y) * 1.06;
  const sx = L.px(x, y);
  const sy = L.py(y, r);
  const m = g.createRadialGradient(sx - s * 0.35, sy - s * 0.4, s * 0.05, sx, sy, s);
  m.addColorStop(0, '#ffffff');
  m.addColorStop(0.35, '#dfe6f5');
  m.addColorStop(0.72, '#7f8ba8');
  m.addColorStop(0.9, '#39415a');
  m.addColorStop(1, '#aab8dc');
  g.fillStyle = m;
  dot(g, sx, sy, s);
  g.fillStyle = '#fff';
  dot(g, sx - s * 0.34, sy - s * 0.4, s * 0.2);
}

// ---------- 點陣計分板 ----------

let dotPattern = null; // 有些裝置重新啟動顯示卡會清掉花紋，下次用到再做一次
function dmdMask(g, x, y, w, h) {
  if (dotPattern === null) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const q = c.getContext('2d');
    q.fillStyle = 'rgba(2,2,12,.62)';
    q.fillRect(0, 3, 4, 1);
    q.fillRect(3, 0, 1, 4);
    dotPattern = g.createPattern(c, 'repeat') || false;
    c.addEventListener?.('contextrestored', () => (dotPattern = null));
  }
  if (!dotPattern) return;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.scale(0.5, 0.5);
  g.fillStyle = dotPattern;
  g.fillRect(x * 2, y * 2, w * 2, h * 2);
  g.restore();
}

function dmdBox(g, x, y, w, h) {
  const m = g.createLinearGradient(x, y, x, y + h);
  m.addColorStop(0, '#b4b9c8');
  m.addColorStop(0.5, '#7a8094');
  m.addColorStop(1, '#4a4f62');
  g.fillStyle = m;
  rr(g, x - 4, y - 4, w + 8, h + 8, 4);
  g.fill();
  g.fillStyle = '#05040f';
  g.fillRect(x, y, w, h);
}

function dmdText(g, text, x, y, size, color, align = 'left', maxW = 999) {
  g.font = `900 ${size}px ${MONO}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, x, y, maxW);
}

const VIOLET = '#b3a6ff';
const AMBER = '#ffc247';

function ballDots(g, x, y, n) {
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i < n ? '#f2f5ff' : 'rgba(130,130,190,.25)';
    dot(g, x + i * 12, y, 4);
  }
}

function heroArt(g, x, y, w, h, t) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const rnd = seeded(512);
  for (let i = 0; i < 50; i++) {
    g.fillStyle = `rgba(230,236,255,${0.35 + 0.5 * Math.abs(Math.sin(t * 1.5 + i))})`;
    dot(g, x + rnd() * w, y + rnd() * h, 0.5 + rnd());
  }
  planet(g, x + 42, y + h - 30, 22, ['#7cf0c8', '#2b8fb5', '#1c3f86'], 'rgba(190,240,255,.65)');
  // 火箭飛行
  const bob = Math.sin(t * 2) * 3;
  g.save();
  g.translate(x + w - 68, y + h - 64 + bob);
  g.rotate(0.75);
  g.fillStyle = '#ffb03a';
  g.beginPath();
  g.moveTo(-10, 30); g.lineTo(0, 56 + Math.sin(t * 22) * 6); g.lineTo(10, 30);
  g.fill();
  g.fillStyle = '#fff2b0';
  g.beginPath();
  g.moveTo(-5, 30); g.lineTo(0, 44); g.lineTo(5, 30);
  g.fill();
  icon(g, 0, 3.6);
  // 駕駛窗裡的小貓
  g.fillStyle = '#ffb765';
  dot(g, 0, -7, 6);
  g.beginPath();
  g.moveTo(-6, -9); g.lineTo(-5, -15); g.lineTo(-1, -12);
  g.moveTo(6, -9); g.lineTo(5, -15); g.lineTo(1, -12);
  g.fill();
  g.fillStyle = '#2b1a30';
  dot(g, -2.3, -7.5, 1);
  dot(g, 2.3, -7.5, 1);
  g.restore();
  // 標題字
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.save();
  g.translate(x + w / 2, y + 44);
  g.rotate(-0.07);
  g.font = `900 46px ${FONT}`;
  g.lineWidth = 9;
  g.strokeStyle = '#2c1470';
  g.strokeText('星際航線', 0, 0, w - 22);
  const tt = g.createLinearGradient(0, -22, 0, 22);
  tt.addColorStop(0, '#ffffff');
  tt.addColorStop(0.5, '#c5a8ff');
  tt.addColorStop(1, '#7c4dff');
  g.fillStyle = tt;
  g.fillText('星際航線', 0, 0, w - 22);
  g.restore();
  g.font = `800 12px ${FONT}`;
  g.fillStyle = '#7fe3ff';
  g.fillText('立 體 彈 珠 檯', x + w / 2, y + 82);
  g.restore();
}

/** info: {score, ball, balls, mult, message, progress, shield, save} */
export function drawPanel(g, L, info, t) {
  const { x, y, w, h } = L.panel;
  const status = [];
  if (info.shield > 0) status.push(`護盾 ${Math.ceil(info.shield)}秒`);
  if (info.save > 0) status.push(`救球 ${Math.ceil(info.save)}秒`);
  if (!L.wide) {
    dmdBox(g, x, y, w, h);
    dmdText(g, info.score.toLocaleString('en-US'), x + w - 10, y + 18, 25, AMBER, 'right', 210);
    dmdText(g, `倍率 ×${info.mult}`, x + 60, y + 18, 14, VIOLET);
    ballDots(g, x + 15, y + 18, info.balls);
    dmdText(g, info.message, x + 10, y + 42, 14, VIOLET, 'left', status.length ? 225 : w - 20);
    if (status.length) dmdText(g, status.join(' '), x + w - 10, y + 42, 13, '#6dffa8', 'right', 138);
    dmdMask(g, x, y, w, h);
    return;
  }
  const frame = g.createLinearGradient(x, y, x + w, y + h);
  frame.addColorStop(0, '#9ba1b4');
  frame.addColorStop(1, '#4b5064');
  g.fillStyle = frame;
  rr(g, x - 8, y - 8, w + 16, h + 16, 5);
  g.fill();
  dmdBox(g, x, y, w, 228);
  heroArt(g, x, y, w, 228, t);
  dmdBox(g, x, y + 240, w, 38);
  dmdText(g, `第 ${info.ball} 球`, x + 10, y + 259, 17, '#ff6f7d');
  ballDots(g, x + w - 36, y + 259, info.balls);
  dmdMask(g, x, y + 240, w, 38);
  dmdBox(g, x, y + 290, w, 74);
  dmdText(g, '分數', x + 10, y + 306, 13, VIOLET);
  dmdText(g, `倍率 ×${info.mult}`, x + w - 10, y + 306, 13, VIOLET, 'right');
  dmdText(g, info.score.toLocaleString('en-US'), x + w - 10, y + 340, 34, AMBER, 'right', w - 20);
  dmdMask(g, x, y + 290, w, 74);
  dmdBox(g, x, y + 376, w, h - 376);
  dmdText(g, info.message, x + 10, y + 400, 18, '#d8ceff', 'left', w - 20);
  info.progress.forEach((line, i) => dmdText(g, line, x + 10, y + 432 + i * 24, 14, VIOLET, 'left', w - 20));
  status.forEach((line, i) => dmdText(g, line, x + 10, y + 528 + i * 24, 16, '#6dffa8'));
  dmdMask(g, x, y + 376, w, h - 376);
}

// ---------- 獎勵關：太空救援（360×520 平面座標） ----------

export function drawRescue(g, W, H, b, t) {
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#12093a');
  bg.addColorStop(1, '#3a1260');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const rnd = seeded(77);
  for (let i = 0; i < 80; i++) {
    const sy = (rnd() * H + t * (10 + (i % 4) * 14)) % H;
    g.fillStyle = `rgba(225,232,255,${0.3 + (i % 4) * 0.17})`;
    dot(g, rnd() * W, sy, 0.6 + (i % 4) * 0.3);
  }
  planet(g, 300, 400, 34, ['#ffc37a', '#e0637e', '#6a35a8'], 'rgba(255,214,150,.55)');
  g.strokeStyle = 'rgba(130,170,255,.55)';
  g.lineWidth = 3;
  g.strokeRect(10, 36, W - 20, H + 10);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 15px ${FONT}`;
  g.fillStyle = '#ffe27a';
  g.fillText(`太空救援　剩 ${Math.max(0, Math.ceil(b.timer))} 秒`, W / 2, 20);

  // 能量磚
  for (const br of b.bricks) {
    if (!br.alive) continue;
    const m = g.createLinearGradient(0, br.y, 0, br.y + br.h);
    m.addColorStop(0, '#ffffff');
    m.addColorStop(0.28, br.color);
    m.addColorStop(1, '#2a0f4a');
    g.fillStyle = m;
    rr(g, br.x, br.y, br.w, br.h, 4);
    g.fill();
  }

  // 太空人與救援氣泡
  const ax = W / 2;
  const ay = b.princessY - 6;
  g.save();
  g.translate(ax, ay);
  g.rotate(Math.sin(t * 3) * 0.18);
  g.fillStyle = '#c9d2ea';
  rr(g, -11, 2, 22, 17, 6);
  g.fill();
  g.fillStyle = '#f7f9ff';
  rr(g, -8, 4, 16, 17, 6);
  g.fill();
  dot(g, 0, -5, 11);
  g.fillStyle = '#233a86';
  g.beginPath();
  g.ellipse(0, -5, 8, 6.5, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#ffb765';
  dot(g, 0, -3.5, 4.8);
  g.fillStyle = '#2b1a30';
  dot(g, -1.8, -4, 0.9);
  dot(g, 1.8, -4, 0.9);
  g.fillStyle = '#ff5a6e';
  g.fillRect(-3, 9, 6, 4);
  g.restore();
  if (!b.princessFalling) {
    g.strokeStyle = 'rgba(150,230,255,.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(ax, ay + 3, 24, 0, TAU);
    g.stroke();
  } else {
    g.strokeStyle = `rgba(110,255,170,${0.5 + Math.sin(t * 10) * 0.35})`;
    g.lineWidth = 2;
    g.setLineDash([5, 6]);
    g.strokeRect(ax - 42, b.py - 10, 84, 34);
    g.setLineDash([]);
  }

  // 救援艇
  g.fillStyle = `rgba(90,200,255,${0.4 + Math.sin(t * 20) * 0.15})`;
  g.beginPath();
  g.moveTo(b.px + 14, b.py + 14); g.lineTo(b.px + b.pw / 2, b.py + 36); g.lineTo(b.px + b.pw - 14, b.py + 14);
  g.fill();
  const m = g.createLinearGradient(0, b.py, 0, b.py + 16);
  m.addColorStop(0, '#f4f7ff');
  m.addColorStop(1, '#7a86b0');
  g.fillStyle = m;
  rr(g, b.px, b.py, b.pw, 14, 7);
  g.fill();
  g.fillStyle = '#ff5a6e';
  g.fillRect(b.px + 8, b.py + 5, b.pw - 16, 3);

  const bm = g.createRadialGradient(b.bx - 2, b.by - 3, 1, b.bx, b.by, 7);
  bm.addColorStop(0, '#ffffff');
  bm.addColorStop(1, '#7f8ba8');
  g.fillStyle = bm;
  dot(g, b.bx, b.by, 7);
}

export function drawFloat(g, L, ft) {
  g.globalAlpha = Math.max(0, Math.min(1, ft.life * 3));
  g.font = `900 ${ft.text[0] === '+' ? 13 : 15}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 4;
  g.strokeStyle = '#140a34';
  const x = Math.max(L.tableCx - 130, Math.min(L.tableCx + 130, L.px(ft.x, ft.y)));
  const y = L.py(ft.y, 24);
  g.strokeText(ft.text, x, y);
  g.fillStyle = ft.color;
  g.fillText(ft.text, x, y);
  g.globalAlpha = 1;
}
