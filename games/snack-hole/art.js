/**
 * 吞噬黑洞的美術：迷你小鎮地面（只畫一次）與所有物件貼圖
 * 物件以半徑 1 為單位繪製，原點是物件中心，畫好後存成貼圖重複使用
 */
export const FONT = '-apple-system, "Segoe UI", "Noto Sans TC", "Microsoft JhengHei", sans-serif';

const TAU = Math.PI * 2;
const INK = '#33284d';

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

const poly = (g, pts) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};
const paint = (g, fill, line = 0.075) => {
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = INK;
    g.stroke();
  }
};
const oval = (g, x, y, a, b, rot = 0) => {
  g.beginPath();
  g.ellipse(x, y, a, b, rot, 0, TAU);
};
const fade = (g, y0, y1, a, b) => {
  const grad = g.createLinearGradient(0, y0, 0, y1);
  grad.addColorStop(0, a);
  grad.addColorStop(1, b);
  return grad;
};
const shadow = (g, y, a, b) => {
  oval(g, 0.16, y, a, b);
  g.fillStyle = 'rgba(38,28,74,0.3)';
  g.fill();
};

// ==================== 物件 ====================
const ART = {
  candy: {
    colors: [['#ff5f9e', '#ffd0e2'], ['#39b7ff', '#d3f0ff'], ['#ffb91f', '#fff0bd']],
    draw(g, [main, light]) {
      shadow(g, 0.72, 1.1, 0.3);
      for (const s of [-1, 1]) {
        poly(g, [[s * 0.6, 0], [s * 1.35, -0.55], [s * 1.18, 0], [s * 1.35, 0.55]]);
        paint(g, light, 0.11);
      }
      oval(g, 0, 0, 0.78, 0.78);
      paint(g, main, 0.11);
      g.save();
      g.clip();
      g.strokeStyle = light;
      g.lineWidth = 0.2;
      for (const x of [-0.5, 0.05, 0.6]) {
        g.beginPath();
        g.moveTo(x - 0.35, 0.9);
        g.quadraticCurveTo(x + 0.2, 0, x + 0.1, -0.9);
        g.stroke();
      }
      g.restore();
      oval(g, -0.28, -0.38, 0.2, 0.12, -0.5);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fill();
    }
  },
  donut: {
    colors: [['#ff7fb2', '#ffa9cc'], ['#7a4630', '#9c6044'], ['#8ee0c4', '#b7f2de']],
    draw(g, [icing, light]) {
      shadow(g, 0.62, 1.08, 0.4);
      oval(g, 0, 0.12, 1.05, 0.82);
      paint(g, fade(g, -0.6, 0.95, '#f3b264', '#c9772f'), 0.09);
      oval(g, 0, -0.06, 0.98, 0.7);
      paint(g, fade(g, -0.75, 0.6, light, icing), 0.06);
      oval(g, 0, -0.04, 0.34, 0.2);
      paint(g, '#a85d25', 0.07);
      const dots = ['#ffffff', '#ffe14d', '#5fd0ff', '#ff5f6e'];
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU + 0.2;
        g.save();
        g.translate(Math.cos(a) * 0.66, -0.06 + Math.sin(a) * 0.45);
        g.rotate(i * 1.7);
        g.fillStyle = dots[i % 4];
        g.fillRect(-0.11, -0.04, 0.22, 0.08);
        g.restore();
      }
    }
  },
  boba: {
    colors: [['#d99a63', '#ff5f8f'], ['#b99be0', '#ffc933'], ['#9ccf7a', '#ff7a4d']],
    draw(g, [tea, straw]) {
      shadow(g, 0.92, 0.85, 0.28);
      g.save();
      g.translate(0.12, -0.7);
      g.rotate(0.2);
      rr(g, -0.1, -0.75, 0.2, 0.9, 0.06);
      paint(g, straw);
      g.restore();
      poly(g, [[-0.72, -0.62], [0.72, -0.62], [0.52, 0.95], [-0.52, 0.95]]);
      paint(g, '#fff6ea');
      g.save();
      g.clip();
      g.fillStyle = fade(g, -0.4, 0.95, tea, '#8a5638');
      g.fillRect(-1, -0.36, 2, 1.4);
      g.fillStyle = '#35202a';
      for (const [x, y] of [[-0.36, 0.78], [-0.08, 0.82], [0.2, 0.78], [0.42, 0.7], [-0.22, 0.56], [0.07, 0.58], [0.32, 0.5], [-0.42, 0.46]]) {
        oval(g, x, y, 0.13, 0.13);
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.fillRect(-0.5, -0.6, 0.16, 1.5);
      g.restore();
      rr(g, -0.82, -0.8, 1.64, 0.24, 0.1);
      paint(g, '#ffffff');
    }
  },
  burger: {
    colors: [['#f2a541', '#d67a22']],
    draw(g, [light, dark]) {
      shadow(g, 0.74, 1.08, 0.32);
      rr(g, -0.92, 0.3, 1.84, 0.46, [0.08, 0.08, 0.28, 0.28]);
      paint(g, fade(g, 0.3, 0.76, light, dark));
      rr(g, -1, 0.08, 2, 0.3, 0.14);
      paint(g, '#6e3b26');
      poly(g, [[-0.95, 0], [0.95, 0], [0.62, 0.3], [0.3, 0.08], [-0.1, 0.34], [-0.4, 0.08]]);
      paint(g, '#ffd23f', 0.05);
      g.beginPath();
      g.moveTo(-1.05, -0.08);
      for (let i = 0; i < 7; i++) g.quadraticCurveTo(-1.05 + (i + 0.5) * 0.3, i % 2 ? -0.06 : 0.24, -1.05 + (i + 1) * 0.3, -0.04);
      g.lineTo(0.95, -0.2);
      g.lineTo(-0.95, -0.2);
      g.closePath();
      paint(g, '#6cc644', 0.06);
      g.beginPath();
      g.moveTo(-0.98, -0.12);
      g.bezierCurveTo(-0.98, -1.05, 0.98, -1.05, 0.98, -0.12);
      g.closePath();
      paint(g, fade(g, -0.85, -0.1, '#ffc46b', dark));
      g.fillStyle = '#fff3d6';
      for (const [x, y] of [[-0.45, -0.48], [-0.1, -0.64], [0.28, -0.52], [0.55, -0.34], [0.06, -0.38], [-0.66, -0.28]]) {
        oval(g, x, y, 0.08, 0.05, x);
        g.fill();
      }
    }
  },
  car: {
    colors: [['#ff5252', '#c42a41'], ['#2fa8ff', '#1b6cd1'], ['#ffc72e', '#e08a12']],
    draw(g, [light, dark]) {
      shadow(g, 0.62, 1.12, 0.26);
      poly(g, [[-0.62, -0.12], [-0.42, -0.72], [0.34, -0.72], [0.66, -0.12]]);
      g.lineJoin = 'round';
      paint(g, light);
      poly(g, [[-0.48, -0.14], [-0.34, -0.58], [-0.04, -0.58], [-0.04, -0.14]]);
      paint(g, '#bfeaff', 0.05);
      poly(g, [[0.06, -0.14], [0.06, -0.58], [0.28, -0.58], [0.5, -0.14]]);
      paint(g, '#bfeaff', 0.05);
      rr(g, -1.06, -0.2, 2.12, 0.66, [0.22, 0.28, 0.16, 0.16]);
      paint(g, fade(g, -0.2, 0.46, light, dark));
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.fillRect(-0.88, -0.08, 1.72, 0.07);
      g.fillStyle = '#fff3a8';
      g.fillRect(0.86, 0.02, 0.17, 0.15);
      g.fillStyle = '#ff9aa4';
      g.fillRect(-1.02, 0.02, 0.13, 0.15);
      for (const x of [-0.58, 0.58]) {
        oval(g, x, 0.44, 0.27, 0.27);
        paint(g, '#2c2540', 0.05);
        oval(g, x, 0.44, 0.12, 0.12);
        g.fillStyle = '#dfe4f2';
        g.fill();
      }
    }
  },
  house: {
    colors: [['#ff7352', '#d1453b', '#fff1d8'], ['#4f9df0', '#2f6bc4', '#fff7ee'], ['#57b98a', '#2f8a68', '#fff0e0']],
    draw(g, [roof, roofDark, wall]) {
      g.fillStyle = 'rgba(38,28,74,0.28)';
      poly(g, [[-0.85, 0.82], [0.85, 0.82], [1.28, 0.55], [1.28, -0.1], [0.8, -0.1]]);
      g.fill();
      rr(g, 0.4, -1.12, 0.26, 0.5, 0.03);
      paint(g, '#c98163', 0.05);
      rr(g, -0.84, -0.3, 1.68, 1.12, 0.04);
      paint(g, fade(g, -0.2, 0.82, wall, '#e9cfae'), 0.055);
      g.lineJoin = 'round';
      poly(g, [[-1.06, -0.14], [-0.72, -0.92], [0.72, -0.92], [1.06, -0.14]]);
      paint(g, fade(g, -0.92, -0.14, roof, roofDark), 0.055);
      g.strokeStyle = 'rgba(255,255,255,0.28)';
      g.lineWidth = 0.04;
      for (const t of [0.33, 0.66]) {
        g.beginPath();
        g.moveTo(-0.72 - 0.34 * t, -0.92 + 0.78 * t);
        g.lineTo(0.72 + 0.34 * t, -0.92 + 0.78 * t);
        g.stroke();
      }
      g.fillStyle = 'rgba(60,30,60,0.2)';
      g.fillRect(-0.82, -0.12, 1.64, 0.1);
      rr(g, -0.17, 0.24, 0.34, 0.57, [0.12, 0.12, 0, 0]);
      paint(g, '#8a5230', 0.045);
      for (const x of [-0.66, 0.34]) {
        rr(g, x, 0.14, 0.32, 0.32, 0.04);
        paint(g, '#ffe48a', 0.045);
        g.lineWidth = 0.035;
        g.beginPath();
        g.moveTo(x + 0.16, 0.14);
        g.lineTo(x + 0.16, 0.46);
        g.moveTo(x, 0.3);
        g.lineTo(x + 0.32, 0.3);
        g.stroke();
      }
      g.fillStyle = '#54b15f';
      for (const x of [-0.72, -0.46, 0.46, 0.72]) {
        oval(g, x, 0.78, 0.17, 0.13);
        g.fill();
      }
    }
  },
  tower: {
    colors: [['#7f8cf5', '#5360d1', '#b3bcff'], ['#f58fa6', '#cf5f83', '#ffc1cd'], ['#45bfc0', '#218f9c', '#92e6e0']],
    draw(g, [wall, dark, top]) {
      g.fillStyle = 'rgba(38,28,74,0.28)';
      poly(g, [[-0.76, 0.9], [0.76, 0.9], [1.34, 0.56], [1.34, -0.7], [0.7, -0.7]]);
      g.fill();
      rr(g, -0.76, -1.02, 1.52, 1.92, 0.03);
      paint(g, fade(g, -1, 0.9, wall, dark), 0.05);
      rr(g, -0.8, -1.46, 1.6, 0.48, 0.04);
      paint(g, top, 0.05);
      rr(g, -0.66, -1.36, 1.32, 0.28, 0.02);
      g.fillStyle = 'rgba(60,40,110,0.2)';
      g.fill();
      rr(g, 0.2, -1.66, 0.36, 0.42, 0.08);
      paint(g, '#e8ecf8', 0.045);
      rr(g, -0.52, -1.42, 0.36, 0.22, 0.03);
      paint(g, '#cfd6ea', 0.04);
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 4; c++) {
          g.fillStyle = (r * 3 + c * 5) % 4 === 0 ? '#ffe48a' : '#d9f2ff';
          rr(g, -0.6 + c * 0.32, -0.86 + r * 0.27, 0.22, 0.17, 0.02);
          g.fill();
        }
      }
      rr(g, -0.72, 0.5, 1.44, 0.14, 0.02);
      paint(g, '#ffcf3f', 0.04);
      rr(g, -0.22, 0.64, 0.44, 0.26, 0.02);
      paint(g, '#37406e', 0.04);
    }
  },
  magnet: {
    colors: [['#3fc5ff', '#1576e0']],
    draw(g, [light, dark]) {
      shadow(g, 0.95, 0.7, 0.2);
      oval(g, 0, -0.1, 0.92, 0.92);
      paint(g, fade(g, -1, 0.8, light, dark), 0.09);
      oval(g, 0, -0.1, 0.72, 0.72);
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 0.07;
      g.stroke();
      poly(g, [[0.16, -0.72], [-0.38, 0.02], [-0.04, 0.02], [-0.16, 0.54], [0.4, -0.22], [0.05, -0.22]]);
      g.lineJoin = 'round';
      paint(g, '#ffe94d', 0.07);
    }
  }
};

