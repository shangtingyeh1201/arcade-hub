/**
 * 夜市小吃圖案：每一個都畫在 48×48 的格子裡，中心是 (0, 0)
 * 顏色和外形都盡量不一樣，縮小在手機上也分得出來
 */
const TAU = Math.PI * 2;

const shape = (g, color, draw, line, w = 1.6) => {
  g.beginPath();
  draw();
  if (color) {
    g.fillStyle = color;
    g.fill();
  }
  if (line) {
    g.strokeStyle = line;
    g.lineWidth = w;
    g.stroke();
  }
};
const dot = (g, color, x, y, r, line, w) => shape(g, color, () => g.arc(x, y, r, 0, TAU), line, w);
const oval = (g, color, x, y, rx, ry, a = 0, line, w) => shape(g, color, () => g.ellipse(x, y, rx, ry, a, 0, TAU), line, w);
const box = (g, color, x, y, w, h, r = 2, line, lw) => shape(g, color, () => g.roundRect(x, y, w, h, r), line, lw);
const poly = (g, color, pts, line, w) => shape(g, color, () => {
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}, line, w);
const stroke = (g, color, w, draw) => {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  draw();
  g.stroke();
};

export const SNACKS = [
  {
    name: '珍珠奶茶',
    draw(g) {
      stroke(g, '#ff5d8f', 4, () => { g.moveTo(3, -10); g.lineTo(7, -21); });
      poly(g, '#d8a877', [[-12, -9], [12, -9], [9, 19], [-9, 19]], '#8a5a34');
      poly(g, '#efcfa4', [[-12, -9], [12, -9], [11.3, -3], [-11.3, -3]]);
      for (const [x, y] of [[-6, 15], [-1.5, 16], [3.5, 15.5], [7, 14], [-4, 11], [1.5, 11], [5.5, 9.5], [-7, 8]]) dot(g, '#3a2118', x, y, 2.5);
      box(g, '#ffffff', -14, -13, 28, 5, 2.4, '#b9a48e', 1.2);
    }
  },
  {
    name: '雞排',
    draw(g) {
      shape(g, '#d98a2b', () => {
        g.moveTo(-15, -6);
        g.bezierCurveTo(-18, -19, -4, -20, 2, -17);
        g.bezierCurveTo(12, -21, 19, -10, 15, -2);
        g.bezierCurveTo(18, 6, 8, 10, 0, 9);
        g.bezierCurveTo(-10, 11, -18, 3, -15, -6);
      }, '#93540f', 1.8);
      for (const [x, y] of [[-8, -9], [-1, -12], [7, -9], [-4, -3], [4, -3], [10, -3], [-10, -2]]) dot(g, '#f6bf5c', x, y, 2);
      for (const [x, y] of [[-5, -7], [3, -8], [8, -5], [-1, 0]]) dot(g, '#7a3f0c', x, y, 1);
      poly(g, '#ffffff', [[-15, 1], [15, 1], [11, 20], [-11, 20]], '#d9534a');
      for (const x of [-9, -3, 3, 9]) stroke(g, '#ef6a5e', 2.6, () => { g.moveTo(x, 2.5); g.lineTo(x * 0.78, 19); });
    }
  },
  {
    name: '臭豆腐',
    draw(g) {
      oval(g, '#ffffff', 0, 13, 20, 6.5, 0, '#a9b6c4');
      for (const [x, y] of [[-9, 3], [8, 4], [0, -7]]) {
        box(g, '#c98a35', x - 8, y - 7, 16, 13, 2.5, '#7c4c12', 1.6);
        box(g, '#e8b765', x - 6, y - 5.4, 12, 4, 1.6);
        dot(g, '#5e3508', x, y + 2, 2);
      }
      for (const [x, y, a] of [[13, -8, 0.4], [16, -3, -0.2], [11, -12, 1]]) oval(g, '#8fd36a', x, y, 4.4, 1.8, a, '#4d8f34', 1);
      stroke(g, '#7bbf5b', 2, () => { g.moveTo(-14, -10); g.quadraticCurveTo(-10, -13, -13, -16); g.quadraticCurveTo(-16, -19, -12, -21); });
    }
  },
  {
    name: '小籠包',
    draw(g) {
      box(g, '#c98f4c', -19, 8, 38, 11, 3, '#7d5120');
      stroke(g, '#8f6129', 1.4, () => { g.moveTo(-18, 12); g.lineTo(18, 12); g.moveTo(-18, 15.5); g.lineTo(18, 15.5); });
      shape(g, '#fffaf0', () => { g.moveTo(-15, 9); g.bezierCurveTo(-18, -4, -7, -9, 0, -15); g.bezierCurveTo(7, -9, 18, -4, 15, 9); g.closePath(); }, '#b9a98f', 1.7);
      for (const x of [-9, -4.5, 0, 4.5, 9]) stroke(g, '#d9ccb4', 1.4, () => { g.moveTo(x * 0.25, -12); g.quadraticCurveTo(x * 0.9, -6, x, 1); });
      dot(g, '#efe2cb', 0, -13, 2.6, '#b9a98f', 1.2);
    }
  },
  {
    name: '鳳梨',
    draw(g) {
      for (const [a, l] of [[-0.75, 12], [0.75, 12], [-0.38, 15], [0.38, 15], [0, 17]]) {
        g.save();
        g.translate(0, -6);
        g.rotate(a);
        shape(g, '#3fae5a', () => { g.moveTo(-3.4, 0); g.quadraticCurveTo(-3.6, -l * 0.6, 0, -l); g.quadraticCurveTo(3.6, -l * 0.6, 3.4, 0); }, '#23753a', 1.1);
        g.restore();
      }
      oval(g, '#ffc62e', 0, 7, 12, 14, 0, '#b97a0b', 1.8);
      g.save();
      g.beginPath();
      g.ellipse(0, 7, 11, 13, 0, 0, TAU);
      g.clip();
      stroke(g, '#d9930f', 1.4, () => {
        for (let i = -30; i < 34; i += 7) { g.moveTo(i, -8); g.lineTo(i + 24, 22); g.moveTo(i, 22); g.lineTo(i + 24, -8); }
      });
      g.restore();
    }
  },
  {
    name: '車輪餅',
    draw(g) {
      oval(g, '#a85f1d', 0, 8, 18, 10, 0, '#6e3a0d');
      g.fillStyle = '#e9b56a';
      g.fillRect(-18, -2, 36, 10);
      oval(g, '#c97f34', 0, -3, 18, 11, 0, '#6e3a0d', 1.8);
      oval(g, '#e6a453', 0, -3.6, 13.5, 7.8);
      stroke(g, '#8c4d17', 1.8, () => {
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.moveTo(Math.cos(a) * 5, -3.6 + Math.sin(a) * 3); g.lineTo(Math.cos(a) * 12, -3.6 + Math.sin(a) * 7); }
      });
      oval(g, '#8c4d17', 0, -3.6, 4.4, 2.7);
    }
  },
  {
    name: '糖葫蘆',
    draw(g) {
      stroke(g, '#c79a5b', 2.6, () => { g.moveTo(-15, 20); g.lineTo(14, -20); });
      for (const [x, y] of [[-6.5, 9], [0.5, -0.5], [7.5, -10]]) {
        dot(g, '#e02c38', x, y, 7.6, '#8f1019', 1.6);
        shape(g, 'rgba(255,255,255,0.85)', () => g.ellipse(x - 2.6, y - 3, 2.6, 1.5, -0.7, 0, TAU));
      }
    }
  },
  {
    name: '芒果冰',
    draw(g) {
      shape(g, '#f4fbff', () => { g.moveTo(-15, 6); g.bezierCurveTo(-13, -10, -4, -17, 0, -18); g.bezierCurveTo(5, -17, 13, -10, 15, 6); g.closePath(); }, '#a9cfe3', 1.6);
      for (const [x, y, a] of [[-7, 0, 0.3], [0, -4, -0.2], [7, 0, 0.4], [-3, -10, 0.1], [4, -11, 0.6]]) {
        g.save(); g.translate(x, y); g.rotate(a); box(g, '#ffab1a', -3.7, -3.7, 7.4, 7.4, 1.6, '#cc6f00', 1.2); g.restore();
      }
      dot(g, '#e8463c', 1, -19, 2.6);
      shape(g, '#58b8e8', () => { g.moveTo(-19, 5); g.lineTo(19, 5); g.quadraticCurveTo(16, 18, 6, 18); g.lineTo(-6, 18); g.quadraticCurveTo(-16, 18, -19, 5); }, '#22719c', 1.7);
      box(g, '#3b98c8', -7, 17.5, 14, 3, 1.4);
    }
  },
  {
    name: '滷肉飯',
    draw(g) {
      shape(g, '#ffffff', () => { g.moveTo(-15, 1); g.bezierCurveTo(-12, -12, 12, -12, 15, 1); }, '#cfc6b8', 1.4);
      shape(g, '#7b3f18', () => { g.moveTo(-11, -2); g.bezierCurveTo(-9, -14, 9, -14, 11, -2); g.bezierCurveTo(6, 2, -6, 2, -11, -2); }, '#4b2208', 1.3);
      for (const [x, y] of [[-6, -5], [-1, -8], [4, -6], [0, -3], [7, -3]]) box(g, '#a9632f', x - 1.8, y - 1.6, 3.6, 3.2, 1);
      dot(g, '#ffd23d', 11, -7, 4.6, '#c58a06', 1.3);
      shape(g, '#d23b3b', () => { g.moveTo(-19, 0); g.lineTo(19, 0); g.quadraticCurveTo(17, 17, 7, 17); g.lineTo(-7, 17); g.quadraticCurveTo(-17, 17, -19, 0); }, '#83181a', 1.7);
      stroke(g, '#ffe9c4', 1.8, () => { g.moveTo(-15.5, 6); g.lineTo(15.5, 6); });
    }
  },
  {
    name: '刈包',
    draw(g) {
      shape(g, '#7a3b17', () => { g.moveTo(-15, 2); g.quadraticCurveTo(0, 13, 17, 0); g.lineTo(17, 6); g.quadraticCurveTo(0, 20, -14, 8); g.closePath(); }, '#4a1f07', 1.3);
      stroke(g, '#5dbb4e', 3.4, () => { g.moveTo(-14, 2); g.quadraticCurveTo(-9, 7, -4, 5); g.quadraticCurveTo(1, 9, 6, 5); g.quadraticCurveTo(12, 6, 17, 0); });
      shape(g, '#fff8ea', () => { g.moveTo(-17, 0); g.bezierCurveTo(-18, -18, 14, -22, 19, -3); g.quadraticCurveTo(4, 7, -17, 0); }, '#bfae90', 1.8);
      shape(g, '#fff1d8', () => { g.moveTo(-14, 9); g.quadraticCurveTo(2, 20, 17, 5); g.quadraticCurveTo(15, 18, 2, 19); g.quadraticCurveTo(-11, 19, -14, 9); }, '#bfae90', 1.6);
      for (const [x, y] of [[-4, -9], [3, -11], [9, -7]]) dot(g, '#e6d6b4', x, y, 1.2);
    }
  },
  {
    name: '烤玉米',
    draw(g) {
      g.save();
      g.rotate(0.62);
      stroke(g, '#b98a50', 3, () => { g.moveTo(0, 14); g.lineTo(0, 24); });
      box(g, '#ffd02f', -7.6, -21, 15.2, 36, 7.6, '#b27b08', 1.8);
      for (let y = -16; y < 12; y += 4.6) for (const x of [-4.4, 0, 4.4]) dot(g, (Math.round(y) + x) % 3 > 0.6 ? '#f0a81c' : '#ffe680', x, y, 1.8);
      shape(g, '#4fae4a', () => { g.moveTo(-9, 4); g.quadraticCurveTo(-13, 14, 0, 17); g.quadraticCurveTo(13, 14, 9, 4); g.quadraticCurveTo(5, 12, 0, 12); g.quadraticCurveTo(-5, 12, -9, 4); }, '#28702a', 1.3);
      g.restore();
    }
  },
  {
    name: '香腸',
    draw(g) {
      stroke(g, '#c79a5b', 2.6, () => { g.moveTo(-3, 21); g.lineTo(3, -21); });
      for (const y of [-8, 7]) {
        g.save();
        g.translate(0, y);
        g.rotate(-0.16);
        box(g, '#c43f30', -17, -5.6, 34, 11.2, 5.6, '#7b180f', 1.7);
        stroke(g, '#7b180f', 1.8, () => { for (const x of [-9, -2, 5, 12]) { g.moveTo(x, -4); g.lineTo(x - 3, 4); } });
        shape(g, 'rgba(255,205,185,0.75)', () => g.roundRect(-13, -4, 22, 2, 1));
        g.restore();
      }
    }
  },
  {
    name: '章魚燒',
    draw(g) {
      poly(g, '#f6e2b6', [[-20, 7], [20, 7], [15, 19], [-15, 19]], '#b18f4e', 1.6);
      for (const [x, y] of [[-9, 5], [9, 5], [0, -5]]) {
        dot(g, '#e39a3c', x, y, 9.4, '#8f5410', 1.6);
        shape(g, '#6b2c10', () => { g.arc(x, y - 1, 8, Math.PI * 1.03, Math.PI * 1.97); g.quadraticCurveTo(x + 4, y - 1, x + 2, y - 3); g.quadraticCurveTo(x - 1, y + 1, x - 4, y - 2); g.closePath(); });
        stroke(g, '#fff6d8', 1.4, () => { g.moveTo(x - 6, y - 4); g.lineTo(x - 2, y - 7); g.lineTo(x + 1, y - 4); g.lineTo(x + 5, y - 7); });
      }
      for (const [x, y] of [[-3, -11], [6, -1], [-8, -1], [3, -9]]) dot(g, '#59b54b', x, y, 1.3);
    }
  },
  {
    name: '棉花糖',
    draw(g) {
      stroke(g, '#e3cfae', 3.4, () => { g.moveTo(0, 5); g.lineTo(0, 22); });
      const puffs = [[-9, 2, 7.5], [9, 2, 7.5], [-11, -7, 7.5], [11, -7, 7.5], [-5, -14, 7.5], [5, -14, 7.5], [0, 4, 7]];
      shape(g, null, () => { for (const [x, y, r] of puffs) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } }, '#d4679e', 3);
      for (const [x, y, r] of puffs) dot(g, '#ffb3d6', x, y, r);
      dot(g, '#ffb3d6', 0, -5, 11);
      for (const [x, y, r] of [[-6, -10, 4], [4, -13, 3], [-9, -2, 2.6]]) dot(g, '#ffd9eb', x, y, r);
    }
  },
  {
    name: '西瓜',
    draw(g) {
      shape(g, '#2f9e4c', () => { g.moveTo(-20, -8); g.arc(0, -8, 20, Math.PI, 0, true); g.closePath(); }, '#17602b', 1.7);
      shape(g, '#eafbd6', () => { g.moveTo(-16.6, -8); g.arc(0, -8, 16.6, Math.PI, 0, true); g.closePath(); });
      shape(g, '#ff4f5c', () => { g.moveTo(-14.6, -8); g.arc(0, -8, 14.6, Math.PI, 0, true); g.closePath(); });
      for (const [x, y] of [[-8, -4], [0, -3], [8, -4], [-4, 1.5], [4, 1.5]]) oval(g, '#2a0d10', x, y, 1.2, 2);
    }
  },
  {
    name: '茶葉蛋',
    draw(g) {
      oval(g, '#c9905a', 0, 2, 14.5, 18, 0, '#6f431b', 1.9);
      stroke(g, '#6f431b', 1.5, () => {
        for (const p of [[-13, -2, -6, -6, -2, 0, 4, -4, 13, -1], [-6, -6, -4, -14], [4, -4, 8, -12], [-2, 0, -4, 9, 2, 14], [-4, 9, -11, 11], [13, -1, 8, 7, 11, 11], [8, 7, 2, 5]]) {
          g.moveTo(p[0], p[1]);
          for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
        }
      });
      shape(g, 'rgba(255,240,215,0.75)', () => g.ellipse(-5, -9, 3.6, 2.2, -0.6, 0, TAU));
    }
  },
  {
    name: '牛肉麵',
    draw(g) {
      oval(g, '#a8451b', 0, -1, 18, 7.5, 0, '#4a1c08', 1.5);
      stroke(g, '#ffe3a0', 2.4, () => { for (const x of [-11, -5, 1]) { g.moveTo(x, -4); g.quadraticCurveTo(x + 5, 0, x + 2, 5); } });
      box(g, '#6d3014', 3, -6, 10, 6.5, 2, '#3b1403', 1.2);
      box(g, '#7d3a1a', -13, -5, 9, 6, 2, '#3b1403', 1.2);
      for (const [x, y] of [[-1, -5], [2, 2], [12, 2]]) dot(g, '#7fd35c', x, y, 1.8);
      shape(g, '#3b68c9', () => { g.moveTo(-19, -1); g.quadraticCurveTo(0, 11, 19, -1); g.quadraticCurveTo(17, 18, 8, 18); g.lineTo(-8, 18); g.quadraticCurveTo(-17, 18, -19, -1); }, '#1c3a80', 1.7);
      stroke(g, '#c58b46', 2.4, () => { g.moveTo(-2, -9); g.lineTo(15, -20); g.moveTo(3, -8); g.lineTo(19, -16); });
    }
  },
  {
    name: '蔥油餅',
    draw(g) {
      oval(g, '#efc777', 0, 1, 19.5, 16.5, 0, '#a5711f', 1.9);
      stroke(g, '#c98f35', 2, () => { for (let a = 0.4; a < 15; a += 0.25) { const r = 1.05 * a; const x = Math.cos(a) * r * 1.1; const y = 1 + Math.sin(a) * r * 0.92; if (a < 0.5) g.moveTo(x, y); else g.lineTo(x, y); } });
      for (const [x, y, a] of [[-9, -5, 0.5], [7, -7, -0.4], [10, 5, 1], [-6, 8, -0.7], [1, 0, 0.2], [-13, 3, 1.2]]) oval(g, '#3f9e3b', x, y, 2.6, 1.4, a);
      for (const [x, y] of [[-3, -10], [13, -2], [4, 11]]) dot(g, '#9a5a17', x, y, 1.8);
    }
  },
  {
    name: '木瓜',
    draw(g) {
      g.save();
      g.rotate(-0.5);
      shape(g, '#7bbf3f', () => { g.moveTo(0, -20); g.bezierCurveTo(8, -18, 14, -2, 13, 7); g.bezierCurveTo(12, 21, -12, 21, -13, 7); g.bezierCurveTo(-14, -2, -8, -18, 0, -20); }, '#3f7a18', 1.8);
      shape(g, '#ff8f2e', () => { g.moveTo(0, -16.5); g.bezierCurveTo(6, -14, 11, -1, 10, 7); g.bezierCurveTo(9.4, 17, -9.4, 17, -10, 7); g.bezierCurveTo(-11, -1, -6, -14, 0, -16.5); });
      oval(g, '#ffc06b', 0, 5, 5.6, 9);
      for (const [x, y] of [[-2, -1], [2, 1], [-2.2, 4], [2, 6], [-1.4, 9], [2, 11]]) dot(g, '#33211a', x, y, 1.6);
      g.restore();
    }
  },
  {
    name: '叭噗冰',
    draw(g) {
      poly(g, '#e8b066', [[-9.5, 1], [9.5, 1], [0, 22]], '#a06a22', 1.6);
      stroke(g, '#b87c30', 1.2, () => { g.moveTo(-6, 7); g.lineTo(4, 14); g.moveTo(-1, 2); g.lineTo(6, 8); g.moveTo(6, 7); g.lineTo(-4, 14); g.moveTo(1, 2); g.lineTo(-6, 8); });
      dot(g, '#b58be0', -7, -5, 8, '#7550a5', 1.6);
      dot(g, '#9ad86a', 7, -5, 8, '#5b9a31', 1.6);
      dot(g, '#fff0c4', 0, -13, 8, '#c9a95c', 1.6);
      for (const [x, y] of [[-10, -8], [4.4, -8], [-3, -16]]) dot(g, 'rgba(255,255,255,0.8)', x, y, 1.9);
    }
  }
];

