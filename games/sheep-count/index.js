import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 睡前數羊 (Sheep Count)
 * - 羊一隻隻跳過柵欄，數完從四個答案選出正確的數量
 * - 越後面越快、越多；山羊（有角）不能算，太睏時眼睛還會閉上
 * - 答錯或太慢扣 1 次機會，3 次用完結束
 */
export function createSheepCountGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const TOP = 42;
  const GROUND = 330;
  const FENCE = 180;
  const ANSWER = 6;
  const button = (i) => ({ x: 20 + (i % 2) * 165, y: 384 + Math.floor(i / 2) * 56, w: 155, h: 48 });

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let score = 0;
  let night = 1;
  let lives = 3;
  let streak = 0;
  let correct = 0;
  let phase = 'intro';
  let phaseT = 0;
  let herd = [];
  let count = 0;
  let options = [];
  let chosen = -1;
  let blinks = [];
  let time = 0;
  let floats = [];
  const stars = Array.from({ length: 34 }, () => ({ x: Math.random() * 360, y: 48 + Math.random() * 170, r: 0.7 + Math.random() * 1.3, p: Math.random() * 6 }));

  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function setupNight() {
    const speed = 120 + night * 13;
    const n = Math.min(26, 3 + Math.floor(night * 0.9 + Math.random() * 3));
    const goats = night < 3 ? 0 : Math.min(8, 1 + Math.floor(Math.random() * (1 + night * 0.4)));
    const kinds = shuffle([...Array(n).fill('sheep'), ...Array(goats).fill('goat')]);
    const gap = Math.max(0.2, 0.85 - night * 0.05);
    let t = 0;
    herd = kinds.map((kind, i) => {
      // 有時會兩三隻擠在一起跳
      t += i === 0 ? 0 : Math.random() < Math.min(0.5, night * 0.05) ? gap * 0.45 : gap * (0.8 + Math.random() * 0.8);
      const small = night >= 4 && kind === 'sheep' && Math.random() < 0.3;
      return { kind, x: 400 + t * speed, speed, size: small ? 0.66 : 1, lane: Math.random() * 14, p: Math.random() * 6 };
    });
    count = n;
    blinks = [];
    if (night >= 5) {
      const total = t + 400 / speed;
      const times = Math.min(5, night - 3);
      for (let i = 0; i < times; i++) blinks.push({ at: 1 + ((i + Math.random() * 0.7) * total) / times, len: Math.min(0.9, 0.35 + night * 0.03) });
    }
    chosen = -1;
    phase = 'intro';
    phaseT = 0;
  }

  function makeOptions() {
    const goats = herd.filter((h) => h.kind === 'goat').length;
    const pool = shuffle([count - 1, count + 1, count + 2, count - 2, count + 3]).filter((v) => v > 0 && v !== count);
    const set = [count];
    if (goats) set.push(count + goats); // 把山羊也算進去的陷阱答案
    for (const v of pool) if (set.length < 4 && !set.includes(v)) set.push(v);
    options = set.sort((a, b) => a - b);
  }

  function resetGame() {
    score = 0;
    night = 1;
    lives = 3;
    streak = 0;
    correct = 0;
    floats = [];
    setupNight();
    onScore(0);
  }

  function answer(i) {
    if (!loop.isRunning() || loop.isPaused() || phase !== 'answer') return;
    chosen = i;
    const quick = Math.round(Math.max(0, 1 - phaseT / ANSWER) * 40);
    phase = 'result';
    phaseT = 0;
    if (i >= 0 && options[i] === count) {
      streak++;
      correct++;
      const pts = 50 + night * 10 + quick + Math.min(100, (streak - 1) * 15);
      score += pts;
      onScore(score);
      floats.push({ str: `答對了 +${pts}`, y: 356, color: '#ffe066', life: 1.1 });
      sfx.powerup();
    } else {
      streak = 0;
      lives--;
      floats.push({ str: i < 0 ? '時間到！' : '數錯了…', y: 356, color: '#ffb8ad', life: 1.3 });
      sfx.hurt();
    }
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    phaseT += dt;
    for (const f of floats) {
      f.y -= 14 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
    if (phase === 'intro') {
      if (phaseT > 1.1) {
        phase = 'count';
        phaseT = 0;
      }
    } else if (phase === 'count') {
      for (const h of herd) {
        const before = h.x;
        h.x -= h.speed * dt;
        if (before > FENCE + 55 && h.x <= FENCE + 55) sfx.tick();
      }
      if (herd.every((h) => h.x < -45)) {
        makeOptions();
        phase = 'answer';
        phaseT = 0;
        sfx.countdown(true);
      }
    } else if (phase === 'answer') {
      if (phaseT >= ANSWER) answer(-1);
    } else if (phaseT > (chosen >= 0 && options[chosen] === count ? 1 : 1.7)) {
      if (lives <= 0) {
        loop.stop();
        render();
        sfx.explode();
        onGameOver(score, `撐到第 ${night} 夜 · 答對 ${correct} 次`);
        return;
      }
      if (options[chosen] === count) night++;
      setupNight();
    }
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function oval(x, y, rx, ry, color, rot = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  /** 起跳高度 */
  function lift(x) {
    const k = (x - FENCE) / 72;
    return Math.abs(k) < 1 ? 84 * (1 - k * k) : 0;
  }

  function drawAnimal(h) {
    if (h.x > 410 || h.x < -50) return;
    const up = lift(h.x);
    const bob = up ? 0 : Math.abs(Math.sin(time * 11 + h.p)) * 5;
    const y = GROUND - 12 + h.lane - up - bob;
    oval(h.x, GROUND + 8 + h.lane, 20 * h.size, 5 * h.size, 'rgba(0,0,0,0.25)');
    ctx.save();
    ctx.translate(h.x, y);
    ctx.scale(h.size, h.size);
    ctx.rotate(up ? (h.x > FENCE ? 0.22 : -0.22) : 0);
    const goat = h.kind === 'goat';
    const s = up ? 7 : Math.sin(time * 14 + h.p) * 5;
    ctx.strokeStyle = goat ? '#8a6b4c' : '#4b3b45';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.lineTo(-10 - s, 19);
    ctx.moveTo(10, 8);
    ctx.lineTo(10 + s, 19);
    ctx.stroke();
    if (goat) {
      oval(2, 0, 21, 12, '#c9a47a');
      oval(3, 4, 16, 6, '#e4c8a3');
      ctx.strokeStyle = '#6b5138';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-17, -15);
      ctx.quadraticCurveTo(-14, -28, -3, -26);
      ctx.moveTo(-22, -15);
      ctx.quadraticCurveTo(-22, -28, -12, -30);
      ctx.stroke();
      oval(-20, -7, 8, 9.5, '#c9a47a', 0.25);
      oval(-22, 5, 2.6, 5.5, '#fff3dc');
      oval(-22, -8, 1.6, 2, '#20160f');
      oval(-11, -9, 5.5, 2.6, '#a78259', 0.5);
      oval(23, -5, 5, 2.6, '#8a6b4c', -0.6);
    } else {
      for (const [a, b, r] of [[-11, -3, 10], [0, -7, 11], [11, -3, 10], [-7, 5, 9], [7, 5, 9], [19, 1, 6]]) oval(a, b + 1.5, r, r, '#d9d6e6');
      for (const [a, b, r] of [[-11, -4, 9.5], [0, -8, 10.5], [11, -4, 9.5], [-6, 3, 8.5], [7, 3, 8.5], [19, 0, 5]]) oval(a, b, r, r, '#ffffff');
      oval(-20, -5, 7.5, 9, '#5a4752', 0.2);
      oval(-17, -13, 7, 5, '#ffffff');
      oval(-12, -7, 5, 2.6, '#5a4752', 0.5);
      oval(-22.5, -6, 1.7, 2.1, '#ffffff');
      oval(-22.8, -5.8, 0.9, 1.2, '#20160f');
    }
    ctx.restore();
  }

  function drawFence() {
    ctx.fillStyle = '#e9d3ad';
    ctx.strokeStyle = '#b08d5b';
    ctx.lineWidth = 2;
    for (const [x, y, w, h] of [[FENCE - 36, GROUND - 26, 72, 7], [FENCE - 36, GROUND - 10, 72, 7], [FENCE - 30, GROUND - 40, 9, 56], [FENCE - 5, GROUND - 40, 9, 56], [FENCE + 21, GROUND - 40, 9, 56]]) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 3);
      ctx.fill();
      ctx.stroke();
    }
  }

  /** 眼皮闔上的程度 0~1 */
  function lid() {
    if (phase !== 'count') return 0;
    let k = 0;
    for (const b of blinks) {
      const d = phaseT - b.at;
      if (d > -0.25 && d < b.len + 0.25) k = Math.max(k, d < 0 ? 1 + d / 0.25 : d > b.len ? 1 - (d - b.len) / 0.25 : 1);
    }
    return k;
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#1b1f4b');
    sky.addColorStop(1, '#5a4f94');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (const s of stars) {
      ctx.globalAlpha = 0.5 + Math.sin(time * 2 + s.p) * 0.4;
      oval(s.x, s.y, s.r, s.r, '#ffffff');
    }
    ctx.globalAlpha = 1;
    oval(292, 104, 32, 32, '#fff2c0');
    oval(280, 96, 28, 28, '#30306a');
    oval(80, 356, 190, 90, '#3d5a63');
    oval(300, 360, 170, 84, '#466a6c');
    ctx.fillStyle = '#5c8f6d';
    ctx.fillRect(0, GROUND - 26, WIDTH, HEIGHT);
    ctx.fillStyle = '#679d78';
    ctx.fillRect(0, GROUND - 26, WIDTH, 8);

    const list = [...herd].sort((a, b) => a.lane - b.lane);
    if (phase === 'count') {
      drawFence();
      list.forEach(drawAnimal);
    } else drawFence();

    const k = lid();
    if (k > 0) {
      ctx.fillStyle = '#14122e';
      const h = (GROUND + 50 - TOP) / 2;
      ctx.fillRect(0, TOP, WIDTH, h * k);
      ctx.fillRect(0, TOP + h * 2 - h * k, WIDTH, h * k);
      if (k > 0.9) text('好睏… zzz', 180, TOP + h + 6, 20, '#9d97d6', 'center');
    }

    // 下方操作區
    ctx.fillStyle = '#2a2656';
    ctx.fillRect(0, 372, WIDTH, HEIGHT - 372);
    if (phase === 'answer' || phase === 'result') {
      options.forEach((v, i) => {
        const b = button(i);
        const right = v === count;
        let bg = '#fff4d6';
        if (phase === 'result') bg = right ? '#7be08f' : i === chosen ? '#ff9a8d' : '#8d86b8';
        ctx.fillStyle = '#17143a';
        ctx.beginPath();
        ctx.roundRect(b.x, b.y + 4, b.w, b.h, 14);
        ctx.fill();
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 14);
        ctx.fill();
        text(`${v} 隻`, b.x + b.w / 2, b.y + 33, 24, '#2a2656', 'center', '900');
        text(String(i + 1), b.x + 14, b.y + 18, 12, '#8d7f9c', 'center');
      });
    } else {
      text(night < 3 ? '數一數，有幾隻羊跳過去？' : '有角的山羊不要算！', 180, 440, 19, '#d8d2ff', 'center');
    }
    if (phase === 'answer') {
      const r = 1 - phaseT / ANSWER;
      ctx.fillStyle = '#17143a';
      ctx.fillRect(20, 374, 320, 5);
      ctx.fillStyle = r < 0.35 ? '#ff8a80' : '#ffe066';
      ctx.fillRect(20, 374, 320 * Math.max(0, r), 5);
    }

    ctx.fillStyle = '#17143a';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`第 ${night} 夜`, 14, 28, 17, '#ffffff');
    text(`連對 ${streak}`, 180, 28, 16, streak >= 3 ? '#ffe066' : '#d8d2ff', 'center');
    text('♥'.repeat(Math.max(0, lives)), 346, 29, 20, '#ff8a80', 'right');

    ctx.lineJoin = 'round';
    if (phase === 'intro') {
      outlined(`第 ${night} 夜`, 180, 190, 38, '#ffffff');
      if (night === 3) outlined('山羊混進來了，不要算牠', 180, 226, 19, '#ffe066');
      else if (night === 5) outlined('越來越睏，眼睛會閉上', 180, 226, 19, '#ffe066');
    } else if (phase === 'answer') outlined('有幾隻綿羊？', 180, 200, 30, '#ffffff');
    else if (phase === 'result') outlined(`答案是 ${count} 隻`, 180, 200, 30, '#ffffff');
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      outlined(f.str, 180, f.y, 23, f.color);
    }
    ctx.globalAlpha = 1;
  }

  function outlined(str, x, y, size, color) {
    ctx.font = `900 ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#17143a';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const loop = createGameLoop({ update, render });
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    options.forEach((_, i) => {
      const b = button(i);
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) answer(i);
    });
  };
  const onKeyDown = (e) => {
    const m = /^(Digit|Numpad)([1-4])$/.exec(e.code);
    if (m && !e.repeat) answer(Number(m[2]) - 1);
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);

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
      window.removeEventListener('keydown', onKeyDown);
      canvas.remove();
    },
    handleInput() {}
  };
}
