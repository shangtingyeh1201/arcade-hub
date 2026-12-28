/** 釣蝦場的圖：池子、泰國蝦、吳郭魚、浮標、釣竿和烤蝦 */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
export const POND = { x: 14, y: 92, w: 332, h: 392 };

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

/** 不會動的背景：鐵皮屋、招牌、對面的客人、池子和吧台 */
export function drawHall(g, W, H) {
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(19);
  const wall = g.createLinearGradient(0, 0, 0, POND.y);
  wall.addColorStop(0, '#20303c');
  wall.addColorStop(1, '#35505a');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, POND.y);
  for (let x = 0; x < W; x += 9) {
    g.fillStyle = x % 18 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.14)';
    g.fillRect(x, 0, 4.5, POND.y);
  }
  // 日光燈
  for (const x of [22, 262]) {
    g.shadowColor = '#d8fff0';
    g.shadowBlur = 16;
    round(g, x, 48, 76, 4, 2, '#f2fffa');
    g.shadowBlur = 0;
  }
  // 招牌
  g.shadowColor = '#ff5a3c';
  g.shadowBlur = 14;
  round(g, 108, 43, 144, 25, 7, '#c8281e');
  g.shadowBlur = 0;
  g.strokeStyle = '#ffd45e';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(110, 45, 140, 21, 6);
  g.stroke();
  g.font = `900 16px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff3c4';
  g.fillText('釣蝦場 24H', 180, 56);
  // 對面的客人
  const shirt = ['#c96a4b', '#5d8cc0', '#d9b24a', '#6fa56d', '#a272b5'];
  [24, 74, 132, 228, 288, 338].forEach((x, i) => {
    round(g, x - 11, 83, 22, 18, 7, shirt[i % 5]);
    oval(g, x, 77, 6.6, 7, '#e9bd92');
    g.fillStyle = ['#2a211c', '#5a3d2a', '#8d8880'][i % 3];
    g.beginPath();
    g.arc(x, 75.6, 7, Math.PI, 0);
    g.fill();
    g.strokeStyle = 'rgba(30,24,20,.8)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x + 8, 87);
    g.lineTo(x + 16 - (i % 2) * 34, 112 + (i % 3) * 6);
    g.stroke();
  });
  // 池子邊的磁磚
  round(g, 0, POND.y - 8, W, POND.h + 24, 0, '#8fb3b5');
  for (let x = 0; x < W; x += 14) {
    round(g, x + 0.7, POND.y - 7.5, 12.6, 9, 1.5, rnd() > 0.7 ? '#4d9aa8' : '#6fb4bd');
    round(g, x + 0.7, POND.y + POND.h - 1, 12.6, 14, 1.5, rnd() > 0.7 ? '#4d9aa8' : '#6fb4bd');
  }
  for (let y = POND.y; y < POND.y + POND.h; y += 14) {
    round(g, 0, y + 0.7, 13, 12.6, 1.5, rnd() > 0.7 ? '#4d9aa8' : '#6fb4bd');
    round(g, W - 13, y + 0.7, 13, 12.6, 1.5, rnd() > 0.7 ? '#4d9aa8' : '#6fb4bd');
  }
  // 水
  g.save();
  g.beginPath();
  g.roundRect(POND.x, POND.y, POND.w, POND.h, 6);
  g.clip();
  const water = g.createLinearGradient(0, POND.y, 0, POND.y + POND.h);
  water.addColorStop(0, '#3d8a86');
  water.addColorStop(0.45, '#2b7472');
  water.addColorStop(1, '#1d5a5e');
  g.fillStyle = water;
  g.fillRect(POND.x, POND.y, POND.w, POND.h);
  // 池底隱約看得到的磁磚
  g.strokeStyle = 'rgba(190,240,225,.07)';
  g.lineWidth = 1.5;
  g.beginPath();
  for (let x = POND.x; x < W; x += 30) {
    g.moveTo(x, POND.y);
    g.lineTo(x + (x - W / 2) * 0.12, POND.y + POND.h);
  }
  for (let y = POND.y, d = 20; y < POND.y + POND.h; y += d, d += 1.6) {
    g.moveTo(POND.x, y);
    g.lineTo(POND.x + POND.w, y);
  }
  g.stroke();
  // 燈管和招牌映在水面
  for (const [x, w, c] of [[24, 72, '225,255,244'], [264, 72, '225,255,244'], [112, 136, '255,110,80']]) {
    const f = g.createLinearGradient(0, POND.y, 0, POND.y + 118);
    f.addColorStop(0, `rgba(${c},.34)`);
    f.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = f;
    for (let i = 0; i < 15; i++) {
      const y = POND.y + 3 + i * 7.6;
      g.fillRect(x + Math.sin(i * 1.9) * 6 + i * 0.6, y, w - i * 1.2, 3.4);
    }
  }
  const edge = g.createLinearGradient(0, POND.y, 0, POND.y + 16);
  edge.addColorStop(0, 'rgba(0,20,24,.4)');
  edge.addColorStop(1, 'rgba(0,20,24,0)');
  g.fillStyle = edge;
  g.fillRect(POND.x, POND.y, POND.w, 16);
  g.restore();
  // 吧台
  const wood = g.createLinearGradient(0, 497, 0, H);
  wood.addColorStop(0, '#a26a38');
  wood.addColorStop(1, '#6d421d');
  g.fillStyle = wood;
  g.fillRect(0, 497, W, H - 497);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,210,150' : '50,22,4'},${0.05 + rnd() * 0.08})`;
    g.fillRect(rnd() * W, 500 + rnd() * (H - 500), 40 + rnd() * 120, 1.4);
  }
  g.fillStyle = 'rgba(255,230,180,.35)';
  g.fillRect(0, 497, W, 2);
}

