import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 夜市撈金魚 (Night Market Goldfish Scoop)
 * - 按住：紙網下水；放開：撈起網內的魚
 * - 紙網泡水、快速移動都會變薄；魚越重越吃紙，撐不住就破網、魚全跑掉
 * - 一次撈越多隻倍率越高；每 600 分送一支新網；限時 60 秒或紙網用完結束
 */
export function createGoldfishScoopGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const POOL = { x: 12, y: 56, w: 336, h: 346 };
  const NET_R = 34;
  const START_NETS = 3;
  const BONUS_NET_EVERY = 600;
  const FISH_COUNT = 12;
  const TOUCH_LIFT = 52; // 觸控時紙網顯示在手指上方，避免被手指擋住
  const KEY_SPEED = 210;

  // cost：撈起時消耗的紙網耐久（滿值 100）
  const KINDS = {
    red: { points: 20, cost: 9, size: 11, speed: 34, color: '#f97316', fin: '#fdba74', weight: 0.5 },
    black: { points: 40, cost: 16, size: 13, speed: 42, color: '#1e293b', fin: '#64748b', weight: 0.27 },
    koi: { points: 90, cost: 32, size: 18, speed: 54, color: '#f8fafc', fin: '#fecaca', weight: 0.16 },
    gold: { points: 160, cost: 22, size: 12, speed: 88, color: '#facc15', fin: '#fef08a', weight: 0.07 }
  };

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let score = 0;
  let caught = 0;
  let nets = START_NETS;
  let nextBonus = BONUS_NET_EVERY;
  let paper = 100;
  let net = null; // { x, y, tx, ty, dipped, speed }
  let swapTimer = 0;
  let fish = [];
  let bowl = [];
  let ripples = [];
  let floats = [];
  let time = 0;
  let pointerId = null;
  const keys = { up: false, down: false, left: false, right: false };

  function pickKind() {
    let r = Math.random();
    for (const [name, k] of Object.entries(KINDS)) {
      r -= k.weight;
      if (r <= 0) return name;
    }
    return 'red';
  }

  function spawnFish(anywhere = false) {
    const kind = pickKind();
    const fromLeft = Math.random() < 0.5;
    fish.push({
      kind,
      x: anywhere ? POOL.x + 30 + Math.random() * (POOL.w - 60) : fromLeft ? POOL.x - 24 : POOL.x + POOL.w + 24,
      y: POOL.y + 34 + Math.random() * (POOL.h - 68),
      ang: anywhere ? Math.random() * Math.PI * 2 : fromLeft ? 0 : Math.PI,
      turn: 0,
      turnTimer: Math.random() * 1.5,
      panic: 0,
      phase: Math.random() * 10
    });
  }

  function clampNet(x, y) {
    return {
      x: Math.max(POOL.x + 16, Math.min(POOL.x + POOL.w - 16, x)),
      y: Math.max(POOL.y + 16, Math.min(POOL.y + POOL.h - 16, y))
    };
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    caught = 0;
    nets = START_NETS;
    nextBonus = BONUS_NET_EVERY;
    paper = 100;
    const cx = WIDTH / 2;
    const cy = POOL.y + POOL.h / 2;
    net = { x: cx, y: cy, tx: cx, ty: cy, dipped: false, speed: 0 };
    swapTimer = 0;
    fish = [];
    bowl = [];
    ripples = [];
    floats = [];
    pointerId = null;
    releaseKeys();
    for (let i = 0; i < FISH_COUNT; i++) spawnFish(true);
    onScore(0);
  }

  function releaseKeys() {
    for (const k of Object.keys(keys)) keys[k] = false;
  }

  function addFloat(text, x, y, color) {
    floats.push({ text, color, life: 1.1, y, x: Math.max(80, Math.min(WIDTH - 80, x)) });
  }

  function ripple(x, y) {
    ripples.push({ x, y, life: 0.7 });
  }

  function dip() {
    if (net.dipped || swapTimer > 0) return;
    net.dipped = true;
    ripple(net.x, net.y);
    sfx.tick();
  }

  function breakNet() {
    net.dipped = false;
    paper = 0;
    nets--;
    swapTimer = 0.7;
    ripple(net.x, net.y);
    addFloat('紙網破了！', net.x, net.y - 40, '#fecaca');
    sfx.hurt();
    for (const f of fish) if (Math.hypot(f.x - net.x, f.y - net.y) < 90) scare(f);
  }

  function scare(f) {
    f.panic = 0.8;
    f.ang = Math.atan2(f.y - net.y, f.x - net.x);
  }

  function lift() {
    if (!net.dipped) return;
    net.dipped = false;
    ripple(net.x, net.y);

    const inside = fish.filter((f) => Math.hypot(f.x - net.x, f.y - net.y) < NET_R - 3);
    if (!inside.length) {
      sfx.blip();
      return;
    }

    const cost = inside.reduce((sum, f) => sum + KINDS[f.kind].cost, 0);
    if (cost >= paper) {
      breakNet();
      return;
    }

    paper -= cost;
    const mult = 1 + (inside.length - 1) * 0.5;
    const pts = Math.round(inside.reduce((sum, f) => sum + KINDS[f.kind].points, 0) * mult);
    score += pts;
    caught += inside.length;
    onScore(score);
    bowl.push(...inside.map((f) => f.kind));
    bowl = bowl.slice(-14);
    fish = fish.filter((f) => !inside.includes(f));
    addFloat(
      inside.length > 1 ? `一網 ${inside.length} 隻 +${pts}` : `+${pts}`,
      net.x,
      net.y - 40,
      inside.length > 1 ? '#fde047' : '#ffffff'
    );
    if (inside.length > 1 || inside[0].kind === 'gold') sfx.powerup();
    else sfx.coin();

    while (score >= nextBonus) {
      nextBonus += BONUS_NET_EVERY;
      nets++;
      addFloat('老闆送你一支新網！', WIDTH / 2, POOL.y + 60, '#86efac');
    }
  }

  function moveNetTo(e) {
    const p = toLocalCoords(e.clientX, e.clientY);
    const lifted = e.pointerType === 'touch' ? TOUCH_LIFT : 0;
    const c = clampNet(p.x, p.y - lifted);
    net.tx = c.x;
    net.ty = c.y;
  }

  const active = () => loop.isRunning() && !loop.isPaused();

  const onPointerDown = (e) => {
    if (!active() || pointerId !== null) return;
    e.preventDefault();
    pointerId = e.pointerId;
    moveNetTo(e);
    // 下網時直接就定位，不把「移到按下的位置」算成水中拖動
    net.x = net.tx;
    net.y = net.ty;
    dip();
  };

  const onPointerMove = (e) => {
    if (!active()) return;
    if (pointerId === null ? e.pointerType === 'mouse' : e.pointerId === pointerId) moveNetTo(e);
  };

  const onPointerUp = (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (active()) lift();
  };

  const onPointerCancel = (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    net.dipped = false;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);

  function updateNet(dt) {
    const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (kx || ky) {
      const len = Math.hypot(kx, ky);
      const c = clampNet(net.tx + (kx / len) * KEY_SPEED * dt, net.ty + (ky / len) * KEY_SPEED * dt);
      net.tx = c.x;
      net.ty = c.y;
    }

    // 水中有阻力，移動比水面上慢
    const follow = Math.min(1, dt * (net.dipped ? 9 : 24));
    const dx = (net.tx - net.x) * follow;
    const dy = (net.ty - net.y) * follow;
    net.x += dx;
    net.y += dy;
    net.speed = dt > 0 ? Math.hypot(dx, dy) / dt : 0;

    if (net.dipped) {
      paper -= (8 + Math.min(45, net.speed * 0.09)) * dt;
      if (paper <= 0) breakNet();
    }
  }

  function updateFish(dt) {
    const haste = 1 + (1 - timeLeft / DURATION) * 0.5;
    for (const f of fish) {
      const k = KINDS[f.kind];
      f.phase += dt * (f.panic > 0 ? 18 : 8);
      f.panic = Math.max(0, f.panic - dt);
      f.turnTimer -= dt;
      if (f.turnTimer <= 0) {
        f.turnTimer = 0.6 + Math.random() * 1.6;
        f.turn = (Math.random() - 0.5) * 2.4;
      }

      if (net.dipped && f.panic <= 0) {
        const d = Math.hypot(f.x - net.x, f.y - net.y);
        if (d < 78 && net.speed > 130) scare(f);
      }

      // 靠近池邊時轉回池中央
      const m = 30;
      const nearEdge =
        f.x < POOL.x + m || f.x > POOL.x + POOL.w - m || f.y < POOL.y + m || f.y > POOL.y + POOL.h - m;
      if (nearEdge) {
        const want = Math.atan2(POOL.y + POOL.h / 2 - f.y, WIDTH / 2 - f.x);
        const diff = Math.atan2(Math.sin(want - f.ang), Math.cos(want - f.ang));
        f.ang += Math.max(-4 * dt, Math.min(4 * dt, diff));
      } else {
        f.ang += f.turn * dt;
      }

      const v = k.speed * haste * (f.panic > 0 ? 2.6 : 1);
      f.x += Math.cos(f.ang) * v * dt;
      f.y += Math.sin(f.ang) * v * dt;
      f.y = Math.max(POOL.y + 12, Math.min(POOL.y + POOL.h - 12, f.y));
      f.x = Math.max(POOL.x - 26, Math.min(POOL.x + POOL.w + 26, f.x));
    }
    while (fish.length < FISH_COUNT) spawnFish();
  }

  function finish(reason) {
    loop.stop();
    render();
    sfx.win();
    onGameOver(score, `${reason} · 撈到 ${caught} 隻`);
  }

  function update(dt) {
    time += dt;
    timeLeft = Math.max(0, timeLeft - dt);

    for (const r of ripples) r.life -= dt;
    ripples = ripples.filter((r) => r.life > 0);
    for (const f of floats) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (swapTimer > 0) {
      swapTimer -= dt;
      if (swapTimer <= 0) {
        if (nets <= 0) {
          finish('紙網用完了');
          return;
        }
        paper = 100;
      }
    }

    updateNet(dt);
    updateFish(dt);

    if (timeLeft <= 0) finish('時間到');
  }

  function drawFish(x, y, ang, kind, scale = 1, phase = 0) {
    const k = KINDS[kind];
    const s = k.size * scale;
    const wag = Math.sin(phase) * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    ctx.save();
    ctx.translate(-s * 0.85, 0);
    ctx.rotate(wag);
    ctx.fillStyle = k.fin;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-s * 0.7, -s * 0.9, -s * 1.15, -s * 0.55);
    ctx.quadraticCurveTo(-s * 0.75, 0, -s * 1.15, s * 0.55);
    ctx.quadraticCurveTo(-s * 0.7, s * 0.9, 0, 0);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = k.fin;
    ctx.beginPath();
    ctx.ellipse(s * 0.1, -s * 0.5, s * 0.36, s * 0.18, -0.5, 0, Math.PI * 2);
    ctx.ellipse(s * 0.1, s * 0.5, s * 0.36, s * 0.18, 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    if (kind === 'koi') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(s * 0.42, 0, s * 0.3, s * 0.3, 0, 0, Math.PI * 2);
      ctx.ellipse(-s * 0.35, s * 0.05, s * 0.32, s * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.6, s * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [-1, 1]) {
      const er = kind === 'black' ? s * 0.2 : s * 0.14;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s * 0.62, side * s * 0.34, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(s * 0.67, side * s * 0.34, er * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPool() {
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.roundRect(POOL.x - 6, POOL.y - 6, POOL.w + 12, POOL.h + 12, 22);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(POOL.x, POOL.y, POOL.w, POOL.h, 17);
    ctx.clip();
    const water = ctx.createLinearGradient(0, POOL.y, 0, POOL.y + POOL.h);
    water.addColorStop(0, '#22a6c4');
    water.addColorStop(1, '#0e7490');
    ctx.fillStyle = water;
    ctx.fillRect(POOL.x, POOL.y, POOL.w, POOL.h);

    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const y = POOL.y + 26 + i * 50;
      ctx.beginPath();
      for (let x = POOL.x; x <= POOL.x + POOL.w; x += 14) {
        ctx.lineTo(x, y + Math.sin(x * 0.045 + time * 1.4 + i * 1.7) * 5);
      }
      ctx.stroke();
    }

    // 紙網在水下時位於魚的下方，看得清楚網內有哪些魚
    if (net.dipped) drawNet();
    for (const f of fish) {
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.ellipse(f.x + 4, f.y + 8, KINDS[f.kind].size, KINDS[f.kind].size * 0.45, f.ang, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      drawFish(f.x, f.y, f.ang, f.kind, 1, f.phase);
    }

    for (const r of ripples) {
      const t = 1 - r.life / 0.7;
      ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - t)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, NET_R * (0.7 + t * 1.1), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    if (!net.dipped) drawNet();
  }

  function drawNet() {
    if (swapTimer > 0 && nets <= 0) return;
    const up = net.dipped ? 0 : -6;
    const x = net.x;
    const y = net.y + up;
    ctx.save();
    ctx.globalAlpha = swapTimer > 0 ? 0.45 : 1;

    if (!net.dipped) {
      ctx.fillStyle = 'rgba(2,6,23,0.2)';
      ctx.beginPath();
      ctx.arc(net.x + 5, net.y + 10, NET_R, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#be123c';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + NET_R * 0.72, y + NET_R * 0.72);
    ctx.lineTo(x + NET_R * 1.7, y + NET_R * 1.7);
    ctx.stroke();

    if (paper > 0) {
      ctx.fillStyle = `rgba(255,255,255,${0.14 + (paper / 100) * 0.46})`;
      ctx.beginPath();
      ctx.arc(x, y, NET_R, 0, Math.PI * 2);
      ctx.fill();
      // 紙越薄裂痕越多
      ctx.strokeStyle = 'rgba(15,23,42,0.45)';
      ctx.lineWidth = 1.5;
      const cracks = Math.floor((100 - paper) / 18);
      for (let i = 0; i < cracks; i++) {
        const a = i * 2.4;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
        ctx.lineTo(x + Math.cos(a + 0.35) * NET_R * 0.5, y + Math.sin(a + 0.35) * NET_R * 0.5);
        ctx.lineTo(x + Math.cos(a) * NET_R * 0.85, y + Math.sin(a) * NET_R * 0.85);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, NET_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawHud() {
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = timeLeft <= 10 ? '#fda4af' : '#fef3c7';
    ctx.fillText(`⏱ ${Math.ceil(timeLeft)}s`, 16, 26);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(`紙網 x${Math.max(0, nets)}`, WIDTH - 16, 26);

    const bx = 112;
    const bw = 136;
    ctx.fillStyle = 'rgba(2,6,23,0.45)';
    ctx.beginPath();
    ctx.roundRect(bx, 19, bw, 14, 7);
    ctx.fill();
    if (paper > 0) {
      ctx.fillStyle = paper < 30 ? '#f87171' : paper < 60 ? '#fbbf24' : '#86efac';
      ctx.beginPath();
      ctx.roundRect(bx + 2, 21, Math.max(10, (bw - 4) * (paper / 100)), 10, 5);
      ctx.fill();
    }

    // 戰利品水盆
    const top = POOL.y + POOL.h + 18;
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.roundRect(16, top, WIDTH - 32, 42, 21);
    ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.roundRect(21, top + 5, WIDTH - 42, 32, 16);
    ctx.fill();
    bowl.forEach((kind, i) => {
      drawFish(44 + i * 21, top + 21 + Math.sin(time * 2 + i) * 3, 0, kind, 0.68, time * 6 + i);
    });

    ctx.fillStyle = bowl.length ? '#fed7aa' : '#0c4a6e';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    if (!bowl.length) ctx.fillText('按住下網，魚游進網子再放開', WIDTH / 2, top + 21);
    else ctx.fillText(`已撈 ${caught} 隻 · 再 ${nextBonus - score} 分送新網`, WIDTH / 2, HEIGHT - 12);
    ctx.textBaseline = 'alphabetic';
  }

  function render() {
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 0; x < WIDTH; x += 48) ctx.fillRect(x, 0, 24, HEIGHT);

    drawPool();
    drawHud();

    ctx.textAlign = 'center';
    ctx.font = 'bold 17px sans-serif';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      pointerId = null;
      net.dipped = false;
      releaseKeys();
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
      window.removeEventListener('pointercancel', onPointerCancel);
      canvas.remove();
    },
    handleInput(action, pressed) {
      if (action in keys) {
        keys[action] = pressed && active();
        return;
      }
      if (action === 'action' && active()) {
        if (pressed) dip();
        else lift();
      }
    }
  };
}
