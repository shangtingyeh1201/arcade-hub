/**
 * 夜市投籃機的立體場景：透視投影、機台與電玩間背景（靜態部分只畫一次）、LED 字與籃球貼圖
 * 世界座標：x 向右、y 向上、z 向深處；z=0 是機台前緣
 */
export const WORLD = {
  halfW: 0.9, // 球道半寬
  wallZ: 2.06, // 籃板與背牆的碰撞面
  rimY: 1.6,
  rimZ: 1.71,
  rimR: 0.29,
  ballR: 0.16
};

const F = 440;
const CAM_Z = 2.4;
const CAM_Y = 3.33;
const HORIZON = -25;
const TAU = Math.PI * 2;
export const FONT = '-apple-system, "Segoe UI", "Noto Sans TC", "Microsoft JhengHei", sans-serif';

// 側邊護網的弧形上緣（z, y）
const ARCH = [
  [0.02, 0.5],
  [0.06, 0.95],
  [0.16, 1.4],
  [0.32, 1.8],
  [0.56, 2.16],
  [0.9, 2.45],
  [1.4, 2.68],
  [2.1, 2.8]
];

const SEGMENTS = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc',
  5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'
};

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

/** 七段顯示器數字，以 (cx, cy) 為中心 */
export function drawLed(g, value, cx, cy, h, color, digits = 2) {
  const text = String(value).padStart(digits, ' ');
  const w = h * 0.54;
  const gap = h * 0.2;
  const t = h * 0.13;
  let x = cx - (text.length * w + (text.length - 1) * gap) / 2;
  const y = cy - h / 2;
  g.lineCap = 'round';
  g.lineWidth = t;
  for (const ch of text) {
    const on = SEGMENTS[ch] || '';
    const i = t * 0.75;
    const m = h / 2;
    const lines = {
      a: [i, 0, w - i, 0], b: [w, i, w, m - i], c: [w, m + i, w, h - i], d: [i, h, w - i, h],
      e: [0, m + i, 0, h - i], f: [0, i, 0, m - i], g: [i, m, w - i, m]
    };
    for (const lit of [false, true]) {
      g.strokeStyle = lit ? color : 'rgba(255,70,70,0.09)';
      g.beginPath();
      for (const k of Object.keys(lines)) {
        if (on.includes(k) !== lit) continue;
        const [x1, y1, x2, y2] = lines[k];
        g.moveTo(x + x1, y + y1);
        g.lineTo(x + x2, y + y2);
      }
      g.stroke();
    }
    x += w + gap;
  }
  g.lineCap = 'butt';
}

/** 籃球貼圖：紋路可旋轉，光影固定不轉 */
export function createBallSprites() {
  const S = 160;
  const make = (draw) => {
    const cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    const g = cv.getContext('2d');
    g.translate(S / 2, S / 2);
    g.beginPath();
    g.arc(0, 0, S / 2 - 1, 0, TAU);
    g.clip();
    draw(g, S / 2);
    return cv;
  };
  const skin = (color) => make((g, r) => {
    g.fillStyle = color;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.strokeStyle = '#2b120c';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-r, 0);
    g.lineTo(r, 0);
    g.moveTo(0, -r);
    g.lineTo(0, r);
    g.moveTo(-r * 0.68, -r);
    g.quadraticCurveTo(-r * 0.1, 0, -r * 0.68, r);
    g.moveTo(r * 0.68, -r);
    g.quadraticCurveTo(r * 0.1, 0, r * 0.68, r);
    g.stroke();
  });
  const shade = make((g, r) => {
    const body = g.createRadialGradient(-r * 0.3, -r * 0.45, r * 0.1, 0, 0, r * 1.05);
    body.addColorStop(0, 'rgba(255,235,200,0.5)');
    body.addColorStop(0.35, 'rgba(255,200,150,0.08)');
    body.addColorStop(0.7, 'rgba(40,0,30,0.28)');
    body.addColorStop(1, 'rgba(20,0,30,0.72)');
    g.fillStyle = body;
    g.fillRect(-r, -r, r * 2, r * 2);
    // 霓虹環境反光
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(255,80,170,0.5)';
    g.beginPath();
    g.arc(0, 0, r - 4, -1.1, 0.5);
    g.stroke();
    g.strokeStyle = 'rgba(70,200,255,0.42)';
    g.beginPath();
    g.arc(0, 0, r - 4, 2.3, 3.8);
    g.stroke();
  });
  return { normal: skin('#e8662a'), fire: skin('#ffab2e'), shade };
}

