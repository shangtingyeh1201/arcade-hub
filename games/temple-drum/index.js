import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 廟會打鼓 (Temple Drum)
 * - 音符落到圈圈時，左邊敲大鼓、右邊敲銅鑼，兩個一起來就兩手一起敲
 * - 敲得準會累積連擊和「熱鬧度」，漏掉會掉
 * - 每 8 小節變快一次，熱鬧度歸零就結束，比誰撐得久、敲得準
 */
export function createTempleDrumGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const TOP = 42;
  const HIT_Y = 366;
  const LANES = [96, 264];
  const PX = 104; // 一拍的距離
  const PERFECT = 0.06;
  const GOOD = 0.125;
  const COLORS = [
    { main: '#e5383b', light: '#ff8a80', dark: '#8f1218', word: '咚' },
    { main: '#f0b429', light: '#ffe28a', dark: '#93620a', word: '鏘' }
  ];
  // 一小節 8 格：D 鼓、G 鑼、B 一起、. 休息
  const PATTERNS = [
    ['D...G...', 'D...D...', 'D...G...', 'D.D.G...'],
    ['D.D.G...', 'D...D.G.', 'D.G.D.G.', 'B...D.G.'],
    ['D.D.G.G.', 'D.DDG...', 'B...D.G.', 'D.G.B...'],
    ['DD.DG.G.', 'D.GGD.G.', 'DDG.DDG.', 'B.D.B.G.'],
    ['DDG.DGD.', 'DGDGD.G.', 'B.DDB.GG', 'DDDDG.G.'],
    ['DDGDDDG.', 'DGDGDGB.', 'BDGDBDG.', 'DDGGDDGG']
  ];
  // 五聲音階的伴奏旋律
  const SCALE = [392, 440, 523, 587, 659, 784, 880];
  const TUNE = [2, 4, 5, 4, 3, 4, 2, 1, 2, 3, 4, 6, 5, 4, 3, 2];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let score = 0;
  let beat = -3;
  let bpm = 92;
  let stage = 1;
  let nextBar = 0;
  let notes = [];
  let joy = 60;
  let combo = 0;
  let bestCombo = 0;
  let perfects = 0;
  let hits = 0;
  let total = 0;
  let lastStep = -99;
  let flash = [0, 0];
  let verdicts = [];
  let sparks = [];
  let banner = 0;
  let time = 0;

  function resetGame() {
    score = 0;
    beat = -3;
    bpm = 92;
    stage = 1;
    nextBar = 0;
    notes = [];
    joy = 60;
    combo = 0;
    bestCombo = 0;
    perfects = 0;
    hits = 0;
    total = 0;
    lastStep = -99;
    flash = [0, 0];
    verdicts = [];
    sparks = [];
    banner = 1.6;
    onScore(0);
  }

  function addBar() {
    const lv = Math.min(PATTERNS.length - 1, Math.floor(nextBar / 8));
    // 偶爾混進前一級的節奏，喘口氣
    const set = PATTERNS[Math.max(0, lv - (Math.random() < 0.25 ? 1 : 0))];
    const p = set[Math.floor(Math.random() * set.length)];
    [...p].forEach((ch, i) => {
      const at = nextBar * 4 + i / 2;
      if (ch === 'D' || ch === 'B') notes.push({ at, lane: 0, both: ch === 'B' });
      if (ch === 'G' || ch === 'B') notes.push({ at, lane: 1, both: ch === 'B' });
    });
    nextBar++;
  }

  function judge(lane, str, color) {
    verdicts = verdicts.filter((v) => v.lane !== lane);
    verdicts.push({ lane, str, color, life: 0.5 });
  }

  function strike(lane) {
    if (!loop.isRunning() || loop.isPaused()) return;
    flash[lane] = 1;
    if (lane) sfx.gong();
    else sfx.drum();
    const sec = 60 / bpm;
    let best = null;
    for (const n of notes) {
      if (n.lane !== lane || n.done) continue;
      const off = Math.abs(n.at - beat) * sec;
      if (off <= GOOD && (!best || off < best.off)) best = { n, off };
    }
    if (!best) {
      if (beat > 0) joy = Math.max(0, joy - 1); // 敲空會掉一點熱鬧度，亂敲沒有用
      return;
    }
    best.n.done = true;
    const great = best.off <= PERFECT;
    combo++;
    hits++;
    total++;
    if (great) perfects++;
    bestCombo = Math.max(bestCombo, combo);
    joy = Math.min(100, joy + (great ? 2.6 : 1.4));
    score += (great ? 100 : 50) + Math.min(combo, 50) * 2;
    onScore(score);
    judge(lane, great ? '讚！' : '不錯', great ? '#ffe066' : '#ffffff');
    for (let i = 0; i < (great ? 9 : 4); i++) {
      const a = Math.random() * 6.28;
      const v = 60 + Math.random() * 130;
      sparks.push({ x: LANES[lane], y: HIT_Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35, c: COLORS[lane].light });
    }
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    banner = Math.max(0, banner - dt);
    beat += (dt * bpm) / 60;
    while (nextBar * 4 < beat + 8) addBar();

    // 伴奏：每半拍一個音，跟著拍子走
    const step = Math.floor(beat * 2);
    if (step !== lastStep) {
      lastStep = step;
      if (step >= 0) {
        if (step % 2 === 0) sfx.note(SCALE[TUNE[(step / 2) % TUNE.length]], 0.16, 0.035);
        if (step % 4 === 2) sfx.note(SCALE[TUNE[((step / 2) + 5) % TUNE.length]] / 2, 0.12, 0.03);
      } else if (step % 2 === 0) sfx.countdown(false);
    }

    const sec = 60 / bpm;
    for (const n of notes) {
      if (n.done || (beat - n.at) * sec <= GOOD) continue;
      n.done = true;
      n.lost = true;
      total++;
      combo = 0;
      joy -= 6 + stage; // 越後面漏掉越傷
      judge(n.lane, '漏掉', '#ffb0a6');
    }
    notes = notes.filter((n) => !(n.done && !n.lost) && beat - n.at < 1);

    const now = Math.floor(Math.max(0, beat) / 32) + 1;
    if (now > stage) {
      stage = now;
      bpm = 92 + (stage - 1) * 11;
      banner = 1.6;
      sfx.powerup();
    }

    if (beat > 0) joy -= dt * (0.5 + stage * 0.35);

    flash = flash.map((f) => Math.max(0, f - dt * 7));
    for (const v of verdicts) v.life -= dt;
    verdicts = verdicts.filter((v) => v.life > 0);
    for (const s of sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    sparks = sparks.filter((s) => s.life > 0);

    if (joy <= 0) {
      joy = 0;
      loop.stop();
      render();
      sfx.explode();
      const rate = total ? Math.round((hits / total) * 100) : 0;
      onGameOver(score, `第 ${stage} 段 · 最高 ${bestCombo} 連擊 · 命中 ${rate}%`);
    }
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function disc(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // 廟埕背景與兩條音軌只畫一次
  const scene = document.createElement('canvas');
  scene.width = canvas.width;
  scene.height = canvas.height;
  {
    const g = scene.getContext('2d');
    g.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    g.fillStyle = '#2a1744';
    g.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 26; i++) disc(g, (i * 97) % 360, 80 + ((i * 53) % 110), 1.2, 'rgba(255,255,255,0.6)');
    // 屋頂
    g.fillStyle = '#c8452e';
    g.beginPath();
    g.moveTo(0, 150);
    g.quadraticCurveTo(40, 146, 60, 104);
    g.quadraticCurveTo(180, 122, 300, 104);
    g.quadraticCurveTo(320, 146, 360, 150);
    g.lineTo(360, 176);
    g.lineTo(0, 176);
    g.fill();
    g.fillStyle = '#e8743c';
    for (let i = 0; i < 18; i++) g.fillRect(4 + i * 20, 158, 12, 18);
    g.fillStyle = '#f0b429';
    g.fillRect(0, 174, WIDTH, 6);
    g.fillStyle = '#6d1f2b';
    g.fillRect(0, 180, WIDTH, 190);
    g.fillStyle = '#b5342c';
    for (const x of [6, 166, 326]) g.fillRect(x, 180, 28, 190);
    g.fillStyle = '#8a5a44';
    g.fillRect(0, 370, WIDTH, HEIGHT - 370);
    g.fillStyle = '#7b4e3a';
    for (let i = 0; i < 4; i++) g.fillRect(0, 386 + i * 32, WIDTH, 14);
    // 音軌
    for (const x of LANES) {
      g.fillStyle = 'rgba(18,8,32,0.62)';
      g.beginPath();
      g.roundRect(x - 42, TOP + 30, 84, HIT_Y - TOP + 14, 20);
      g.fill();
    }
  }

  function lantern(x, y, r) {
    const a = Math.sin(time * 1.6 + x) * 0.08;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.strokeStyle = '#f0b429';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r - 14);
    ctx.lineTo(0, -r);
    ctx.stroke();
    ctx.fillStyle = '#ff4d3d';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0b429';
    ctx.fillRect(-r * 0.5, -r * 0.98, r, 4);
    ctx.fillRect(-r * 0.5, r * 0.8, r, 4);
    text('平安'[x < 180 ? 0 : 1], 0, 6, 17, '#ffe9a8', 'center', '900');
    ctx.restore();
  }

  /** 中間跟著拍子點頭的獅頭 */
  function lion() {
    const p = ((beat % 1) + 1) % 1;
    const y = 262 - Math.abs(Math.sin(p * Math.PI)) * 9;
    const open = p < 0.35 ? 8 : 2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(180, y + 25 + open, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    disc(ctx, 180, y, 34, '#e5383b');
    disc(ctx, 153, y - 25, 10, '#f0b429');
    disc(ctx, 207, y - 25, 10, '#f0b429');
    disc(ctx, 180, y - 29, 9, '#2f9e6e');
    for (const s of [-1, 1]) {
      disc(ctx, 180 + s * 14, y - 6, 10.5, '#ffffff');
      disc(ctx, 180 + s * 14, y - 4, 5, '#20130f');
    }
    ctx.fillStyle = '#f0b429';
    ctx.beginPath();
    ctx.ellipse(180, y + 12, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(158, y + 21, 44, 6);
  }

  // 音符先畫好，之後直接貼圖，速度快時才不會卡
  const noteFaces = COLORS.map((c) => {
    const face = document.createElement('canvas');
    face.width = face.height = Math.ceil((64 * canvas.width) / WIDTH);
    const g = face.getContext('2d');
    g.setTransform(face.width / 64, 0, 0, face.width / 64, 0, 0);
    disc(g, 32, 35, 27, c.dark);
    disc(g, 32, 32, 27, '#ffffff');
    disc(g, 32, 32, 23, c.main);
    g.font = '900 21px sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.fillText(c.word, 32, 40);
    return face;
  });

  function drawNote(n) {
    const y = HIT_Y - (n.at - beat) * PX;
    if (y < TOP + 34 || y > HEIGHT + 30) return;
    if (n.lost) ctx.globalAlpha = 0.35;
    ctx.drawImage(noteFaces[n.lane], LANES[n.lane] - 32, y - 32, 64, 64);
    ctx.globalAlpha = 1;
  }

  function drawDrum() {
    const f = flash[0];
    const x = LANES[0];
    ctx.fillStyle = '#7a1016';
    ctx.beginPath();
    ctx.ellipse(x, 452, 62 + f * 3, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c4242b';
    ctx.fillRect(x - 60, 424, 120, 28);
    ctx.fillStyle = '#f0b429';
    for (let i = 0; i < 9; i++) ctx.fillRect(x - 56 + i * 13.4, 432, 5, 5);
    ctx.fillStyle = '#e2c89a';
    ctx.beginPath();
    ctx.ellipse(x, 424, 62, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f > 0.1 ? '#fffbe8' : '#f7e8c8';
    ctx.beginPath();
    ctx.ellipse(x, 424 + f * 3, 53, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    text('鼓', x, 478, 20, '#ffd9a0', 'center', '900');
  }

  function drawGong() {
    const f = flash[1];
    const x = LANES[1] + Math.sin(time * 40) * f * 4;
    ctx.strokeStyle = '#7a1016';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(LANES[1] - 58, 490);
    ctx.lineTo(LANES[1] - 58, 402);
    ctx.lineTo(LANES[1] + 58, 402);
    ctx.lineTo(LANES[1] + 58, 490);
    ctx.stroke();
    disc(ctx, x, 446, 42, '#93620a');
    disc(ctx, x, 444, 40, f > 0.1 ? '#ffe28a' : '#e2a62a');
    disc(ctx, x, 444, 29, f > 0.1 ? '#fff3c0' : '#f0b429');
    disc(ctx, x, 444, 13, '#ffe28a');
    text('鑼', x, 451, 18, '#7a4c00', 'center', '900');
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.drawImage(scene, 0, 0, WIDTH, HEIGHT);
    lantern(20, 206, 17);
    lantern(340, 206, 17);
    lion();
    drawDrum();
    drawGong();
    LANES.forEach((x, i) => {
      ctx.strokeStyle = flash[i] > 0.1 ? '#ffffff' : COLORS[i].light;
      ctx.lineWidth = 4 + flash[i] * 4;
      ctx.beginPath();
      ctx.arc(x, HIT_Y, 30 + flash[i] * 4, 0, Math.PI * 2);
      ctx.stroke();
    });
    // 兩邊一起敲的音符，用線連起來
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (const n of notes) {
      if (!n.both || n.lane || n.done) continue;
      const y = HIT_Y - (n.at - beat) * PX;
      if (y < TOP + 34) continue;
      ctx.beginPath();
      ctx.moveTo(LANES[0], y);
      ctx.lineTo(LANES[1], y);
      ctx.stroke();
    }
    notes.forEach(drawNote);
    for (const s of sparks) {
      ctx.globalAlpha = Math.min(1, s.life * 4);
      disc(ctx, s.x, s.y, 3.5, s.c);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#1b0d30';
    ctx.fillRect(0, 0, WIDTH, TOP + 28);
    text(`第 ${stage} 段`, 14, 28, 17, '#ffffff');
    text(`命中 ${hits}`, 346, 28, 16, '#ffe9b0', 'right');
    ctx.fillStyle = '#3b2160';
    ctx.beginPath();
    ctx.roundRect(12, 44, 336, 18, 9);
    ctx.fill();
    if (joy > 3) {
      ctx.fillStyle = joy < 25 ? (Math.sin(time * 12) > 0 ? '#ff5a3c' : '#ff9a7a') : '#ff9f43';
      ctx.beginPath();
      ctx.roundRect(14, 46, Math.max(14, 3.32 * joy), 14, 7);
      ctx.fill();
    }
    text(joy < 25 ? '快冷場了！' : '熱鬧度', 180, 58, 12, '#ffffff', 'center');

    ctx.lineJoin = 'round';
    if (combo >= 5) {
      outlined(String(combo), 180, 334, 36, combo >= 30 ? '#ffe066' : '#ffffff');
      outlined('連擊', 180, 356, 15, '#ffffff');
    }
    for (const v of verdicts) {
      ctx.globalAlpha = Math.min(1, v.life * 4);
      outlined(v.str, LANES[v.lane], HIT_Y - 44 - (0.5 - v.life) * 20, 20, v.color);
    }
    ctx.globalAlpha = Math.min(1, banner * 2);
    if (banner > 0) {
      outlined(stage === 1 ? '準備開鑼' : '變快了！', 180, 134, 32, '#ffe066');
      if (stage === 1) outlined('左邊敲鼓　右邊敲鑼', 180, 164, 18, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  function outlined(str, x, y, size, color) {
    ctx.font = `900 ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1b0d30';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const loop = createGameLoop({ update, render });
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    strike(toLocalCoords(e.clientX, e.clientY).x < WIDTH / 2 ? 0 : 1);
  };
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.remove();
    },
    handleInput(action, isDown) {
      if (!isDown) return;
      if (action === 'left') strike(0);
      else if (action === 'right') strike(1);
      else if (action === 'action') {
        strike(0);
        strike(1);
      }
    }
  };
}
