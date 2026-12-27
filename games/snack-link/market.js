/** 夜市背景：小吃連走以後就會慢慢露出來 */
export function paintMarket(g, w, h) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sky = g.createLinearGradient(0, 0, 0, h);
  for (const [k, c] of [[0, '#151238'], [0.45, '#2e1d57'], [0.8, '#5a2c5e'], [1, '#3a1d3f']]) sky.addColorStop(k, c);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 46; i++) {
    g.globalAlpha = 0.25 + rnd() * 0.5;
    g.fillRect(rnd() * w, 46 + rnd() * 150, 1.4, 1.4);
  }
  g.globalAlpha = 1;
  // 遠處的樓房
  for (let x = -8; x < w; x += 34) {
    const bh = 70 + rnd() * 80;
    g.fillStyle = '#241a4a';
    g.fillRect(x, 300 - bh, 30, bh + 40);
    for (let y = 308 - bh; y < 300; y += 11) {
      for (let k = x + 5; k < x + 26; k += 9) {
        if (rnd() > 0.5) continue;
        g.fillStyle = 'rgba(255,205,120,0.6)';
        g.fillRect(k, y, 4, 5);
      }
    }
  }
  const glow = g.createRadialGradient(w / 2, 390, 20, w / 2, 390, 260);
  glow.addColorStop(0, 'rgba(255,190,90,0.5)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = glow;
  g.fillRect(0, 130, w, h - 130);
  // 兩排燈籠
  for (const [y0, sag, n, off] of [[84, 26, 7, 0], [150, 30, 6, 26]]) {
    g.strokeStyle = '#120d2c';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-6, y0);
    g.quadraticCurveTo(w / 2, y0 + sag * 2, w + 6, y0);
    g.stroke();
    for (let i = 0; i < n; i++) {
      const x = off + 26 + i * 52;
      const k = x / w;
      const y = y0 + sag * 4 * k * (1 - k) + 14;
      const halo = g.createRadialGradient(x, y, 3, x, y, 26);
      halo.addColorStop(0, 'rgba(255,120,70,0.55)');
      halo.addColorStop(1, 'rgba(255,120,70,0)');
      g.fillStyle = halo;
      g.fillRect(x - 26, y - 26, 52, 52);
      g.fillStyle = i % 2 ? '#ffb02e' : '#f0453a';
      g.beginPath();
      g.ellipse(x, y, 11, 9.5, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,240,190,0.55)';
      g.beginPath();
      g.ellipse(x, y, 4, 9, 0, 0, 7);
      g.fill();
      g.fillStyle = '#3a1520';
      g.fillRect(x - 5, y - 11.5, 10, 3);
      g.fillRect(x - 5, y + 8.5, 10, 3);
    }
  }
  // 三個攤位
  const stalls = [
    [-14, 246, 120, '#e8463c', '珍奶'],
    [122, 232, 116, '#2f9e6b', '雞排'],
    [254, 246, 122, '#3b76d6', '刈包']
  ];
  for (const [x, y, sw, color, name] of stalls) {
    g.fillStyle = '#33201f';
    g.fillRect(x + 4, y + 40, 6, 200);
    g.fillRect(x + sw - 10, y + 40, 6, 200);
    g.fillStyle = '#ffdf9a';
    g.fillRect(x + 8, y + 62, sw - 16, 96);
    g.fillStyle = 'rgba(180,90,30,0.28)';
    g.fillRect(x + 8, y + 62, sw - 16, 14);
    // 攤位裡的架子和食物
    for (let i = 0; i < 5; i++) {
      g.fillStyle = ['#d8542f', '#e9a53a', '#7bbf5b', '#b5652a', '#f2d06b'][i];
      g.beginPath();
      g.arc(x + 20 + i * ((sw - 40) / 4), y + 146, 9, Math.PI, 0);
      g.fill();
    }
    g.fillStyle = color;
    g.fillRect(x + 2, y + 146, sw - 4, 76);
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.beginPath();
    g.roundRect(x + sw / 2 - 34, y + 160, 68, 40, 6);
    g.fill();
    g.fillStyle = color;
    g.font = '900 26px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(name, x + sw / 2, y + 189);
    // 條紋遮雨棚
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      const a = x - 4 + (i * (sw + 8)) / stripes;
      const b = x - 4 + ((i + 1) * (sw + 8)) / stripes;
      g.fillStyle = i % 2 ? '#fff4e0' : color;
      g.beginPath();
      g.moveTo(a + 8 - (i * 16) / stripes, y + 26);
      g.lineTo(b + 8 - ((i + 1) * 16) / stripes, y + 26);
      g.lineTo(b, y + 58);
      g.arc((a + b) / 2, y + 58, (b - a) / 2, 0, Math.PI);
      g.fill();
    }
  }
  // 地面和逛街的人
  const floor = g.createLinearGradient(0, 466, 0, h);
  floor.addColorStop(0, '#6b3a4e');
  floor.addColorStop(1, '#2a1733');
  g.fillStyle = floor;
  g.fillRect(0, 466, w, h - 466);
  for (let i = 0; i < 9; i++) {
    const x = 14 + i * 42 + rnd() * 10;
    const s = 0.9 + rnd() * 0.35;
    g.fillStyle = '#1c1030';
    g.beginPath();
    g.arc(x, 440 - rnd() * 8, 11 * s, 0, 7);
    g.fill();
    g.beginPath();
    g.roundRect(x - 15 * s, 452, 30 * s, 60, 12);
    g.fill();
  }
}
