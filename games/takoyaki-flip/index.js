import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 章魚燒翻翻 (Takoyaki Flip)
 * - 60 秒內顧好烤盤：外圈指針走進綠色範圍時點一下翻面，兩面都烤好就完成一顆
 * - 太早翻會散掉、太晚會烤焦；每顆火候速度不同
 * - 烤盤從 4 洞增加到 6 洞、9 洞；每完成 8 顆裝滿一盒，另外加分
 */
export function createTakoyakiFlipGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const BOX_SIZE = 8;
  const ZONE_START = 0.6;
  const ZONE_END = 0.84;
  const FLIP_TIME = 0.24;
  const PLATE = { x: 10, y: 128, w: 340, h: 340 };

  const STAGES = [
    { at: 0, holes: 4, cols: 2 },
    { at: 14, holes: 6, cols: 2 },
    { at: 34, holes: 9, cols: 3 }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let done = 0;
  let boxed = 0;
  let boxFlash = 0;
  let burnt = 0;
  let stage = 0;
  let holes = [];
  let radius = 60;
  let floats = [];
  let flying = [];
  let smoke = [];
  let banner = null;
  let time = 0;

  function layout(i) {
    const { holes: n, cols } = STAGES[i];
    const rows = Math.ceil(n / cols);
    const cw = PLATE.w / cols;
    const ch = PLATE.h / rows;
    radius = Math.min(cw, ch) * 0.36;
    for (let k = 0; k < n; k++) {
      const x = PLATE.x + (k % cols) * cw + cw / 2;
      const y = PLATE.y + Math.floor(k / cols) * ch + ch / 2;
      if (holes[k]) {
        holes[k].tx = x;
        holes[k].ty = y;
      } else holes.push({ x, y, tx: x, ty: y, ball: null, wait: 0.2 + k * 0.25 });
    }
  }

  function pour(h) {
    const progress = 1 - timeLeft / DURATION;
    // 一面從生到焦的秒數，越後面越快，每顆都不一樣
    const span = (3.5 + Math.random() * 2.2) * (1 - progress * 0.25);
    h.ball = { heat: 0, side: 1, span, flip: 0, other: 0, burn: 0, born: 0 };
  }

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    combo = 0;
    maxCombo = 0;
    done = 0;
    boxed = 0;
    boxFlash = 0;
    burnt = 0;
    stage = 0;
    holes = [];
    floats = [];
    flying = [];
    smoke = [];
    banner = null;
    layout(0);
    onScore(0);
  }

  function addScore(n) {
    score = Math.max(0, score + n);
    onScore(score);
  }

  function addFloat(str, h, color) {
    floats.push({ str, color, x: Math.max(56, Math.min(WIDTH - 56, h.x)), y: h.y - radius * 0.5, life: 0.9 });
  }

  function tapHole(i) {
    const h = holes[i];
    if (!h || !loop.isRunning() || loop.isPaused()) return;
    const b = h.ball;
    if (!b || b.flip > 0 || b.burn > 0 || b.born < 0.2) return;

    if (b.heat < ZONE_START) {
      // 太早翻：麵糊散開，這一面重來一點
      combo = 0;
      addScore(-30);
      b.heat = Math.max(0, b.heat - 0.22);
      b.wobble = 0.35;
      addFloat('還沒熟 -30', h, '#fecaca');
      sfx.hit();
      return;
    }

    const mid = (ZONE_START + ZONE_END) / 2;
    const near = Math.max(0, 1 - Math.abs(b.heat - mid) / ((ZONE_END - ZONE_START) / 2));
    const late = b.heat > ZONE_END;
    const pts = late ? 20 : Math.round(50 + near * 50);
    if (late) combo = 0;
    else {
      combo++;
      maxCombo = Math.max(maxCombo, combo);
    }
    const mult = 1 + Math.min(10, Math.max(0, combo - 1)) * 0.05;

    if (b.side === 1) {
      const gain = Math.round(pts * mult);
      addScore(gain);
      addFloat(late ? `有點焦 +${gain}` : near > 0.6 ? `完美 +${gain}` : `+${gain}`, h, late ? '#fed7aa' : near > 0.6 ? '#fde047' : '#ffffff');
      b.other = b.heat;
      b.heat = 0;
      b.side = 2;
      b.flip = FLIP_TIME;
      sfx.jump();
      return;
    }

    const gain = Math.round((pts + 150) * mult);
    addScore(gain);
    done++;
    addFloat(`完成 +${gain}`, h, near > 0.6 ? '#fde047' : '#bbf7d0');
    const slot = (done - 1) % BOX_SIZE;
    flying.push({ x: h.x, y: h.y, slot, r: radius * 0.8, t: 0, full: slot === BOX_SIZE - 1 });
    h.ball = null;
    h.wait = 0.45;
    sfx.coin();
  }

  function update(dt) {
    time += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    boxFlash = Math.max(0, boxFlash - dt);
    const elapsed = DURATION - timeLeft;
    if (STAGES[stage + 1] && elapsed >= STAGES[stage + 1].at) {
      stage++;
      layout(stage);
      banner = { str: `烤盤加到 ${STAGES[stage].holes} 洞！`, life: 1.3 };
      sfx.powerup();
    }
    if (banner && (banner.life -= dt) <= 0) banner = null;

    for (const h of holes) {
      h.x += (h.tx - h.x) * Math.min(1, dt * 9);
      h.y += (h.ty - h.y) * Math.min(1, dt * 9);
      if (!h.ball) {
        h.wait -= dt;
        if (h.wait <= 0) pour(h);
        continue;
      }
      const b = h.ball;
      b.born += dt;
      b.wobble = Math.max(0, (b.wobble || 0) - dt);
      if (b.burn > 0) {
        b.burn -= dt;
        if (Math.random() < dt * 14) {
          smoke.push({ x: h.x + (Math.random() - 0.5) * radius, y: h.y - radius * 0.4, r: 5 + Math.random() * 6, life: 0.9 });
        }
        if (b.burn <= 0) {
          h.ball = null;
          h.wait = 0.25;
        }
        continue;
      }
      if (b.flip > 0) {
        b.flip = Math.max(0, b.flip - dt);
        continue;
      }
      b.heat += dt / b.span;
      if (b.heat >= 1) {
        b.burn = 0.9;
        burnt++;
        combo = 0;
        addScore(-80);
        addFloat('烤焦了 -80', h, '#fca5a5');
        sfx.hurt();
      }
    }

    for (const f of flying) {
      f.t += dt * 2.4;
      if (f.t < 1) continue;
      boxed++;
      if (f.full) {
        boxed = 0;
        boxFlash = 0.9;
        addScore(300);
        floats.push({ str: '裝滿一盒 +300', color: '#fde047', x: WIDTH / 2, y: 118, life: 1.2 });
        sfx.win();
      }
    }
    flying = flying.filter((f) => f.t < 1);
    for (const s of smoke) {
      s.y -= 34 * dt;
      s.r += 9 * dt;
      s.life -= dt;
    }
    smoke = smoke.filter((s) => s.life > 0);
    for (const f of floats) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (timeLeft <= 0) {
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `完成 ${done} 顆 · 烤焦 ${burnt} 顆 · 最高連擊 ${maxCombo}`);
    }
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function disc(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const RAMP = [
    [0, [255, 243, 205]],
    [0.45, [250, 218, 140]],
    [0.72, [226, 148, 58]],
    [0.88, [150, 82, 30]],
    [1, [52, 34, 28]]
  ];
  function tone(heat, k = 1) {
    let i = 0;
    while (i < RAMP.length - 2 && heat > RAMP[i + 1][0]) i++;
    const [h0, c0] = RAMP[i];
    const [h1, c1] = RAMP[i + 1];
    const t = Math.max(0, Math.min(1, (heat - h0) / (h1 - h0)));
    return `rgb(${c0.map((v, n) => Math.round((v + (c1[n] - v) * t) * k)).join(',')})`;
  }

  function drawBall(x, y, r, heat, { sauce = false, flat = 1 } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, flat);
    disc(0, r * 0.08, r, tone(heat, 0.72));
    disc(0, 0, r * 0.95, tone(heat));
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.44, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fill();
    if (sauce) {
      ctx.fillStyle = '#6b2c12';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.16, r * 0.7, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff7df';
      ctx.lineWidth = r * 0.13;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.3);
      ctx.lineTo(-r * 0.2, r * 0.08);
      ctx.lineTo(0, -r * 0.36);
      ctx.lineTo(r * 0.22, r * 0.08);
      ctx.lineTo(r * 0.5, -r * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawToppings(x, y, r) {
    // 第一面還是麵糊時看得到章魚腳和蔥花
    ctx.fillStyle = '#d3566b';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.1, y + r * 0.02, r * 0.27, r * 0.19, 0.4, 0, Math.PI * 2);
    ctx.fill();
    disc(x - r * 0.18, y, r * 0.055, '#fbd3da');
    disc(x, y + r * 0.05, r * 0.055, '#fbd3da');
    for (const [dx, dy, c] of [[0.42, -0.2, '#4d9c45'], [-0.45, 0.32, '#4d9c45'], [0.28, 0.42, '#e8514a'], [-0.36, -0.42, '#e8514a'], [0.08, -0.52, '#4d9c45']]) {
      ctx.fillStyle = c;
      ctx.fillRect(x + dx * r - r * 0.06, y + dy * r - r * 0.04, r * 0.13, r * 0.09);
    }
  }

  function drawHole(h, i) {
    const r = radius;
    const { x, y } = h;
    disc(x, y + 2, r * 1.02, '#17191e');
    disc(x, y, r * 0.96, '#262a31');
    const b = h.ball;
    if (!b) {
      ctx.strokeStyle = '#3b414b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.7, Math.PI * 0.1, Math.PI * 0.6);
      ctx.stroke();
      return;
    }

    const grow = Math.min(1, b.born / 0.2);
    const wob = b.wobble > 0 ? Math.sin(time * 50) * 4 : 0;
    const br = r * 0.78 * grow;
    if (b.burn > 0) drawBall(x, y, br, 1);
    else if (b.flip > 0) {
      const k = b.flip / FLIP_TIME;
      drawBall(x, y - Math.sin(k * Math.PI) * r * 0.45, br, k > 0.5 ? 0.1 : b.other, { flat: Math.max(0.16, Math.abs(Math.cos(k * Math.PI))) });
    } else if (b.side === 1) {
      // 看得到的是上面還沒熟的麵糊，邊緣顏色透露底部火候
      disc(x + wob, y, br, tone(b.heat));
      disc(x + wob, y, br * 0.82, tone(b.heat * 0.42));
      drawToppings(x + wob, y, br);
    } else {
      drawBall(x + wob, y, br, Math.min(0.8, b.other));
      ctx.strokeStyle = tone(b.heat);
      ctx.lineWidth = br * 0.16;
      ctx.beginPath();
      ctx.arc(x + wob, y, br * 0.9, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
    }

    // 火候刻度：從正上方順時針走一圈
    if (b.burn <= 0) {
      const rr = r * 1.04;
      const at = (v) => -Math.PI / 2 + v * Math.PI * 2;
      const seg = (from, to, color, w) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(x, y, rr, at(from), at(to));
        ctx.stroke();
      };
      const w = Math.max(6, r * 0.13);
      ctx.lineCap = 'butt';
      seg(0, 1, '#4a515d', w);
      seg(ZONE_START, ZONE_END, '#35c46a', w);
      seg(ZONE_END, 1, '#d8432f', w);
      const ready = b.heat >= ZONE_START && b.heat <= ZONE_END;
      if (ready) seg(ZONE_START, ZONE_END, '#8dffb4', w + 2);
      const a = at(b.heat);
      disc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, w * 0.95, '#1b1e24');
      disc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, w * 0.7, '#ffffff');
    }
    text(String(i + 1), x - r * 0.98, y - r * 0.82, 12, '#aeb6c2', 'center');
  }

  const slotPos = (i) => ({ x: 73 + i * 30.5, y: 84 });

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#7a1f1c';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // 暖簾
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#8c2622' : '#9a2c27';
      ctx.fillRect(i * 60, 44, 60, 76);
    }
    ctx.fillStyle = '#3d0f10';
    ctx.fillRect(0, 0, WIDTH, 44);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 29, 17, timeLeft <= 10 ? '#fda4af' : '#fff7ed');
    text(`完成 ${done} 顆`, WIDTH / 2, 29, 16, '#fff7ed', 'center');
    text(`連擊 ${combo}`, WIDTH - 14, 29, 17, combo >= 5 ? '#fde047' : '#fff7ed', 'right');

    // 裝盒進度
    ctx.fillStyle = boxFlash > 0 ? '#ffe69a' : '#e9c28a';
    ctx.beginPath();
    ctx.moveTo(44, 64);
    ctx.lineTo(316, 64);
    ctx.lineTo(302, 108);
    ctx.lineTo(58, 108);
    ctx.fill();
    ctx.fillStyle = '#b98547';
    ctx.fillRect(56, 102, 248, 6);
    for (let i = 0; i < BOX_SIZE; i++) {
      const p = slotPos(i);
      if (i < boxed || boxFlash > 0) drawBall(p.x, p.y, 13.5, 0.7, { sauce: true });
      else disc(p.x, p.y, 11, '#d3a566');
    }

    // 鐵板
    ctx.fillStyle = '#14161a';
    ctx.beginPath();
    ctx.roundRect(PLATE.x - 4, PLATE.y - 4, PLATE.w + 8, PLATE.h + 12, 20);
    ctx.fill();
    ctx.fillStyle = '#343a44';
    ctx.beginPath();
    ctx.roundRect(PLATE.x - 4, PLATE.y - 4, PLATE.w + 8, PLATE.h + 6, 20);
    ctx.fill();
    holes.forEach(drawHole);

    for (const s of smoke) {
      ctx.globalAlpha = s.life * 0.45;
      disc(s.x, s.y, s.r, '#d6d3d1');
    }
    ctx.globalAlpha = 1;
    for (const f of flying) {
      const p = slotPos(f.slot);
      const e = f.t * f.t * (3 - 2 * f.t);
      drawBall(f.x + (p.x - f.x) * e, f.y + (p.y - f.y) * e - Math.sin(f.t * Math.PI) * 40, f.r + (13.5 - f.r) * e, 0.7, { sauce: true });
    }

    text('指針進綠色就點，翻兩次完成', WIDTH / 2, 492, 14, '#ffe4d1', 'center');

    ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = '900 17px sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#1b1012';
      ctx.strokeText(f.str, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x, f.y);
    }
    if (banner) {
      ctx.globalAlpha = Math.min(1, banner.life * 2.5);
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.roundRect(70, 274, 220, 48, 14);
      ctx.fill();
      text(banner.str, WIDTH / 2, 305, 19, '#9a2c27', 'center', '900');
    }
    ctx.globalAlpha = 1;
  }

  const loop = createGameLoop({ update, render });

  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    const i = holes.findIndex((h) => Math.hypot(h.x - x, h.y - y) <= radius * 1.2);
    if (i >= 0) tapHole(i);
  };

  const onKeyDown = (e) => {
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m && !e.repeat) tapHole(Number(m[1]) - 1);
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