/**
 * 水面上晃動的光紋：陽光或燈光照進水裡會變成一格一格的網子。
 * 隨機撒一些點，離「最近的兩個點一樣遠」的地方最亮，先算成小圖再放大。
 */
export function drawLight(g, W, H) {
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(57);
  const w = 150;
  const h = Math.round((w * H) / W);
  const dots = Array.from({ length: 58 }, () => [rnd() * w, rnd() * h]);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const q = c.getContext('2d', { willReadFrequently: true });
  const img = q?.createImageData?.(w, h);
  if (!img?.data) return; // 沒有光紋也能玩
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const wx = x + Math.sin(y * 0.16) * 2.6;
      const wy = y * 1.25 + Math.sin(x * 0.13) * 2.6;
      let a = 1e9;
      let b = 1e9;
      for (const [px, py] of dots) {
        const d = (px - wx) ** 2 + (py * 1.25 - wy) ** 2;
        if (d < a) {
          b = a;
          a = d;
        } else if (d < b) b = d;
      }
      const k = Math.max(0, 1 - (Math.sqrt(b) - Math.sqrt(a)) / 4.2);
      const i = (y * w + x) * 4;
      img.data[i] = 214;
      img.data[i + 1] = 255;
      img.data[i + 2] = 240;
      img.data[i + 3] = k * k * 235;
    }
  }
  q.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, W, H);
}

/**
 * 泰國蝦，從上面看，頭朝右；k 是大小倍率
 * big 是公蝦：兩隻很長的藍色大螯。swim 是划水的節奏
 */
