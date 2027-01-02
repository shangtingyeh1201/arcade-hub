import { RANKS, rankOf, suitOf } from './rules.js';

/** 大老二的圖：撲克牌、過年的牌桌和三位親戚 */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
export const CW = 54;
export const CH = 80;
const RED = '#d8232f';
const BLACK = '#1d2230';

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

/** 花色自己畫，不靠字型，每支手機看起來都一樣；s 是半徑 */
export function drawSuit(g, suit, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s / 10, s / 10);
  g.fillStyle = suit === 1 || suit === 2 ? RED : BLACK;
  g.beginPath();
  if (suit === 1) {
    g.moveTo(0, -11);
    g.quadraticCurveTo(4, -4, 8.5, 0);
    g.quadraticCurveTo(4, 4, 0, 11);
    g.quadraticCurveTo(-4, 4, -8.5, 0);
    g.quadraticCurveTo(-4, -4, 0, -11);
  } else if (suit === 2) {
    g.moveTo(0, 10);
    g.bezierCurveTo(-16, -1, -9, -13, 0, -5);
    g.bezierCurveTo(9, -13, 16, -1, 0, 10);
  } else {
    if (suit === 3) {
      g.moveTo(0, -11);
      g.bezierCurveTo(16, 0, 9, 11, 0, 4);
      g.bezierCurveTo(-9, 11, -16, 0, 0, -11);
    } else {
      g.arc(0, -5.4, 4.7, 0, 7);
      g.moveTo(9.7, 2.4);
      g.arc(5, 2.4, 4.7, 0, 7);
      g.moveTo(-0.3, 2.4);
      g.arc(-5, 2.4, 4.7, 0, 7);
      g.rect(-2, -3, 4, 6);
    }
    g.moveTo(0, 1);
    g.quadraticCurveTo(0.8, 8, 4.4, 10.5);
    g.lineTo(-4.4, 10.5);
    g.quadraticCurveTo(-0.8, 8, 0, 1);
  }
  g.fill();
  g.restore();
}

/** 人頭牌中間的圖案：J 是舞獅的鈴、Q 是牡丹、K 是元寶 */
function crest(g, rank, x, y, c) {
  g.save();
  g.translate(x, y);
  if (rank === 'K') {
    g.fillStyle = '#f2b62c';
    g.beginPath();
    g.moveTo(-15, -4);
    g.quadraticCurveTo(-9, 2, 0, 1);
    g.quadraticCurveTo(9, 2, 15, -4);
    g.quadraticCurveTo(13, 11, 0, 11);
    g.quadraticCurveTo(-13, 11, -15, -4);
    g.fill();
    oval(g, 0, -1, 7.4, 7, '#ffd763');
    oval(g, -2, -4, 2.6, 1.8, '#fff5c9');
  } else if (rank === 'Q') {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      oval(g, Math.cos(a) * 6.5, Math.sin(a) * 6.5 + 2, 6.4, 5.4, '#ff7ea8', a);
    }
    oval(g, 0, 2, 5.4, 5.4, '#e84a7d');
    oval(g, 0, 2, 2.4, 2.4, '#ffd763');
  } else {
    oval(g, 0, 3, 10, 10, '#f2b62c');
    oval(g, -3, -1, 3.4, 2.6, '#fff0b5');
    round(g, -10.5, 2.4, 21, 2.6, 1.3, '#b27a10');
    oval(g, 0, 9, 2, 2, '#7d5207');
    round(g, -2.5, -11, 5, 6, 2, c);
  }
  g.restore();
}

