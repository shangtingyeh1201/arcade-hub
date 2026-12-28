/** 阿里山小火車的圖：山景、鐵軌、車站、火車和車站的標誌 */
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';

/** 八個車站：顏色和圖案都不一樣，分不清顏色的人也看得懂 */
export const LINES = [
  { id: 'sun', name: '日出', c: '#f04438', d: '#a91f18' },
  { id: 'tree', name: '神木', c: '#22a957', d: '#0f6a33' },
  { id: 'cloud', name: '雲海', c: '#2f8cf0', d: '#15529c' },
  { id: 'flower', name: '櫻花', c: '#ff7eb6', d: '#c13f7c' },
  { id: 'bento', name: '便當', c: '#ffc52e', d: '#b97e00' },
  { id: 'owl', name: '貓頭鷹', c: '#9a6334', d: '#5c3513' },
  { id: 'berry', name: '愛玉', c: '#8e5be8', d: '#55289f' },
  { id: 'tea', name: '高山茶', c: '#17b8ae', d: '#0a736d' }
];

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
const poly = (g, pts, c) => {
  g.fillStyle = c;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};

/** 白底圓牌加圖案，半徑 r；車站屋頂和火車頭上面都用這個 */
export function drawBadge(g, x, y, r, line, gold = false) {
  const { id, c, d } = LINES[line];
  g.save();
  g.translate(x, y);
  g.scale(r / 12, r / 12);
  oval(g, 0, 0, 13.2, 13.2, gold ? '#8a5a00' : d);
  oval(g, 0, 0, 11.4, 11.4, gold ? '#ffe680' : '#fffdf5');
  g.lineCap = g.lineJoin = 'round';
  if (id === 'sun') {
    g.strokeStyle = c;
    g.lineWidth = 2.2;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      g.moveTo(Math.cos(a) * 6.6, Math.sin(a) * 6.6);
      g.lineTo(Math.cos(a) * 8.8, Math.sin(a) * 8.8);
    }
    g.stroke();
    oval(g, 0, 0, 4.7, 4.7, c);
  } else if (id === 'tree') {
    round(g, -1.5, 4, 3, 5, 1, '#8a5a2c');
    poly(g, [[0, -9], [5, -2.4], [-5, -2.4]], c);
    poly(g, [[0, -5.6], [6.4, 2], [-6.4, 2]], c);
    poly(g, [[0, -1.6], [7.8, 6], [-7.8, 6]], c);
  } else if (id === 'cloud') {
    oval(g, -4, 1.6, 4.4, 4, c);
    oval(g, 4.2, 1.8, 4, 3.8, c);
    oval(g, 0.4, -1.8, 5.2, 5, c);
    round(g, -7, 1.6, 14, 4.2, 2.1, c);
  } else if (id === 'flower') {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      oval(g, Math.cos(a) * 4.7, Math.sin(a) * 4.7, 4.1, 3.3, c, a);
    }
    oval(g, 0, 0, 2.3, 2.3, '#ffe066');
  } else if (id === 'bento') {
    round(g, -8, -6, 16, 12, 2.6, '#b3271e');
    round(g, -6.6, -4.6, 6.4, 9.2, 1.4, '#ffffff');
    round(g, 0.8, -4.6, 5.8, 4.2, 1.2, c);
    round(g, 0.8, 0.5, 5.8, 4.1, 1.2, '#4fb04a');
    oval(g, -3.4, 0, 1.6, 1.6, '#f04438');
  } else if (id === 'owl') {
    poly(g, [[-7, -8], [-1, -5], [-6, -1]], c);
    poly(g, [[7, -8], [1, -5], [6, -1]], c);
    oval(g, 0, 1, 7.2, 7.6, c);
    oval(g, -3, -1.2, 3.1, 3.1, '#fff');
    oval(g, 3, -1.2, 3.1, 3.1, '#fff');
    oval(g, -2.7, -1.2, 1.5, 1.5, '#23160c');
    oval(g, 2.7, -1.2, 1.5, 1.5, '#23160c');
    poly(g, [[-1.4, 1.4], [1.4, 1.4], [0, 4]], '#ffb52e');
  } else if (id === 'berry') {
    // 一杯愛玉
    poly(g, [[-6.4, -5], [6.4, -5], [4.6, 8], [-4.6, 8]], c);
    poly(g, [[-5.7, -1], [5.7, -1], [4.4, 7], [-4.4, 7]], '#ffd34d');
    g.strokeStyle = c;
    g.lineWidth = 1.9;
    g.beginPath();
    g.moveTo(1, -2);
    g.lineTo(4, -9);
    g.stroke();
  } else {
    // 一心二葉
    g.strokeStyle = d;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, 8);
    g.lineTo(0, -1);
    g.stroke();
    oval(g, -4.4, 0.6, 5, 2.6, c, 0.75);
    oval(g, 4.4, 0.6, 5, 2.6, c, -0.75);
    oval(g, 0, -4.4, 2.3, 4.8, c);
  }
  g.restore();
}

