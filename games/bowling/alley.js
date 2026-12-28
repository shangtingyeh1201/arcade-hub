import { BALL_R, COM, LANE, SPOTS } from './physics.js';

/**
 * 保齡球館的 3D 畫面：會反光的木頭球道、霓虹招牌、球瓶、掃瓶機
 * 物理的 z 是往球瓶的方向，three.js 的 -z 才是前方，所以這裡都用 -z
 */
const PITCH = 2.1; // 兩條球道中心的距離
const WALL = 17.55; // 招牌的位置
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
const OUTLINE = [[0.03, 0.004], [0.0359, 0.019], [0.0496, 0.0572], [0.0573, 0.0857], [0.0605, 0.1143], [0.058, 0.1492], [0.047, 0.1842], [0.0314, 0.2191], [0.025, 0.2381], [0.0228, 0.254], [0.0237, 0.2762], [0.0266, 0.2985], [0.0306, 0.3207], [0.0323, 0.3429], [0.0305, 0.36], [0.0235, 0.3735], [0.012, 0.3798], [0, 0.381]];

export function createView(THREE, canvas, aspect) {
  const wide = aspect > 0.9;
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = THREE.SRGBColorSpace;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#070512');
  const cam = new THREE.PerspectiveCamera(26, aspect, 0.3, 60);
  const mirror = new THREE.Group(); // 倒影：同樣的東西上下顛倒放在球道下面
  mirror.scale.y = -1;
  scene.add(mirror);
  const trash = [];
  const keep = (x) => {
    trash.push(x);
    return x;
  };
  const sides = wide ? 3 : 1;
  const sharp = gl.capabilities.getMaxAnisotropy();

  // ==================== 圖案 ====================
  function paper(w, h, draw, repeat) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d', { willReadFrequently: true }), w, h);
    const t = keep(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = sharp;
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(...repeat);
    }
    return t;
  }
  let dice = 7;
  const rnd = () => ((dice = (dice * 16807) % 2147483647) - 1) / 2147483646;

  /** 一條一條的木板 */
  function boards(g, w, h, n, tone) {
    const step = w / n;
    for (let i = 0; i < n; i++) {
      let y = -rnd() * h * 0.5;
      while (y < h) {
        const len = h * (0.35 + rnd() * 0.5);
        const l = tone[2] + (rnd() - 0.5) * 9;
        g.fillStyle = `hsl(${tone[0] + (rnd() - 0.5) * 8},${tone[1]}%,${l}%)`;
        g.fillRect(i * step, y, step + 1, len);
        g.fillStyle = 'rgba(30,10,0,.35)';
        g.fillRect(i * step, y, step, 2);
        y += len;
      }
      for (let k = 0; k < 7; k++) {
        g.fillStyle = `rgba(${rnd() > 0.5 ? '60,25,5' : '255,225,180'},${0.05 + rnd() * 0.07})`;
        g.fillRect(i * step + rnd() * step, rnd() * h, 1 + rnd() * 1.5, h * (0.1 + rnd() * 0.4));
      }
      g.fillStyle = 'rgba(25,8,0,.42)';
      g.fillRect(i * step, 0, 1, h);
    }
  }

  const laneWood = paper(512, 1024, (g, w, h) => boards(g, w, h, 39, [30, 58, 62]), [1, 5]);
  const floorWood = paper(512, 512, (g, w, h) => boards(g, w, h, 16, [27, 46, 50]), [6, 2.6]);

  const marks = paper(512, 1024, (g, w, h) => {
    // 7 個箭頭和 10 個圓點，平放在球道上，直的方向會被壓扁所以先拉長
    g.fillStyle = '#3a1604';
    for (let i = -3; i <= 3; i++) {
      const x = w / 2 + (i * w) / 8;
      const y = 70 + Math.abs(i) * 92;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 13, y + 118);
      g.lineTo(x, y + 94);
      g.lineTo(x - 13, y + 118);
      g.fill();
    }
    for (const i of [-4, -3, -2, -1.2, 1.2, 2, 3, 4]) {
      g.beginPath();
      g.ellipse(w / 2 + (i * w) / 10.5, h - 60, 5, 26, 0, 0, 7);
      g.fill();
    }
  });

  const glow = paper(128, 8, (g, w, h) => {
    const f = g.createLinearGradient(0, 0, w, 0);
    f.addColorStop(0, 'rgba(255,255,255,0)');
    f.addColorStop(0.32, 'rgba(255,255,255,.16)');
    f.addColorStop(0.5, 'rgba(255,255,255,1)');
    f.addColorStop(0.68, 'rgba(255,255,255,.16)');
    f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
  });
  const shade = paper(64, 64, (g, w) => {
    const f = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2);
    f.addColorStop(0, 'rgba(0,0,0,.85)');
    f.addColorStop(0.45, 'rgba(0,0,0,.4)');
    f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f;
    g.fillRect(0, 0, w, w);
  });

  /** 霓虹燈管：外圈光暈、中間亮線 */
  function neon(g, color, width, path) {
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = color;
    g.shadowColor = color;
    for (const [blur, wide2] of [[width * 5, 1.5], [width * 2.2, 1.1]]) {
      g.shadowBlur = blur;
      g.lineWidth = width * wide2;
      path(g);
    }
    g.shadowBlur = 0;
    g.strokeStyle = '#fff8ff';
    g.lineWidth = width * 0.42;
    path(g);
  }

  function night(g, w, h) {
    const f = g.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, '#150a3a');
    f.addColorStop(0.55, '#4a1470');
    f.addColorStop(1, '#a81f72');
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < w / 14; i++) {
      g.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.6})`;
      g.fillRect(rnd() * w, rnd() * h * 0.6, 2, 2);
    }
  }
  function pinShape(g, x, y, s) {
    g.beginPath();
    for (const side of [1, -1]) {
      const list = side > 0 ? OUTLINE : [...OUTLINE].reverse();
      list.forEach(([r, hh], i) => (side > 0 && !i ? g.moveTo(x + r * s, y - hh * s) : g.lineTo(x + side * r * s, y - hh * s)));
    }
    g.closePath();
  }

  // 正中間的招牌
  const sign = paper(1024, 464, (g, w, h) => {
    night(g, w, h);
    // 夕陽、遠山和台北 101
    const sun = g.createLinearGradient(0, h * 0.3, 0, h);
    sun.addColorStop(0, '#ffd45e');
    sun.addColorStop(1, '#ff4d8d');
    g.fillStyle = sun;
    g.beginPath();
    g.arc(w / 2, h * 0.86, h * 0.5, Math.PI, 0);
    g.fill();
    g.fillStyle = '#5b176f';
    for (let i = 0; i < 5; i++) g.fillRect(w * 0.2, h * (0.5 + i * 0.085), w * 0.6, 4 + i * 3);
    g.fillStyle = '#1b0b3f';
    g.beginPath();
    g.moveTo(0, h);
    [[0, 0.78], [0.1, 0.62], [0.2, 0.76], [0.3, 0.68], [0.42, 0.84], [0.56, 0.8], [0.7, 0.7], [0.82, 0.6], [0.93, 0.74], [1, 0.66]].forEach(([x, y]) => g.lineTo(x * w, y * h));
    g.lineTo(w, h);
    g.fill();
    g.fillStyle = '#12072e';
    for (let i = 0; i < 40; i++) {
      const bh = h * (0.06 + rnd() * 0.16);
      g.fillRect((i / 40) * w, h - bh, w / 40 + 1, bh);
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = rnd() > 0.4 ? '#ffd27a' : '#7fe9ff';
      g.fillRect(rnd() * w, h * (0.86 + rnd() * 0.13), 4, 5);
    }
    // 兩支交叉的球瓶
    for (const s of [-1, 1]) {
      g.save();
      g.translate(w / 2 + s * w * 0.415, h * 0.7);
      g.rotate(s * 0.22);
      pinShape(g, 0, 0, 640);
      g.fillStyle = '#fff6ec';
      g.fill();
      g.fillStyle = '#ff3b5c';
      g.fillRect(-17, -640 * 0.243, 34, 9);
      g.fillRect(-17, -640 * 0.267, 34, 9);
      g.restore();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 118px ${FONT}`;
    neon(g, '#ff3fa4', 13, (c) => c.strokeText('好運保齡球館', w / 2, h * 0.33, w * 0.72));
    g.font = `italic 900 54px ${FONT}`;
    neon(g, '#21e6ff', 6, (c) => c.strokeText('LUCKY BOWL', w / 2, h * 0.6));
  });

  // 兩邊的招牌：球、星星和線條
  const panel = paper(512, 232, (g, w, h) => {
    night(g, w, h);
    neon(g, '#21e6ff', 7, (c) => {
      c.beginPath();
      c.arc(w * 0.3, h * 0.5, h * 0.27, 0, 7);
      c.stroke();
    });
    neon(g, '#ffd23f', 5, (c) => {
      for (const [x, y, s] of [[0.72, 0.3, 30], [0.9, 0.62, 20], [0.55, 0.74, 16]]) {
        c.beginPath();
        for (let i = 0; i <= 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const r = i % 2 ? s * 0.42 : s;
          c.lineTo(w * x + Math.cos(a) * r, h * y + Math.sin(a) * r);
        }
        c.stroke();
      }
    });
    neon(g, '#ff3fa4', 5, (c) => {
      for (const y of [0.4, 0.5, 0.6]) {
        c.beginPath();
        c.moveTo(0, h * y);
        c.lineTo(w * 0.14, h * y);
        c.stroke();
      }
    });
    g.fillStyle = '#0b0524';
    for (const [x, y] of [[0.27, 0.4], [0.33, 0.38], [0.31, 0.5]]) {
      g.beginPath();
      g.arc(w * x, h * y, 7, 0, 7);
      g.fill();
    }
  });

  const pinSkin = paper(8, 512, (g, w, h) => {
    g.fillStyle = '#fffdf8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d3122e';
    for (const [a, b] of [[0.2305, 0.241], [0.2555, 0.266]]) g.fillRect(0, h * (1 - b / 0.381), w, (h * (b - a)) / 0.381);
    g.fillStyle = 'rgba(90,80,70,.22)';
    g.fillRect(0, h * 0.975, w, h * 0.025);
  });

  /** 大理石花紋的球，正面有三個指孔 */
  function marble(base, veins) {
    return paper(1024, 512, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.lineCap = 'round';
      for (let i = 0; i < 90; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const c = [(rnd() - 0.5) * 420, (rnd() - 0.5) * 190, (rnd() - 0.5) * 420, (rnd() - 0.5) * 190, (rnd() - 0.5) * 480, (rnd() - 0.5) * 220];
        g.strokeStyle = veins[i % veins.length];
        g.globalAlpha = 0.12 + rnd() * 0.4;
        g.lineWidth = 2 + rnd() * rnd() * 44;
        for (const o of [-w, 0, w]) {
          g.beginPath();
          g.moveTo(x + o, y);
          g.bezierCurveTo(x + o + c[0], y + c[1], x + o + c[2], y + c[3], x + o + c[4], y + c[5]);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      for (const [x, y, r] of [[0.47, 0.4, 19], [0.53, 0.4, 19], [0.5, 0.56, 23]]) {
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.beginPath();
        g.arc(w * x, h * y + 2, r + 3, 0, 7);
        g.fill();
        g.fillStyle = '#04030a';
        g.beginPath();
        g.arc(w * x, h * y, r, 0, 7);
        g.fill();
      }
    });
  }

  // ==================== 光澤 ====================
  /** 光澤圖：一顆打好光的球，瓶子和球照著它上色，比真的算燈光快很多 */
  function gloss(base, lights) {
    return paper(256, 256, (g, w) => {
      g.fillStyle = base[2];
      g.fillRect(0, 0, w, w);
      const f = g.createRadialGradient(w * 0.42, w * 0.32, w * 0.05, w * 0.5, w * 0.5, w * 0.52);
      f.addColorStop(0, base[0]);
      f.addColorStop(0.55, base[1]);
      f.addColorStop(1, base[2]);
      g.fillStyle = f;
      g.fillRect(0, 0, w, w);
      for (const [x, y, rx, ry, turn, color, soft] of lights) {
        g.save();
        g.translate(x * w, y * w);
        g.rotate(turn);
        g.scale(1, ry / rx);
        const l = g.createRadialGradient(0, 0, rx * w * soft, 0, 0, rx * w);
        l.addColorStop(0, color);
        l.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
        g.fillStyle = l;
        g.fillRect(-w, -w * 2, w * 2, w * 4);
        g.restore();
      }
    });
  }
  const pinGloss = gloss(['#ffffff', '#f1ecf6', '#8f86ab'], [
    [0.06, 0.5, 0.2, 0.46, 0, 'rgba(255,60,160,.55)', 0.1],
    [0.95, 0.5, 0.2, 0.46, 0, 'rgba(40,200,255,.55)', 0.1],
    [0.5, 0.97, 0.42, 0.16, 0, 'rgba(210,130,60,.55)', 0.1],
    [0.36, 0.26, 0.1, 0.2, 0.3, 'rgba(255,255,255,1)', 0.45]
  ]);
  const ballGloss = gloss(['#ffffff', '#c9c9d6', '#3a3650'], []);
  const shine = gloss(['#000000', '#000000', '#000000'], [
    [0.5, 0.95, 0.44, 0.16, 0, 'rgba(180,110,60,.4)', 0.05],
    [0.05, 0.52, 0.17, 0.42, 0, 'rgba(255,60,160,.85)', 0.1],
    [0.95, 0.52, 0.17, 0.42, 0, 'rgba(40,200,255,.85)', 0.1],
    [0.5, 0.2, 0.3, 0.07, 0, 'rgba(255,255,255,.95)', 0.55],
    [0.36, 0.36, 0.05, 0.05, 0, 'rgba(255,255,255,.7)', 0.1]
  ]);
  const steelGloss = gloss(['#ffffff', '#a9b0c6', '#2c2b42'], [
    [0.5, 0.62, 0.6, 0.06, 0, 'rgba(20,18,40,.6)', 0.1],
    [0.5, 0.28, 0.5, 0.06, 0, 'rgba(255,255,255,.9)', 0.1]
  ]);

  // ==================== 球道 ====================
  /** 平放的長條；每一段可以有不同的亮度和透明度 */
  function strip(x, w, z0, z1, y, stops, material, uv = 1) {
    const n = stops.length;
    const pos = [];
    const col = [];
    const tex = [];
    const idx = [];
    stops.forEach(([k, r, g, b, a = 1], i) => {
      const z = z0 + (z1 - z0) * k;
      pos.push(x - w / 2, y, -z, x + w / 2, y, -z);
      col.push(r, g, b, a, r, g, b, a);
      tex.push(0, k * uv, 1, k * uv);
      if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    });
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    geo.setIndex(idx);
    return new THREE.Mesh(geo, material);
  }
  const flat = (o) => keep(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true, ...o }));

  const laneMat = flat({ map: laneWood, transparent: true, depthWrite: false });
  const markMat = flat({ map: marks, transparent: true, depthWrite: false });
  const darkMat = flat({ side: THREE.DoubleSide });
  const glowMat = flat({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const laneLight = [[0, 0.62, 0.55, 0.52, 0.86], [0.12, 0.5, 0.44, 0.46, 0.8], [0.45, 0.34, 0.29, 0.36, 0.72], [0.75, 0.52, 0.44, 0.46, 0.7], [0.88, 1, 0.93, 0.86, 0.72], [1, 1.25, 1.18, 1.08, 0.76]];
  const LEDS = [];

  for (let k = -sides; k <= sides; k++) {
    const x = k * PITCH;
    const lane = strip(x, LANE.half * 2, 0, LANE.deck, 0, laneLight, laneMat);
    lane.renderOrder = 1;
    scene.add(lane);
    if (Math.abs(k) < 2) {
      const m = strip(x, LANE.half * 2, 1.7, 5.2, 0.001, [[0, 0.8, 0.8, 0.8], [1, 0.8, 0.8, 0.8]], markMat);
      m.renderOrder = 2;
      scene.add(m);
    }
    for (const s of [-1, 1]) {
      // 溝：三段斜面拼成半圓
      const e = LANE.half;
      const g = LANE.gutter;
      const cut = [[0, 0], [0.12, -0.05], [0.5, -0.085], [0.88, -0.05], [1, 0]];
      const tone = [0.14, 0.05, 0.08, 0.2];
      const pos = [];
      const col = [];
      const idx = [];
      cut.forEach(([u, y], i) => {
        const c = tone[Math.min(3, i)];
        for (const [z, l] of [[0, 1], [9, 0.55], [LANE.deck, 1.6]]) {
          pos.push(x + s * (e + u * g), y, -z);
          col.push(c * l, c * l * 0.95, c * l * 1.35, 1);
        }
        if (i < 4) for (let j = 0; j < 2; j++) idx.push(i * 3 + j, i * 3 + j + 1, i * 3 + j + 3, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3);
      });
      const geo = keep(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
      geo.setIndex(idx);
      scene.add(new THREE.Mesh(geo, darkMat));
      // 溝邊的燈條
      const c = s < 0 ? [1, 0.12, 0.55] : [0.1, 0.78, 1];
      const led = strip(x + s * (LANE.wall - 0.004), 0.3, 0, LANE.deck, 0.022, [[0, ...c], [0.5, ...c.map((v) => v * 0.75)], [1, ...c]], glowMat);
      led.renderOrder = 4;
      scene.add(led);
      LEDS.push(led);
    }
    // 兩條球道中間的蓋板
    const cap = strip(x + PITCH / 2, PITCH - LANE.wall * 2 + 0.07, 0, LANE.deck + 0.9, 0.012, [[0, 0.055, 0.04, 0.12], [0.5, 0.024, 0.018, 0.06], [1, 0.08, 0.06, 0.15]], darkMat);
    scene.add(cap);
    if (k === -sides) {
      const c2 = cap.clone();
      c2.position.x = -PITCH;
      scene.add(c2);
    }
  }
  const across = PITCH * (sides * 2 + 2);
  // 助走區和犯規線
  const floorMat = flat({ map: floorWood });
  scene.add(strip(0, across, -7, 0, -0.002, [[0, 0.42, 0.36, 0.42], [0.55, 0.78, 0.68, 0.7], [0.97, 0.66, 0.56, 0.6], [1, 0.6, 0.5, 0.55]], floorMat));
  scene.add(strip(0, across, -0.05, 0.012, 0.001, [[0, 0.02, 0.01, 0.03], [1, 0.02, 0.01, 0.03]], darkMat));
  // 後面的洞和黑布
  const hole = keep(new THREE.MeshBasicMaterial({ color: '#08060f' }));
  const back = new THREE.Mesh(keep(new THREE.PlaneGeometry(across, 1.4)), hole);
  back.position.set(0, 0.45, -LANE.pit - 0.2);
  scene.add(back);
  const pit = new THREE.Mesh(keep(new THREE.PlaneGeometry(across, 1.2)), hole);
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(0, -0.24, -LANE.deck - 0.6);
  scene.add(pit);

  // ==================== 招牌和牆 ====================
  const signMat = keep(new THREE.MeshBasicMaterial({ map: sign }));
  const panelMat = keep(new THREE.MeshBasicMaterial({ map: panel }));
  const board = keep(new THREE.PlaneGeometry(PITCH, 0.95));
  const wallMat = keep(new THREE.MeshBasicMaterial({ color: '#0d0920' }));
  const tubes = [];
  for (const home of [scene, mirror]) {
    for (let k = -sides - 1; k <= sides + 1; k++) {
      const m = new THREE.Mesh(board, k ? panelMat : signMat);
      m.position.set(k * PITCH, 0.76 + 0.475, -WALL);
      home.add(m);
    }
    const wall = new THREE.Mesh(keep(new THREE.PlaneGeometry(across + 4, 4)), wallMat);
    wall.position.set(0, 1.7 + 2, -WALL - 0.02);
    home.add(wall);
    // 牆上三條霓虹燈管
    [[1.76, 1, 0.75, 0.2], [2.02, 1, 0.12, 0.55], [2.28, 0.1, 0.78, 1]].forEach(([y, r, g, b]) => {
      const mat = keep(new THREE.MeshBasicMaterial({ map: glow, color: new THREE.Color(r, g, b), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      const t = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.2, across + 4)), mat);
      t.rotation.z = Math.PI / 2;
      t.position.set(0, y, -WALL + 0.02);
      home.add(t);
      tubes.push(mat);
    });
  }

  // ==================== 球瓶 ====================
  function pinShapeGeo(around, rows) {
    const curve = new THREE.SplineCurve(OUTLINE.map(([r, y]) => new THREE.Vector2(r, y)));
    const list = [new THREE.Vector2(0, 0), new THREE.Vector2(0.0258, 0), ...curve.getPoints(rows)];
    const geo = keep(new THREE.LatheGeometry(list.map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), around));
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / 0.381);
    geo.translate(0, -COM, 0);
    return geo;
  }
  const pinMat = keep(new THREE.MeshMatcapMaterial({ map: pinSkin, matcap: pinGloss }));
  const pinGeo = pinShapeGeo(26, 38);
  const pins = new THREE.InstancedMesh(pinGeo, pinMat, 10);
  const ghosts = new THREE.InstancedMesh(pinGeo, pinMat, 10);
  const spots = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.3, 0.3)), keep(new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, opacity: 0.6 })), 11);
  for (const m of [pins, ghosts, spots]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  spots.renderOrder = 3;
  scene.add(pins, spots);
  mirror.add(ghosts);
  // 隔壁球道站著不動的瓶
  const still = [];
  const M = new THREE.Matrix4();
  for (let k = -sides; k <= sides; k++) if (k) for (const [x, z] of SPOTS) still.push([k * PITCH + x, z]);
  const lowPin = pinShapeGeo(14, 20);
  for (const home of [scene, mirror]) {
    const m = new THREE.InstancedMesh(lowPin, pinMat, still.length);
    still.forEach(([x, z], i) => m.setMatrixAt(i, M.makeTranslation(x, COM, -z)));
    m.frustumCulled = false;
    home.add(m);
  }

  // ==================== 球 ====================
  const skins = [
    marble('#1d1c8c', ['#3f6bff', '#8c4bff', '#0b0b46', '#5fd4ff', '#ff5fc4']),
    marble('#a31227', ['#ff5a3d', '#ffb24a', '#4c0412', '#ff2e55', '#ffd98a'])
  ];
  const ballMat = keep(new THREE.MeshMatcapMaterial({ map: skins[0], matcap: ballGloss }));
  const shineMat = keep(new THREE.MeshMatcapMaterial({ matcap: shine, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const ballGeo = keep(new THREE.SphereGeometry(BALL_R, 40, 28));
  const ball = new THREE.Mesh(ballGeo, ballMat);
  const ghostBall = new THREE.Mesh(ballGeo, ballMat);
  const coat = new THREE.Mesh(ballGeo, shineMat); // 亮光漆：不跟著球轉
  coat.scale.setScalar(1.004);
  coat.renderOrder = 6;
  scene.add(coat);
  scene.add(ball);
  mirror.add(ghostBall);

  // 瞄準用的虛線
  const dash = paper(16, 128, (g, w, h) => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(3, 10, w - 6, h * 0.55, 5);
    g.fill();
  }, [1, 16]);
  const guideMat = keep(new THREE.MeshBasicMaterial({ map: dash, transparent: true, depthWrite: false, opacity: 0.8, color: '#fff27a' }));
  const GUIDE = 40;
  const guideGeo = keep(new THREE.BufferGeometry());
  guideGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GUIDE * 6), 3));
  guideGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(GUIDE * 4), 2));
  guideGeo.setIndex(Array.from({ length: GUIDE - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const guide = new THREE.Mesh(guideGeo, guideMat);
  guide.frustumCulled = false;
  guide.renderOrder = 5;
  scene.add(guide);

  // ==================== 掃瓶機 ====================
  const steel = keep(new THREE.MeshMatcapMaterial({ matcap: steelGloss }));
  const stripes = paper(256, 32, (g, w, h) => {
    g.fillStyle = '#ffcf2e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17131f';
    for (let x = -h; x < w; x += 32) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + h, 0);
      g.lineTo(x + h + 16, 0);
      g.lineTo(x + 16, h);
      g.fill();
    }
  });
  const bar = new THREE.Group();
  const face = new THREE.Mesh(keep(new THREE.BoxGeometry(1.46, 0.2, 0.05)), keep(new THREE.MeshBasicMaterial({ map: stripes })));
  bar.add(face);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(keep(new THREE.BoxGeometry(0.05, 1.3, 0.05)), steel);
    arm.position.set(s * 0.7, 0.72, 0);
    bar.add(arm);
  }
  scene.add(bar);
  const deck = new THREE.Mesh(keep(new THREE.BoxGeometry(1.3, 0.09, 1.1)), steel);
  deck.position.set(0, 1.5, -LANE.head - 0.42);
  scene.add(deck);

  const Q = new THREE.Quaternion();
  const P = new THREE.Vector3();
  const ONE = new THREE.Vector3(1, 1, 1);
  const LAY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  let mood = 0;

  return {
    gl,
    resize(w, h, ratio) {
      gl.setPixelRatio(ratio);
      gl.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    },
    /** 第 i 支瓶放在哪裡；up 是物理的姿勢 [w, x, y, z] */
    pin(i, on, x = 0, y = 0, z = 0, w = 1, a = 0, b = 0, c = 0) {
      if (!on) {
        pins.setMatrixAt(i, HIDE);
        ghosts.setMatrixAt(i, HIDE);
        spots.setMatrixAt(i, HIDE);
        return;
      }
      M.compose(P.set(x, y, -z), Q.set(-a, -b, c, w), ONE);
      pins.setMatrixAt(i, M);
      ghosts.setMatrixAt(i, y < 0 ? HIDE : M);
      const flatOn = z < LANE.deck && Math.abs(x) < LANE.half && y < 0.5;
      const s = Math.max(0.2, 1 - y);
      spots.setMatrixAt(i, flatOn ? M.compose(P.set(x, 0.002, -z), LAY, ONE.set(s, s, s)) : HIDE);
      ONE.set(1, 1, 1);
    },
    ball(on, x = 0, y = 0, z = 0, w = 1, a = 0, b = 0, c = 0) {
      ball.visible = coat.visible = ghostBall.visible = on;
      if (on) {
        ball.position.set(x, y, -z);
        ball.quaternion.set(-a, -b, c, w);
        coat.position.copy(ball.position);
        ghostBall.position.copy(ball.position);
        ghostBall.quaternion.copy(ball.quaternion);
        ghostBall.visible = y > 0 && z > 0;
      }
      spots.setMatrixAt(10, on && y > BALL_R - 0.01 && z < LANE.deck ? M.compose(P.set(x, 0.0025, -z), LAY, ONE.set(1.15, 1.15, 1)) : HIDE);
      ONE.set(1, 1, 1);
    },
    /** 換球的顏色：連續全倒會變成火紅色 */
    skin(hot) {
      const t = skins[hot ? 1 : 0];
      if (ballMat.map !== t) ballMat.map = t;
    },
    /** 掃瓶機：y 高度、z 位置；lift 是放瓶機的高度 */
    machine(y, z, lift) {
      bar.position.set(0, y, -z);
      deck.position.y = lift;
    },
    /** 瞄準線：list 是球會經過的 [x, z]；空的就不顯示 */
    guide(list, fade = 1) {
      guide.visible = !!list?.length;
      if (!guide.visible) return;
      guideMat.opacity = 0.75 * fade;
      const pos = guideGeo.attributes.position;
      const uv = guideGeo.attributes.uv;
      for (let i = 0; i < GUIDE; i++) {
        const f = (i / (GUIDE - 1)) * (list.length - 1);
        const k = Math.min(list.length - 2, Math.floor(f));
        const x = list[k][0] + (list[k + 1][0] - list[k][0]) * (f - k);
        const z = list[k][1] + (list[k + 1][1] - list[k][1]) * (f - k);
        pos.setXYZ(i * 2, x - 0.016, 0.004, -z);
        pos.setXYZ(i * 2 + 1, x + 0.016, 0.004, -z);
        uv.setXY(i * 2, 0, z / 12);
        uv.setXY(i * 2 + 1, 1, z / 12);
      }
      pos.needsUpdate = uv.needsUpdate = true;
    },
    camera(x, y, z, look, fov = 26) {
      cam.position.set(x, y, -z);
      cam.lookAt(x, look[0], -look[1]);
      if (cam.fov !== fov) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
      cam.updateMatrixWorld();
    },
    /** 世界的一點在畫面上的位置（0～1） */
    where(x, y, z) {
      P.set(x, y, -z).project(cam);
      return [P.x / 2 + 0.5, 0.5 - P.y / 2];
    },
    /** 全倒的時候燈光一起閃 */
    party(v, t) {
      if (!v && !mood) return;
      mood = v;
      const f = v * (0.5 + 0.5 * Math.sin(t * 22));
      signMat.color.setScalar(1 + f * 1.3);
      panelMat.color.setRGB(1 + v * 0.9 * (0.5 + 0.5 * Math.sin(t * 13)), 1 + v * 0.9 * (0.5 + 0.5 * Math.sin(t * 13 + 2)), 1 + v * 0.9 * (0.5 + 0.5 * Math.sin(t * 13 + 4)));
      tubes.forEach((m, i) => (m.opacity = 1 - v * (0.5 + 0.5 * Math.sin(t * 16 + i * 2.1))));
      glowMat.opacity = 1 - 0.55 * f;
    },
    /** 在背景準備好所有畫法，準備的時候畫面不會停住 */
    prepare: () => (gl.compileAsync ? gl.compileAsync(scene, cam) : Promise.resolve()),
    render() {
      pins.instanceMatrix.needsUpdate = ghosts.instanceMatrix.needsUpdate = spots.instanceMatrix.needsUpdate = true;
      gl.render(scene, cam);
    },
    destroy() {
      for (const x of trash) x.dispose();
      for (const m of [pins, ghosts, spots]) m.dispose();
      gl.dispose();
      gl.forceContextLoss?.();
    }
  };
}
