import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 平溪天燈 (Sky Lantern)
 * - 按住畫面左／右側讓天燈飄過去，避開電線、飛鳥和雷雲
 * - 火力會一直變小，撿火苗補充；撞到東西會少一大截，火熄了就結束
 * - 飛越高分數越高，集滿「平安喜樂」四個字有大加分
 */
export function createSkyLanternGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const TOP = 42;
  const LY = 372; // 天燈固定在畫面的高度
  const WORDS = ['平', '安', '喜', '樂'];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let climbed = 0; // 已上升的像素
  let bonus = 0;
  let shown = -1;
  let flame = 100;
  let lamp = { x: 180, vx: 0, safe: 0, tilt: 0 };
  let press = { left: false, right: false };
  let touchDir = 0;
  let things = [];
  let nextRow = 0;
  let nextFlame = 0;
  let rowsSinceWire = 0;
  let got = [];
  let sets = 0;
  let wind = 0;
  let windT = 0;
  let floats = [];
  let puffs = [];
  let shake = 0;
  let time = 0;
  const stars = Array.from({ length: 46 }, () => ({ x: Math.random() * 360, y: Math.random() * 500, r: 0.6 + Math.random() * 1.4, d: 0.05 + Math.random() * 0.12 }));

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const meters = () => Math.floor(climbed / 12);
  const speed = () => Math.min(250, 105 + meters() * 0.12);

  function resetGame() {
    climbed = 0;
    bonus = 0;
    shown = -1;
    flame = 100;
    lamp = { x: 180, vx: 0, safe: 0, tilt: 0 };
    press = { left: false, right: false };
    touchDir = 0;
    things = [];
    nextRow = 260;
    nextFlame = 420;
    rowsSinceWire = 0;
    got = [];
    sets = 0;
    wind = 0;
    windT = 6;
    floats = [];
    puffs = [];
    shake = 0;
    addScore(0);
  }

  function addScore(n) {
    bonus += n;
    const s = meters() + bonus;
    if (s !== shown) {
      shown = s;
      onScore(s);
    }
  }

  function say(str, x, y, color, size = 18) {
    floats.push({ str, x: clamp(x, 64, 296), y, color, size, life: 1 });
  }

  function spawnRow() {
    const m = meters();
    const r = Math.random();
    rowsSinceWire++;
    if (m > 40 && rowsSinceWire > 2 && r < 0.42) {
      rowsSinceWire = 0;
      const gap = Math.max(88, 142 - m * 0.05);
      const gx = rand(24 + gap / 2, 336 - gap / 2);
      things.push({ kind: 'wire', y: -30, a: gx - gap / 2, b: gx + gap / 2 });
      if (Math.random() < 0.5) things.push({ kind: 'star', x: gx, y: -30 });
    } else if (r < 0.72) {
      const n = m > 500 && Math.random() < 0.45 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        things.push({ kind: 'bird', x: rand(30, 330), y: -30 - i * 46, vx: dir * rand(45, 85 + Math.min(80, m * 0.06)), t: Math.random() * 6 });
      }
    } else if (m > 150) things.push({ kind: 'cloud', x: rand(56, 304), y: -36, t: Math.random() * 6 });
    // 星星與字
    const word = WORDS.filter((w) => !got.includes(w) && !things.some((t) => t.word === w));
    if (word.length && Math.random() < 0.32) things.push({ kind: 'word', word: word[Math.floor(Math.random() * word.length)], x: rand(34, 326), y: -100 });
    else if (Math.random() < 0.75) {
      const x = rand(40, 320);
      for (let i = 0; i < 3; i++) things.push({ kind: 'star', x: clamp(x + (i - 1) * 6, 24, 336), y: -86 - i * 26 });
    }
  }

  function bump(what) {
    if (lamp.safe > 0) return;
    lamp.safe = 1.3;
    flame -= 26;
    shake = 0.3;
    say(`${what} 火力 -26`, lamp.x, LY - 52, '#ffb8ad');
    sfx.hurt();
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    const v = speed();
    const dy = v * dt;
    climbed += dy;
    shake = Math.max(0, shake - dt);
    lamp.safe = Math.max(0, lamp.safe - dt);
    flame -= (4 + meters() / 330) * dt;

    // 風：越高越常吹
    windT -= dt;
    if (windT <= 0) {
      if (wind) {
        wind = 0;
        windT = rand(3, 6);
      } else if (meters() > 250) {
        wind = (Math.random() < 0.5 ? -1 : 1) * Math.min(150, 60 + meters() * 0.05);
        windT = rand(1.8, 3);
      } else windT = 2;
    }

    const dir = (press.right ? 1 : 0) - (press.left ? 1 : 0) || touchDir;
    lamp.vx += (dir * 820 + wind) * dt;
    lamp.vx *= Math.exp(-(dir ? 2.6 : 4.2) * dt);
    lamp.vx = clamp(lamp.vx, -250, 250);
    lamp.x += lamp.vx * dt;
    if (lamp.x < 24 || lamp.x > 336) {
      lamp.x = clamp(lamp.x, 24, 336);
      lamp.vx *= -0.3;
    }
    lamp.tilt += (clamp(lamp.vx / 700, -0.35, 0.35) - lamp.tilt) * Math.min(1, dt * 8);

    if (climbed > nextRow) {
      nextRow += Math.max(128, 165 - meters() * 0.02);
      spawnRow();
    }
    if (climbed > nextFlame) {
      nextFlame += Math.min(760, 420 + meters() * 0.16);
      // 剛好有電線時，火苗放在缺口中間，才不會卡在電線桿上
      const wire = things.find((t) => t.kind === 'wire' && t.y < 10);
      things.push({ kind: 'flame', x: wire ? (wire.a + wire.b) / 2 : rand(34, 326), y: -64 });
    }

    for (const t of things) {
      t.y += dy;
      if (t.t !== undefined) t.t += dt;
      if (t.kind === 'bird') {
        t.x += t.vx * dt;
        if (t.x < 18) t.vx = Math.abs(t.vx);
        else if (t.x > 342) t.vx = -Math.abs(t.vx);
      }
      const near = Math.abs(t.y - LY);
      if (t.kind === 'wire') {
        if (near < 24 && (lamp.x - 17 < t.a || lamp.x + 17 > t.b)) bump('勾到電線');
        continue;
      }
      const d = Math.hypot(t.x - lamp.x, t.y - LY);
      if (t.kind === 'bird' && d < 31) bump('撞到鳥');
      else if (t.kind === 'cloud' && Math.hypot((t.x - lamp.x) / 1.35, t.y - LY) < 38) bump('雷雲');
      else if (t.kind === 'star' && d < 34) {
        t.gone = true;
        addScore(10);
        say('+10', t.x, t.y, '#fff2a8', 15);
        sfx.blip();
      } else if (t.kind === 'flame' && d < 38) {
        t.gone = true;
        flame = Math.min(100, flame + 26);
        say('火力 +26', t.x, t.y - 10, '#ffc46b');
        sfx.coin();
      } else if (t.kind === 'word' && d < 38) {
        t.gone = true;
        got.push(t.word);
        addScore(30);
        sfx.coin();
        if (got.length === 4) {
          sets++;
          got = [];
          const pts = 200 + sets * 50;
          addScore(pts);
          flame = 100;
          say(`平安喜樂 +${pts}`, 180, 240, '#ffe066', 27);
          sfx.win();
        } else say(`「${t.word}」 +30`, t.x, t.y - 10, '#ffe066');
      }
    }
    things = things.filter((t) => !t.gone && t.y < HEIGHT + 50);
    addScore(0);

    if (Math.random() < dt * 14) puffs.push({ x: lamp.x + rand(-6, 6), y: LY + 30, life: 0.8 });
    for (const p of puffs) {
      p.y += dy * 0.7;
      p.life -= dt;
    }
    puffs = puffs.filter((p) => p.life > 0);
    for (const f of floats) {
      f.y -= 18 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (flame <= 0) {
      flame = 0;
      loop.stop();
      render();
      sfx.explode();
      onGameOver(meters() + bonus, `飛到 ${meters()} 公尺 · 集滿平安喜樂 ${sets} 次`);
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

  function drawFlame(x, y, s) {
    const k = 1 + Math.sin(time * 14) * 0.08;
    for (const [w, h, c] of [[11, 17, '#ff6b2c'], [7.5, 12, '#ffb52e'], [4, 7, '#fff2a8']]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x, y - h * s * k);
      ctx.quadraticCurveTo(x + w * s * 1.3, y, x, y + 7 * s);
      ctx.quadraticCurveTo(x - w * s * 1.3, y, x, y - h * s * k);
      ctx.fill();
    }
  }

  function drawLamp() {
    if (lamp.safe > 0 && Math.sin(time * 26) > 0.4) return;
    const glow = ctx.createRadialGradient(lamp.x, LY, 8, lamp.x, LY, 84);
    glow.addColorStop(0, `rgba(255,190,90,${0.2 + flame * 0.004})`);
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lamp.x - 84, LY - 84, 168, 168);
    ctx.save();
    ctx.translate(lamp.x, LY);
    ctx.rotate(lamp.tilt);
    const g = ctx.createLinearGradient(0, -34, 0, 26);
    g.addColorStop(0, '#e8432e');
    g.addColorStop(1, '#ffc45c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-15, 25);
    ctx.quadraticCurveTo(-27, -8, -20, -26);
    ctx.quadraticCurveTo(0, -42, 20, -26);
    ctx.quadraticCurveTo(27, -8, 15, 25);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,30,10,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, 25);
    ctx.quadraticCurveTo(-10, -8, -7, -33);
    ctx.moveTo(6, 25);
    ctx.quadraticCurveTo(10, -8, 7, -33);
    ctx.stroke();
    text('福', 0, 3, 20, '#5e1408', 'center', '900');
    oval(0, 25, 15, 4, '#8a3a12');
    drawFlame(0, 25, 0.35 + flame * 0.004);
    ctx.restore();
  }

  function drawThing(t) {
    if (t.kind === 'wire') {
      for (const [from, to] of [[0, t.a], [t.b, WIDTH]]) {
        const pole = from === 0 ? to : from;
        ctx.strokeStyle = '#0d1022';
        ctx.lineWidth = 3;
        for (const o of [-7, 5]) {
          ctx.beginPath();
          ctx.moveTo(from, t.y + o);
          ctx.quadraticCurveTo((from + to) / 2, t.y + o + 9, to, t.y + o);
          ctx.stroke();
        }
        ctx.fillStyle = '#8d97a8';
        ctx.fillRect(pole - 4, t.y - 18, 8, 36);
        oval(pole, t.y - 18, 6, 6, '#ff5252');
        oval(pole, t.y + 18, 6, 6, '#ff5252');
      }
    } else if (t.kind === 'bird') {
      const f = Math.sin(t.t * 11);
      const d = Math.sign(t.vx) || 1;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(d, 1);
      oval(0, 0, 14, 8, '#e9eef7');
      oval(12, -5, 7, 6.5, '#e9eef7');
      ctx.fillStyle = '#f5a21b';
      ctx.beginPath();
      ctx.moveTo(18, -7);
      ctx.lineTo(26, -4);
      ctx.lineTo(18, -2);
      ctx.fill();
      oval(14, -6, 1.6, 1.8, '#1b1f33');
      ctx.fillStyle = '#aab6cc';
      ctx.beginPath();
      ctx.moveTo(-8, -2);
      ctx.quadraticCurveTo(-4, -4 - f * 22, -14, -4 - f * 24);
      ctx.quadraticCurveTo(4, -6 - f * 14, 7, -2);
      ctx.fill();
      ctx.restore();
    } else if (t.kind === 'cloud') {
      const on = Math.sin(t.t * 5) > 0.2;
      for (const [a, b, r] of [[-24, 4, 17], [-6, -7, 21], [16, -3, 19], [30, 6, 13]]) oval(t.x + a, t.y + b, r, r * 0.85, '#4a5270');
      oval(t.x, t.y + 9, 36, 10, '#5d6687');
      ctx.fillStyle = on ? '#ffe14d' : '#a89a4a';
      ctx.beginPath();
      for (const [a, b] of [[2, 8], [-8, 24], [0, 24], [-5, 38], [10, 19], [2, 19], [8, 8]]) ctx.lineTo(t.x + a, t.y + b);
      ctx.fill();
    } else if (t.kind === 'flame') {
      oval(t.x, t.y, 21, 21, 'rgba(255,170,70,0.28)');
      drawFlame(t.x, t.y + 3, 1);
    } else if (t.kind === 'word') {
      ctx.fillStyle = '#d8342b';
      ctx.beginPath();
      ctx.roundRect(t.x - 16, t.y - 16, 32, 32, 7);
      ctx.fill();
      ctx.strokeStyle = '#ffcf33';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      text(t.word, t.x, t.y + 8, 21, '#ffe066', 'center', '900');
    } else {
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 4 : 9;
        ctx.lineTo(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r);
      }
      ctx.fill();
    }
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    const k = Math.min(1, meters() / 1200);
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, k > 0.5 ? '#0b0d2a' : '#1a2350');
    sky.addColorStop(1, k > 0.5 ? '#2b2560' : '#4c4a86');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (const s of stars) oval(s.x, (s.y + climbed * s.d) % HEIGHT, s.r, s.r, 'rgba(255,255,255,0.7)');
    // 起飛時的山城老街
    const off = climbed * 0.55;
    if (off < 260) {
      oval(70, 480 + off, 190, 130, '#28365c');
      oval(300, 500 + off, 180, 150, '#22304f');
      for (let i = 0; i < 6; i++) {
        const x = 8 + i * 60;
        ctx.fillStyle = '#17213a';
        ctx.fillRect(x, 440 + off + (i % 2) * 10, 48, 90);
        ctx.fillStyle = '#6e2f2f';
        ctx.fillRect(x - 5, 434 + off + (i % 2) * 10, 58, 8);
        ctx.fillStyle = '#ffd27a';
        ctx.fillRect(x + 9, 454 + off + (i % 2) * 10, 10, 13);
        ctx.fillRect(x + 28, 454 + off + (i % 2) * 10, 10, 13);
      }
    }
    if (wind) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const x = (((i * 83 + time * wind * 3) % 440) + 440) % 440 - 40;
        const y = 90 + ((i * 131) % 380);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 34, y);
        ctx.stroke();
      }
    }
    ctx.save();
    if (shake > 0) ctx.translate(rand(-4, 4), rand(-4, 4));
    for (const p of puffs) {
      ctx.globalAlpha = p.life * 0.5;
      oval(p.x, p.y, 3, 3, '#ffc46b');
    }
    ctx.globalAlpha = 1;
    things.forEach(drawThing);
    drawLamp();
    ctx.restore();

    ctx.fillStyle = '#10142f';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`${meters()} 公尺`, 14, 28, 17, '#ffffff');
    WORDS.forEach((w, i) => {
      const x = 256 + i * 26;
      const has = got.includes(w);
      ctx.fillStyle = has ? '#d8342b' : '#2b3158';
      ctx.beginPath();
      ctx.roundRect(x, 10, 23, 23, 5);
      ctx.fill();
      text(w, x + 11.5, 27, 15, has ? '#ffe066' : '#7d86b8', 'center');
    });
    // 火力條
    ctx.fillStyle = '#10142f';
    ctx.beginPath();
    ctx.roundRect(12, 50, 336, 22, 11);
    ctx.fill();
    if (flame > 2) {
      ctx.fillStyle = flame < 30 ? (Math.sin(time * 12) > 0 ? '#ff5a3c' : '#ff9a7a') : '#ffab3d';
      ctx.beginPath();
      ctx.roundRect(15, 53, Math.max(16, (330 * flame) / 100), 16, 8);
      ctx.fill();
    }
    text(flame < 30 ? '快熄了，撿火苗！' : '火力', 180, 66, 13, '#ffffff', 'center');
    if (wind) text(wind > 0 ? '強風 →' : '← 強風', 180, 28, 16, '#a8e4ff', 'center');

    ctx.lineJoin = 'round';
    if (climbed < 260) outlined('按住左邊／右邊飄過去', 180, 210, 21, '#ffffff');
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      outlined(f.str, f.x, f.y, f.size, f.color);
    }
    ctx.globalAlpha = 1;
  }

  function outlined(str, x, y, size, color) {
    ctx.font = `900 ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#10142f';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  const loop = createGameLoop({ update, render });
  let pointer = null;
  const onPointerDown = (e) => {
    if (!loop.isRunning() || loop.isPaused()) return;
    e.preventDefault();
    pointer = e.pointerId;
    touchDir = toLocalCoords(e.clientX, e.clientY).x < WIDTH / 2 ? -1 : 1;
  };
  const onPointerMove = (e) => {
    if (touchDir && e.pointerId === pointer) touchDir = toLocalCoords(e.clientX, e.clientY).x < WIDTH / 2 ? -1 : 1;
  };
  const onPointerUp = (e) => {
    if (e.pointerId === pointer) touchDir = 0;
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
      touchDir = 0;
      press = { left: false, right: false };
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
    handleInput(action, isDown) {
      if (action in press) press[action] = !!isDown;
    }
  };
}