// 由低到高四種山景：[地面, 較深的地面, 樹, 樹影, 小路]
const LOOKS = [
  { a: '#b9dc7c', b: '#86bd55', tree: ['#4fa648', '#3c8b3b', '#6cbb4f'], spot: '#a3cd68' },
  { a: '#a2d08c', b: '#63a566', tree: ['#2f8a55', '#247347', '#49a564'], spot: '#8bc07c' },
  { a: '#8fc0a0', b: '#4c8b7a', tree: ['#1f7058', '#195c4a', '#33896a'], spot: '#79ad92' },
  { a: '#ffd9a3', b: '#b887a8', tree: ['#3c5a78', '#2f4966', '#54708c'], spot: '#efc09a' }
];

function cedar(g, x, y, k, c, dark) {
  oval(g, x + 4 * k, y + 1, 9 * k, 3.6 * k, 'rgba(20,40,30,.22)');
  round(g, x - 1.6 * k, y - 5 * k, 3.2 * k, 6 * k, 1, '#7a5230');
  for (const [w, top, low] of [[9.5, -17, -3], [7.8, -23, -10], [5.8, -29, -17]]) {
    poly(g, [[x, y + top * k], [x + w * k, y + low * k], [x - w * k, y + low * k]], c);
    poly(g, [[x, y + top * k], [x + w * k, y + low * k], [x + w * 0.1 * k, y + low * k]], dark);
  }
}
function bush(g, x, y, k, c, dark) {
  oval(g, x + 2 * k, y + 1, 10 * k, 4 * k, 'rgba(20,40,30,.2)');
  oval(g, x, y - 5 * k, 8.5 * k, 7.5 * k, dark);
  oval(g, x - 1.5 * k, y - 6.5 * k, 6.8 * k, 5.8 * k, c);
  oval(g, x - 3 * k, y - 9 * k, 2.6 * k, 1.8 * k, 'rgba(255,255,255,.25)');
}