export function drawShrimp(g, k, swim, { big = false, king = false, red = false, curl = 0 } = {}) {
  g.save();
  g.scale(k, k);
  g.lineCap = g.lineJoin = 'round';
  const shell = red ? ['#ff9a5e', '#e8542a', '#b8330f'] : king ? ['#b9d6cf', '#5f8f94', '#2f5a68'] : ['#c3cdb4', '#7f9480', '#4d6660'];
  const claw = red ? '#e0461f' : king ? '#2f7dff' : big ? '#2b62c4' : '#5a7a78';
  // 觸鬚
  g.strokeStyle = red ? 'rgba(230,90,40,.9)' : 'rgba(205,140,90,.85)';
  g.lineWidth = 0.9;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(17, s * 2);
    g.bezierCurveTo(28, s * (5 + swim), 30, s * (16 + swim * 3), 10, s * (23 + swim * 3));
    g.stroke();
    g.beginPath();
    g.moveTo(17, s * 1.4);
    g.quadraticCurveTo(29, s * 2, 36, s * (7 - swim * 2));
    g.stroke();
  }
  // 走路的腳
  g.strokeStyle = shell[1];
  g.lineWidth = 1.2;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(8 - i * 3.6, s * 4);
      g.lineTo(9 - i * 4.4 + Math.sin(swim * 5 + i) * 1.2, s * 10);
      g.stroke();
    }
  }
  // 大螯：公蝦的又長又藍
  g.strokeStyle = claw;
  const len = big || king ? 1 : 0.55;
  for (const s of [-1, 1]) {
    g.lineWidth = big || king ? 2.9 : 1.6;
    g.beginPath();
    g.moveTo(10, s * 3.5);
    g.lineTo(15 + 3 * len, s * (6 + 7 * len + swim));
    g.lineTo(15 + 21 * len, s * (4 + 6 * len + swim * 1.4));
    g.stroke();
    g.lineWidth = big || king ? 1.9 : 1.1;
    g.beginPath();
    g.moveTo(15 + 21 * len, s * (4 + 6 * len + swim * 1.4));
    g.lineTo(15 + 29 * len, s * (2.4 + 5 * len + swim));
    g.moveTo(15 + 21 * len, s * (4 + 6 * len + swim * 1.4));
    g.lineTo(15 + 29 * len, s * (6 + 5 * len + swim * 1.6));
    g.stroke();
  }
  // 腹部一節一節
  for (let i = 5; i >= 0; i--) {
    const f = i / 5;
    const x = -2 - i * 4.3 + curl * f * f * 7;
    const y = curl * f * f * 17 + Math.sin(swim + i * 0.5) * 0.5;
    oval(g, x, y, 4.2, 6 - i * 0.62, i % 2 ? shell[1] : shell[0], curl * f * 0.9);
    g.strokeStyle = shell[2];
    g.lineWidth = 0.7;
    g.stroke();
  }
  // 尾扇
  const tx = -27 + curl * 7.5;
  const ty = curl * 18;
  for (const a of [-0.75, -0.35, 0, 0.35, 0.75]) oval(g, tx - Math.cos(a) * 3.4, ty + Math.sin(a) * 5, 4.4, 1.8, king ? '#3f82e8' : red ? '#c93a12' : '#4f7d8c', -a + curl * 0.5);
  // 頭胸
  const f = g.createLinearGradient(0, -7, 0, 7);
  f.addColorStop(0, shell[1]);
  f.addColorStop(0.45, shell[0]);
  f.addColorStop(1, shell[1]);
  g.fillStyle = f;
  g.beginPath();
  g.moveTo(-2, -6.2);
  g.quadraticCurveTo(10, -8, 17, -2.2);
  g.lineTo(23, 0);
  g.lineTo(17, 2.2);
  g.quadraticCurveTo(10, 8, -2, 6.2);
  g.closePath();
  g.fill();
  g.strokeStyle = shell[2];
  g.lineWidth = 0.8;
  g.stroke();
  for (const s of [-1, 1]) oval(g, 15.5, s * 4.4, 1.7, 1.7, '#15151c');
  if (king) {
    // 蝦王的小皇冠
    g.fillStyle = '#ffd23f';
    g.strokeStyle = '#a86c00';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(3, -4.2);
    g.lineTo(9.5, -4.6);
    g.lineTo(7, -2.2);
    g.lineTo(10, 0);
    g.lineTo(7, 2.2);
    g.lineTo(9.5, 4.6);
    g.lineTo(3, 4.2);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

/** 吳郭魚：來搗蛋偷吃餌的 */
export function drawFish(g, k, swim) {
  g.save();
  g.scale(k, k);
  const w = Math.sin(swim * 3) * 3;
  g.fillStyle = '#56666b';
  g.beginPath();
  g.moveTo(-17, 0);
  g.lineTo(-28, -8 + w);
  g.lineTo(-25, w * 0.6);
  g.lineTo(-28, 8 + w);
  g.closePath();
  g.fill();
  const f = g.createLinearGradient(0, -9, 0, 9);
  f.addColorStop(0, '#5f7075');
  f.addColorStop(0.5, '#94a5a2');
  f.addColorStop(1, '#5f7075');
  g.fillStyle = f;
  g.beginPath();
  g.moveTo(21, 0);
  g.quadraticCurveTo(10, -11, -4, -8);
  g.quadraticCurveTo(-14, -5, -18, 0);
  g.quadraticCurveTo(-14, 5, -4, 8);
  g.quadraticCurveTo(10, 11, 21, 0);
  g.fill();
  g.strokeStyle = 'rgba(40,52,56,.6)';
  g.lineWidth = 1.2;
  for (const x of [-9, -3, 3]) {
    g.beginPath();
    g.moveTo(x, -6);
    g.lineTo(x - 1, 6);
    g.stroke();
  }
  oval(g, 13, -4.5, 1.7, 1.7, '#11151a');
  oval(g, 13, 4.5, 1.7, 1.7, '#11151a');
  g.restore();
}

/** 浮標：dip 是沉下去多少，露出水面的部分會變短 */
export function drawFloat(g, x, y, dip, tilt, color) {
  const up = 25 - dip;
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  // 水面下模糊的倒影
  g.globalAlpha = 0.28;
  round(g, -3, 1, 6, 15, 3, color);
  g.globalAlpha = 1;
  if (up > 0.5) {
    g.beginPath();
    g.rect(-14, -60, 28, 60.6);
    g.clip();
    g.translate(0, dip);
    round(g, -4, -25, 8, 26, 4, '#fdfdf6');
    round(g, -4, -25, 8, 9, [4, 4, 0, 0], color);
    round(g, -4, -13, 8, 3.4, 0, '#1f2a30');
    round(g, -4, -7, 8, 4, 0, color);
    round(g, -0.9, -33, 1.8, 9, 0.9, '#ff5a3c');
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.fillRect(-2.6, -23, 1.6, 21);
  }
  g.restore();
}

/** 釣竿和線 */
export function drawRod(g, hx, hy, tx, ty, lx, ly, bend, color) {
  const mx = (hx + tx) / 2 + bend * 14;
  const my = (hy + ty) / 2 - 8 - bend * 10;
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(0,0,0,.22)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(hx + 5, hy + 7);
  g.quadraticCurveTo(mx + 5, my + 16, tx + 4, ty + 26);
  g.stroke();
  const n = 14;
  let px = hx;
  let py = hy;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    const x = (1 - k) * (1 - k) * hx + 2 * k * (1 - k) * mx + k * k * tx;
    const y = (1 - k) * (1 - k) * hy + 2 * k * (1 - k) * my + k * k * ty;
    g.strokeStyle = k < 0.26 ? '#2a2320' : i % 4 === 0 ? '#f1d9a0' : color;
    g.lineWidth = 6.6 - k * 5;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(x, y);
    g.stroke();
    px = x;
    py = y;
  }
  if (lx === undefined) return;
  g.strokeStyle = 'rgba(240,255,250,.75)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(tx, ty);
  g.quadraticCurveTo((tx + lx) / 2, (ty + ly) / 2 + 8 - bend * 8, lx, ly);
  g.stroke();
}