export function drawCard(g, w, h, card) {
  const rank = RANKS[rankOf(card)];
  const suit = suitOf(card);
  const c = suit === 1 || suit === 2 ? RED : BLACK;
  round(g, 0.4, 0.4, w - 0.8, h - 0.8, 6.5, '#8d8678');
  const paper = g.createLinearGradient(0, 0, w, h);
  paper.addColorStop(0, '#ffffff');
  paper.addColorStop(1, '#f1ece0');
  round(g, 1.3, 1.3, w - 2.6, h - 2.6, 5.6, paper);
  g.fillStyle = c;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = `900 ${rank === '10' ? 21 : 25}px Arial,${FONT}`;
  g.fillText(rank, 14.5, 25, 23);
  drawSuit(g, suit, 14.5, 36.5, 7.4);
  if ('JQK'.includes(rank)) {
    crest(g, rank, w / 2 + 8, h * 0.6, c);
    drawSuit(g, suit, w - 11, h - 12, 5);
  } else if (rank === '2') {
    // 老二最大：加一圈金光
    g.strokeStyle = '#f2b62c';
    g.lineWidth = 2.4;
    g.beginPath();
    g.roundRect(3, 3, w - 6, h - 6, 4.6);
    g.stroke();
    drawSuit(g, suit, w / 2 + 6, h * 0.66, 15);
  } else drawSuit(g, suit, w / 2 + 6, h * 0.66, 14);
}