/** 整張不會動的地圖：山坡、茶園、樹、鐵軌 */
export function drawLand(g, W, H, net, look, seed) {
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(seed * 97 + 13);
  const L = LOOKS[look];
  const land = g.createLinearGradient(0, 0, 0, H);
  land.addColorStop(0, L.a);
  land.addColorStop(1, L.b);
  g.fillStyle = land;
  g.fillRect(0, 0, W, H);
  // 一層一層的山坡
  for (let i = 0; i < 6; i++) {
    const y = 60 + i * 108 + rnd() * 30;
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.1)' : 'rgba(20,60,40,.07)';
    g.beginPath();
    g.moveTo(-10, y);
    g.bezierCurveTo(W * 0.3, y - 50 + rnd() * 60, W * 0.6, y + 60 - rnd() * 50, W + 10, y - 20 + rnd() * 40);
    g.lineTo(W + 10, y + 74);
    g.bezierCurveTo(W * 0.6, y + 110, W * 0.3, y + 40, -10, y + 84);
    g.fill();
  }
  for (let i = 0; i < 34; i++) oval(g, rnd() * W, rnd() * H, 6 + rnd() * 16, 3 + rnd() * 7, L.spot, rnd() - 0.5);

  const pts = net.legs.flatMap((l) => l.pts.filter((_, i) => i % 5 === 0));
  const ends = Object.values(net.nodes).filter((n) => n.end !== undefined);
  const free = (x, y, r) => pts.every((p) => Math.hypot(p.x - x, p.y - y) > r) && ends.every((n) => Math.abs(n.x - x) > r + 14 || Math.abs(n.y - y) > r + 22);
  // 茶園：一排一排的
  if (look === 1 || look === 0) {
    for (let k = 0, n = 0; k < 60 && n < 3; k++) {
      const x = 40 + rnd() * (W - 80);
      const y = 90 + rnd() * (H - 170);
      if (!free(x, y, 44)) continue;
      n++;
      g.save();
      g.beginPath();
      g.ellipse(x, y, 36, 28, 0, 0, 7);
      g.clip();
      g.fillStyle = '#7fb84f';
      g.fillRect(x - 40, y - 30, 80, 60);
      g.lineWidth = 5;
      for (let j = -4; j <= 4; j++) {
        g.strokeStyle = '#4b9440';
        g.beginPath();
        g.moveTo(x - 42, y + j * 9 + 6);
        g.quadraticCurveTo(x, y + j * 9 - 8, x + 42, y + j * 9 + 6);
        g.stroke();
      }
      g.restore();
    }
  }
  // 小溪
  if (look === 2) {
    g.strokeStyle = '#7fd0dc';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-10, 596);
    g.bezierCurveTo(60, 560, 40, 640, 130, 650);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.6)';
    g.lineWidth = 2;
    g.stroke();
  }

  // 鐵軌：碎石、枕木、鐵條
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const trace = (l) => {
    g.beginPath();
    l.pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  };
  for (const [w, c] of [[22, 'rgba(40,50,30,.2)'], [18, '#c9b797'], [15, '#ddcdaf']]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    for (const l of net.legs) {
      trace(l);
      g.stroke();
    }
  }
  g.lineCap = 'butt';
  g.strokeStyle = '#7d5a3c';
  g.lineWidth = 2.6;
  g.beginPath();
  for (const l of net.legs) {
    for (let i = 2; i < l.pts.length; i += 4) {
      const p = l.pts[i];
      const [s, c] = [Math.sin(p.a) * 6.6, Math.cos(p.a) * 6.6];
      g.moveTo(p.x - s, p.y + c);
      g.lineTo(p.x + s, p.y - c);
    }
  }
  g.stroke();
  for (const [o, w, c] of [[0.5, 2.6, '#4c525c'], [0, 1.2, '#dfe5ec']]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    for (const side of [-3.9, 3.9]) {
      for (const l of net.legs) {
        g.beginPath();
        l.pts.forEach((p, i) => {
          const x = p.x - Math.sin(p.a) * side;
          const y = p.y + Math.cos(p.a) * side + o;
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        });
        g.stroke();
      }
    }
  }

  // 樹：由遠到近，不要種在鐵軌上
  const trees = [];
  for (let i = 0; i < 700 && trees.length < 74; i++) {
    const x = rnd() * W;
    const y = 66 + rnd() * (H - 60);
    const k = 0.72 + rnd() * 0.42;
    // 樹有高度，樹頂也不能擋到上面的鐵軌
    if (!free(x, y, 17) || !free(x, y - 13 * k, 18) || !free(x, y - 25 * k, 16)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, (t.y - y) * 1.5) < 15)) continue;
    trees.push({ x, y, k, c: L.tree[Math.floor(rnd() * 3)], pine: rnd() < (look ? 0.86 : 0.42), pink: look !== 2 && rnd() < 0.12 });
  }
  trees.sort((a, b) => a.y - b.y);
  for (const t of trees) {
    if (t.pink) bush(g, t.x, t.y, t.k * 1.1, '#ffb0d0', '#e57fae');
    else if (t.pine) cedar(g, t.x, t.y, t.k, t.c, 'rgba(10,40,30,.22)');
    else bush(g, t.x, t.y, t.k, t.c, L.tree[1]);
  }

  // 出發的隧道
  const s = net.nodes.s;
  g.fillStyle = look === 3 ? '#7a5b72' : '#5c7a4c';
  g.beginPath();
  g.ellipse(s.x, H + 14, 66, 46, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#8f8a80';
  g.beginPath();
  g.arc(s.x, H - 6, 23, Math.PI, 0);
  g.lineTo(s.x + 23, H);
  g.lineTo(s.x - 23, H);
  g.fill();
  g.strokeStyle = '#6a655c';
  g.lineWidth = 1.4;
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i * Math.PI) / 8;
    g.beginPath();
    g.moveTo(s.x + Math.cos(a) * 16, H - 6 + Math.sin(a) * 16);
    g.lineTo(s.x + Math.cos(a) * 23, H - 6 + Math.sin(a) * 23);
    g.stroke();
  }
  g.fillStyle = '#1b1712';
  g.beginPath();
  g.arc(s.x, H - 6, 15.5, Math.PI, 0);
  g.lineTo(s.x + 15.5, H);
  g.lineTo(s.x - 15.5, H);
  g.fill();
}