/** 裝蝦的桶子，n 隻 */
export function drawBucket(g, x, y, n, shake) {
  g.save();
  g.translate(x, y);
  g.rotate(shake);
  g.fillStyle = 'rgba(30,14,2,.35)';
  g.beginPath();
  g.ellipse(3, 30, 36, 8, 0, 0, 7);
  g.fill();
  const f = g.createLinearGradient(-32, 0, 32, 0);
  f.addColorStop(0, '#2f86d1');
  f.addColorStop(0.35, '#6bb4ee');
  f.addColorStop(1, '#1d5e9c');
  g.fillStyle = f;
  g.beginPath();
  g.moveTo(-33, -16);
  g.lineTo(-25, 26);
  g.quadraticCurveTo(0, 35, 25, 26);
  g.lineTo(33, -16);
  g.fill();
  oval(g, 0, -16, 33, 10, '#154a7c');
  oval(g, 0, -14, 29, 7.4, '#2b7472');
  const show = Math.min(5, n);
  g.save();
  g.beginPath();
  g.rect(-40, -60, 80, 48);
  g.clip();
  for (let i = 0; i < show; i++) {
    g.save();
    g.translate(-18 + i * 9, -15 + (i % 2) * 3);
    g.rotate(-1.2 + i * 0.35);
    drawShrimp(g, 0.62, i, { big: i % 2 === 0 });
    g.restore();
  }
  g.restore();
  g.strokeStyle = '#8fc8f4';
  g.lineWidth = 2.4;
  g.beginPath();
  g.ellipse(0, -16, 33, 10, 0, 0, Math.PI);
  g.stroke();
  g.restore();
}