export const variantCount = (art) => ART[art].colors.length;

const HALF_W = 1.6;
const TOP = 1.9;
const BOTTOM = 1.4;

/** 產生貼圖庫；muted 版是還吞不下的物件，顏色往地面靠 */
export function createSprites(sizes) {
  const bank = {};
  for (const [name, r] of Object.entries(sizes)) {
    const k = Math.max(28, r * 3.4);
    bank[name] = ART[name].colors.map((colors) => {
      const make = (muted) => {
        const cv = document.createElement('canvas');
        cv.width = Math.ceil(HALF_W * 2 * k);
        cv.height = Math.ceil((TOP + BOTTOM) * k);
        const g = cv.getContext('2d');
        g.setTransform(k, 0, 0, k, HALF_W * k, TOP * k);
        ART[name].draw(g, colors);
        if (muted) {
          g.globalCompositeOperation = 'source-atop';
          g.fillStyle = 'rgba(122,132,170,0.62)';
          g.fillRect(-HALF_W, -TOP, HALF_W * 2, TOP + BOTTOM);
        }
        return cv;
      };
      return { normal: make(false), muted: make(true) };
    });
  }
  return bank;
}

/** 以 (0,0) 為中心、半徑 r 畫貼圖 */
export function drawSprite(g, sprite, r) {
  g.drawImage(sprite, -HALF_W * r, -TOP * r, HALF_W * 2 * r, (TOP + BOTTOM) * r);
}