export function createScene(WIDTH, HEIGHT) {
  const CX = WIDTH / 2;

  const project = (x, y, z) => {
    const s = F / (z + CAM_Z);
    return { x: CX + x * s, y: HORIZON + (CAM_Y - y) * s, s };
  };
  /** 螢幕 x 換算成籃框深度的世界 x */
  const unprojectX = (sx) => ((sx - CX) * (WORLD.rimZ + CAM_Z)) / F;

  function path(g, pts, close = true) {
    g.beginPath();
    pts.forEach((p, i) => {
      const q = project(...p);
      if (i) g.lineTo(q.x, q.y);
      else g.moveTo(q.x, q.y);
    });
    if (close) g.closePath();
  }
  const fill = (g, pts, style) => {
    path(g, pts);
    g.fillStyle = style;
    g.fill();
  };
  const line = (g, pts, style, width, close = false) => {
    path(g, pts, close);
    g.strokeStyle = style;
    g.lineWidth = width;
    g.stroke();
  };
  const neon = (g, pts, color, width, close = false) => {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    for (const [w, a] of [[4.5, 0.16], [2.4, 0.3], [1, 1]]) {
      g.globalAlpha = a;
      line(g, pts, color, width * w, close);
    }
    g.globalAlpha = 0.85;
    line(g, pts, '#ffffff', width * 0.35, close);
    g.globalAlpha = 1;
    g.lineCap = 'butt';
  };
  const vertical = (g, y0, y1, stops) => {
    const grad = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach((c, i) => grad.addColorStop(i / (stops.length - 1), c));
    return grad;
  };

  // ==================== 電玩間 ====================
  function drawRoom(g) {
    const back = 3.2;
    const ground = -0.9;
    const floorY = project(0, ground, back).y;
    g.fillStyle = vertical(g, 0, floorY, ['#1a0b3d', '#3c1466', '#5c1c74']);
    g.fillRect(0, 0, WIDTH, floorY + 1);
    g.fillStyle = vertical(g, floorY, HEIGHT, ['#8a2b86', '#d24f9b', '#7a2f9c']);
    g.fillRect(0, floorY, WIDTH, HEIGHT - floorY);
    for (let i = -14; i <= 14; i++) {
      for (let j = 0; j < 9; j++) {
        if ((i + j) % 2) continue;
        const x = i * 0.55;
        const z = back - j * 0.55;
        if (z - 0.55 < -1.9) continue;
        fill(g, [[x, ground, z], [x + 0.55, ground, z], [x + 0.55, ground, z - 0.55], [x, ground, z - 0.55]], 'rgba(40,10,80,0.28)');
      }
    }
    for (const s of [-1, 1]) {
      neon(g, [[s * 1.1, 3, back], [s * 4.4, 2.15, back]], '#ff8a3d', 2.4);
      neon(g, [[s * 1.1, 2.75, back], [s * 4.4, 1.8, back]], '#ff3fa4', 2.4);
      neon(g, [[s * 1.1, 2.5, back], [s * 4.4, 1.45, back]], '#9b5cff', 2.4);
    }
  }

  function drawCabinet(g, s, inner, z, body, side, neonColor, title, art) {
    const outer = inner + 0.98;
    const a = s * inner;
    const b = s * outer;
    const y0 = -0.9;
    const depth = z + 0.9;
    // 靠中央的側板
    fill(g, [[a, y0, z], [a, 2.1, z], [a, 2.1, depth], [a, y0, depth]], side);
    fill(g, [[a, y0, z], [b, y0, z], [b, 2.1, z], [a, 2.1, z]], body);
    fill(g, [[a, 2.1, z], [b, 2.1, z], [b, 2.1, depth], [a, 2.1, depth]], side);

    const left = Math.min(a, b);
    const face = (x, y, w, h) => {
      const p = project(left + x, y + h, z);
      return [p.x, p.y, w * p.s, h * p.s, p.s];
    };
    // 招牌
    let [x, y, w, h, k] = face(0.05, 1.68, 0.88, 0.34);
    g.fillStyle = vertical(g, y, y + h, ['#fff4c9', '#ffb14d']);
    roundRect(g, x, y, w, h, 4);
    g.fill();
    g.fillStyle = '#4a1260';
    g.font = `900 ${Math.round(k * 0.2)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(title, x + w / 2, y + h / 2 + 1);
    g.textBaseline = 'alphabetic';
    // 螢幕
    [x, y, w, h, k] = face(0.1, 0.82, 0.78, 0.72);
    g.fillStyle = '#0a0a18';
    roundRect(g, x - 4, y - 4, w + 8, h + 8, 5);
    g.fill();
    g.save();
    roundRect(g, x, y, w, h, 3);
    g.clip();
    art(g, x, y, w, h);
    g.restore();
    // 控制台
    fill(g, [[a, 0.68, z - 0.02], [b, 0.68, z - 0.02], [b, 0.5, z - 0.3], [a, 0.5, z - 0.3]], '#2b2250');
    fill(g, [[a, 0.5, z - 0.3], [b, 0.5, z - 0.3], [b, 0.36, z - 0.3], [a, 0.36, z - 0.3]], '#1a1438');
    const stick = project(left + 0.24, 0.6, z - 0.16);
    g.strokeStyle = '#c8d0e8';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(stick.x, stick.y);
    g.lineTo(stick.x - 2, stick.y - 15);
    g.stroke();
    g.fillStyle = '#ff3b5c';
    g.beginPath();
    g.arc(stick.x - 2, stick.y - 18, 5.5, 0, TAU);
    g.fill();
    ['#ffd23f', '#3bc4ff', '#ff5a9e', '#4fd67a'].forEach((c, i) => {
      const p = project(left + 0.5 + (i % 2) * 0.16 + (i > 1 ? 0.05 : 0), 0.6, z - 0.1 - (i > 1 ? 0.12 : 0));
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(p.x, p.y, 6, 4, 0, 0, TAU);
      g.fill();
    });
    neon(g, [[a, y0, z], [a, 2.1, z], [b, 2.1, z]], neonColor, 2.2);
  }

  const artSpace = (g, x, y, w, h) => {
    g.fillStyle = vertical(g, y, y + h, ['#071a5c', '#1c62c9']);
    g.fillRect(x, y, w, h);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 18; i++) g.fillRect(x + ((i * 37) % 97) / 97 * w, y + ((i * 53) % 89) / 89 * h, 1.4, 1.4);
    ['#ff5a6e', '#ffd23f', '#4fd67a'].forEach((c, r) => {
      g.fillStyle = c;
      for (let i = 0; i < 5; i++) g.fillRect(x + w * (0.14 + i * 0.16), y + h * (0.16 + r * 0.15), w * 0.09, h * 0.07);
    });
    g.fillStyle = '#8ff5ff';
    g.beginPath();
    g.moveTo(x + w * 0.5, y + h * 0.78);
    g.lineTo(x + w * 0.58, y + h * 0.92);
    g.lineTo(x + w * 0.42, y + h * 0.92);
    g.fill();
  };
  const artFish = (g, x, y, w, h) => {
    g.fillStyle = vertical(g, y, y + h, ['#0d6a8c', '#17c0b4']);
    g.fillRect(x, y, w, h);
    [[0.3, 0.3, '#ff8a3d', 1], [0.68, 0.52, '#ff4d6d', -1], [0.34, 0.74, '#ffd23f', 1]].forEach(([fx, fy, c, d]) => {
      const px = x + w * fx;
      const py = y + h * fy;
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(px, py, w * 0.14, h * 0.09, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(px - d * w * 0.11, py);
      g.lineTo(px - d * w * 0.23, py - h * 0.08);
      g.lineTo(px - d * w * 0.23, py + h * 0.08);
      g.fill();
    });
  };

  // ==================== 投籃機 ====================
  function drawBackWall(g) {
    const z = 2.1;
    const w = WORLD.halfW;
    const top = project(0, 2.9, z);
    const bottom = project(0, 0, z);
    fill(g, [[-w, 0, z], [w, 0, z], [w, 2.9, z], [-w, 2.9, z]], vertical(g, top.y, bottom.y, ['#2a1f9e', '#4436d6', '#3527b4']));

    g.save();
    path(g, [[-w, 0, z], [w, 0, z], [w, 2.9, z], [-w, 2.9, z]]);
    g.clip();
    // 聚光
    const glow = g.createRadialGradient(CX, project(0, 1.8, z).y, 8, CX, project(0, 1.8, z).y, 110);
    glow.addColorStop(0, 'rgba(160,190,255,0.55)');
    glow.addColorStop(1, 'rgba(160,190,255,0)');
    g.fillStyle = glow;
    g.fillRect(CX - 120, 0, 240, HEIGHT);
    // 夜市街景剪影
    const at = (x, y) => project(x, y, z);
    const k = top.s;
    g.fillStyle = '#ff7a3c';
    g.globalAlpha = 0.85;
    const base = at(0, 0.14).y;
    [[-0.86, 0.42, 0.34], [-0.48, 0.3, 0.46], [-0.02, 0.38, 0.36], [0.4, 0.46, 0.42]].forEach(([x, bw, bh]) => {
      const p = at(x, 0.14 + bh);
      g.fillRect(p.x + k * 0.03, p.y, k * (bw - 0.06), base - p.y);
      g.beginPath(); // 攤位棚頂
      g.moveTo(p.x - 1, p.y + k * 0.07);
      g.lineTo(p.x + k * 0.05, p.y - k * 0.08);
      g.lineTo(p.x + k * (bw - 0.05), p.y - k * 0.08);
      g.lineTo(p.x + k * bw + 1, p.y + k * 0.07);
      g.fill();
    });
    g.fillRect(at(-w, 0).x, base, k * w * 2, at(0, 0).y - base);
    g.globalAlpha = 1;
    g.fillStyle = '#3527b4';
    for (const x of [-0.72, -0.38, 0.12, 0.6]) {
      const p = at(x, 0.36);
      roundRect(g, p.x, p.y, k * 0.15, k * 0.12, 2);
      g.fill();
    }
    // 燈籠串
    g.strokeStyle = '#ffe9a8';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(at(-w, 1.12).x, at(0, 1.12).y);
    g.quadraticCurveTo(CX, at(0, 0.72).y, at(w, 1.12).x, at(0, 1.12).y);
    g.stroke();
    for (const u of [0.1, 0.28, 0.72, 0.9]) {
      const p = at(-w + u * 2 * w, 1.12 - 0.8 * u * (1 - u));
      g.fillStyle = '#ff4d5e';
      g.beginPath();
      g.ellipse(p.x, p.y + 6, 5.5, 6.5, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#ffd98a';
      g.fillRect(p.x - 2.5, p.y - 1.5, 5, 2);
      g.fillRect(p.x - 2.5, p.y + 12, 5, 2);
    }
    g.restore();

    // 上方固定面板
    const strip = [at(-w, 2.86), at(w, 2.5)];
    g.fillStyle = '#15103f';
    g.fillRect(strip[0].x, strip[0].y, strip[1].x - strip[0].x, strip[1].y - strip[0].y);
    for (const [label, x] of [['目標', -0.62], ['得分', 0.62]]) {
      const p = at(x, 2.83);
      g.fillStyle = '#d6384f';
      roundRect(g, p.x - 25, p.y, 50, 33, 3);
      g.fill();
      g.fillStyle = '#0c0614';
      g.fillRect(p.x - 23, p.y + 11, 46, 20);
      g.fillStyle = '#ffffff';
      g.font = `bold 8.5px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(label, p.x, p.y + 8.5);
    }
    g.fillStyle = '#ffe14d';
    g.font = `900 14px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('夜市投籃', CX, at(0, 2.62).y);
    line(g, [[-w, 0.02, z], [w, 0.02, z]], '#cfd6ff', 4);
  }

  function drawCourt(g) {
    const w = WORLD.halfW;
    const z0 = -0.12;
    const z1 = 2.1;
    fill(g, [[-w, 0, z0], [w, 0, z0], [w, 0, z1], [-w, 0, z1]], vertical(g, project(0, 0, z1).y, HEIGHT, ['#b9794f', '#e0a06a', '#f2b77c']));
    const tones = ['rgba(120,55,25,0.20)', 'rgba(255,225,180,0.16)', 'rgba(120,55,25,0.08)', 'rgba(255,240,210,0.08)'];
    for (let i = 0; i < 18; i++) {
      const x = -w + i * 0.1;
      for (let j = 0; j < 4; j++) {
        const a = z0 + j * 0.56 + ((i * 7) % 5) * 0.06;
        fill(g, [[x, 0, a], [x + 0.1, 0, a], [x + 0.1, 0, Math.min(z1, a + 0.56)], [x, 0, Math.min(z1, a + 0.56)]], tones[(i * 3 + j) % 4]);
      }
      line(g, [[x, 0, z0], [x, 0, z1]], 'rgba(90,40,20,0.28)', 0.8);
    }
    // 罰球區與線條
    const white = 'rgba(255,255,255,0.88)';
    fill(g, [[-0.3, 0, z0], [0.3, 0, z0], [0.3, 0, 0.5], [-0.3, 0, 0.5]], 'rgba(240,110,40,0.75)');
    fill(g, [[-0.26, 0, 1.72], [0.26, 0, 1.72], [0.26, 0, z1], [-0.26, 0, z1]], 'rgba(240,110,40,0.75)');
    const ring = (cz, r, from = 0, to = TAU) => Array.from({ length: 41 }, (_, i) => {
      const a = from + ((to - from) * i) / 40;
      return [Math.cos(a) * r, 0, cz + Math.sin(a) * r];
    });
    fill(g, ring(1.08, 0.24), 'rgba(240,110,40,0.75)');
    line(g, ring(1.08, 0.24), white, 2);
    line(g, [[-w, 0, 1.08], [w, 0, 1.08]], white, 2);
    line(g, ring(0.5, 0.3, 0, Math.PI), white, 2.2);
    line(g, ring(1.72, 0.26, Math.PI, TAU), white, 1.6);
    line(g, ring(0.1, 0.78, 0.1, Math.PI - 0.1), white, 2.2);
    line(g, ring(2.1, 0.7, Math.PI, TAU), white, 1.6);
    line(g, [[-0.3, 0, z0], [-0.3, 0, 0.5], [0.3, 0, 0.5], [0.3, 0, z0]], white, 2.2);
    line(g, [[-w + 0.03, 0, z0], [-w + 0.03, 0, z1 - 0.03], [w - 0.03, 0, z1 - 0.03], [w - 0.03, 0, z0]], white, 2.4);
    // 護網投影與前緣霓虹反光
    const sheen = g.createLinearGradient(CX - 165, 0, CX + 165, 0);
    sheen.addColorStop(0, 'rgba(40,30,160,0.42)');
    sheen.addColorStop(0.28, 'rgba(255,90,170,0.06)');
    sheen.addColorStop(0.72, 'rgba(255,90,170,0.06)');
    sheen.addColorStop(1, 'rgba(120,30,160,0.42)');
    fill(g, [[-w, 0, z0], [w, 0, z0], [w, 0, z1], [-w, 0, z1]], sheen);
  }

  function drawSide(g, s) {
    const x = s * WORLD.halfW;
    const z1 = 2.1;
    const cage = [[x, 0.42, 0.02], ...ARCH.map(([z, y]) => [x, y, z]), [x, 0.42, z1]];
    g.save();
    path(g, cage);
    g.clip();
    g.fillStyle = 'rgba(14,10,60,0.5)';
    g.fillRect(0, 0, WIDTH, HEIGHT);
    // 斜格護網：先畫陰影再畫亮線
    for (const [off, color, width] of [[0.018, 'rgba(5,3,30,0.9)', 3], [0, s < 0 ? '#5fb4ee' : '#b27df0', 1.5]]) {
      g.beginPath();
      for (let i = -22; i < 24; i++) {
        const a = i * 0.13 + off;
        let p = project(x, 0.42, a);
        let q = project(x, 2.82, a + 1.15);
        g.moveTo(p.x, p.y);
        g.lineTo(q.x, q.y);
        p = project(x, 0.42, a + 1.15);
        q = project(x, 2.82, a);
        if (a > -2) {
          g.moveTo(p.x, p.y);
          g.lineTo(q.x, q.y);
        }
      }
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke();
    }
    g.restore();
    line(g, [[x, 0.42, 1.2], [x, 2.62, 1.2]], '#5a49d8', 5);
    line(g, [[x, 0.42, z1], [x, 2.8, z1]], '#3a2cae', 5);

    // 下方側板
    const panel = [[x, 0, -0.12], [x, 0.42, -0.12], [x, 0.42, z1], [x, 0, z1]];
    fill(g, panel, vertical(g, 300, HEIGHT, s < 0 ? ['#2c23a0', '#2449c8', '#3b8fe6'] : ['#2c23a0', '#5b2fc0', '#a24fe0']));
    for (let i = 0; i < 6; i++) {
      const z = 0.12 + i * 0.33;
      fill(g, [[x, 0.1, z], [x, 0.3, z + 0.08], [x, 0.3, z + 0.2], [x, 0.1, z + 0.12]], i % 2 ? '#ffb13d' : '#ff5470');
    }
    line(g, [[x, 0.42, -0.12], [x, 0.42, z1]], '#cdd5ff', 2.5);
    line(g, [[x, 0.01, -0.12], [x, 0.01, z1]], '#1a1266', 3);

    // 弧形外框（有厚度）
    const out = s * (WORLD.halfW + 0.13);
    const arch = [[0.0, -0.12], ...ARCH.map(([z, y]) => [y, z])];
    const frame = [...arch.map(([y, z]) => [x, y, z]), ...arch.map(([y, z]) => [out, y, z]).reverse()];
    fill(g, frame, vertical(g, 20, HEIGHT, s < 0 ? ['#b59bff', '#6f7cf5', '#4fb6f2'] : ['#c79bff', '#a06cf0', '#e07be0']));
    line(g, arch.map(([y, z]) => [x, y, z]), 'rgba(255,255,255,0.65)', 1.6);
    line(g, arch.map(([y, z]) => [out, y, z]), 'rgba(30,15,90,0.8)', 2);
  }

  function drawStatic(g) {
    drawRoom(g);
    drawCabinet(g, -1, 2.45, 1.5, '#3a2a86', '#231a5c', '#3be0ff', '太空戰', artSpace);
    drawCabinet(g, 1, 2.45, 1.5, '#7a2a6b', '#4c1a4a', '#ff5ab0', '撈金魚', artFish);
    drawCabinet(g, -1, 1.32, 1.0, '#8c2b5c', '#561a40', '#ff5ab0', '撈金魚', artFish);
    drawCabinet(g, 1, 1.32, 1.0, '#1f7a78', '#12504f', '#3be0ff', '太空戰', artSpace);
    drawBackWall(g);
    drawCourt(g);
    drawSide(g, -1);
    drawSide(g, 1);
  }

  // 燈泡位置（沿弧形外框等距排列）
  const bulbs = [];
  for (const s of [-1, 1]) {
    const pts = ARCH.map(([z, y]) => project(s * (WORLD.halfW + 0.07), y, z));
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      for (let d = carry; d < len; d += 34) {
        const u = d / len;
        bulbs.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, r: 2.6 + ((a.s + (b.s - a.s) * u) / F) * 7, side: s });
        carry = d + 34 - len;
      }
    }
  }

  function drawBulbs(g, t, hot) {
    bulbs.forEach((b, i) => {
      const on = Math.sin(t * (hot ? 14 : 5) - i * 0.9) > -0.2;
      const color = hot ? '255,150,40' : b.side < 0 ? '255,120,190' : '255,110,120';
      g.fillStyle = `rgba(${color},${on ? 0.38 : 0.12})`;
      g.beginPath();
      g.arc(b.x, b.y, b.r * 2.3, 0, TAU);
      g.fill();
      g.fillStyle = on ? '#fff3e0' : '#d98a9c';
      g.beginPath();
      g.arc(b.x, b.y, b.r, 0, TAU);
      g.fill();
    });
  }

  return { project, unprojectX, drawStatic, drawBulbs, roundRect };
}
