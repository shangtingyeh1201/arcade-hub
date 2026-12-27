/** 場上的兩位主角：投手台灣黑熊、打者石虎，都用程式畫 */
const mix = (a, b, k) => a + (b - a) * k;

function shape(g) {
  const oval = (x, y, rx, ry, color, rot = 0) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  };
  const limb = (pts, w, color) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const area = (color, draw) => {
    g.fillStyle = color;
    g.beginPath();
    draw(g);
    g.fill();
  };
  return { oval, limb, area };
}

// 投球動作的關鍵姿勢：[時間, 投球手 x, y, 手套 x, y, 前腳 x, y, 身體傾斜]
const PITCH = [
  [0, -4, -37, 5, -36, 9, 0, 0],
  [0.4, -2, -72, 5, -71, 13, -25, -0.05],
  [0.75, -29, -46, 25, -52, 18, -3, -0.1],
  [1, -17, -82, 21, -42, 15, 4, 0.1],
  [1.45, 9, -24, 17, -37, 14, 4, 0.22]
];

/** 投手：腳底在 (x, y)，s 是大小，w 是動作進度（1 是出手） */
export function drawPitcher(g, x, y, s, w) {
  const { oval, limb, area } = shape(g);
  let i = 0;
  while (i < PITCH.length - 2 && PITCH[i + 1][0] < w) i++;
  const a = PITCH[i];
  const b = PITCH[i + 1];
  const k = Math.max(0, Math.min(1, (w - a[0]) / (b[0] - a[0])));
  const [, hx, hy, mx, my, fx, fy, lean] = a.map((v, n) => mix(v, b[n], k * k * (3 - 2 * k)));
  const FUR = '#23232b';
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  oval(0, 2, 24, 5, 'rgba(0,0,0,0.3)');
  limb([[-7, -24], [-10, -11], [-10, -1]], 11, FUR);
  oval(-11, 0, 8, 4, '#c9302c');
  limb([[7, -24], [mix(9, 19, Math.min(1, -fy / 25 + 0)), mix(-12, -34, Math.max(0, Math.min(1, -fy / 25)))], [fx, fy - 1]], 11, FUR);
  oval(fx + 2, fy, 8, 4, '#c9302c');
  g.rotate(lean);
  limb([[13, -48], [(13 + mx) / 2 + 4, (my - 48) / 2 + 3], [mx, my]], 9.5, FUR);
  oval(0, -36, 18, 20, FUR);
  // 胸前的白色 V 字
  area('#fff7e6', (c) => {
    c.moveTo(-13, -50);
    c.quadraticCurveTo(-2, -36, 0, -35);
    c.quadraticCurveTo(2, -36, 13, -50);
    c.quadraticCurveTo(5, -30, 0, -28);
    c.quadraticCurveTo(-5, -30, -13, -50);
  });
  oval(-11, -76, 5.5, 5.5, FUR);
  oval(11, -76, 5.5, 5.5, FUR);
  oval(0, -65, 15.5, 14, FUR);
  oval(0, -60, 7.5, 5.6, '#b98a5e');
  oval(0, -62.5, 2.6, 1.9, '#17171c');
  oval(-6, -67, 2.1, 2.5, '#ffffff');
  oval(6, -67, 2.1, 2.5, '#ffffff');
  oval(-5.6, -66.6, 1.2, 1.6, '#17171c');
  oval(6.4, -66.6, 1.2, 1.6, '#17171c');
  area('#d8362f', (c) => {
    c.moveTo(-14, -71);
    c.quadraticCurveTo(-12, -84, 0, -84);
    c.quadraticCurveTo(12, -84, 14, -71);
    c.quadraticCurveTo(0, -76, -14, -71);
  });
  limb([[-11, -71], [0, -73.5], [11, -71]], 3.2, '#a4231f');
  oval(mx, my, 8.5, 8, '#8a4b23');
  oval(mx, my, 5, 4.6, '#a9642f');
  limb([[-13, -48], [(hx - 13) / 2 - 5, (hy - 48) / 2 + 1], [hx, hy]], 9.5, FUR);
  if (w < 1) oval(hx, hy - 3, 3.2, 3.2, '#ffffff');
  g.restore();
}

/**
 * 打者（從背後看）：腳底在 (x, y)，s 是大小。
 * swing：0 準備、1 打到球、2 收棒；(tx, ty) 是球棒要掃過的點
 */
