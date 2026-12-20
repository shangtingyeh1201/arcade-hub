/**
 * 深夜電梯守則 — 場景、乘客與驚嚇畫面的程序繪圖
 */
export const VIEW = {
  W: 360,
  H: 580,
  door: { x: 62, y: 72, w: 236, h: 396 },
  feetY: 436,
  mirror: { x: 31, y: 112, r: 27 }
};
const D = VIEW.door;
const CX = 180;
const FONT = '"PingFang TC","Microsoft JhengHei",sans-serif';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** 依字數換行（中文等寬），避免標點落在行首 */
export function wrap(str, n) {
  const out = [];
  let rest = str;
  while (rest.length > n) {
    const cut = '，。？！」'.includes(rest[n]) ? n + 1 : n;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) out.push(rest);
  return out;
}

const PALETTES = [
  { wall: '#8d9a86', low: '#3f5f52', floor: '#a79f8c', grout: '#6f6a5c', ceil: '#6d7269' },
  { wall: '#a39a84', low: '#6b4a3a', floor: '#998f80', grout: '#5f584d', ceil: '#757061' },
  { wall: '#8892a0', low: '#3c4a63', floor: '#a0a4a6', grout: '#666b70', ceil: '#686e78' }
];

// 走廊遠端矩形
const FAR = { x0: 138, x1: 222, y0: 168, y1: 290 };

/** depth 0 = 門口，1 = 走廊盡頭；v 0 = 天花板，1 = 地板 */
function wallPoint(side, depth, v) {
  const near = side < 0 ? 22 : 338;
  const far = side < 0 ? FAR.x0 : FAR.x1;
  const x = near + (far - near) * depth;
  const top = 40 + (FAR.y0 - 40) * depth;
  const bot = 500 + (FAR.y1 - 500) * depth;
  return [x, top + (bot - top) * v];
}

function wallQuad(ctx, side, a, b, v0, v1, fill) {
  poly(ctx, [wallPoint(side, a, v0), wallPoint(side, b, v0), wallPoint(side, b, v1), wallPoint(side, a, v1)], fill);
}

function clipDoor(ctx) {
  ctx.beginPath();
  ctx.rect(D.x, D.y, D.w, D.h);
  ctx.clip();
}

