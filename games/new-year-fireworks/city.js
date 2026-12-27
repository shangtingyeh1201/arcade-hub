/** 跨年夜的台北：星空、遠山、大樓、101、河面和看煙火的人 */
export const WATER = 474; // 河面從這裡開始
export const BASE = 470; // 101 的底部
export const TOWER_X = 180;
// 101 每一節的左右兩邊，跨年那一刻從這裡噴出煙火
export const TIERS = Array.from({ length: 8 }, (_, i) => ({ y: 392 - i * 23, half: 21 - i * 0.7 }));

export function paintCity(g, w, h) {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sky = g.createLinearGradient(0, 0, 0, WATER);
  for (const [k, c] of [[0, '#060a24'], [0.55, '#141a4a'], [0.85, '#372a66'], [1, '#6a3f7c']]) sky.addColorStop(k, c);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, WATER);
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = 0.2 + rnd() * 0.5;
    const s = 0.6 + rnd() * 1.1;
    g.fillRect(rnd() * w, 44 + rnd() * 260, s, s);
  }
  g.globalAlpha = 1;
  // 遠山
  g.fillStyle = '#211c4c';
  g.beginPath();
  g.moveTo(0, WATER);
  for (let x = 0; x <= w; x += 12) g.lineTo(x, 410 - Math.sin(x * 0.021 + 0.6) * 26 - Math.sin(x * 0.06) * 7);
  g.lineTo(w, WATER);
  g.fill();
  // 大樓分前後兩排，101 的位置空出來
  for (const [color, lit, low, high, step] of [['#2a2660', 0.4, 40, 92, 23], ['#1a1846', 0.6, 22, 66, 31]]) {
    for (let x = -6; x < w; x += step) {
      const bw = step * (0.82 + rnd() * 0.3);
      const bh = low + rnd() * (high - low);
      if (Math.abs(x + bw / 2 - TOWER_X) < 34) continue;
      g.fillStyle = color;
      g.fillRect(x, WATER - bh, bw, bh);
      for (let y = WATER - bh + 5; y < WATER - 6; y += 7) {
        for (let k = x + 3; k < x + bw - 4; k += 6) {
          if (rnd() > lit) continue;
          g.fillStyle = rnd() < 0.75 ? 'rgba(255,214,130,0.75)' : 'rgba(150,215,255,0.7)';
          g.fillRect(k, y, 2.6, 3.2);
        }
      }
    }
  }
  // 101
  const trap = (y0, y1, a, b, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(TOWER_X - a, y0);
    g.lineTo(TOWER_X - b, y1);
    g.lineTo(TOWER_X + b, y1);
    g.lineTo(TOWER_X + a, y0);
    g.fill();
  };
  g.fillStyle = '#1d3a56';
  g.fillRect(TOWER_X - 44, BASE - 22, 88, 26);
  trap(BASE, 392, 28, 21, '#235069');
  g.fillStyle = 'rgba(150,235,235,0.35)';
  for (let y = BASE - 70; y < BASE - 24; y += 9) g.fillRect(TOWER_X - 20, y, 40, 2);
  TIERS.forEach(({ y, half }, i) => {
    trap(y, y - 23, half - 4.5, half, i % 2 ? '#2b6076' : '#27566d');
    g.fillStyle = 'rgba(170,240,240,0.28)';
    for (let k = 1; k < 4; k++) g.fillRect(TOWER_X - half + 5, y - 23 + k * 5.2, half * 2 - 10, 1.4);
    g.fillStyle = '#aef5ea';
    g.fillRect(TOWER_X - half, y - 23, half * 2, 1.8);
  });
  g.fillStyle = '#2f6a80';
  g.fillRect(TOWER_X - 9, 188, 18, 20);
  g.fillRect(TOWER_X - 6, 174, 12, 15);
  g.fillStyle = '#5fa9b5';
  g.fillRect(TOWER_X - 1.6, 128, 3.2, 47);
  g.fillStyle = '#ff5a6e';
  g.beginPath();
  g.arc(TOWER_X, 127, 2.6, 0, 7);
  g.fill();
  // 河面
  const water = g.createLinearGradient(0, WATER, 0, h);
  water.addColorStop(0, '#4a3470');
  water.addColorStop(0.35, '#1c1b4a');
  water.addColorStop(1, '#0b0e2a');
  g.fillStyle = water;
  g.fillRect(0, WATER, w, h - WATER);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = rnd() < 0.7 ? 'rgba(255,210,130,0.2)' : 'rgba(150,220,255,0.2)';
    g.fillRect(rnd() * w, WATER + 3 + rnd() * 44, 5 + rnd() * 13, 1.3);
  }
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(0, WATER, w, 1.4);
}

/** 河邊的人群剪影，有人舉手機、有人舉手 */
export function paintCrowd(g, w, h) {
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#070920';
  g.fillRect(0, h - 14, w, 40);
  for (let i = 0; i < 17; i++) {
    const x = i * 22.5 + rnd() * 9 - 4;
    const s = 0.85 + rnd() * 0.4;
    const y = h - 20 - rnd() * 9;
    g.fillStyle = '#070920';
    g.beginPath();
    g.arc(x, y, 8 * s, 0, 7);
    g.fill();
    g.beginPath();
    g.roundRect(x - 13 * s, y + 6 * s, 26 * s, 44, 9 * s);
    g.fill();
    const act = rnd();
    g.strokeStyle = '#070920';
    g.lineWidth = 5.5 * s;
    g.lineCap = 'round';
    if (act < 0.36) {
      g.beginPath();
      g.moveTo(x + 9 * s, y + 12 * s);
      g.lineTo(x + 11 * s, y - 13 * s);
      g.stroke();
      g.fillStyle = '#0d1030';
      g.fillRect(x + 6 * s, y - 27 * s, 10 * s, 16 * s);
      g.fillStyle = '#9fe0ff';
      g.fillRect(x + 7.4 * s, y - 25.4 * s, 7.2 * s, 12.6 * s);
    } else if (act < 0.62) {
      g.beginPath();
      g.moveTo(x - 9 * s, y + 12 * s);
      g.lineTo(x - 15 * s, y - 12 * s);
      g.moveTo(x + 9 * s, y + 12 * s);
      g.lineTo(x + 15 * s, y - 12 * s);
      g.stroke();
    } else if (act < 0.76) {
      g.fillStyle = '#ff7ab0';
      g.beginPath();
      g.arc(x - 6 * s, y - 9 * s, 4.4 * s, 0, 7);
      g.arc(x + 6 * s, y - 9 * s, 4.4 * s, 0, 7);
      g.fill();
    }
  }
}