export function drawBatter(g, x, y, s, swing, tx, ty, time) {
  const { oval, limb, area } = shape(g);
  const FUR = '#d9a566';
  const SPOT = '#6b4423';
  const breath = Math.sin(time * 3.2) * (swing ? 0 : 2);
  // 球棒：準備時朝上，經過下方掃到打擊點，再收到背後
  const mx = (tx - x) / s;
  const my = (ty - y) / s;
  const poses = [
    [0, 30, -188 + breath, -1.75 + Math.sin(time * 5) * 0.07, 150],
    [0.55, 44, -152, 0.9, 74],
    [1, 58, -148, Math.atan2(my + 148, mx - 58), 168],
    [1.45, 52, -166, -1.15, 92],
    [2, 12, -192, -3.35, 140]
  ];
  let i = 0;
  while (i < poses.length - 2 && poses[i + 1][0] < swing) i++;
  const k = Math.max(0, Math.min(1, (swing - poses[i][0]) / (poses[i + 1][0] - poses[i][0])));
  const [, hx, hy, angle, len] = poses[i].map((v, n) => mix(v, poses[i + 1][n], k));
  const turn = Math.min(1, swing) * 7;

  g.save();
  g.translate(x, y);
  g.scale(s, s);
  oval(4, 2, 58, 9, 'rgba(0,0,0,0.26)');
  // 尾巴
  limb([[-22, -78], [-52, -62], [-62, -26], [-46, -12]], 17, FUR);
  for (const [a, b] of [[-46, -66], [-58, -44], [-59, -24]]) limb([[a - 6, b - 3], [a + 6, b + 3]], 6, SPOT);
  // 腿
  limb([[-16, -84], [-28, -44], [-26, -12]], 31, '#f4f6fb');
  limb([[20, -84], [32, -46], [34, -12]], 31, '#e6eaf4');
  limb([[-26, -20], [-26, -8]], 28, '#1f59b8');
  limb([[34, -20], [34, -8]], 28, '#1f59b8');
  oval(-24, -2, 22, 9, '#1a1d2b');
  oval(38, -2, 22, 9, '#1a1d2b');
  // 球棒在身體前面還是後面
  const bat = () => {
    g.save();
    g.translate(hx, hy);
    g.rotate(angle);
    const wood = g.createLinearGradient(0, -7, 0, 7);
    wood.addColorStop(0, '#f6cf8f');
    wood.addColorStop(0.5, '#d99a4e');
    wood.addColorStop(1, '#9a602a');
    g.fillStyle = wood;
    g.beginPath();
    g.moveTo(-16, -3.2);
    g.lineTo(len * 0.38, -4);
    g.quadraticCurveTo(len * 0.62, -8.5, len - 8, -8.8);
    g.quadraticCurveTo(len + 3, 0, len - 8, 8.8);
    g.quadraticCurveTo(len * 0.62, 8.5, len * 0.38, 4);
    g.lineTo(-16, 3.2);
    g.fill();
    oval(-17, 0, 4, 5.6, '#b87a38');
    g.restore();
  };
  if (swing > 1.5) bat();
  // 身體
  area('#2f74e0', (c) => c.roundRect(-40 + turn, -172, 86, 100, 30));
  area('rgba(0,0,0,0.12)', (c) => c.roundRect(-40 + turn, -96, 86, 24, 12));
  limb([[-34 + turn, -84], [40 + turn, -84]], 9, '#16213f');
  g.fillStyle = '#ffffff';
  g.font = '900 46px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText('7', 2 + turn, -104);
  // 後面那隻手臂
  limb([[-26 + turn, -156], [mix(-26 + turn, hx, 0.55) - 6, mix(-156, hy, 0.5) + 14], [hx - 4, hy + 5]], 20, '#2660c4');
  // 頭：頭盔、耳朵、臉頰
  const hy0 = -204 + breath * 0.6;
  for (const e of [-1, 1]) {
    area('#4a2f1a', (c) => {
      c.moveTo(4 + turn + e * 15, hy0 - 26);
      c.quadraticCurveTo(4 + turn + e * 30, hy0 - 58, 4 + turn + e * 37, hy0 - 40);
      c.quadraticCurveTo(4 + turn + e * 39, hy0 - 22, 4 + turn + e * 32, hy0 - 8);
    });
    oval(4 + turn + e * 31, hy0 - 34, 4.5, 6, '#fff3dc');
  }
  oval(4 + turn, hy0 + 8, 36, 30, FUR);
  for (const e of [-1, 0, 1]) limb([[4 + turn + e * 11, hy0 + 20], [4 + turn + e * 13, hy0 + 33]], 5, SPOT);
  area('#1f59b8', (c) => {
    c.moveTo(-34 + turn, hy0 + 10);
    c.quadraticCurveTo(-36 + turn, hy0 - 38, 4 + turn, hy0 - 40);
    c.quadraticCurveTo(44 + turn, hy0 - 38, 42 + turn, hy0 + 10);
    c.quadraticCurveTo(4 + turn, hy0 + 20, -34 + turn, hy0 + 10);
  });
  oval(-10 + turn, hy0 - 22, 9, 5, 'rgba(255,255,255,0.55)', -0.5);
  limb([[40 + turn, hy0 - 2], [56 + turn, hy0 + 2]], 8, '#17468f');
  // 前面的手臂、手套和球棒
  limb([[34 + turn, -152], [mix(34 + turn, hx, 0.5) + 12, mix(-152, hy, 0.5) + 16], [hx + 2, hy + 2]], 20, '#3a82ee');
  if (swing <= 1.5) bat();
  oval(hx - 5, hy + 2, 10, 9, '#ffffff');
  oval(hx + 7, hy, 10, 9, '#ffffff');
  g.restore();
}
