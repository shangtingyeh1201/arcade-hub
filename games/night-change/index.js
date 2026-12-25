import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 夜市找零王 (Night Market Change)
 * - 60 秒內算出該找多少錢，點錢幣放進找零盤再交給客人
 * - 用最少張數找開有加分；連續答對加成越來越高，找錯扣分但可以馬上修正
 * - 越後面的客人買越多樣，最後還得自己加總
 */
export function createNightChangeGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const MONEY = [1, 5, 10, 50, 100, 500];
  const MAX_PIECES = 30;

  const EASY_ITEMS = [
    ['🧋', '珍珠奶茶', 50],
    ['🍗', '大雞排', 85],
    ['🦪', '蚵仔煎', 70],
    ['🍢', '烤香腸', 35],
    ['🍧', '芒果冰', 80],
    ['🥟', '水煎包', 15],
    ['🍠', '地瓜球', 40],
    ['🍜', '大腸麵線', 55],
    ['🌽', '烤玉米', 65],
    ['🥞', '蔥油餅', 45]
  ];
  // 後段才出現的零頭價，逼人用到 1 元硬幣
  const HARD_ITEMS = [
    ['🥤', '冬瓜茶', 28],
    ['🍡', '糖葫蘆', 39],
    ['🧦', '特價襪子', 49],
    ['🧢', '棒球帽', 99],
    ['🍩', '甜甜圈', 23],
    ['🍉', '西瓜切盤', 56]
  ];

  const HAIR = ['#3f2a1d', '#1f2937', '#7c4a21', '#9ca3af', '#b45309'];
  const SHIRT = ['#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#a78bfa', '#f87171'];
  const SKIN = ['#fcd9b8', '#f5c69a', '#e8b080'];

  const TRAY = { x: 12, y: 222, w: 336, h: 82 };
  const BTN_CLEAR = { x: 12, y: 446, w: 98, h: 46 };
  const BTN_GIVE = { x: 118, y: 446, w: 230, h: 46 };
  const moneyBtn = (i) => ({ x: 12 + (i % 3) * 114, y: 312 + Math.floor(i / 3) * 65, w: 108, h: 59 });
  const traySlot = (i) => ({ x: TRAY.x + 6 + i * 54, y: TRAY.y + 26, w: 54, h: 54 });

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let score = 0;
  let streak = 0;
  let bestStreak = 0;
  let served = 0;
  let order = null;
  let guest = null;
  let tray = [];
  let history = [];
  let pressed = { key: '', t: 0 };
  let floats = [];
  let coins = [];
  let shake = 0;
  let time = 0;
  let tip = null;

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const given = () => tray.reduce((sum, n, i) => sum + n * MONEY[i], 0);

  function minPieces(amount) {
    let left = amount;
    let n = 0;
    for (let i = MONEY.length - 1; i >= 0; i--) {
      n += Math.floor(left / MONEY[i]);
      left %= MONEY[i];
    }
    return n;
  }

  function makeOrder() {
    const stage = served < 4 ? 0 : served < 9 ? 1 : 2;
    const pool = stage === 2 ? [...EASY_ITEMS, ...HARD_ITEMS, ...HARD_ITEMS] : EASY_ITEMS;
    const count = stage === 0 ? 1 : stage === 1 ? 2 : 2 + Math.floor(Math.random() * 2);
    const items = [];
    while (items.length < count) {
      const it = pick(pool);
      if (!items.some((o) => o[1] === it[1])) items.push(it);
    }
    const total = items.reduce((s, it) => s + it[2], 0);
    const notes = [50, 100, 200, 500, 1000].filter((n) => n > total);
    let paid = notes[Math.min(notes.length - 1, Math.random() < (stage === 0 ? 0.25 : 0.4) ? 1 : 0)];
    // 熟客會補零錢湊整數，例如 165 元付 215
    const extra = total % 50;
    if (stage === 2 && extra > 0 && Math.random() < 0.3) paid += extra;
    return { items, total, paid, change: paid - total, showTotal: stage < 2 };
  }

  function nextGuest() {
    order = makeOrder();
    guest = {
      hair: pick(HAIR),
      shirt: pick(SHIRT),
      skin: pick(SKIN),
      style: Math.floor(Math.random() * 4),
      glasses: Math.random() < 0.3,
      mood: 'wait',
      t: 0,
      leaving: 0
    };
    clearTray();
    tip = null;
  }

  function clearTray() {
    tray = MONEY.map(() => 0);
    history = [];
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    streak = 0;
    bestStreak = 0;
    served = 0;
    floats = [];
    coins = [];
    shake = 0;
    pressed = { key: '', t: 0 };
    nextGuest();
    onScore(0);
  }

  const active = () => loop.isRunning() && !loop.isPaused() && guest && !guest.leaving;

  function press(key) {
    pressed = { key, t: 0.12 };
  }

  function addMoney(i) {
    if (!active()) return;
    press(`m${i}`);
    if (history.length >= MAX_PIECES) {
      sfx.hurt();
      return;
    }
    tray[i]++;
    history.push(i);
    guest.mood = 'wait';
    tip = null;
    sfx.blip();
  }

  function removeMoney(i) {
    if (!active() || !tray[i]) return;
    tray[i]--;
    history.splice(history.lastIndexOf(i), 1);
    tip = null;
    sfx.tick();
  }

  function clearAll() {
    if (!active()) return;
    press('clear');
    clearTray();
    tip = null;
    sfx.tick();
  }

  function give() {
    if (!active()) return;
    press('give');
    const sum = given();
    if (sum === 0) {
      tip = '盤子裡還沒有錢喔';
      sfx.tick();
      return;
    }
    if (sum !== order.change) {
      const diff = sum - order.change;
      score = Math.max(0, score - 50);
      onScore(score);
      streak = 0;
      guest.mood = 'angry';
      shake = 0.3;
      tip = diff > 0 ? `多給了 $${diff}` : `還少 $${-diff}`;
      floats.push({ text: '-50', color: '#fca5a5', x: 78, y: 96, life: 1 });
      sfx.hurt();
      return;
    }
    streak++;
    bestStreak = Math.max(bestStreak, streak);
    served++;
    const best = history.length === minPieces(order.change);
    const pts = 200 + (best ? 50 : 0) + Math.min(10, streak - 1) * 20;
    score += pts;
    onScore(score);
    guest.mood = 'happy';
    guest.leaving = 0.001;
    floats.push({ text: `+${pts}`, color: '#fde047', x: 78, y: 96, life: 1.1 });
    if (best) floats.push({ text: '張數最少！', color: '#86efac', x: 78, y: 118, life: 1.1 });
    history.forEach((m, k) => {
      const s = traySlot(m);
      coins.push({ m, x: s.x + s.w / 2, y: s.y + 26, t: -k * 0.02 });
    });
    clearTray();
    if (best) sfx.powerup();
    else sfx.coin();
  }

  function update(dt) {
    time += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    pressed.t = Math.max(0, pressed.t - dt);
    shake = Math.max(0, shake - dt);
    guest.t += dt;
    if (guest.leaving) {
      guest.leaving += dt;
      if (guest.leaving > 0.62) nextGuest();
    }
    for (const f of floats) {
      f.y -= 22 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
    for (const c of coins) c.t += dt * 2.6;
    coins = coins.filter((c) => c.t < 1);

    if (timeLeft <= 0) {
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `服務 ${served} 位客人 · 最高連對 ${bestStreak}`);
    }
  }

  // ==================== 繪圖 ====================
  function box(r, radius, fill, stroke, lw = 2) {
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, radius);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const COIN = {
    1: ['#d98f4e', '#a85f28', '#5b2c0b'],
    5: ['#dfe5ec', '#a3afbd', '#334155'],
    10: ['#eef2f6', '#b4bfcc', '#334155'],
    50: ['#f7cf55', '#c9962a', '#6b4207'],
    100: ['#f08c8c', '#c75454', '#ffffff'],
    500: ['#c9a27a', '#93694a', '#ffffff']
  };

  function drawMoney(value, x, y, scale = 1) {
    const [face, edge, ink] = COIN[value];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (value >= 100) {
      box({ x: -27, y: -14, w: 54, h: 30 }, 4, 'rgba(0,0,0,0.22)');
      box({ x: -27, y: -16, w: 54, h: 30 }, 4, face, edge);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(-17, -1, 6, 0, Math.PI * 2);
      ctx.fill();
      text(String(value), 7, 4, 14, ink, 'center', '900');
    } else {
      const r = { 1: 14, 5: 15.5, 10: 17, 50: 18.5 }[value];
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(0, 2.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = edge;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = face;
      ctx.beginPath();
      ctx.arc(0, -0.8, r - 2.6, 0, Math.PI * 2);
      ctx.fill();
      text(String(value), 0, 5, value === 50 ? 16 : 15, ink, 'center', '900');
    }
    ctx.restore();
  }

  function drawGuest() {
    const g = guest;
    const enter = Math.min(1, g.t / 0.25);
    const out = g.leaving ? Math.max(0, (g.leaving - 0.32) / 0.3) : 0;
    const x = 78 - (1 - enter) * 130 - out * 150;
    const bob = g.mood === 'happy' ? -Math.abs(Math.sin(time * 14)) * 7 : Math.sin(time * 2.4) * 1.5;
    const jolt = g.mood === 'angry' && shake > 0 ? Math.sin(time * 60) * 4 : 0;
    ctx.save();
    ctx.translate(x + jolt, 158 + bob);

    if (g.style === 1) {
      ctx.fillStyle = g.hair;
      ctx.beginPath();
      ctx.roundRect(-35, -40, 70, 74, 28);
      ctx.fill();
    }
    ctx.fillStyle = g.shirt;
    ctx.beginPath();
    ctx.roundRect(-44, 26, 88, 60, 24);
    ctx.fill();
    ctx.fillStyle = g.skin;
    ctx.fillRect(-9, 16, 18, 16);
    ctx.beginPath();
    ctx.ellipse(0, 28, 13, 8, 0, 0, Math.PI);
    ctx.fill();
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 30, -6, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.roundRect(-30, -38, 60, 62, 27);
    ctx.fill();

    ctx.fillStyle = g.hair;
    if (g.style === 3) {
      ctx.fillStyle = g.shirt;
      ctx.beginPath();
      ctx.arc(0, -18, 31, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-4, -22, 46, 7, 3.5);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-32, -10);
      ctx.quadraticCurveTo(-36, -48, 0, -48);
      ctx.quadraticCurveTo(36, -48, 32, -10);
      ctx.quadraticCurveTo(24, -28, g.style === 0 ? 8 : 0, -28);
      ctx.quadraticCurveTo(-22, -26, -32, -10);
      ctx.fill();
      if (g.style === 2) {
        ctx.beginPath();
        ctx.arc(0, -52, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.strokeStyle = '#3b2314';
    ctx.fillStyle = '#3b2314';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      if (g.mood === 'happy') ctx.arc(s * 12, -5, 5, Math.PI * 1.1, Math.PI * 1.9);
      else ctx.arc(s * 12, -6, 2.4, 0, Math.PI * 2);
      if (g.mood === 'happy') ctx.stroke();
      else ctx.fill();
      if (g.mood === 'angry') {
        ctx.beginPath();
        ctx.moveTo(s * 18, -17);
        ctx.lineTo(s * 7, -12);
        ctx.stroke();
      }
      ctx.save();
      ctx.fillStyle = 'rgba(244,114,112,0.4)';
      ctx.beginPath();
      ctx.ellipse(s * 19, 3, 5, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (g.glasses) {
      ctx.lineWidth = 1.8;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s * 12, -6, 8.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-3.5, -6);
      ctx.lineTo(3.5, -6);
      ctx.stroke();
    }
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    if (g.mood === 'angry') ctx.arc(0, 15, 6, Math.PI * 1.15, Math.PI * 1.85);
    else if (g.mood === 'happy') {
      ctx.arc(0, 6, 8, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = '#b4412f';
      ctx.fill();
    } else ctx.arc(0, 5, 6, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();
  }

  function drawOrder() {
    const b = { x: 146, y: 74, w: 202, h: 134 };
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.moveTo(150, 140);
    ctx.lineTo(130, 152);
    ctx.lineTo(150, 158);
    ctx.fill();
    box(b, 14, '#fffaf0');
    if (guest.t < 0.12) return;
    order.items.forEach((it, i) => {
      const y = 96 + i * 20;
      text(it[0], 156, y, 14, '#1f2937');
      text(it[1], 178, y, 14, '#44311f');
      text(`$${it[2]}`, 338, y, 14, '#44311f', 'right');
    });
    ctx.strokeStyle = '#e3cfae';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(156, 148);
    ctx.lineTo(338, 148);
    ctx.stroke();
    ctx.setLineDash([]);
    text('合計', 156, 168, 14, '#7a5a3a');
    if (order.showTotal) text(`$${order.total}`, 338, 168, 16, '#44311f', 'right');
    else text('自己算！', 338, 168, 14, '#b45309', 'right');
    box({ x: 152, y: 176, w: 190, h: 26 }, 8, '#fde9c4');
    text('客人付了', 160, 194, 14, '#7a5a3a');
    text(`$${order.paid}`, 336, 196, 20, '#c2410c', 'right', '900');
  }

  function drawButton(r, key, fill, edge) {
    const down = pressed.t > 0 && pressed.key === key;
    box({ x: r.x, y: r.y + 3, w: r.w, h: r.h - 3 }, 13, edge);
    const top = { x: r.x, y: r.y + (down ? 3 : 0), w: r.w, h: r.h - 5 };
    box(top, 13, fill);
    return top;
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#2a1a3a';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const glow = ctx.createLinearGradient(0, 60, 0, 214);
    glow.addColorStop(0, '#5b2a4d');
    glow.addColorStop(1, '#a4513c');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 44, WIDTH, 172);

    drawGuest();
    drawOrder();

    // 棚子
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? '#fff4e2' : '#dc3f36';
      ctx.beginPath();
      ctx.moveTo(i * 30, 38);
      ctx.lineTo(i * 30 + 30, 38);
      ctx.lineTo(i * 30 + 30, 54);
      ctx.arc(i * 30 + 15, 54, 15, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = '#1c1028';
    ctx.fillRect(0, 0, WIDTH, 40);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 27, 17, timeLeft <= 10 ? '#fda4af' : '#fff7ed');
    text(`第 ${served + (guest.leaving ? 0 : 1)} 位`, WIDTH / 2, 27, 15, '#e9d5ff', 'center');
    text(`連對 ${streak}`, WIDTH - 14, 27, 17, streak >= 3 ? '#fde047' : '#fff7ed', 'right');

    // 櫃台
    ctx.fillStyle = '#7a4524';
    ctx.fillRect(0, 214, WIDTH, HEIGHT - 214);
    ctx.fillStyle = '#9c5c31';
    ctx.fillRect(0, 214, WIDTH, 5);

    // 找零盤
    const jolt = shake > 0 ? Math.sin(time * 55) * 5 * (shake / 0.3) : 0;
    ctx.save();
    ctx.translate(jolt, 0);
    box({ x: TRAY.x, y: TRAY.y + 3, w: TRAY.w, h: TRAY.h }, 14, '#4a2812');
    box(TRAY, 14, tip && guest.mood === 'angry' ? '#7f2d2d' : '#23543f');
    text('找零盤', 24, 242, 14, '#e2f5e9');
    if (tip) text(tip, 78, 242, 14, '#fde68a');
    else if (!history.length) text('點下面的錢放進來', 78, 242, 13, '#b9dccb', 'left', 'normal');
    text(`$${given()}`, 338, 243, 18, '#ffffff', 'right', '900');
    MONEY.forEach((m, i) => {
      const s = traySlot(i);
      const n = tray[i];
      if (!n) return;
      const cx = s.x + s.w / 2;
      const layers = Math.min(4, n);
      for (let k = 0; k < layers; k++) drawMoney(m, cx, s.y + 25 - k * 3, m >= 100 ? 0.86 : 0.95);
      text(`×${n}`, cx, s.y + 52, 13, '#ffffff', 'center');
    });
    ctx.restore();

    MONEY.forEach((m, i) => {
      const r = moneyBtn(i);
      const top = drawButton(r, `m${i}`, '#fff1d6', '#c69558');
      drawMoney(m, top.x + top.w / 2, top.y + top.h / 2 + 1, m >= 100 ? 1.12 : 1.18);
    });

    const c = drawButton(BTN_CLEAR, 'clear', '#e8d9c5', '#a58662');
    text('清空', c.x + c.w / 2, c.y + 27, 17, '#5b3a1e', 'center');
    const g = drawButton(BTN_GIVE, 'give', history.length ? '#ef5a3c' : '#c98a78', history.length ? '#a92f17' : '#935845');
    text('交給客人', g.x + g.w / 2, g.y + 28, 19, '#ffffff', 'center', '900');

    for (const k of coins) {
      if (k.t < 0) continue;
      const e = k.t * k.t;
      drawMoney(MONEY[k.m], k.x + (78 - k.x) * e, k.y + (190 - k.y) * k.t - Math.sin(k.t * Math.PI) * 46, 0.95 - e * 0.4);
    }

    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = '900 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#2a1a3a';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });

  const onPointerDown = (e) => {
    if (!active()) return;
    e.preventDefault();
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    if (inside(BTN_GIVE, x, y)) return give();
    if (inside(BTN_CLEAR, x, y)) return clearAll();
    for (let i = 0; i < MONEY.length; i++) {
      if (inside(moneyBtn(i), x, y)) return addMoney(i);
      if (inside(traySlot(i), x, y)) return removeMoney(i);
    }
  };

  const onKeyDown = (e) => {
    const m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
    if (m && !e.repeat) addMoney(Number(m[1]) - 1);
    else if (e.code === 'Backspace') {
      if (!active()) return;
      e.preventDefault();
      if (history.length) removeMoney(history[history.length - 1]);
    }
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
    handleInput(action, isDown) {
      if (isDown && action === 'action') give();
    }
  };
}