// ==================== 小鎮地面 ====================
export function drawTown(g, W, H) {
  const rect = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  rect(0, 0, W, H, '#8dd48a');
  for (let i = -H; i < W; i += 36) {
    g.fillStyle = 'rgba(255,255,255,0.07)';
    poly(g, [[i, 0], [i + 18, 0], [i + 18 + H, H], [i + H, H]]);
    g.fill();
  }

  // 左上：池塘公園
  g.strokeStyle = '#efdcae';
  g.lineWidth = 11;
  g.beginPath();
  g.moveTo(-5, 180);
  g.quadraticCurveTo(70, 196, 92, 150);
  g.quadraticCurveTo(110, 96, 150, 86);
  g.stroke();
  oval(g, 62, 106, 47, 33, -0.2);
  g.fillStyle = '#f3e4bd';
  g.fill();
  oval(g, 62, 105, 41, 27, -0.2);
  g.fillStyle = '#62c3ea';
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.lineWidth = 1.6;
  for (const [x, y, w] of [[46, 99, 14], [70, 110, 18], [62, 92, 10]]) {
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + w / 2, y - 3, x + w, y);
    g.stroke();
  }

  // 右上：磚石廣場
  rr(g, 226, 30, 150, 176, 10);
  g.fillStyle = '#f2e2c4';
  g.fill();
  g.save();
  g.clip();
  for (let r = 0; r < 12; r++) for (let c = 0; c < 10; c++) if ((r + c) % 2) rect(226 + c * 16, 30 + r * 16, 16, 16, 'rgba(214,172,120,0.24)');
  g.restore();
  oval(g, 294, 116, 34, 34);
  g.fillStyle = '#f9efdc';
  g.fill();
  g.strokeStyle = '#e0bd88';
  g.lineWidth = 2.5;
  g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    poly(g, [[294 + Math.cos(a) * 28, 116 + Math.sin(a) * 28], [294 + Math.cos(a + 0.3) * 11, 116 + Math.sin(a + 0.3) * 11], [294 + Math.cos(a - 0.3) * 11, 116 + Math.sin(a - 0.3) * 11]]);
    g.fillStyle = i % 2 ? '#efb98a' : '#e79a80';
    g.fill();
  }

  // 左下：停車場
  rr(g, -12, 292, 146, 200, 10);
  g.fillStyle = '#a8b1c6';
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = 312 + i * 36;
    g.beginPath();
    g.moveTo(8, y);
    g.lineTo(54, y);
    g.moveTo(82, y);
    g.lineTo(126, y);
    g.stroke();
  }

  // 右下：花園草地
  for (let i = 0; i < 60; i++) {
    const x = 232 + ((i * 47) % 122);
    const y = 300 + ((i * 71) % 172);
    const c = ['#ffffff', '#ffe36b', '#ffb0cc'][i % 3];
    g.fillStyle = c;
    for (let k = 0; k < 4; k++) g.fillRect(x + [0, 2, -2, 0][k] - 0.9, y + [-2, 0, 0, 2][k] - 0.9, 1.8, 1.8);
  }
  g.strokeStyle = '#efdcae';
  g.lineWidth = 11;
  g.beginPath();
  g.moveTo(218, 396);
  g.quadraticCurveTo(292, 344, 370, 408);
  g.stroke();

  // 道路
  const curb = '#e9e4ee';
  const road = '#7f89a3';
  rect(144, 0, 74, H, curb);
  rect(0, 212, W, 74, curb);
  rect(152, 0, 58, H, road);
  rect(0, 220, W, 58, road);
  g.strokeStyle = 'rgba(80,70,110,0.16)';
  g.lineWidth = 1;
  g.beginPath();
  for (let y = 0; y < H; y += 14) {
    if (y > 204 && y < 290) continue;
    g.moveTo(144, y);
    g.lineTo(152, y);
    g.moveTo(210, y);
    g.lineTo(218, y);
  }
  for (let x = 0; x < W; x += 14) {
    if (x > 138 && x < 222) continue;
    g.moveTo(x, 212);
    g.lineTo(x, 220);
    g.moveTo(x, 278);
    g.lineTo(x, 286);
  }
  g.stroke();
  g.setLineDash?.([13, 11]);
  g.strokeStyle = '#ffe08a';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(181, 0);
  g.lineTo(181, 196);
  g.moveTo(181, 304);
  g.lineTo(181, H);
  g.moveTo(0, 249);
  g.lineTo(128, 249);
  g.moveTo(234, 249);
  g.lineTo(W, 249);
  g.stroke();
  g.setLineDash?.([]);
  for (let i = 0; i < 6; i++) {
    const c = 'rgba(255,255,255,0.85)';
    rect(155 + i * 9, 200, 5, 14, c);
    rect(155 + i * 9, 284, 5, 14, c);
    rect(132, 223 + i * 9, 14, 5, c);
    rect(216, 223 + i * 9, 14, 5, c);
  }

  // 四周微暗，讓視線集中
  const vignette = g.createRadialGradient(W / 2, H / 2, W * 0.45, W / 2, H / 2, H * 0.66);
  vignette.addColorStop(0, 'rgba(40,30,90,0)');
  vignette.addColorStop(1, 'rgba(40,30,90,0.26)');
  rect(0, 0, W, H, vignette);
}