/** 收竿以後的鹽烤蝦 */
export function drawGrill(g, W, y, n, t) {
  const glow = g.createRadialGradient(W / 2, y + 60, 10, W / 2, y + 60, 190);
  glow.addColorStop(0, `rgba(255,150,40,${0.75 + 0.1 * Math.sin(t * 9)})`);
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = glow;
  g.fillRect(0, y - 90, W, 300);
  round(g, 30, y + 8, 300, 92, 12, '#3a2d28');
  for (let i = 0; i < 44; i++) {
    const a = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.7);
    oval(g, 44 + ((i * 61) % 272), y + 24 + ((i * 37) % 62), 8, 6, `rgb(${200 + a * 55},${60 + a * 70},20)`);
  }
  g.strokeStyle = '#90887f';
  g.lineWidth = 3;
  for (let x = 40; x < 326; x += 16) {
    g.beginPath();
    g.moveTo(x, y + 8);
    g.lineTo(x, y + 100);
    g.stroke();
  }
  const show = Math.min(7, n);
  for (let i = 0; i < show; i++) {
    const x = 180 + (i - (show - 1) / 2) * 38;
    const k = Math.min(1, Math.max(0, t * 2 - i * 0.18));
    if (!k) continue;
    g.save();
    g.translate(x, y + 54 - (1 - k) * 90);
    g.globalAlpha = k;
    g.rotate(-Math.PI / 2);
    g.strokeStyle = '#e3bd7d';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-62, 0);
    g.lineTo(30, 0);
    g.stroke();
    drawShrimp(g, 1.12, 0, { red: true, big: i % 2 === 0 });
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (let s = 0; s < 12; s++) g.fillRect(-24 + ((s * 17) % 42), -5 + ((s * 7) % 10), 1.5, 1.5);
    g.restore();
  }
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(255,255,255,.25)';
  g.lineWidth = 5;
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.45 + i * 0.27) % 1;
    g.globalAlpha = 0.5 * (1 - p);
    g.beginPath();
    g.moveTo(90 + i * 62, y - p * 70);
    g.quadraticCurveTo(102 + i * 62, y - 14 - p * 70, 90 + i * 62, y - 28 - p * 70);
    g.stroke();
  }
  g.globalAlpha = 1;
}