/** 車站：木造小站，屋頂是車站的顏色；中心在鐵軌的終點 */
export function drawStation(g, w, h, line) {
  const { c, d } = LINES[line];
  const x = w / 2;
  oval(g, x, h - 5, 25, 5, 'rgba(20,30,20,.28)');
  round(g, x - 22, h - 10, 44, 6, 2, '#b8ad9a');
  round(g, x - 18, h - 33, 36, 24, 2, '#f3dfb8');
  g.fillStyle = 'rgba(120,80,30,.25)';
  for (let i = 0; i < 5; i++) g.fillRect(x - 18, h - 29 + i * 5, 36, 1);
  // 火車開進去的門
  g.fillStyle = '#33241a';
  g.beginPath();
  g.roundRect(x - 9, h - 27, 18, 20, [9, 9, 0, 0]);
  g.fill();
  round(g, x - 17, h - 26, 6, 8, 1, '#8fd3e8');
  round(g, x + 11, h - 26, 6, 8, 1, '#8fd3e8');
  poly(g, [[x - 25, h - 30], [x - 15, h - 47], [x + 15, h - 47], [x + 25, h - 30]], d);
  poly(g, [[x - 25, h - 32], [x - 15, h - 48], [x + 15, h - 48], [x + 25, h - 32]], c);
  g.strokeStyle = 'rgba(255,255,255,.28)';
  g.lineWidth = 1.2;
  g.beginPath();
  for (let i = -2; i <= 2; i++) {
    g.moveTo(x + i * 6, h - 48);
    g.lineTo(x + i * 10, h - 32);
  }
  g.stroke();
}

/** 火車從上面看，車頭朝右。part 0 車頭、1 車廂；gold 是日出特快車 */
export function drawCar(g, w, h, line, part, gold) {
  const c = gold ? '#ffcf33' : LINES[line].c;
  const d = gold ? '#a86f00' : LINES[line].d;
  g.translate(w / 2, h / 2);
  round(g, -13.5, -7.2, 28, 17, 4, 'rgba(20,20,20,.24)');
  if (part) {
    round(g, -13.5, -8, 27, 16, 4, d);
    round(g, -12.3, -7, 24.6, 13, 3.4, c);
    round(g, -10.5, -4.6, 21, 7.6, 3, 'rgba(255,255,255,.34)');
    for (const x of [-7, 0, 7]) round(g, x - 1.4, -2.4, 2.8, 3.2, 1, d);
    return;
  }
  // 黑色鍋爐、煙囪、駕駛室
  round(g, -14.5, -8, 29, 16, 4, '#23262d');
  round(g, -2, -5.4, 16, 10.8, 5, '#3a3f4a');
  round(g, -1, -4, 14, 3, 1.5, 'rgba(255,255,255,.3)');
  oval(g, 8.5, 0, 3.4, 3.4, '#15171b');
  oval(g, 8.5, 0, 1.9, 1.9, '#6d7280');
  oval(g, 2.5, 0, 2, 2, '#e5b53c');
  round(g, 13, -6, 3, 12, 1.5, '#e23b2e');
  oval(g, 15, 0, 1.8, 2.4, '#fff4b0');
  round(g, -14.5, -8.6, 13, 17.2, 3.4, d);
  round(g, -13.4, -7.4, 10.8, 14.6, 2.6, c);
  round(g, -12, -5.6, 8, 4, 2, 'rgba(255,255,255,.4)');
}

/** 一朵霧，飄過山頭 */
export function drawMist(g, w, h) {
  for (const [x, y, r] of [[0.3, 0.55, 0.3], [0.5, 0.42, 0.36], [0.7, 0.56, 0.3], [0.45, 0.66, 0.3]]) {
    const m = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, h * r * 1.5);
    m.addColorStop(0, 'rgba(255,255,255,.75)');
    m.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = m;
    g.fillRect(0, 0, w, h);
  }
}

export function write(g, str, x, y, size, color, align = 'center', weight = 900) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = color;
  g.fillText(str, x, y);
}