export function drawBack(g, w, h) {
  round(g, 0, 0, w, h, 5, '#7c0f16');
  round(g, 1, 1, w - 2, h - 2, 4.4, '#fff3d6');
  round(g, 2.6, 2.6, w - 5.2, h - 5.2, 3.4, '#c9202b');
  g.fillStyle = '#ffd763';
  g.font = `900 ${Math.round(w * 0.5)}px DFKai-SB,BiauKai,KaiTi,${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('福', w / 2, h / 2 + 1);
}

/** 過年的客廳：紅牆、燈籠、圓桌、瓜子和橘子；v 是版面（手機直的、電腦橫的） */
export function drawRoom(g, v) {
  const { W, H, table: T, rail } = v;
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(88);
  const waves = (from, to, color) => {
    g.strokeStyle = color;
    g.lineWidth = 1.4;
    for (let y = from, i = 0; y < to; y += 26, i++) {
      for (let x = i % 2 ? 13 : 0; x < W + 20; x += 26) {
        for (const r of [12, 7]) {
          g.beginPath();
          g.arc(x, y, r, Math.PI, 0);
          g.stroke();
        }
      }
    }
  };
  const wall = g.createLinearGradient(0, 0, 0, T.y);
  wall.addColorStop(0, '#7d1119');
  wall.addColorStop(1, '#b32a2a');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  waves(0, rail, 'rgba(255,205,110,.11)');
  for (const x of v.lanterns) {
    const y = v.lanternY;
    g.strokeStyle = '#5b0b10';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, 36);
    g.lineTo(x, y - 18);
    g.stroke();
    g.shadowColor = '#ffb347';
    g.shadowBlur = 20;
    oval(g, x, y, 20, 17, '#ff4b33');
    g.shadowBlur = 0;
    oval(g, x, y, 11, 17, '#ff6d47');
    round(g, x - 10, y - 19, 20, 5, 2, '#ffd763');
    round(g, x - 10, y + 14, 20, 5, 2, '#ffd763');
    g.fillStyle = '#ffd763';
    for (const k of [-3, 0, 3]) g.fillRect(x + k - 0.6, y + 19, 1.3, 12);
  }
  // 桌子：木邊加綠絨布
  oval(g, T.x, T.y + 10, T.rx + 20, T.ry + 22, 'rgba(50,4,6,.45)');
  oval(g, T.x, T.y + 2, T.rx + 16, T.ry + 16, '#8a4a1f');
  oval(g, T.x, T.y, T.rx + 10, T.ry + 10, '#c17a3a');
  const felt = g.createRadialGradient(T.x, T.y - 50, 20, T.x, T.y, T.rx);
  felt.addColorStop(0, '#2f9468');
  felt.addColorStop(1, '#0f5a40');
  oval(g, T.x, T.y, T.rx, T.ry, felt);
  g.strokeStyle = 'rgba(255,225,150,.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(T.x, T.y, T.rx - 14, T.ry - 14, 0, 0, 7);
  g.stroke();
  const [sx, sy] = v.seeds;
  for (let i = 0; i < 14; i++) oval(g, sx + rnd() * 30, sy + rnd() * 20, 3, 1.5, '#241a16', rnd() * 3);
  const [ox, oy] = v.oranges;
  for (const [x, y] of [[ox, oy], [ox + 17, oy + 4], [ox + 9, oy - 9]]) {
    oval(g, x + 2, y + 4, 9, 8, 'rgba(0,30,20,.3)');
    oval(g, x, y, 9, 8.4, '#ff9a2e');
    oval(g, x - 3, y - 3, 2.6, 1.7, '#ffd49a');
    oval(g, x + 1, y - 7.6, 2.8, 1.4, '#3a8d3d');
  }
  // 手牌放在深色的檯子上
  const low = g.createLinearGradient(0, rail - 30, 0, rail);
  low.addColorStop(0, 'rgba(70,8,14,0)');
  low.addColorStop(1, 'rgba(70,8,14,.97)');
  g.fillStyle = low;
  g.fillRect(0, rail - 30, W, 31);
  g.fillStyle = '#4b0a10';
  g.fillRect(0, rail, W, H - rail);
  waves(rail + 20, H + 20, 'rgba(255,205,110,.07)');
}

/** 三位對手：0 表哥、1 阿嬤、2 小表妹。mood：calm / happy / sad / think */
export function drawKin(g, who, x, y, size, mood, t) {
  g.save();
  g.translate(x, y);
  g.scale(size / 60, size / 60);
  const back = ['#cfe3ff', '#ffe2b0', '#ffd3e2'][who];
  oval(g, 0, 0, 33, 33, '#ffd763');
  oval(g, 0, 0, 30.5, 30.5, back);
  g.beginPath();
  g.arc(0, 0, 30.5, 0, 7);
  g.clip();
  const skin = ['#f3c79c', '#efc6a0', '#ffd9b8'][who];
  const dark = '#33241d';
  const nod = Math.sin(t * 1.6 + who * 2) * 0.9;
  g.translate(0, nod);
  // 衣服
  if (who === 0) {
    round(g, -23, 19, 46, 30, 13, '#2f6fd0');
    round(g, -5, 17, 10, 12, 4, skin);
    round(g, -9, 25, 18, 4, 2, '#ffffff');
  } else if (who === 1) {
    // 阿嬤的大花背心
    round(g, -24, 18, 48, 32, 14, '#c22a4c');
    for (const [a, b] of [[-15, 25], [14, 26], [0, 30]]) {
      for (let i = 0; i < 5; i++) oval(g, a + Math.cos(i * 1.257) * 3.4, b + Math.sin(i * 1.257) * 3.4, 2.5, 2.5, '#ffc6d6');
      oval(g, a, b, 1.8, 1.8, '#ffd763');
    }
    oval(g, 0, 19, 8, 5, skin);
  } else {
    round(g, -20, 20, 40, 30, 13, '#ff6f91');
    oval(g, 0, 20, 7, 5, skin);
    round(g, -3, 24, 6, 6, 3, '#ffd763');
  }
  // 後面的頭髮
  if (who === 1) {
    oval(g, 0, -21, 11, 9, '#c9c6c2');
    oval(g, 0, -4, 23, 21, '#d6d3cf');
  } else if (who === 2) {
    oval(g, -23, -2, 7, 12, '#4a2d1f', 0.3);
    oval(g, 23, -2, 7, 12, '#4a2d1f', -0.3);
    oval(g, -19, -10, 4.4, 4.4, '#ff3e55');
    oval(g, 19, -10, 4.4, 4.4, '#ff3e55');
    oval(g, 0, -5, 21, 19, '#4a2d1f');
  }
  oval(g, 0, 0, 18.6, 19, skin);
  if (who !== 2) {
    oval(g, -18.5, 1, 3.4, 4.6, skin);
    oval(g, 18.5, 1, 3.4, 4.6, skin);
  }
  // 瀏海
  g.beginPath();
  if (who === 0) {
    g.fillStyle = '#2b2420';
    g.moveTo(-20, 0);
    g.quadraticCurveTo(-23, -25, 0, -25);
    g.quadraticCurveTo(24, -25, 20, 0);
    g.quadraticCurveTo(17, -9, 11, -12);
    g.lineTo(6, -7);
    g.lineTo(1, -13);
    g.lineTo(-6, -7);
    g.lineTo(-11, -12);
    g.quadraticCurveTo(-18, -8, -20, 0);
  } else if (who === 1) {
    g.fillStyle = '#e2dfdb';
    g.moveTo(-20, -2);
    g.quadraticCurveTo(-19, -23, 0, -22);
    g.quadraticCurveTo(19, -23, 20, -2);
    g.quadraticCurveTo(12, -14, 0, -13);
    g.quadraticCurveTo(-12, -14, -20, -2);
  } else {
    g.fillStyle = '#4a2d1f';
    g.moveTo(-19.5, 0);
    g.quadraticCurveTo(-21, -23, 0, -23);
    g.quadraticCurveTo(21, -23, 19.5, 0);
    g.quadraticCurveTo(17, -8, 14, -9);
    g.lineTo(-14, -9);
    g.quadraticCurveTo(-17, -8, -19.5, 0);
  }
  g.fill();
  // 臉頰
  oval(g, -11, 6, 4, 2.6, 'rgba(255,110,90,.42)');
  oval(g, 11, 6, 4, 2.6, 'rgba(255,110,90,.42)');
  // 眼睛
  g.strokeStyle = g.fillStyle = dark;
  g.lineWidth = 2.1;
  g.lineCap = 'round';
  for (const k of [-1, 1]) {
    g.beginPath();
    if (mood === 'happy') {
      g.arc(k * 7.5, 0.6, 3.4, Math.PI, 0);
      g.stroke();
    } else if (mood === 'sad') {
      g.moveTo(k * 10.5, -2.4);
      g.lineTo(k * 5, 0);
      g.lineTo(k * 10.5, 2.2);
      g.stroke();
    } else oval(g, k * 7.5 + (mood === 'think' ? 1.5 : 0), mood === 'think' ? -1.4 : 0, 2.4, Math.sin(t * 0.8 + who * 2.3) > 0.985 ? 0.4 : 3, dark);
  }
  if (who === 0 || who === 1) {
    // 表哥粗框眼鏡、阿嬤細框老花眼鏡
    g.strokeStyle = who ? '#a07a2c' : '#22252d';
    g.lineWidth = who ? 1.5 : 2.4;
    for (const k of [-1, 1]) {
      g.beginPath();
      if (who) g.arc(k * 7.5, 0, 6, 0, 7);
      else g.roundRect(k * 7.5 - 6.2, -5, 12.4, 10, 3);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(-1.6, 0);
    g.lineTo(1.6, 0);
    g.stroke();
  }
  g.strokeStyle = '#8d3b2a';
  g.lineWidth = 2;
  g.beginPath();
  if (mood === 'happy') {
    g.fillStyle = '#8d2f2a';
    g.arc(0, 7.6, 5, 0, Math.PI);
    g.fill();
  } else {
    if (mood === 'sad') g.arc(0, 13, 4, Math.PI + 0.4, -0.4);
    else if (mood === 'think') {
      g.moveTo(-2.5, 10);
      g.lineTo(3, 9);
    } else g.arc(0, 7, 4.2, 0.35, Math.PI - 0.35);
    g.stroke();
  }
  g.restore();
}

export function write(g, str, x, y, size, color, align = 'center', weight = 900) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = color;
  g.fillText(str, x, y);
}
