import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 水果切切樂 (Fruit Slice)
 * - 手指（或按住滑鼠）劃過去切開飛起來的台灣水果
 * - 一刀切 3 個以上有連切加分；黃金鳳梨 +50 而且時間變慢
 * - 漏掉水果或切到鞭炮都扣 1 次機會，3 次用完結束
 */
export function createFruitSliceGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const TOP = 42;
  const GRAVITY = 560;

  // skin 外皮、rim 皮內側、flesh 果肉、seed 籽
  const KINDS = {
    melon: { r: 33, skin: '#2f8f3f', rim: '#dff5c9', flesh: '#ff4d5a', seed: '#2a1512' },
    mango: { r: 27, skin: '#ff9f2e', rim: '#ffc14d', flesh: '#ffd43b', seed: null },
    guava: { r: 26, skin: '#8fce5a', rim: '#d5f0b0', flesh: '#fff7e3', seed: '#d9b36c' },
    dragon: { r: 28, skin: '#e8388a', rim: '#f59ac3', flesh: '#ffffff', seed: '#33262c' },
    orange: { r: 25, skin: '#ff8c1a', rim: '#ffe2b0', flesh: '#ffae42', seed: null },
    wax: { r: 24, skin: '#d8344f', rim: '#ffc4cc', flesh: '#fff1ee', seed: null },
    gold: { r: 30, skin: '#ffcf33', rim: '#fff0a8', flesh: '#ffe45c', seed: null },
    bomb: { r: 25 }
  };
  const FRUITS = ['melon', 'mango', 'guava', 'dragon', 'orange', 'wax'];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let score = 0;
  let lives = 3;
  let sliced = 0;
  let bestCombo = 0;
  let fruits = [];
  let queue = [];
  let halves = [];
  let drops = [];
  let stains = [];
  let floats = [];
  let blades = new Map(); // 每根手指一把刀
  let nextWave = 0;
  let elapsed = 0;
  let slow = 0;
  let boom = 0;
  let time = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function resetGame() {
    score = 0;
    lives = 3;
    sliced = 0;
    bestCombo = 0;
    fruits = [];
    queue = [];
    halves = [];
    drops = [];
    stains = [];
    floats = [];
    blades = new Map();
    nextWave = 0.9;
    elapsed = 0;
    slow = 0;
    boom = 0;
    onScore(0);
  }

  function launch(kind) {
    const { r } = KINDS[kind];
    const x = rand(50, 310);
    const apex = rand(96, 230);
    const y = HEIGHT + r;
    const vy = -Math.sqrt(2 * GRAVITY * (y - apex));
    fruits.push({ kind, r, x, y, vx: (180 - x) * rand(0.1, 0.5) + rand(-26, 26), vy, a: Math.random() * 6, va: rand(-3.5, 3.5) });
  }

  function planWave() {
    const n = Math.min(7, 1 + Math.floor(Math.random() * Math.min(6, 1.6 + elapsed / 14)));
    let t = 0;
    for (let i = 0; i < n; i++) {
      queue.push({ kind: FRUITS[Math.floor(Math.random() * FRUITS.length)], t });
      t += rand(0.04, 0.26);
    }
    const danger = elapsed < 8 ? 0 : Math.min(0.6, 0.18 + elapsed / 200);
    if (Math.random() < danger) queue.push({ kind: 'bomb', t: rand(0, t) });
    if (elapsed > 45 && Math.random() < danger * 0.5) queue.push({ kind: 'bomb', t: rand(0, t) });
    if (elapsed > 6 && Math.random() < 0.09) queue.push({ kind: 'gold', t: rand(0, t) });
    nextWave = t + Math.max(0.6, 1.7 - elapsed / 60);
  }

  function say(str, x, y, color, size = 20) {
    floats.push({ str, x: clamp(x, 70, 290), y: clamp(y, 80, 460), color, size, life: 0.95 });
  }

  function loseLife(str, x, y) {
    lives--;
    say(str, x, y, '#ffb8ad');
    sfx.hurt();
  }

  function cut(f, blade, angle) {
    f.gone = true;
    if (f.kind === 'bomb') {
      boom = 0.35;
      blade.combo = 0;
      loseLife('切到鞭炮！', f.x, f.y);
      sfx.explode();
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * 6.28;
        const v = rand(80, 320);
        drops.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(2, 5), life: 0.6, c: i % 2 ? '#ff5a3c' : '#ffd23f' });
      }
      return;
    }
    const K = KINDS[f.kind];
    sliced++;
    blade.combo++;
    blade.comboT = 0.22;
    blade.x = f.x;
    blade.y = f.y;
    const pts = f.kind === 'gold' ? 50 : 10;
    score += pts;
    onScore(score);
    if (f.kind === 'gold') {
      slow = 3;
      say('黃金鳳梨 +50 變慢！', f.x, f.y - 20, '#ffe066');
      sfx.powerup();
    } else sfx.jump();
    const nx = Math.cos(angle + Math.PI / 2);
    const ny = Math.sin(angle + Math.PI / 2);
    for (const s of [-1, 1]) halves.push({ kind: f.kind, r: f.r, x: f.x, y: f.y, vx: f.vx + nx * s * 90, vy: f.vy * 0.4 + ny * s * 90, a: angle, side: s, va: s * rand(1.5, 4) });
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * 6.28;
      const v = rand(50, 210);
      drops.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(2, 4.5), life: 0.55, c: K.flesh });
    }
    if (drops.length > 90) drops.splice(0, drops.length - 90);
    stains.push({ x: f.x, y: f.y, r: f.r * rand(0.8, 1.1), c: K.flesh, life: 1.4, a: Math.random() * 6 });
    if (stains.length > 10) stains.shift();
  }

  function sweep(blade, x, y) {
    const last = blade.trail[0];
    blade.trail.unshift({ x, y, t: 0 });
    if (blade.trail.length > 14) blade.trail.length = 14;
    if (!last) return;
    const dx = x - last.x;
    const dy = y - last.y;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    for (const f of fruits) {
      if (f.gone) continue;
      const k = clamp(((f.x - last.x) * dx + (f.y - last.y) * dy) / (len * len), 0, 1);
      const reach = f.kind === 'bomb' ? f.r * 0.8 : f.r + 5; // 鞭炮判定小一點，不冤枉
      if (Math.hypot(last.x + dx * k - f.x, last.y + dy * k - f.y) < reach) cut(f, blade, Math.atan2(dy, dx));
    }
    fruits = fruits.filter((f) => !f.gone);
  }

  function update(rawDt) {
    if (rawDt <= 0) return;
    time += rawDt;
    slow = Math.max(0, slow - rawDt);
    boom = Math.max(0, boom - rawDt);
    const dt = rawDt * (slow > 0 ? 0.45 : 1);
    elapsed += dt;

    nextWave -= dt;
    if (nextWave <= 0) planWave();
    for (const q of queue) {
      q.t -= dt;
      if (q.t <= 0) launch(q.kind);
    }
    queue = queue.filter((q) => q.t > 0);

    for (const f of fruits) {
      f.vy += GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.a += f.va * dt;
      if (f.vy > 0 && f.y > HEIGHT + f.r + 6) {
        f.gone = true;
        if (f.kind !== 'bomb' && f.kind !== 'gold') loseLife('漏掉了！', f.x, 452);
      }
    }
    fruits = fruits.filter((f) => !f.gone);
    for (const h of halves) {
      h.vy += GRAVITY * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.a += h.va * dt;
    }
    halves = halves.filter((h) => h.y < HEIGHT + 50);
    for (const d of drops) {
      d.vy += 480 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
    }
    drops = drops.filter((d) => d.life > 0);
    for (const s of stains) s.life -= rawDt;
    stains = stains.filter((s) => s.life > 0);

    for (const [id, b] of blades) {
      for (const p of b.trail) p.t += rawDt;
      b.trail = b.trail.filter((p, i) => p.t < 0.13 || (i === 0 && b.down));
      if (b.combo && (b.comboT -= rawDt) <= 0) {
        if (b.combo >= 3) {
          const pts = b.combo * 10;
          score += pts;
          onScore(score);
          bestCombo = Math.max(bestCombo, b.combo);
          say(`一刀 ${b.combo} 個 +${pts}`, b.x, b.y - 26, '#9af0b4', 24);
          sfx.coin();
        }
        b.combo = 0;
      }
      if (!b.down && !b.trail.length && !b.combo) blades.delete(id);
    }
    for (const f of floats) {
      f.y -= 26 * rawDt;
      f.life -= rawDt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (lives <= 0) {
      lives = 0;
      loop.stop();
      render();
      sfx.explode();
      onGameOver(score, `切了 ${sliced} 個 · 一刀最多 ${Math.max(bestCombo, sliced ? 1 : 0)} 個`);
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

  /** 以原點為中心畫一顆完整的水果 */
  function drawWhole(kind, r) {
    const K = KINDS[kind];
    if (kind === 'melon') {
      oval(0, 0, r, r, K.skin);
      ctx.strokeStyle = '#1c5f29';
      ctx.lineWidth = 4;
      for (const k of [-0.62, 0, 0.62]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(1, Math.abs(k) * r), r - 2, 0, k < 0 ? Math.PI / 2 : -Math.PI / 2, k < 0 ? Math.PI * 1.5 : Math.PI / 2);
        ctx.stroke();
      }
    } else if (kind === 'mango') {
      oval(0, 0, r * 1.08, r * 0.86, K.skin, 0.35);
      oval(r * 0.3, r * 0.1, r * 0.55, r * 0.5, '#ff6f3c', 0.35);
      oval(0, -r * 0.05, r * 0.75, r * 0.6, K.skin, 0.35);
      ctx.fillStyle = '#5c8a2f';
      ctx.fillRect(-r * 0.95, -r * 0.55, 8, 4);
    } else if (kind === 'guava') {
      oval(0, 0, r, r * 0.95, K.skin);
      for (const [a, b] of [[-9, 6], [8, 10], [11, -6], [-4, -12]]) oval(a, b, 3.2, 2.2, '#79b846');
      oval(0, r * 0.9, 5, 3, '#5a7a35');
    } else if (kind === 'dragon') {
      ctx.fillStyle = '#7ccf5a';
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.2) * r * 0.8, Math.sin(a - 0.2) * r * 0.8);
        ctx.lineTo(Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28);
        ctx.lineTo(Math.cos(a + 0.2) * r * 0.8, Math.sin(a + 0.2) * r * 0.8);
        ctx.fill();
      }
      oval(0, 0, r * 0.95, r * 0.95, K.skin);
      oval(-5, -5, r * 0.55, r * 0.5, '#f25aa2');
    } else if (kind === 'orange') {
      oval(0, 0, r, r, K.skin);
      for (const [a, b] of [[-8, 8], [6, 12], [12, 0], [2, -4]]) oval(a, b, 1.5, 1.5, '#e06f00');
      oval(4, -r * 0.92, 8, 4, '#4c9e3f', -0.5);
    } else if (kind === 'wax') {
      ctx.fillStyle = K.skin;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 0.6, -r, r * 1.25, r * 0.7, r * 0.85, r * 0.85);
      ctx.quadraticCurveTo(0, r * 1.12, -r * 0.85, r * 0.85);
      ctx.bezierCurveTo(-r * 1.25, r * 0.7, -r * 0.6, -r, 0, -r);
      ctx.fill();
      oval(0, r * 0.86, r * 0.34, r * 0.13, '#8f1a30');
    } else if (kind === 'gold') {
      ctx.fillStyle = '#4caf50';
      for (const a of [-0.6, -0.2, 0.2, 0.6]) {
        ctx.beginPath();
        ctx.moveTo(Math.sin(a) * 6 - 5, -r * 0.75);
        ctx.lineTo(Math.sin(a) * r * 1.1, -r * 1.6);
        ctx.lineTo(Math.sin(a) * 6 + 5, -r * 0.75);
        ctx.fill();
      }
      oval(0, 0, r * 0.86, r, K.skin);
      ctx.strokeStyle = '#d99a00';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (const k of [-14, 0, 14]) {
        ctx.moveTo(k - 13, -17);
        ctx.lineTo(k + 13, 17);
        ctx.moveTo(k + 13, -17);
        ctx.lineTo(k - 13, 17);
      }
      ctx.stroke();
    }
    oval(-r * 0.38, -r * 0.42, r * 0.24, r * 0.14, 'rgba(255,255,255,0.65)', -0.6);
  }

  function drawBomb(f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.a * 0.35);
    ctx.fillStyle = '#c9252d';
    for (const [x, y] of [[-15, -8], [0, -12], [15, -8], [-8, 12], [8, 12]]) {
      ctx.beginPath();
      ctx.roundRect(x - 6.5, y - 13, 13, 28, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd23f';
    for (const [x, y] of [[-15, -8], [0, -12], [15, -8], [-8, 12], [8, 12]]) ctx.fillRect(x - 6.5, y - 9, 13, 4);
    ctx.strokeStyle = '#f2e3c2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(8, -34, 16, -32);
    ctx.stroke();
    const s = 6 + Math.sin(time * 40) * 2.5;
    oval(17, -32, s, s, '#ff9f43');
    oval(17, -32, s * 0.5, s * 0.5, '#fff6c2');
    ctx.restore();
  }

  function drawHalf(h) {
    const K = KINDS[h.kind];
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.a);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-h.r * 2, h.side > 0 ? 0 : -h.r * 2, h.r * 4, h.r * 2);
    ctx.clip();
    drawWhole(h.kind, h.r);
    ctx.restore();
    // 切面
    oval(0, 0, h.r * 0.97, h.r * 0.36, K.rim);
    oval(0, 0, h.r * 0.84, h.r * 0.28, K.flesh);
    if (K.seed) for (const k of [-0.55, -0.2, 0.18, 0.52]) oval(h.r * k, h.r * (k > 0 ? 0.06 : -0.06), 2, 1.5, K.seed);
    ctx.restore();
  }

  // 攤位木板背景只畫一次
  const scene = document.createElement('canvas');
  scene.width = canvas.width;
  scene.height = canvas.height;
  {
    const g = scene.getContext('2d');
    g.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#7a4a2a' : '#84522f';
      g.fillRect(0, TOP + i * 77, WIDTH, 77);
      g.fillStyle = '#5f381e';
      g.fillRect(0, TOP + i * 77, WIDTH, 3);
      g.strokeStyle = 'rgba(60,32,14,0.35)';
      g.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const y = TOP + i * 77 + 20 + k * 20;
        g.beginPath();
        g.moveTo((i * 60 + k * 110) % 300, y);
        g.quadraticCurveTo(((i * 60 + k * 110) % 300) + 45, y + 6, ((i * 60 + k * 110) % 300) + 95, y);
        g.stroke();
      }
    }
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.drawImage(scene, 0, 0, WIDTH, HEIGHT);
    for (const s of stains) {
      ctx.globalAlpha = Math.min(0.35, s.life * 0.35);
      oval(s.x, s.y, s.r, s.r * 0.8, s.c, s.a);
      for (let i = 0; i < 4; i++) oval(s.x + Math.cos(s.a + i * 1.7) * s.r * 1.3, s.y + Math.sin(s.a + i * 1.7) * s.r * 1.2, 5, 4, s.c);
    }
    ctx.globalAlpha = 1;
    if (slow > 0) {
      ctx.fillStyle = 'rgba(120,200,255,0.16)';
      ctx.fillRect(0, TOP, WIDTH, HEIGHT);
    }
    halves.forEach(drawHalf);
    for (const f of fruits) {
      if (f.kind === 'bomb') {
        drawBomb(f);
        continue;
      }
      if (f.kind === 'gold') oval(f.x, f.y, f.r + 12 + Math.sin(time * 9) * 3, f.r + 12 + Math.sin(time * 9) * 3, 'rgba(255,224,102,0.35)');
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.a);
      drawWhole(f.kind, f.r);
      ctx.restore();
    }
    for (const d of drops) {
      ctx.globalAlpha = Math.min(1, d.life * 3);
      oval(d.x, d.y, d.r, d.r, d.c);
    }
    ctx.globalAlpha = 1;

    // 刀光：由粗到細
    ctx.lineCap = 'round';
    for (const b of blades.values()) {
      for (let i = 0; i < b.trail.length - 1; i++) {
        const w = (1 - i / b.trail.length) * 9;
        ctx.strokeStyle = i < 3 ? '#ffffff' : 'rgba(210,240,255,0.8)';
        ctx.lineWidth = Math.max(1, w);
        ctx.beginPath();
        ctx.moveTo(b.trail[i].x, b.trail[i].y);
        ctx.lineTo(b.trail[i + 1].x, b.trail[i + 1].y);
        ctx.stroke();
      }
    }
    if (boom > 0) {
      ctx.globalAlpha = boom * 1.8;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, TOP, WIDTH, HEIGHT);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = '#3a1f10';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`切了 ${sliced} 個`, 14, 28, 17, '#ffffff');
    if (slow > 0) text('慢動作', 180, 28, 16, '#a8e4ff', 'center');
    text('♥'.repeat(Math.max(0, lives)), 346, 29, 20, '#ff8a80', 'right');

    ctx.lineJoin = 'round';
    if (elapsed < 2.6) {
      outlined('劃過去切水果', 180, 414, 30, '#ffffff');
      outlined('別切到鞭炮，也別漏掉', 180, 446, 18, '#ffe066');
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2.4);
      outlined(f.str, f.x, f.y, f.size, f.color);
    }
    ctx.globalAlpha = 1;
  }

  function outlined(str, x, y, size, color) {
    ctx.font = `900 ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#3a1f10';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const loop = createGameLoop({ update, render });
  const active = () => loop.isRunning() && !loop.isPaused();
  const onPointerDown = (e) => {
    if (!active()) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    const old = blades.get(e.pointerId);
    blades.set(e.pointerId, { down: true, trail: [{ x: p.x, y: p.y, t: 0 }], combo: old?.combo || 0, comboT: old?.comboT || 0, x: p.x, y: p.y });
  };
  const onPointerMove = (e) => {
    const b = blades.get(e.pointerId);
    if (!b?.down || !active()) return;
    // 手指很快時，瀏覽器會把中間的點合併，要拿回來才不會漏切
    const points = e.getCoalescedEvents?.() || [];
    for (const q of points.length ? points : [e]) {
      const p = toLocalCoords(q.clientX, q.clientY);
      sweep(b, p.x, p.y);
    }
  };
  const onPointerUp = (e) => {
    const b = blades.get(e.pointerId);
    if (b) b.down = false;
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      blades = new Map();
      loop.pause();
    },
    resume() {
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.remove();
    },
    handleInput() {}
  };
}
