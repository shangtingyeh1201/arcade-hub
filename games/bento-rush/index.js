import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 便當夾菜王 (Bento Rush)
 * - 看客人點了哪些菜，從菜檯夾進便當盒，夾齊自動蓋上出餐
 * - 第 4 個客人起，點單看幾秒就會蓋住，要靠記憶；夾錯會再亮一次
 * - 越後面菜越多、菜檯還會換位置；60 秒倒數比總分
 */
export function createBentoRushGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const DISHES = ['排骨', '雞腿', '滷蛋', '青菜', '玉米', '豆腐', '香腸', '炸蝦', '紅蘿蔔'];
  const BOX = { x: 40, y: 176, w: 280, h: 88 };
  const tray = (i) => ({ x: 10 + (i % 3) * 115, y: 276 + Math.floor(i / 3) * 73, w: 110, h: 68 });

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let score = 0;
  let served = 0;
  let streak = 0;
  let bestStreak = 0;
  let layout = [];
  let order = null;
  let orderT = 0;
  let show = 0; // 點單還會亮幾秒；Infinity 表示一直看得到
  let picked = [];
  let closing = 0;
  let mistakes = 0;
  let press = { i: -1, t: 0, bad: false };
  let flying = [];
  let floats = [];
  let face = 0;
  let time = 0;

  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function nextOrder() {
    const n = served < 3 ? 3 : served < 7 ? 4 : served < 12 ? 5 : 6;
    order = shuffle(DISHES.keys()).slice(0, n);
    // 後段會出現「同一道菜兩份」
    if (served >= 5 && Math.random() < 0.5) order[n - 1] = order[0];
    show = served < 3 ? Infinity : served < 7 ? 2.6 : 2.8;
    if (served >= 9) layout = shuffle(layout);
    picked = [];
    orderT = 0;
    closing = 0;
    mistakes = 0;
    face = Math.floor(Math.random() * 5);
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    served = 0;
    streak = 0;
    bestStreak = 0;
    layout = shuffle(DISHES.keys());
    flying = [];
    floats = [];
    press = { i: -1, t: 0, bad: false };
    nextOrder();
    onScore(0);
  }

  const left = (d) => order.filter((o) => o === d).length - picked.filter((o) => o === d).length;

  function slot(k) {
    const n = order.length;
    const cols = n > 4 ? 3 : n;
    const rows = Math.ceil(n / cols);
    const w = (BOX.w - 16) / cols;
    const h = (BOX.h - 16) / rows;
    return { x: BOX.x + 8 + (k % cols) * w + w / 2, y: BOX.y + 8 + Math.floor(k / cols) * h + h / 2, w, h };
  }

  function pick(i) {
    if (!loop.isRunning() || loop.isPaused() || closing || orderT < 0.15) return;
    const d = layout[i];
    const t = tray(i);
    if (left(d) <= 0) {
      press = { i, t: 0.25, bad: true };
      score = Math.max(0, score - 20);
      onScore(score);
      streak = 0;
      mistakes++;
      if (show !== Infinity) show = Math.max(show, orderT + 1.1); // 夾錯再給看一次
      floats.push({ str: '沒有點這個 -20', x: Math.max(74, Math.min(286, t.x + 55)), y: t.y + 20, life: 0.9, color: '#ffc2b8' });
      sfx.hurt();
      return;
    }
    press = { i, t: 0.14, bad: false };
    picked.push(d);
    flying.push({ d, k: picked.length - 1, x: t.x + 55, y: t.y + 28, t: 0 });
    sfx.blip();
    if (picked.length < order.length) return;

    served++;
    streak++;
    bestStreak = Math.max(bestStreak, streak);
    const quick = Math.max(0, Math.round(60 - orderT * 9));
    const pts = 40 * order.length + quick + (mistakes ? 0 : Math.min(100, streak * 10));
    score += pts;
    onScore(score);
    closing = 0.001;
    floats.push({ str: mistakes ? `出餐 +${pts}` : `完美出餐 +${pts}`, x: 180, y: 166, life: 1, color: mistakes ? '#ffffff' : '#ffe066' });
    if (mistakes) sfx.coin();
    else sfx.powerup();
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    orderT += dt;
    press.t = Math.max(0, press.t - dt);
    for (const f of flying) f.t += dt * 6;
    flying = flying.filter((f) => f.t < 1);
    if (closing && (closing += dt) > 0.62) nextOrder();
    for (const f of floats) {
      f.y -= 20 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
    if (timeLeft <= 0) {
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `出餐 ${served} 個 · 最高連續 ${bestStreak} 個`);
    }
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function box(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function oval(x, y, rx, ry, color, rot = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  /** 以寬約 44、高約 30 為基準畫菜 */
  function drawDish(d, x, y, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (d === 0) {
      ctx.fillStyle = '#8f4a1b';
      ctx.beginPath();
      ctx.moveTo(-20, -4);
      ctx.quadraticCurveTo(-16, -16, 0, -13);
      ctx.quadraticCurveTo(20, -14, 20, 2);
      ctx.quadraticCurveTo(16, 16, -2, 13);
      ctx.quadraticCurveTo(-22, 14, -20, -4);
      ctx.fill();
      ctx.fillStyle = '#c4742d';
      ctx.beginPath();
      ctx.ellipse(0, -1.5, 17, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [a, b] of [[-9, -4], [2, 3], [9, -4], [-4, 4], [1, -6]]) oval(a, b, 2.4, 1.6, '#8f4a1b');
      box(16, -4, 11, 6, 3, '#fff3dc');
    } else if (d === 1) {
      ctx.strokeStyle = '#fff3dc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(8, 4);
      ctx.lineTo(21, 10);
      ctx.stroke();
      oval(22, 7.5, 3.6, 3.6, '#fff3dc');
      oval(21, 12, 3.6, 3.6, '#fff3dc');
      oval(-5, 0, 17, 12.5, '#a3541c', 0.35);
      oval(-6, -2, 14.5, 9.5, '#d5812f', 0.35);
      oval(-11, -6, 5, 2.6, '#f0b264', 0.2);
    } else if (d === 2) {
      oval(-1, 0, 19, 14, '#7b4520');
      oval(-1, -1, 17.5, 12.5, '#b97a45');
      oval(1, 0, 13, 9.5, '#fff6e6');
      oval(2, 0, 7.5, 6.5, '#f5a623');
      oval(0, -2, 2.6, 1.6, '#ffd67a');
    } else if (d === 3) {
      ctx.strokeStyle = '#d7efc0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (const a of [-12, -3, 6, 14]) {
        ctx.moveTo(a, 11);
        ctx.quadraticCurveTo(a + 3, 2, a - 2, -5);
      }
      ctx.stroke();
      for (const [a, b, r] of [[-14, -5, 8], [-3, -8, 9], [9, -7, 9], [16, 0, 7], [2, 1, 7]]) oval(a, b, r, r * 0.75, '#3f9a45', 0.4);
      for (const [a, b] of [[-12, -7], [0, -9], [11, -8]]) oval(a, b, 4.5, 2.6, '#7cc56a', 0.4);
    } else if (d === 4) {
      for (const [a, b] of [[-10, 3], [10, -2]]) {
        oval(a, b + 2, 12, 12, '#d99a10');
        oval(a, b, 12, 11.5, '#ffd23f');
        for (let i = 0; i < 9; i++) oval(a + Math.cos(i * 0.7) * 8.6, b + Math.sin(i * 0.7) * 8, 2.6, 2.6, '#ffe88a');
        oval(a, b, 4.6, 4.4, '#f3e2a2');
      }
    } else if (d === 5) {
      for (const [a, b] of [[-11, 2], [10, -1]]) {
        box(a - 11, b - 6, 22, 17, 3, '#b9752f');
        box(a - 11, b - 11, 22, 14, 3, '#f3c777');
        box(a - 7, b - 8, 14, 7, 2, '#fbe3b0');
      }
    } else if (d === 6) {
      for (const [a, b] of [[-4, -7], [3, 6]]) {
        ctx.strokeStyle = '#8e2323';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(a - 14, b + 3);
        ctx.quadraticCurveTo(a, b - 4, a + 14, b + 2);
        ctx.stroke();
        ctx.strokeStyle = '#d2473c';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.strokeStyle = '#8e2323';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (const q of [-7, 0, 7]) {
          ctx.moveTo(a + q - 2, b - 3);
          ctx.lineTo(a + q + 2, b + 2);
        }
        ctx.stroke();
      }
    } else if (d === 7) {
      ctx.fillStyle = '#e8453c';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(25, -9);
      ctx.lineTo(23, 0);
      ctx.lineTo(25, 9);
      ctx.fill();
      ctx.strokeStyle = '#c77a1e';
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.quadraticCurveTo(0, -5, 11, 0);
      ctx.stroke();
      ctx.strokeStyle = '#f5b950';
      ctx.lineWidth = 13;
      ctx.stroke();
      for (const [a, b] of [[-14, -2], [-6, 3], [1, -5], [8, 2], [-10, 6]]) oval(a, b, 2, 2, '#ffe2a0');
    } else {
      for (const [a, b, r] of [[-12, 3, 10], [3, -4, 11], [14, 5, 8.5]]) {
        oval(a, b + 2, r, r * 0.9, '#c4540c');
        oval(a, b, r, r * 0.9, '#ff8c2e');
        oval(a, b, r * 0.55, r * 0.5, '#ffb066');
      }
    }
    ctx.restore();
  }

  function drawGuest() {
    const x = 42;
    const y = 122 + Math.sin(time * 2.4) * 1.5 - (closing ? Math.abs(Math.sin(time * 13)) * 6 : 0);
    const hair = ['#3f2a1d', '#1f2937', '#8a4b22', '#9ca3af', '#3f2a1d'][face];
    const shirt = ['#42a5f5', '#ef7da0', '#66bb6a', '#ffb347', '#a78bda'][face];
    box(x - 29, y + 20, 58, 50, 18, shirt);
    if (face === 1 || face === 4) box(x - 24, y - 22, 48, 50, 18, hair);
    oval(x, y, 21, 22, '#fcd3ae');
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(x - 22, y - 2);
    ctx.quadraticCurveTo(x - 24, y - 28, x, y - 28);
    ctx.quadraticCurveTo(x + 24, y - 28, x + 22, y - 2);
    ctx.quadraticCurveTo(x + 10, y - 16, x - 22, y - 2);
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle = '#3b2314';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      if (closing) {
        ctx.arc(x + s * 8, y + 3, 3.4, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else {
        ctx.arc(x + s * 8, y + 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.arc(x, y + 8, closing ? 5 : 3.6, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }

  function drawOrder() {
    const b = { x: 78, y: 52, w: 272, h: 112 };
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(84, 112);
    ctx.lineTo(68, 122);
    ctx.lineTo(84, 130);
    ctx.fill();
    box(b.x, b.y, b.w, b.h, 14, '#ffffff');
    const visible = orderT < show || closing;
    const n = order.length;
    const cols = n > 4 ? 3 : n;
    const cw = b.w / cols;
    const two = n > cols;
    order.forEach((d, k) => {
      const cx = b.x + (k % cols) * cw + cw / 2;
      const cy = b.y + (two ? 22 + Math.floor(k / cols) * 52 : 44);
      if (!visible) {
        box(cx - 24, cy - 14, 48, two ? 38 : 58, 9, '#f1e3cf');
        text('?', cx, cy + (two ? 12 : 24), 22, '#c79a68', 'center', '900');
        return;
      }
      const got = picked.filter((q) => q === d).length > order.slice(0, k).filter((q) => q === d).length;
      ctx.globalAlpha = got ? 0.35 : 1;
      drawDish(d, cx, cy, two ? 0.78 : 1);
      text(DISHES[d], cx, cy + (two ? 25 : 38), two ? 13 : 15, '#5b3a1e', 'center');
      ctx.globalAlpha = 1;
      if (got && !closing) text('✓', cx + 18, cy + 6, 20, '#2e9e4f', 'center', '900');
    });
    // 快蓋住前的倒數條
    if (visible && show !== Infinity && !closing) box(b.x + 12, b.y + b.h - 8, (b.w - 24) * Math.max(0, Math.min(1, (show - orderT) / 2.8)), 4, 2, '#ef7d3c');
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#2f7f79';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#378e87';
    for (let i = 0; i < 6; i++) ctx.fillRect(i * 60, 42, 30, 130);
    ctx.fillStyle = '#c98b52';
    ctx.fillRect(0, 170, WIDTH, HEIGHT);
    ctx.fillStyle = '#dba067';
    ctx.fillRect(0, 170, WIDTH, 5);
    drawGuest();
    ctx.fillStyle = '#c98b52';
    ctx.fillRect(0, 174, 76, 30);
    drawOrder();

    ctx.fillStyle = '#184a47';
    ctx.fillRect(0, 0, WIDTH, 42);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 28, 17, timeLeft <= 10 ? '#ffb3a7' : '#ffffff');
    text(`出餐 ${served} 個`, 180, 28, 16, '#ffffff', 'center');
    text(`連續 ${streak}`, 346, 28, 17, streak >= 3 ? '#ffe066' : '#ffffff', 'right');

    // 便當盒
    const slide = closing ? Math.max(0, (closing - 0.36) / 0.26) : Math.max(0, 1 - orderT / 0.16) * -1;
    ctx.save();
    ctx.translate(slide * 340, 0);
    box(BOX.x + 3, BOX.y + 6, BOX.w, BOX.h, 14, 'rgba(70,35,10,0.3)');
    box(BOX.x, BOX.y, BOX.w, BOX.h, 14, '#b5342c');
    box(BOX.x + 6, BOX.y + 6, BOX.w - 12, BOX.h - 12, 9, '#fff8ea');
    order.forEach((_, k) => {
      const s = slot(k);
      box(s.x - s.w / 2 + 3, s.y - s.h / 2 + 3, s.w - 6, s.h - 6, 7, '#f4e6cc');
      const d = picked[k];
      if (d === undefined || flying.some((f) => f.k === k)) return;
      drawDish(d, s.x, s.y, s.h < 50 ? 0.9 : 1.15);
    });
    if (closing > 0.16) {
      const k = Math.min(1, (closing - 0.16) / 0.12);
      ctx.globalAlpha = k;
      box(BOX.x - 2, BOX.y - 2 - (1 - k) * 18, BOX.w + 4, BOX.h + 4, 15, '#d8453b');
      box(BOX.x + 96, BOX.y - (1 - k) * 18, 88, BOX.h, 0, '#f6d9a8');
      text('便當', 180, BOX.y + 54 - (1 - k) * 18, 28, '#b5342c', 'center', '900');
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 菜檯
    layout.forEach((d, i) => {
      const t = tray(i);
      const hit = press.i === i && press.t > 0;
      box(t.x, t.y + 3, t.w, t.h - 1, 11, '#6d7b86');
      const oy = hit ? 3 : 0;
      box(t.x, t.y + oy, t.w, t.h - 4, 11, hit && press.bad ? '#f2a49c' : '#dfe6ea');
      box(t.x + 5, t.y + 5 + oy, t.w - 10, t.h - 14, 8, hit && press.bad ? '#ffd5cf' : '#f7fafb');
      drawDish(d, t.x + t.w / 2, t.y + 25 + oy, 1.02);
      text(DISHES[d], t.x + t.w / 2, t.y + 55 + oy, 14, '#33434d', 'center');
      text(String(i + 1), t.x + 14, t.y + 20 + oy, 11, '#93a2ad', 'center');
    });

    for (const f of flying) {
      const s = slot(f.k);
      drawDish(f.d, f.x + (s.x - f.x) * f.t, f.y + (s.y - f.y) * f.t - Math.sin(f.t * Math.PI) * 24, 1.1);
    }
    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#184a47';
      ctx.strokeText(f.str, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    for (let i = 0; i < 9; i++) {
      const t = tray(i);
      if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return pick(i);
    }
  };
  // 數字列照畫面編號；九宮格數字鍵依實際位置
  const NUMPAD = [6, 7, 8, 3, 4, 5, 0, 1, 2];
  const onKeyDown = (e) => {
    const m = /^(Digit|Numpad)([1-9])$/.exec(e.code);
    if (!m || e.repeat) return;
    const n = Number(m[2]) - 1;
    pick(m[1] === 'Numpad' ? NUMPAD[n] : n);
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