/** 特殊的牌：鬧鐘會加時間，招財貓會加很多分 */
export const CLOCK = {
  name: '鬧鐘',
  draw(g) {
    for (const s of [-1, 1]) {
      dot(g, '#ff7a45', s * 9, -13, 5.4, '#a23b10', 1.5);
      stroke(g, '#a23b10', 3, () => { g.moveTo(s * 8, 14); g.lineTo(s * 12, 19); });
    }
    dot(g, '#ff7a45', 0, 2, 16, '#a23b10', 1.8);
    dot(g, '#ffffff', 0, 2, 11.6);
    for (let i = 0; i < 12; i++) dot(g, '#a23b10', Math.sin((i / 12) * TAU) * 9.4, 2 - Math.cos((i / 12) * TAU) * 9.4, i % 3 ? 0.7 : 1.3);
    stroke(g, '#33304a', 2.4, () => { g.moveTo(0, -5); g.lineTo(0, 2); g.lineTo(5, 5); });
    dot(g, '#33304a', 0, 2, 1.7);
  }
};

export const CAT = {
  name: '招財貓',
  draw(g) {
    oval(g, '#ffffff', 0, 12, 13, 9.5, 0, '#8d7f8f', 1.6);
    stroke(g, '#8d7f8f', 9, () => { g.moveTo(13, 6); g.lineTo(15.5, -9); });
    stroke(g, '#ffffff', 6, () => { g.moveTo(13, 6); g.lineTo(15.5, -9); });
    for (const s of [-1, 1]) {
      poly(g, '#ffffff', [[s * 12 - 1, -5], [s * 11 - 1, -19], [s * 2 - 1, -13]], '#8d7f8f', 1.6);
      poly(g, '#ff9db0', [[s * 10 - 1, -9], [s * 9.6 - 1, -15.5], [s * 5 - 1, -12.4]]);
    }
    oval(g, '#ffffff', -1, -4, 14, 11, 0, '#8d7f8f', 1.6);
    stroke(g, '#3c3340', 1.8, () => { for (const x of [-6.5, 4.5]) { g.moveTo(x - 3, -5); g.quadraticCurveTo(x, -8.5, x + 3, -5); } });
    oval(g, '#ff7f96', -1, -2.4, 1.6, 1.1);
    stroke(g, '#3c3340', 1.2, () => { g.moveTo(-4, 0.6); g.quadraticCurveTo(-2.4, 2.4, -1, 0.6); g.quadraticCurveTo(0.4, 2.4, 2, 0.6); });
    box(g, '#e23b3b', -10, 5.6, 18, 3.4, 1.6);
    oval(g, '#ffd23d', -1, 14, 6, 6.6, 0, '#b47c06', 1.4);
    stroke(g, '#b47c06', 1.6, () => { g.moveTo(-1, 10.5); g.lineTo(-1, 17.5); g.moveTo(-3.4, 13); g.lineTo(1.4, 13); });
  }
};