export function drawHall(ctx, hall, t, env) {
  const pal = PALETTES[hall.seed % PALETTES.length];
  ctx.save();
  clipDoor(ctx);

  poly(ctx, [[22, 40], [338, 40], [FAR.x1, FAR.y0], [FAR.x0, FAR.y0]], pal.ceil);
  poly(ctx, [[22, 500], [338, 500], [FAR.x1, FAR.y1], [FAR.x0, FAR.y1]], pal.floor);

  // 磨石子地磚（透視）
  ctx.strokeStyle = pal.grout;
  ctx.lineWidth = 1;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(CX + i * 8.4, FAR.y1);
    ctx.lineTo(CX + i * 31.6, 500);
    ctx.stroke();
  }
  for (let i = 1; i <= 9; i++) {
    const y = FAR.y1 + (500 - FAR.y1) * Math.pow(i / 9, 2);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(360, y);
    ctx.stroke();
  }

  for (const s of [-1, 1]) {
    wallQuad(ctx, s, 0, 1, 0, 1, pal.wall);
    wallQuad(ctx, s, 0, 1, 0.62, 1, pal.low);
    // 住戶鐵門與春聯
    for (const [a, b] of [[0.28, 0.5], [0.66, 0.8]]) {
      wallQuad(ctx, s, a, b, 0.3, 1, '#4b3a33');
      wallQuad(ctx, s, a + 0.03, b - 0.03, 0.34, 0.96, '#6b5347');
      wallQuad(ctx, s, a + 0.06, b - 0.06, 0.24, 0.285, '#a3271f');
      for (const q of [a - 0.035, b + 0.01]) wallQuad(ctx, s, q, q + 0.02, 0.36, 0.74, '#a3271f');
    }
    // 水漬
    const [wx, wy] = wallPoint(s, 0.6, 0.02);
    const g = ctx.createLinearGradient(0, wy, 0, wy + 90);
    g.addColorStop(0, 'rgba(45,35,20,0.5)');
    g.addColorStop(1, 'rgba(45,35,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(wx - 5, wy, 11, 90);
  }

  // 走廊盡頭：窗與安全門燈
  ctx.fillStyle = '#4c5650';
  ctx.fillRect(FAR.x0, FAR.y0, FAR.x1 - FAR.x0, FAR.y1 - FAR.y0);
  const sky = ctx.createLinearGradient(0, 196, 0, 246);
  sky.addColorStop(0, env.dawn ? '#f59e6b' : '#0c1526');
  sky.addColorStop(1, env.dawn ? '#fde9b8' : '#22304a');
  ctx.fillStyle = sky;
  ctx.fillRect(160, 198, 40, 46);
  ctx.strokeStyle = '#23282a';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(160, 198, 40, 46);
  ctx.beginPath();
  ctx.moveTo(180, 198);
  ctx.lineTo(180, 244);
  ctx.moveTo(160, 221);
  ctx.lineTo(200, 221);
  ctx.stroke();
  ctx.fillStyle = '#1c8a55';
  ctx.fillRect(165, 178, 30, 12);
  text(ctx, '安全門', 180, 184.5, 7.5, '#d9ffe9');

  // 盡頭一閃而過的人影
  if (env.lurker > 0) {
    ctx.globalAlpha = Math.min(0.9, env.lurker);
    ctx.fillStyle = '#05070a';
    ctx.beginPath();
    ctx.ellipse(212, 236, 5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    rr(ctx, 205, 242, 14, 48, 5);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 日光燈
  poly(ctx, [[150, 92], [210, 92], [202, 126], [158, 126]], '#3d423f');
  poly(ctx, [[156, 95], [204, 95], [198, 122], [162, 122]], `rgba(226,255,238,${0.25 + env.lamp * 0.75})`);
  const glow = ctx.createRadialGradient(CX, 110, 6, CX, 110, 130);
  glow.addColorStop(0, `rgba(205,255,225,${0.34 * env.lamp})`);
  glow.addColorStop(1, 'rgba(205,255,225,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(D.x, D.y, D.w, 190);

  drawProp(ctx, hall.prop, t);
  ctx.restore();
}

function drawProp(ctx, prop, t) {
  if (prop === 'shoes') {
    ctx.fillStyle = '#5a4330';
    ctx.fillRect(70, 360, 46, 62);
    ctx.fillStyle = '#2e2118';
    ctx.fillRect(74, 365, 38, 24);
    ctx.fillRect(74, 394, 38, 24);
    for (const [c, x, y] of [['#8c2f2f', 78, 381], ['#8c2f2f', 92, 381], ['#c8c2b4', 80, 410], ['#37506e', 95, 410]]) {
      ctx.fillStyle = c;
      rr(ctx, x, y, 11, 7, 3);
      ctx.fill();
    }
  } else if (prop === 'plant') {
    ctx.strokeStyle = '#3f5f35';
    ctx.lineWidth = 4;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(266, 396);
      ctx.quadraticCurveTo(266 + i * 5, 350, 266 + i * 11, 344 + Math.abs(i) * 9);
      ctx.stroke();
    }
    poly(ctx, [[250, 394], [284, 394], [279, 428], [255, 428]], '#8a4b32');
  } else if (prop === 'burner') {
    const f = 0.75 + Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.08;
    const g = ctx.createRadialGradient(266, 388, 2, 266, 388, 62);
    g.addColorStop(0, `rgba(255,140,50,${0.6 * f})`);
    g.addColorStop(1, 'rgba(255,110,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(204, 326, 124, 124);
    poly(ctx, [[248, 388], [284, 388], [279, 428], [253, 428]], '#7a2b22');
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.ellipse(266, 388, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === 'trike') {
    ctx.strokeStyle = '#a8322b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(78, 412);
    ctx.lineTo(96, 392);
    ctx.lineTo(108, 412);
    ctx.moveTo(96, 392);
    ctx.lineTo(100, 376);
    ctx.stroke();
    ctx.strokeStyle = '#1c1c1c';
    ctx.lineWidth = 3;
    for (const [x, r] of [[78, 8], [108, 12]]) {
      ctx.beginPath();
      ctx.arc(x, 420 - r, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawShadow(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(8,8,12,0.62)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 34 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // 往走廊深處拉長的身影
  ctx.beginPath();
  ctx.moveTo(x - 14 * s, y);
  ctx.quadraticCurveTo(x + 24 * s, y - 30 * s, x + 46 * s, y - 52 * s);
  ctx.lineTo(x + 66 * s, y - 46 * s);
  ctx.quadraticCurveTo(x + 48 * s, y - 20 * s, x + 24 * s, y + 2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 64 * s, y - 60 * s, 11 * s, 9 * s, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function shade(ctx, x0, x1, base, dark) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, dark);
  g.addColorStop(0.42, base);
  g.addColorStop(1, dark);
  return g;
}

function darker(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** 以腳底為原點繪製乘客；back 為鏡中的背影 */
export function drawPerson(ctx, p, t, { back = false } = {}) {
  const l = p.look;
  const floating = p.tell === 'feet';
  const breathe = Math.sin(t * 1.7 + p.phase) * 0.9;
  ctx.save();
  ctx.translate(0, floating ? -20 + Math.sin(t * 1.3) * 2.5 : 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 腿與鞋
  const bare = l.outfit === 'dress' || l.outfit === 'shorts';
  for (const s of [-1, 1]) {
    const lx = s * 12;
    const top = bare ? 7 : 10;
    ctx.fillStyle = shade(ctx, lx - top, lx + top, bare ? l.skin : l.bottom, darker(bare ? l.skin : l.bottom, 0.52));
    ctx.beginPath();
    ctx.moveTo(lx - top, -100);
    ctx.lineTo(lx + top, -100);
    ctx.lineTo(lx + top - 2, -7);
    ctx.lineTo(lx - top + 2, -7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = l.shoe;
    ctx.beginPath();
    if (floating) {
      // 腳尖下垂
      ctx.moveTo(lx - 7, -10);
      ctx.lineTo(lx + 7, -10);
      ctx.quadraticCurveTo(lx + 5, 8, lx, 13);
      ctx.quadraticCurveTo(lx - 5, 8, lx - 7, -10);
    } else {
      ctx.ellipse(lx + s * 2, -3, 10.5, 6.5, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  if (l.outfit === 'shorts') {
    ctx.fillStyle = l.bottom;
    ctx.fillRect(-24, -100, 22, 36);
    ctx.fillRect(2, -100, 22, 36);
  }

  // 手臂
  for (const s of [-1, 1]) {
    ctx.strokeStyle = shade(ctx, s * 24, s * 46, l.top, darker(l.top, 0.55));
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(s * 26, -161 + breathe);
    ctx.quadraticCurveTo(s * 38, -130, s * 35, -101);
    ctx.stroke();
    ctx.fillStyle = l.skin;
    ctx.beginPath();
    ctx.ellipse(s * 35, -90, 6, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = darker(l.skin, 0.7);
    ctx.lineWidth = 0.8;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(s * 35 + i * 2.6, -88);
      ctx.lineTo(s * 35 + i * 2.6, -82);
      ctx.stroke();
    }
  }

  // 身體
  const long = l.outfit === 'coat' || l.outfit === 'raincoat' || l.outfit === 'dress';
  const hem = long ? -52 : -88;
  const flare = long ? 35 : 26;
  ctx.fillStyle = shade(ctx, -34, 34, l.top, darker(l.top, 0.48));
  ctx.beginPath();
  ctx.moveTo(-10, -178 + breathe);
  ctx.quadraticCurveTo(-31, -174 + breathe, -32, -158 + breathe);
  ctx.lineTo(-26, -118);
  ctx.lineTo(-flare, hem);
  ctx.quadraticCurveTo(0, hem + 6, flare, hem);
  ctx.lineTo(26, -118);
  ctx.lineTo(32, -158 + breathe);
  ctx.quadraticCurveTo(31, -174 + breathe, 10, -178 + breathe);
  ctx.closePath();
  ctx.fill();

  if (!back) {
    ctx.strokeStyle = darker(l.top, 0.4);
    ctx.lineWidth = 1.3;
    if (l.outfit === 'dress') {
      ctx.fillStyle = 'rgba(110,40,40,0.35)';
      for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.arc(-20 + ((i * 17) % 42), -160 + i * 6, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -172 + breathe);
      ctx.lineTo(0, hem + 2);
      ctx.stroke();
      ctx.fillStyle = darker(l.top, 0.35);
      for (let y = -158; y < hem - 6; y += 19) {
        ctx.beginPath();
        ctx.arc(4, y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 衣摺
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -126);
    ctx.quadraticCurveTo(-12, -120, -6, -112);
    ctx.moveTo(21, -132);
    ctx.quadraticCurveTo(14, -122, 9, -118);
    ctx.stroke();
    // 衣領
    poly(ctx, [[-11, -178 + breathe], [0, -164 + breathe], [11, -178 + breathe], [5, -183], [-5, -183]], darker(l.skin, 0.72));
  }

  // 頸與頭
  ctx.fillStyle = darker(l.skin, 0.7);
  ctx.fillRect(-6, -188, 12, 14);
  ctx.save();
  ctx.translate(0, -203 + breathe * 0.6);
  ctx.rotate((l.tilt || 0) + Math.sin(t * 0.6 + p.phase) * 0.02);
  drawHead(ctx, p, t, back);
  ctx.restore();

  drawItem(ctx, l.item);
  ctx.restore();
}

function drawItem(ctx, item) {
  if (item === 'bag') {
    ctx.fillStyle = '#4a3528';
    rr(ctx, 25, -80, 26, 24, 4);
    ctx.fill();
    ctx.strokeStyle = '#2b1e16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(38, -80, 7, Math.PI, 0);
    ctx.stroke();
  } else if (item === 'umbrella') {
    ctx.strokeStyle = '#1d2a44';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-37, -78);
    ctx.lineTo(-42, -18);
    ctx.stroke();
    ctx.strokeStyle = '#c9b48a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-37, -80);
    ctx.lineTo(-36, -98);
    ctx.stroke();
  } else if (item === 'food') {
    ctx.fillStyle = 'rgba(235,235,230,0.85)';
    rr(ctx, 26, -82, 22, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#c2402f';
    ctx.fillRect(30, -72, 14, 6);
  }
}

function drawHead(ctx, p, t, back) {
  const l = p.look;
  const hair = l.hairColor;
  // 後髮
  if (l.hair === 'long' || l.hair === 'bob') {
    const len = l.hair === 'long' ? 58 : 20;
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(-20, -8);
    ctx.quadraticCurveTo(-25, len * 0.5, -20, len);
    ctx.lineTo(-10, len);
    ctx.lineTo(-8, 18);
    ctx.lineTo(8, 18);
    ctx.lineTo(10, len);
    ctx.lineTo(20, len);
    ctx.quadraticCurveTo(25, len * 0.5, 20, -8);
    ctx.closePath();
    ctx.fill();
    if (back) ctx.fillRect(-18, -4, 36, len);
  }
  // 臉
  const g = ctx.createRadialGradient(-4, -3, 4, 0, 0, 27);
  g.addColorStop(0, l.skin);
  g.addColorStop(1, darker(l.skin, 0.58));
  ctx.fillStyle = back ? hair : g;
  ctx.beginPath();
  ctx.moveTo(-17, -6);
  ctx.bezierCurveTo(-18, -27, 18, -27, 17, -6);
  ctx.bezierCurveTo(17, 10, 8, 23, 0, 23);
  ctx.bezierCurveTo(-8, 23, -17, 10, -17, -6);
  ctx.fill();
  if (!back) {
    ctx.fillStyle = darker(l.skin, 0.72);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 17.5, 0, 3, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawFace(ctx, p, t);
  }
  // 前髮
  if (l.hair === 'cap') {
    ctx.fillStyle = l.capColor;
    ctx.beginPath();
    ctx.arc(0, -9, 19, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -9, 22, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(-19, 1);
  ctx.bezierCurveTo(-24, -34, 24, -34, 19, 1);
  if (l.hair === 'short') ctx.bezierCurveTo(15, -15, 4, -16, -3, -13);
  else ctx.bezierCurveTo(16, -10, 3, -19, -2, -20);
  ctx.bezierCurveTo(-9, -12, -16, -12, -19, 1);
  ctx.closePath();
  ctx.fill();
  if (l.hair === 'bun') {
    ctx.beginPath();
    ctx.arc(0, -28, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-3, -8, 15, 3.7, 4.9);
  ctx.stroke();
}

function drawFace(ctx, p, t) {
  const l = p.look;
  const hollow = p.tell === 'eyes';
  // 眨眼不分人鬼，避免變成守則以外的破綻
  const blink = (t + p.phase) % 3.4 < 0.13;
  for (const s of [-1, 1]) {
    const x = s * 7;
    ctx.fillStyle = 'rgba(60,30,30,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, 1.5, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (hollow) {
      ctx.fillStyle = '#020203';
      ctx.beginPath();
      ctx.ellipse(x, 0, 5.4, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(10,2,4,0.75)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x + s, 3);
      ctx.quadraticCurveTo(x + s * 2, 9, x + s, 14);
      ctx.stroke();
    } else if (blink) {
      ctx.strokeStyle = '#2a1c18';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 4, 0.5);
      ctx.lineTo(x + 4, 0.5);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#eee9df';
      ctx.beginPath();
      ctx.ellipse(x, 0, 4.8, 3.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b1d15';
      ctx.beginPath();
      ctx.arc(x + p.eyeX, 0, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x + p.eyeX - 0.8, -0.9, 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2a1c18';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(x, 1.6, 5, 3.6, 5.8);
      ctx.stroke();
    }
    ctx.strokeStyle = darker(l.hairColor, 0.9);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 4.5, -6.4);
    ctx.lineTo(x + 4.5, -6.8);
    ctx.stroke();
  }
  ctx.strokeStyle = darker(l.skin, 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0.5, 1);
  ctx.lineTo(-1.5, 8);
  ctx.lineTo(1.5, 8.6);
  ctx.stroke();

  if (l.old) {
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(s * 9, 8);
      ctx.lineTo(s * 6, 14);
    }
    ctx.moveTo(-8, -12);
    ctx.lineTo(8, -12.5);
    ctx.stroke();
  }
  if (l.mask) {
    ctx.fillStyle = '#b9ced6';
    ctx.beginPath();
    ctx.moveTo(-15, 5);
    ctx.quadraticCurveTo(0, 1, 15, 5);
    ctx.quadraticCurveTo(12, 19, 0, 21);
    ctx.quadraticCurveTo(-12, 19, -15, 5);
    ctx.fill();
  } else {
    const gap = p.talk > 0 ? Math.abs(Math.sin(t * 16)) * 3 : 0;
    ctx.beginPath();
    if (gap > 0.6) {
      ctx.fillStyle = '#3a1414';
      ctx.ellipse(0, 14, 4, gap, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7b3b36';
      ctx.lineWidth = 1.7;
      ctx.moveTo(-4.5, 14);
      ctx.quadraticCurveTo(0, 15, 4.5, 14);
      ctx.stroke();
    }
  }
  if (l.glasses) {
    ctx.strokeStyle = '#1b1b1f';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-13, -4, 11, 8.5);
    ctx.strokeRect(2, -4, 11, 8.5);
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(2, 0);
    ctx.stroke();
  }
}

/** 乘客在走廊中的完整呈現（影子、身體、白霧） */
export function drawPassenger(ctx, p, t, env) {
  const s = p.look.scale * (1 + p.creep) * (1 + p.enter * 0.35);
  const y = VIEW.feetY + p.creep * 40 + p.enter * 40;
  ctx.save();
  clipDoor(ctx);
  ctx.globalAlpha = 1 - p.enter;
  if (p.tell !== 'shadow') drawShadow(ctx, CX, y, s);
  ctx.save();
  ctx.translate(CX, y);
  ctx.scale(s, s);
  drawPerson(ctx, p, t);
  ctx.restore();
  // 呼吸白霧
  if (env.cold && p.tell !== 'breath') {
    const c = ((t + p.phase) % 2) / 1.5;
    if (c < 1) {
      const my = y - 188 * s;
      for (let i = 0; i < 4; i++) {
        const bx = CX + 8 + c * (20 + i * 7);
        const by = my - c * (6 + i * 5);
        const r = 6 + c * (10 + i * 3);
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
        g.addColorStop(0, `rgba(235,245,255,${0.5 * Math.sin(c * Math.PI)})`);
        g.addColorStop(1, 'rgba(235,245,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(bx - r, by - r, r * 2, r * 2);
      }
    }
  }
  ctx.restore();
}

/** 走廊黑暗與手電筒光圈 */
export function drawDarkness(ctx, light, env) {
  ctx.save();
  clipDoor(ctx);
  const base = env.dawn ? 0.1 : 0.87 - env.lamp * 0.13;
  const g = ctx.createRadialGradient(light.x, light.y, 12, light.x, light.y, 92);
  g.addColorStop(0, 'rgba(3,6,12,0)');
  g.addColorStop(0.5, `rgba(3,6,12,${base * 0.16})`);
  g.addColorStop(1, `rgba(3,6,12,${base})`);
  ctx.fillStyle = g;
  ctx.fillRect(D.x, D.y, D.w, D.h);
  if (!env.dawn) {
    const w = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, 78);
    w.addColorStop(0, 'rgba(255,236,180,0.2)');
    w.addColorStop(1, 'rgba(255,236,180,0)');
    ctx.fillStyle = w;
    ctx.fillRect(D.x, D.y, D.w, D.h);
  }
  ctx.restore();
}

/** 電梯內裝：門板、門框、樓層面板、往生名單 */
export function drawCabin(ctx, s) {
  const { W } = VIEW;
  if (s.open < 1) {
    const half = D.w / 2;
    const off = half * s.open;
    ctx.save();
    clipDoor(ctx);
    for (const side of [0, 1]) {
      const x = side ? CX + off : D.x - off;
      const g = ctx.createLinearGradient(x, 0, x + half, 0);
      g.addColorStop(0, '#4b5358');
      g.addColorStop(0.5, '#7d878b');
      g.addColorStop(1, '#3c4347');
      ctx.fillStyle = g;
      ctx.fillRect(x, D.y, half, D.h);
      ctx.strokeStyle = 'rgba(15,18,20,0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 14, D.y + 22, half - 28, D.h - 48);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(side ? x : x + half - 2, D.y, 2, D.h);
    }
    if (s.handprint > 0) drawHandprints(ctx, s.handprint);
    const v = ctx.createLinearGradient(0, D.y, 0, D.y + D.h);
    v.addColorStop(0, 'rgba(0,0,0,0.1)');
    v.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = v;
    ctx.fillRect(D.x, D.y, D.w, D.h);
    ctx.restore();
  }

  // 四周牆面
  const steel = ctx.createLinearGradient(0, 0, W, 0);
  for (const [k, c] of [[0, '#23282d'], [0.14, '#5d666c'], [0.18, '#2b3136'], [0.82, '#2b3136'], [0.86, '#5d666c'], [1, '#23282d']]) {
    steel.addColorStop(k, c);
  }
  ctx.fillStyle = steel;
  ctx.fillRect(0, 38, D.x, 434);
  ctx.fillRect(D.x + D.w, 38, W - D.x - D.w, 434);
  ctx.fillRect(0, 38, W, D.y - 38);
  ctx.strokeStyle = '#0c0f11';
  ctx.lineWidth = 3;
  ctx.strokeRect(D.x, D.y, D.w, D.h);
  ctx.strokeStyle = 'rgba(220,235,240,0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(D.x - 4, D.y - 4, D.w + 8, D.h + 8);

  // 樓層顯示器
  rr(ctx, CX - 34, 43, 68, 25, 4);
  ctx.fillStyle = '#0a0405';
  ctx.fill();
  ctx.font = 'bold 19px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff4335';
  ctx.fillText(`${s.moving ? (s.up ? '▲' : '▼') : ''}${s.floorText}`, CX, 56.5);

  // 右側面板：沒有四樓
  rr(ctx, 305, 92, 48, 150, 5);
  ctx.fillStyle = '#1a1e21';
  ctx.fill();
  [11, 12, 9, 10, 7, 8, 5, 6, 2, 3, 1].forEach((f, i) => {
    const x = 318 + (i % 2) * 22;
    const y = 106 + Math.floor(i / 2) * 24;
    const here = f === s.floor && !s.moving;
    ctx.beginPath();
    ctx.arc(x, y, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = here ? '#e8a33d' : '#4a5257';
    ctx.fill();
    text(ctx, String(f), x, y + 0.5, 8.5, here ? '#201205' : '#cdd5d8');
  });
  // 對講機
  rr(ctx, 305, 254, 48, 52, 5);
  ctx.fillStyle = '#1a1e21';
  ctx.fill();
  ctx.fillStyle = '#3d4549';
  for (let i = 0; i < 4; i++) ctx.fillRect(314, 263 + i * 6, 30, 2.5);
  ctx.beginPath();
  ctx.arc(329, 295, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = s.intercom ? '#ff3b30' : '#4a1512';
  ctx.fill();

  // 往生名單
  if (s.names) {
    ctx.save();
    ctx.translate(31, 214);
    ctx.rotate(-0.025);
    ctx.fillStyle = '#ded3b4';
    ctx.fillRect(-26, -58, 52, 118);
    ctx.strokeStyle = '#6d6248';
    ctx.lineWidth = 1;
    ctx.strokeRect(-26, -58, 52, 118);
    text(ctx, '本月往生', 0, -43, 11, '#7a1f18');
    s.names.forEach((n, i) => text(ctx, n, 0, -16 + i * 26, 14, '#231a12'));
    ctx.restore();
  }

  // 符紙
  ctx.save();
  ctx.translate(329, 344);
  ctx.rotate(0.05);
  ctx.fillStyle = '#c99a2e';
  ctx.fillRect(-11, -27, 22, 54);
  ctx.strokeStyle = '#8f1d16';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-6, -18);
  ctx.lineTo(6, -18);
  ctx.moveTo(0, -20);
  ctx.lineTo(0, 18);
  ctx.moveTo(-6, -8);
  ctx.quadraticCurveTo(8, -4, -5, 3);
  ctx.quadraticCurveTo(8, 8, -4, 15);
  ctx.stroke();
  ctx.restore();
}

/** 凸面鏡：映出走廊與乘客背影 */
export function drawMirror(ctx, p, t, visible) {
  const m = VIEW.mirror;
  ctx.save();
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.r + 3, 0, Math.PI * 2);
  ctx.fillStyle = '#b5691f';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#6d7d7e';
  ctx.fillRect(m.x - 30, m.y - 30, 60, 60);
  ctx.fillStyle = '#98a39c';
  ctx.fillRect(m.x - 30, m.y + 15, 60, 20);
  ctx.fillStyle = '#38464a';
  ctx.fillRect(m.x - 30, m.y - 30, 13, 60);
  ctx.fillRect(m.x + 17, m.y - 30, 13, 60);
  if (visible && p && p.tell !== 'mirror') {
    const k = 0.21 * p.look.scale;
    ctx.save();
    ctx.globalAlpha = 1 - p.enter;
    ctx.translate(m.x, m.y + 24);
    ctx.scale(k, k);
    // 鏡面太小，懸空的腳只在走廊看得清楚
    drawPerson(ctx, p, t, { back: true });
    ctx.restore();
  }
  if (!visible) {
    ctx.fillStyle = 'rgba(8,12,16,0.78)';
    ctx.fillRect(m.x - 30, m.y - 30, 60, 60);
  }
  const g = ctx.createRadialGradient(m.x - 9, m.y - 11, 2, m.x, m.y, m.r);
  g.addColorStop(0, 'rgba(255,255,255,0.35)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.03)');
  g.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(m.x - 30, m.y - 30, 60, 60);
  ctx.restore();
}

function drawHandprints(ctx, a) {
  ctx.save();
  ctx.globalAlpha = Math.min(0.85, a);
  ctx.strokeStyle = '#3a0d0c';
  ctx.fillStyle = '#3a0d0c';
  ctx.lineCap = 'round';
  for (const [x, y, r] of [[122, 168, -0.2], [232, 190, 0.25], [146, 372, 0.08]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5.5;
    for (const [fx, fy] of [[-11, -24], [-4, -32], [4, -32], [11, -26], [18, -6]]) {
      ctx.beginPath();
      ctx.moveTo(fx * 0.5, fy * 0.3);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, 10);
    ctx.lineTo(-5, 34);
    ctx.moveTo(5, 10);
    ctx.lineTo(5, 24);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** 驚嚇臉孔；k 0→1 為逼近程度 */
export function drawScare(ctx, k, t, gentle) {
  const { W, H } = VIEW;
  ctx.fillStyle = `rgba(2,0,2,${gentle ? 0.8 : 0.97})`;
  ctx.fillRect(0, 0, W, H);
  if (gentle) return;
  const s = 0.7 + k * 1.05;
  const jit = (1 - k * 0.4) * 5;
  ctx.save();
  ctx.translate(W / 2 + Math.sin(t * 61) * jit, 270 + Math.cos(t * 53) * jit);
  ctx.rotate(Math.sin(t * 37) * 0.035);
  ctx.scale(s, s);
  ctx.fillStyle = '#050406';
  ctx.beginPath();
  ctx.moveTo(-112, 240);
  ctx.bezierCurveTo(-150, -60, -100, -175, 0, -172);
  ctx.bezierCurveTo(100, -175, 150, -60, 112, 240);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createRadialGradient(-14, -40, 12, 0, 10, 165);
  g.addColorStop(0, '#cfd3c6');
  g.addColorStop(0.5, '#848d82');
  g.addColorStop(1, '#171c1b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-78, -40);
  ctx.bezierCurveTo(-84, -150, 84, -150, 78, -40);
  ctx.bezierCurveTo(80, 60, 46, 168, 0, 172);
  ctx.bezierCurveTo(-46, 168, -80, 60, -78, -40);
  ctx.fill();
  // 凹陷的眼窩與微光瞳孔
  for (const side of [-1, 1]) {
    const x = side * 34;
    const e = ctx.createRadialGradient(x, -34, 4, x, -32, 35);
    e.addColorStop(0, '#000');
    e.addColorStop(0.62, '#070405');
    e.addColorStop(1, 'rgba(20,10,12,0)');
    ctx.fillStyle = e;
    ctx.fillRect(x - 36, -70, 72, 76);
    ctx.fillStyle = '#fff4d8';
    ctx.beginPath();
    ctx.arc(x - side * 3, -33, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(12,4,6,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, -12);
    ctx.bezierCurveTo(x + side * 8, 20, x - side * 2, 48, x + side * 7, 88);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(10,8,9,0.8)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 6, 22, 4, 8, -side * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // 張開的嘴
  const m = 26 + k * 50;
  ctx.fillStyle = '#050102';
  ctx.beginPath();
  ctx.ellipse(0, 88, 29 + k * 8, m, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,14,14,0.9)';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (let i = -3; i <= 3; i++) {
    const tx = i * 8;
    const ty = 88 - m * Math.sqrt(Math.max(0, 1 - (tx / 38) ** 2));
    poly(ctx, [[tx - 3.5, ty], [tx + 3.5, ty], [tx + 2, ty + 12], [tx - 2, ty + 12]], '#a89f85');
  }
  // 濕髮：頭頂成片，往下散成粗細不一的髮絲
  ctx.fillStyle = '#060507';
  ctx.beginPath();
  ctx.moveTo(-104, 30);
  ctx.bezierCurveTo(-118, -205, 118, -205, 104, 30);
  ctx.bezierCurveTo(88, -40, 74, -92, 22, -112);
  ctx.bezierCurveTo(8, -84, -8, -100, -16, -116);
  ctx.bezierCurveTo(-70, -96, -86, -40, -104, 30);
  ctx.fill();
  ctx.strokeStyle = '#060507';
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
    const side = i % 2 ? 1 : -1;
    const edge = 0.35 + r1 * 0.65; // 多數髮絲貼著臉側，少數橫過額頭
    const x0 = side * edge * 62;
    const x1 = side * (edge * 92 + r2 * 10);
    const len = edge > 0.72 ? 70 + r2 * 150 : -62 + r2 * 46;
    ctx.lineWidth = 0.8 + r2 * 3.4;
    ctx.beginPath();
    ctx.moveTo(x0, -118);
    ctx.bezierCurveTo(x0 + side * 22, -80, x1 + side * 8 * r1, -20, x1 - side * r2 * 22, len);
    ctx.stroke();
  }
  ctx.restore();
}

/** 暗角與膠卷顆粒 */
export function drawFilm(ctx, danger) {
  const { W } = VIEW;
  const v = ctx.createRadialGradient(W / 2, 255, 130, W / 2, 275, 350);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 38, W, 434);
  if (danger > 0) {
    const r = ctx.createRadialGradient(W / 2, 255, 120, W / 2, 275, 320);
    r.addColorStop(0, 'rgba(140,0,0,0)');
    r.addColorStop(1, `rgba(140,0,0,${danger})`);
    ctx.fillStyle = r;
    ctx.fillRect(0, 38, W, 434);
  }
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(Math.random() * W, 38 + Math.random() * 434, 1.4, 1.4);
  }
}
