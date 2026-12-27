/**
 * 夜間棒球場。攝影機固定在本壘後方，只會轉動和拉近拉遠，
 * 所以整座球場先畫成一張環景圖，比賽時直接貼上去，手機也不會卡。
 * 世界座標是公尺：x 往右、y 往上、z 往中外野，本壘在原點。
 */
export const CAM_Y = 1.9;
export const CAM_Z = -4.2;
export const WALL_H = 3;
const FAIR = Math.PI / 4;

/** 某個方向的全壘打牆有多遠：中間 122、兩邊 99 公尺；界外的看台比較近 */
export function wallAt(a) {
  const k = Math.abs(a);
  if (k <= FAIR) return 99 + 23 * Math.cos(2 * a);
  return Math.min(99, 17 / Math.sin(k - FAIR + 0.0001));
}

/** 看台在離牆 d 公尺處的高度 */
export const standAt = (d) => 3.4 + Math.max(0, Math.min(32, d - 3)) * 0.56;

// 打中會加分的看板：a 是方向，r 是離牆多遠
export const SIGNS = [
  { name: '珍奶', a: -0.45, half: 0.085, back: 9, y0: 7.5, y1: 27, color: '#ffcf8a', ink: '#5b2c12' },
  { name: '雞排', a: 0.45, half: 0.085, back: 9, y0: 7.5, y1: 27, color: '#ffe066', ink: '#a5281b' },
  { name: '計分板', a: 0, half: 0.125, back: 19, y0: 13.5, y1: 34, color: '#10192c', ink: '#ffb02e' }
];

/** 世界座標 → 環景角度：u 往右、v 往下，d 是距離 */
export function project(x, y, z) {
  const dz = z - CAM_Z;
  const d = Math.hypot(x, dz);
  return { u: Math.atan2(x, dz), v: (CAM_Y - y) / d, d: Math.hypot(d, y - CAM_Y) };
}

