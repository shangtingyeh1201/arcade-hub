import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 蔥油餅平分 (Fair Pancake Cut)
 * - 用手指劃過蔥油餅切開，讓每位客人分到一樣大
 * - 60 秒倒數比總分，切完一張馬上換下一張；人數越多的餅分數越高
 * - 形狀從圓形變成橢圓、方形、歪七扭八，切完 10 張後隨機出題
 * - 面積以實際切出的多邊形計算
 */
export function createPancakeCutGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const CX = 180;
  const CY = 268;
  const DURATION = 60;
  const REVIEW_TIME = 1.15;

  // people: 要切出的份數；cuts: 剛好要用的刀數
  const ROUNDS = [
    { people: 2, cuts: 1, shape: 'round' },
    { people: 4, cuts: 2, shape: 'round' },
    { people: 2, cuts: 1, shape: 'egg' },
    { people: 6, cuts: 3, shape: 'round' },
    { people: 3, cuts: 2, shape: 'square', note: '兩刀不要交叉' },
    { people: 4, cuts: 2, shape: 'egg' },
    { people: 8, cuts: 4, shape: 'round' },
    { people: 2, cuts: 1, shape: 'lumpy' },
    { people: 4, cuts: 2, shape: 'lumpy' },
    { people: 6, cuts: 3, shape: 'lumpy' }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  const BTN_REDO = { x: 110, y: 448, w: 140, h: 42 };

  let score = 0;
  let index = 0;
  let round = ROUNDS[0];
  let shape = [];
  let spots = [];
  let pieces = [];
  let cuts = [];
  let drag = null;
  let phase = 'cut'; // cut | review
  let phaseT = 0;
  let clock = DURATION;
  let judged = 0;
  let result = null;
  let fairSum = 0;
  let perfects = 0;
  let sparks = [];
  let shapeSeed = 0;
  let guide = null; // 鍵盤操作用的輔助線
  let guideTurn = 0;
  let guideMove = 0;
  let time = 0;

  // ==================== 幾何 ====================
  function area(poly) {
    let a = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      a += p.x * q.y - q.x * p.y;
    }
    return Math.abs(a) / 2;
  }

  function centroid(poly) {
    let a = 0;
    let x = 0;
    let y = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const c = p.x * q.y - q.x * p.y;
      a += c;
      x += (p.x + q.x) * c;
      y += (p.y + q.y) * c;
    }
    return { x: x / (3 * a), y: y / (3 * a) };
  }

  /** 以通過 a、b 的直線把多邊形分成兩半（餅的形狀保持外凸，所以最多兩塊） */
  function split(poly, a, b) {
    const side = (p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const left = [];
    const right = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const sp = side(p);
      const sq = side(q);
      (sp >= 0 ? left : right).push(p);
      if (sp >= 0 !== sq >= 0) {
        const t = sp / (sp - sq);
        const m = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
        left.push(m);
        right.push({ ...m });
      }
    }
    return [left, right].filter((s) => s.length > 2 && area(s) > 12);
  }

  function hull(points) {
    const pts = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
    const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
    const half = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
        out.push(p);
      }
      out.pop();
      return out;
    };
    return [...half(pts), ...half(pts.reverse())];
  }

  function makeShape(kind) {
    const turn = Math.random() * Math.PI * 2;
    const f1 = Math.random() * 6.28;
    const f2 = Math.random() * 6.28;
    const pts = [];
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      let r = 118;
      if (kind === 'round') r += Math.sin(a * 9 + f1) * 0.8;
      if (kind === 'egg') r = 118 * (1 + 0.13 * Math.cos(a)) * (1 - 0.13 * Math.sin(a) ** 2);
      if (kind === 'square') r = 106 / Math.pow(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, 0.2);
      if (kind === 'lumpy') r = 112 + Math.sin(a * 2 + f1) * 11 + Math.sin(a * 3 + f2) * 7;
      const t = kind === 'square' ? a + 0.12 : a + turn;
      pts.push({ x: CX + Math.cos(t) * r, y: CY + Math.sin(t) * r });
    }
    return hull(pts);
  }

  // ==================== 流程 ====================
  function loadRound(i) {
    index = i;
    round = ROUNDS[i] || ROUNDS[3 + Math.floor(Math.random() * (ROUNDS.length - 3))];
    shape = makeShape(round.shape);
    shapeSeed = Math.random() * 100;
    spots = Array.from({ length: 46 }, () => {
      const a = Math.random() * 6.28;
      const r = Math.sqrt(Math.random()) * 98;
      return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r, kind: Math.random(), rot: Math.random() * 3, s: 0.7 + Math.random() * 0.7 };
    });
    phase = 'cut';
    phaseT = 0;
    result = null;
    guide = null;
    clearCuts();
  }

  function clearCuts() {
    cuts = [];
    pieces = [shape];
    drag = null;
  }

  function redo() {
    if (phase !== 'cut' || !cuts.length) return;
    clearCuts();
    sfx.tick();
  }

  function resetGame() {
    clock = DURATION;
    judged = 0;
    score = 0;
    fairSum = 0;
    perfects = 0;
    sparks = [];
    loadRound(0);
    onScore(0);
  }

  function cutAlong(a, b) {
    const next = pieces.flatMap((p) => split(p, a, b));
    if (next.length === pieces.length) return false; // 沒切到餅
    pieces = next;
    // 把刀痕延長到餅外，畫面上看得出是一刀到底
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    cuts.push({ a: { x: a.x - ux * 400, y: a.y - uy * 400 }, b: { x: a.x + ux * 400, y: a.y + uy * 400 }, t: 0 });
    sfx.laser();
    if (cuts.length >= round.cuts) judge();
    return true;
  }

  function judge() {
    judged++;
    phase = 'review';
    phaseT = 0;
    drag = null;
    guide = null;
    const total = area(shape);
    const parts = pieces.map((p) => ({ poly: p, pct: (area(p) / total) * 100, c: centroid(p) }));
    let fair = 0;
    let base = 0;
    let title = '';
    let color = '#fecaca';
    if (parts.length !== round.people) title = `切成 ${parts.length} 塊，不是 ${round.people} 塊`;
    else {
      const ideal = 100 / round.people;
      const off = parts.reduce((s, p) => s + Math.abs(p.pct - ideal), 0) / parts.length;
      fair = Math.max(0, 100 - (off / ideal) * 100);
      if (fair >= 96) [base, title, color] = [300, '完美平分！', '#fde047'];
      else if (fair >= 90) [base, title, color] = [200, '很公平！', '#86efac'];
      else if (fair >= 80) [base, title, color] = [100, '還可以', '#bae6fd'];
      else title = '有人要抗議了';
    }
    // 刀數多的餅比較花時間，分數也比較高
    const pts = base ? base + (round.cuts - 1) * 50 : 0;
    score += pts;
    fairSum += fair;
    onScore(score);
    result = { parts, fair, title, color, pts };
    if (base === 300) {
      perfects++;
      sfx.win();
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * 6.28;
        const v = 90 + Math.random() * 170;
        sparks.push({ x: CX, y: CY, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.9, c: ['#fde047', '#4ade80', '#fb923c', '#ffffff'][i % 4] });
      }
    } else if (base) sfx.coin();
    else sfx.hurt();
  }

  function finish() {
    drag = null;
    loop.stop();
    render();
    sfx.win();
    onGameOver(score, `切了 ${judged} 張 · 完美 ${perfects} 張 · 平均公平度 ${judged ? Math.round(fairSum / judged) : 0}%`);
  }

  function update(dt) {
    time += dt;
    phaseT += dt;
    clock = Math.max(0, clock - dt);
    for (const c of cuts) c.t += dt;
    for (const s of sparks) {
      s.vy += 340 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    sparks = sparks.filter((s) => s.life > 0);

    if (phase === 'cut') {
      if (guide) {
        guide.angle += guideTurn * dt * 1.5;
        guide.shift = Math.max(-110, Math.min(110, guide.shift + guideMove * dt * 70));
      }
      if (clock <= 0) finish();
    } else if (phaseT > REVIEW_TIME) {
      if (clock <= 0) finish();
      else loadRound(index + 1);
    }
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function trace(poly) {
    ctx.beginPath();
    poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  }

  function drawPiece(poly, dx, dy) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.save();
    ctx.translate(0, 6);
    trace(poly);
    ctx.fillStyle = '#8a4b16';
    ctx.fill();
    ctx.restore();
    trace(poly);
    const g = ctx.createRadialGradient(CX - 20, CY - 26, 20, CX, CY, 130);
    g.addColorStop(0, '#fbe1a0');
    g.addColorStop(0.72, '#f0b95a');
    g.addColorStop(1, '#cf7f2a');
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    trace(poly);
    ctx.clip();
    // 蔥油餅一圈圈的層次
    ctx.strokeStyle = 'rgba(166,92,24,0.36)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let a = 0; a < 26; a += 0.15) {
      const r = a * 4.7 + Math.sin(a * 3 + shapeSeed) * 1.6;
      const x = CX + Math.cos(a + shapeSeed) * r;
      const y = CY + Math.sin(a + shapeSeed) * r;
      if (a) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    for (const s of spots) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      if (s.kind < 0.34) {
        ctx.fillStyle = 'rgba(148,72,16,0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 9 * s.s, 6 * s.s, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = s.kind < 0.7 ? '#3f9142' : '#6fb84a';
        ctx.beginPath();
        ctx.roundRect(-5 * s.s, -2 * s.s, 10 * s.s, 4 * s.s, 1.6);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    trace(poly);
    ctx.strokeStyle = '#a65c18';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function drawPerson(x, y, i, mood) {
    const skin = ['#fcd9b8', '#f5c69a', '#e8b080'][i % 3];
    const hair = ['#3f2a1d', '#7c4a21', '#1f2937', '#a8591c'][i % 4];
    ctx.save();
    ctx.translate(x, y + (mood === 'happy' ? -Math.abs(Math.sin(time * 9 + i)) * 4 : 0));
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(0, -2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, 2, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(0, -3, 12, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle = '#3b2314';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 4.4, 2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    if (mood === 'sad') ctx.arc(0, 10, 3, Math.PI * 1.15, Math.PI * 1.85);
    else ctx.arc(0, 5, 3.2, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    // 木桌
    ctx.fillStyle = '#5f3a22';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#6b4328' : '#65402a';
      ctx.fillRect(0, 128 + i * 64, WIDTH, 62);
    }
    // 鐵盤
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(CX, CY + 9, 158, 156, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3c434d';
    ctx.beginPath();
    ctx.arc(CX, CY, 157, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#525b67';
    ctx.beginPath();
    ctx.arc(CX, CY, 147, 0, Math.PI * 2);
    ctx.fill();

    // 上方訂單
    ctx.fillStyle = '#2b1a10';
    ctx.fillRect(0, 0, WIDTH, 102);
    text(`第 ${index + 1} 張`, 14, 26, 15, '#fde9c4');
    text(`平分給 ${round.people} 個人`, CX, 27, 19, '#ffffff', 'center', '900');
    text(`⏱ ${Math.ceil(clock)} 秒`, WIDTH - 14, 26, 16, clock <= 10 ? '#fda4af' : '#fde9c4', 'right');
    ctx.fillStyle = '#4b3120';
    ctx.fillRect(14, 36, WIDTH - 28, 5);
    ctx.fillStyle = clock <= 10 ? '#f87171' : '#fbbf24';
    ctx.fillRect(14, 36, (WIDTH - 28) * (clock / DURATION), 5);
    const mood = !result ? 'wait' : result.pts ? 'happy' : 'sad';
    for (let i = 0; i < round.people; i++) drawPerson(CX + (i - (round.people - 1) / 2) * 38, 72, i, mood);

    // 餅
    const spread = phase === 'review' ? Math.min(1, phaseT / 0.3) : 0;
    const pop = phase === 'cut' ? Math.min(1, phaseT / 0.22) : 1;
    ctx.save();
    ctx.translate(CX, CY);
    ctx.scale(0.7 + pop * 0.3, 0.7 + pop * 0.3);
    ctx.translate(-CX, -CY);
    if (result) {
      const placed = result.parts.map((p) => {
        const dx = p.c.x - CX;
        const dy = p.c.y - CY;
        const d = Math.hypot(dx, dy) || 1;
        const m = result.parts.length > 1 ? spread * 14 : 0;
        return { ...p, ox: (dx / d) * m, oy: (dy / d) * m };
      });
      placed.forEach((p) => drawPiece(p.poly, p.ox, p.oy));
      if (placed.length > 1) {
        for (const p of placed) {
          // 太小的塊把數字往外推，避免疊在一起
          const out = p.pct < 14 ? 16 : 0;
          const d = Math.hypot(p.c.x - CX, p.c.y - CY) || 1;
          const x = p.c.x + p.ox + ((p.c.x - CX) / d) * out;
          const y = p.c.y + p.oy + ((p.c.y - CY) / d) * out + 5;
          ctx.font = '900 15px sans-serif';
          ctx.textAlign = 'center';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#5b2c0b';
          ctx.strokeText(`${p.pct.toFixed(1)}%`, x, y);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(`${p.pct.toFixed(1)}%`, x, y);
        }
      }
    } else {
      drawPiece(shape, 0, 0);
      ctx.save();
      trace(shape);
      ctx.clip();
      ctx.lineCap = 'butt';
      for (const c of cuts) {
        ctx.strokeStyle = '#6d3a10';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(c.a.x, c.a.y);
        ctx.lineTo(c.b.x, c.b.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    if (guide && phase === 'cut') {
      const [a, b] = guideLine();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (drag) {
      const { a, b } = drag;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (len > 8) {
        // 刀子跟著手指
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        ctx.fillStyle = '#e5ebf2';
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-40, 0);
        ctx.lineTo(-40, -17);
        ctx.lineTo(-6, -17);
        ctx.quadraticCurveTo(6, -14, 6, 0);
        ctx.fill();
        ctx.fillStyle = '#a63a22';
        ctx.beginPath();
        ctx.roundRect(-68, -17, 30, 10, 4);
        ctx.fill();
        ctx.restore();
      }
    }

    for (const s of sparks) {
      ctx.globalAlpha = Math.min(1, s.life * 2);
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;

    if (result) {
      ctx.fillStyle = '#2b1a10';
      ctx.beginPath();
      ctx.roundRect(24, 434, WIDTH - 48, 58, 14);
      ctx.fill();
      text(result.title, CX, 457, 18, result.color, 'center', '900');
      const line = result.fair ? `公平度 ${result.fair.toFixed(1)}%　+${result.pts} 分` : '+0 分';
      text(line, CX, 480, 14, '#fde9c4', 'center');
    } else {
      const left = round.cuts - cuts.length;
      if (cuts.length) {
        ctx.fillStyle = '#8f5a34';
        ctx.beginPath();
        ctx.roundRect(BTN_REDO.x, BTN_REDO.y, BTN_REDO.w, BTN_REDO.h, 13);
        ctx.fill();
        text(`重切（還有 ${left} 刀）`, CX, BTN_REDO.y + 27, 15, '#ffffff', 'center');
      } else {
        text(`劃過整張餅，切 ${left} 刀${round.note ? `，${round.note}` : ''}`, CX, 474, 16, '#fff3dc', 'center');
      }
    }
  }

  function guideLine() {
    const ux = Math.cos(guide.angle);
    const uy = Math.sin(guide.angle);
    const ox = CX - uy * guide.shift;
    const oy = CY + ux * guide.shift;
    return [
      { x: ox - ux * 150, y: oy - uy * 150 },
      { x: ox + ux * 150, y: oy + uy * 150 }
    ];
  }

  const loop = createGameLoop({ update, render });
  const playable = () => loop.isRunning() && !loop.isPaused();

  const onPointerDown = (e) => {
    if (!playable() || phase !== 'cut' || drag) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    const b = BTN_REDO;
    if (cuts.length && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      redo();
      return;
    }
    guide = null;
    drag = { id: e.pointerId, a: p, b: p };
  };
  const onPointerMove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    drag.b = toLocalCoords(e.clientX, e.clientY);
  };
  const onPointerUp = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const { a } = drag;
    const b = toLocalCoords(e.clientX, e.clientY);
    drag = null;
    if (!playable() || phase !== 'cut') return;
    // 太短的劃線當成誤觸，不算一刀
    if (Math.hypot(b.x - a.x, b.y - a.y) >= 60) cutAlong(a, b);
  };
  const onPointerCancel = (e) => {
    if (drag?.id === e.pointerId) drag = null;
  };
  const onKeyDown = (e) => {
    if (e.code === 'Backspace' && playable()) {
      e.preventDefault();
      redo();
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);

  return {
    start() {
      guideTurn = 0;
      guideMove = 0;
      resetGame();
      loop.start();
    },
    pause() {
      drag = null;
      guideTurn = 0;
      guideMove = 0;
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
      window.removeEventListener('keydown', onKeyDown);
      canvas.remove();
    },
    handleInput(action, isDown) {
      const dir = { left: -1, right: 1, up: -1, down: 1 }[action];
      if (action === 'left' || action === 'right') guideTurn = isDown ? dir : 0;
      if (action === 'up' || action === 'down') guideMove = isDown ? dir : 0;
      if (!isDown || !playable() || phase !== 'cut') return;
      // 第一次按鍵只叫出輔助線，之後才切
      if (!guide) guide = { angle: 0, shift: 0 };
      else if (action === 'action') cutAlong(...guideLine());
    }
  };
}