/** 把球場畫到 g：一個弧度是 f 個單位，正前方的地平線在 (cu, cv) */
export function paintStadium(g, f, cu, cv, w, h) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const U = (u) => cu + u * f;
  const V = (v) => cv + v * f;
  const at = (x, y, z) => {
    const p = project(x, y, z);
    return [U(p.u), V(p.v)];
  };
  const polar = (a, r, y) => at(Math.sin(a) * r, y, Math.cos(a) * r);
  const fill = (pts, color) => {
    g.fillStyle = color;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  const A = [];
  for (let a = -1.45; a <= 1.451; a += 0.025) A.push(a);
  /** 兩圈之間的環狀區域 */
  const ring = (inner, outer, color, list = A) => fill([...list.map(outer), ...[...list].reverse().map(inner)], color);

  // 夜空、星星、月亮
  const sky = g.createLinearGradient(0, V(-1.1), 0, V(-0.06));
  sky.addColorStop(0, '#0a1030');
  sky.addColorStop(0.6, '#1d2560');
  sky.addColorStop(1, '#5b3f86');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 150; i++) {
    g.globalAlpha = 0.25 + rnd() * 0.6;
    const s = 0.7 + rnd() * 1.3;
    g.fillRect(U(-1.4 + rnd() * 2.8), V(-1.4 + rnd() * 1.1), s, s);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#fff3cf';
  g.beginPath();
  g.arc(U(0.36), V(-0.74), f * 0.05, 0, 7);
  g.fill();
  g.fillStyle = '#121a4a';
  g.beginPath();
  g.arc(U(0.385), V(-0.757), f * 0.044, 0, 7);
  g.fill();

  // 遠山、大樓和 101
  const hill = [[U(-1.5), V(0)]];
  for (let u = -1.5; u <= 1.51; u += 0.05) hill.push([U(u), V(-0.2 - 0.05 * Math.sin(u * 5 + 1) - 0.03 * Math.sin(u * 13))]);
  hill.push([U(1.5), V(0)]);
  fill(hill, '#241f55');
  for (let u = -1.45; u < 1.45; u += 0.052) {
    const top = 0.17 + rnd() * 0.12;
    g.fillStyle = rnd() < 0.5 ? '#2b2a63' : '#332f70';
    g.fillRect(U(u), V(-top), f * 0.046, f * top);
    g.fillStyle = '#ffd98a';
    for (let i = 0; i < 9; i++) if (rnd() < 0.55) g.fillRect(U(u + 0.006 + (i % 3) * 0.013), V(-top + 0.012 + Math.floor(i / 3) * 0.018), f * 0.005, f * 0.007);
  }
  {
    const u = -0.235;
    const seg = 0.031;
    fill([[U(u - 0.034), V(-0.1)], [U(u - 0.026), V(-0.225)], [U(u + 0.026), V(-0.225)], [U(u + 0.034), V(-0.1)]], '#2f6f7d');
    for (let i = 0; i < 8; i++) {
      const y = -0.225 - i * seg;
      const k = 1 - i * 0.035;
      fill([[U(u - 0.021 * k), V(y)], [U(u - 0.029 * k), V(y - seg)], [U(u + 0.029 * k), V(y - seg)], [U(u + 0.021 * k), V(y)]], i % 2 ? '#3d93a0' : '#358493');
      g.fillStyle = '#c8fff2';
      g.fillRect(U(u - 0.029 * k), V(y - seg), f * 0.058 * k, f * 0.0035);
    }
    g.fillStyle = '#4aa7b2';
    g.fillRect(U(u - 0.011), V(-0.505), f * 0.022, f * 0.034);
    g.fillRect(U(u - 0.003), V(-0.565), f * 0.006, f * 0.065);
    g.fillStyle = '#ff5a6e';
    g.fillRect(U(u - 0.004), V(-0.57), f * 0.008, f * 0.009);
  }

  // 燈塔
  for (const u of [-1.12, -0.62, 0.62, 1.12]) {
    g.fillStyle = '#4b5284';
    g.fillRect(U(u - 0.005), V(-0.42), f * 0.01, f * 0.36);
    const glow = g.createRadialGradient(U(u), V(-0.45), 1, U(u), V(-0.45), f * 0.2);
    glow.addColorStop(0, 'rgba(255,250,220,0.85)');
    glow.addColorStop(0.3, 'rgba(255,246,205,0.25)');
    glow.addColorStop(1, 'rgba(255,246,205,0)');
    g.fillStyle = glow;
    g.fillRect(U(u - 0.2), V(-0.65), f * 0.4, f * 0.4);
    g.fillStyle = '#39406e';
    g.fillRect(U(u - 0.05), V(-0.485), f * 0.1, f * 0.07);
    g.fillStyle = '#fffbe6';
    for (let i = 0; i < 15; i++) {
      g.beginPath();
      g.arc(U(u - 0.038 + (i % 5) * 0.019), V(-0.471 + Math.floor(i / 5) * 0.02), f * 0.0072, 0, 7);
      g.fill();
    }
  }

  // 看台：一排一排的觀眾
  ring((a) => polar(a, wallAt(a) + 3, 3.4), (a) => polar(a, wallAt(a) + 35, standAt(35) + 1.6), '#2a2f58');
  for (let i = 0; i < 15; i++) {
    const d = 3 + i * 2.13;
    ring((a) => polar(a, wallAt(a) + d, standAt(d)), (a) => polar(a, wallAt(a) + d + 1.1, standAt(d + 1.1) + 0.25), i % 2 ? '#353b6b' : '#3d4478');
  }
  const shirts = ['#ff6b5e', '#ffd23f', '#6ed1ff', '#ffffff', '#7be08a', '#ff9f43', '#d79bff', '#ff8fb8'];
  const row = [];
  for (let i = 0; i < 15; i++) {
    const d = 4 + i * 2.13;
    for (let a = -1.44; a < 1.44; a += 1.15 / (wallAt(a) + d)) if (rnd() < 0.8) row.push([a + (rnd() - 0.5) * 0.007, d + rnd() * 0.6]);
  }
  for (let i = row.length - 1; i >= 0; i--) {
    const [a, d] = row[i];
    const [x, y] = polar(a, wallAt(a) + d, standAt(d) + 0.9);
    if (x < -4 || x > w + 4 || y < -4 || y > h + 4) continue;
    const s = f / (wallAt(a) + d + 4);
    g.fillStyle = shirts[Math.floor(rnd() * shirts.length)];
    g.fillRect(x - s * 0.36, y, s * 0.72, s * 0.9);
    g.fillStyle = rnd() < 0.5 ? '#f3c9a2' : '#3a2a2a';
    g.beginPath();
    g.arc(x, y - s * 0.12, s * 0.32, 0, 7);
    g.fill();
  }

  // 看板
  for (const s of SIGNS) {
    const r = wallAt(s.a) + s.back;
    const [x0, y0] = polar(s.a - s.half, r, s.y1);
    const [x1, y1] = polar(s.a + s.half, r, s.y0);
    const bw = x1 - x0;
    const bh = y1 - y0;
    g.fillStyle = '#1b2147';
    g.fillRect(x0 + bw * 0.16, y1, bw * 0.07, bh * 0.5);
    g.fillRect(x0 + bw * 0.77, y1, bw * 0.07, bh * 0.5);
    g.fillStyle = '#e8edff';
    g.beginPath();
    g.roundRect(x0 - bw * 0.03, y0 - bw * 0.03, bw * 1.06, bh + bw * 0.06, bw * 0.06);
    g.fill();
    g.fillStyle = s.color;
    g.beginPath();
    g.roundRect(x0, y0, bw, bh, bw * 0.05);
    g.fill();
    if (s.name === '計分板') continue;
    g.save();
    g.translate(x0 + bw / 2, y0 + bh * 0.4);
    g.scale(bh / 100, bh / 100);
    if (s.name === '珍奶') {
      fill([[-20, -30], [20, -30], [15, 34], [-15, 34]], '#b9794a');
      fill([[-19, -18], [19, -18], [15, 34], [-15, 34]], '#d9a06c');
      g.fillStyle = '#ffffff';
      g.fillRect(-23, -35, 46, 6);
      fill([[4, -52], [11, -50], [3, -30], [-3, -30]], '#ff5a6e');
      g.fillStyle = '#3a1c10';
      for (const [x, y] of [[-9, 28], [0, 29], [9, 27], [-5, 20], [5, 20], [-10, 13], [10, 14]]) {
        g.beginPath();
        g.arc(x, y, 4, 0, 7);
        g.fill();
      }
    } else {
      g.fillStyle = '#c9731c';
      g.beginPath();
      g.moveTo(-6, -42);
      g.bezierCurveTo(26, -52, 40, -18, 27, 6);
      g.bezierCurveTo(20, 26, -18, 26, -27, 6);
      g.bezierCurveTo(-40, -16, -30, -44, -6, -42);
      g.fill();
      g.fillStyle = '#e79a3a';
      for (const [x, y, k] of [[-12, -22, 9], [8, -28, 8], [15, -6, 9], [-8, 2, 9], [1, -14, 7]]) {
        g.beginPath();
        g.arc(x, y, k, 0, 7);
        g.fill();
      }
      fill([[-24, 4], [24, 4], [17, 36], [-17, 36]], '#ffffff');
      g.fillStyle = '#e0362f';
      for (const x of [-17, -5, 7]) g.fillRect(x, 5, 6, 30);
    }
    g.restore();
    g.fillStyle = s.ink;
    g.font = `900 ${bh * 0.2}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(s.name, x0 + bw / 2, y1 - bh * 0.055);
  }

  // 草地：一圈深一圈淺
  g.fillStyle = '#2f9a4c';
  g.fillRect(0, V(0.075), w, h);
  ring(() => [w / 2, h * 3], (a) => polar(a, wallAt(a) - 0.2, 0), '#2f9a4c');
  for (let r = 6; r < 118; r += 17) ring((a) => polar(a, Math.min(r, wallAt(a) - 1), 0), (a) => polar(a, Math.min(r + 8.5, wallAt(a) - 0.5), 0), '#38a957');
  ring((a) => polar(a, wallAt(a) - 5.5, 0), (a) => polar(a, wallAt(a) - 0.1, 0), '#b7703c');
  // 全壘打牆
  ring((a) => polar(a, wallAt(a), 0), (a) => polar(a, wallAt(a), WALL_H), '#14457a');
  ring((a) => polar(a, wallAt(a), WALL_H - 0.35), (a) => polar(a, wallAt(a), WALL_H), '#ffd23f');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const ads = ['蚵仔煎', '小籠包', '芒果冰', '加油', '鳳梨酥', '全壘打', '車輪餅', '加油', '地瓜球', '滷肉飯', '刈包'];
  ads.forEach((name, i) => {
    const a = (i - 5) * 0.15;
    const [x, y] = polar(a, wallAt(a), 1.35);
    g.font = `900 ${(f / (wallAt(a) + 4)) * 2}px sans-serif`;
    g.fillStyle = i % 2 ? '#ffffff' : '#ffe066';
    g.fillText(name, x, y);
  });

  // 內野紅土、草皮、壘包
  const dirt = [];
  for (let i = 0; i <= 60; i++) {
    const t = (i / 60) * Math.PI * 2;
    dirt.push([Math.cos(t) * 29, 18.4 + Math.sin(t) * 29]);
  }
  const flat = (pts, color) => fill(pts.map(([x, z]) => at(x, 0, Math.max(z, CAM_Z + 0.9))), color);
  flat(dirt.filter(([x, z]) => z > Math.abs(x) - 4), '#c07a42');
  const side = (n, from, to) => Array.from({ length: n + 1 }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n]);
  const lawn = (k, color) => flat([...side(12, [0, 19.4 - k], [k, 19.4]), ...side(12, [k, 19.4], [0, 19.4 + k]), ...side(12, [0, 19.4 + k], [-k, 19.4]), ...side(12, [-k, 19.4], [0, 19.4 - k])], color);
  lawn(17, '#33a052');
  lawn(11.5, '#3bb05c');
  const disc = (x, z, r, color, y = 0) => {
    const pts = [];
    for (let i = 0; i < 40; i++) pts.push(at(x + Math.cos(i * 0.157) * r, y, Math.max(z + Math.sin(i * 0.157) * r, CAM_Z + 0.9)));
    fill(pts, color);
  };
  disc(0, 0, 5, '#c07a42');
  disc(0, 18.4, 2.8, '#c98549');
  disc(0, 18.4, 1.7, '#d59457', 0.22);
  // 界線
  for (const s of [-1, 1]) {
    const line = [];
    for (let r = 1.2; r < 98; r *= 1.18) line.push([s * r, r]);
    flat([...line.map(([x, z]) => [x - 0.05 - z * 0.0016, z]), ...line.reverse().map(([x, z]) => [x + 0.05 + z * 0.0016, z])], '#ffffff');
  }
  for (const [x, z] of [[19.4, 19.4], [-19.4, 19.4], [0, 38.8]]) flat([[x - 0.35, z], [x, z + 0.35], [x + 0.35, z], [x, z - 0.35]], '#ffffff');
  // 打擊區與本壘板
  const strip = (x0, z0, x1, z1) => flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 'rgba(255,255,255,0.85)');
  for (const s of [-1, 1]) {
    strip(s * 0.5, -1.1, s * 0.56, 0.95);
    strip(s * 1.6, -1.1, s * 1.66, 0.95);
    strip(s * 0.5, 0.9, s * 1.66, 0.97);
  }
  flat([[-0.24, 0.22], [0.24, 0.22], [0.24, -0.02], [0, -0.26], [-0.24, -0.02]], '#ffffff');
}
