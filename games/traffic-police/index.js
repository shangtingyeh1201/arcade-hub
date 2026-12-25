import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';

/**
 * 路口小交警 (Traffic Police)
 * - 點路口切換紅綠燈，讓機車、汽車、公車順利通過兩個路口
 * - 每輛通過 10 分，等得越短加分越多；救護車快速通過 +60
 * - 車子塞到畫面外會一直扣分；60 秒倒數比總分
 */
export function createTrafficPoliceGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 500;
  const DURATION = 60;
  const TOP = 42;
  const HALF = 42; // 路口半寬
  const LANE = 20;
  const CROSS = [
    { x: 180, y: 164 },
    { x: 180, y: 366 }
  ];
  const YELLOW = 0.5;

  const KINDS = {
    scooter: { len: 19, wid: 10, speed: 132 },
    car: { len: 31, wid: 17, speed: 118 },
    bus: { len: 52, wid: 20, speed: 100 },
    ambulance: { len: 36, wid: 18, speed: 150 }
  };
  const COLORS = ['#ef5350', '#42a5f5', '#ffca28', '#66bb6a', '#ab47bc', '#ff8a65', '#eceff1'];

  // 每條車道：s 是沿行進方向的距離，stops 是各路口停止線的位置
  const LANES = [
    { id: 'S', axis: 'v', dir: 1, x: 180 - LANE, start: TOP, end: HEIGHT },
    { id: 'N', axis: 'v', dir: -1, x: 180 + LANE, start: HEIGHT, end: TOP },
    { id: 'E0', axis: 'h', dir: 1, y: CROSS[0].y + LANE, start: 0, end: WIDTH, only: 0 },
    { id: 'W0', axis: 'h', dir: -1, y: CROSS[0].y - LANE, start: WIDTH, end: 0, only: 0 },
    { id: 'E1', axis: 'h', dir: 1, y: CROSS[1].y + LANE, start: 0, end: WIDTH, only: 1 },
    { id: 'W1', axis: 'h', dir: -1, y: CROSS[1].y - LANE, start: WIDTH, end: 0, only: 1 }
  ].map((l) => {
    const order = l.axis === 'h' ? [l.only] : l.dir > 0 ? [0, 1] : [1, 0];
    return {
      ...l,
      length: Math.abs(l.end - l.start),
      stops: order.map((i) => ({ i, at: Math.abs((l.axis === 'v' ? CROSS[i].y : CROSS[i].x) - l.start) - HALF - 5 }))
    };
  });

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';

  let timeLeft = DURATION;
  let score = 0;
  let passed = 0;
  let rescued = 0;
  let lights = [];
  let cars = [];
  let spawnT = 0;
  let jam = {};
  let floats = [];
  let time = 0;
  let nextAmb = 0;

  const progress = () => 1 - timeLeft / DURATION;

  function resetGame() {
    timeLeft = DURATION;
    score = 0;
    passed = 0;
    rescued = 0;
    lights = [
      { green: 'v', next: null, t: 0, flash: 0 },
      { green: 'h', next: null, t: 0, flash: 0 }
    ];
    cars = [];
    spawnT = 0.1;
    jam = Object.fromEntries(LANES.map((l) => [l.id, 0]));
    floats = [];
    nextAmb = 12 + Math.random() * 6;
    onScore(0);
  }

  function addScore(n) {
    score = Math.max(0, score + n);
    onScore(score);
  }

  function pos(c) {
    const l = c.lane;
    return l.axis === 'v' ? { x: l.x, y: l.start + l.dir * c.s } : { x: l.start + l.dir * c.s, y: l.y };
  }

  function toggle(i) {
    if (!loop.isRunning() || loop.isPaused()) return;
    const L = lights[i];
    L.flash = 0.2;
    if (L.next) {
      sfx.tick();
      return; // 黃燈中，等切換完成
    }
    L.next = L.green === 'v' ? 'h' : 'v';
    L.green = null;
    L.t = YELLOW;
    L.from = L.next === 'v' ? 'h' : 'v';
    sfx.blip();
  }

  function spawnIn(lane, kind) {
    const k = KINDS[kind];
    const blocked = cars.some((c) => c.lane === lane && c.s - c.len / 2 < k.len / 2 + 10);
    if (blocked) return false;
    cars.push({ lane, kind, len: k.len, wid: k.wid, s: -k.len / 2, v: k.speed * 0.8, max: k.speed, wait: 0, age: 0, color: COLORS[Math.floor(Math.random() * COLORS.length)] });
    return true;
  }

  function spawn() {
    const elapsed = DURATION - timeLeft;
    if (elapsed > nextAmb) {
      const lane = LANES[Math.floor(Math.random() * LANES.length)];
      if (spawnIn(lane, 'ambulance')) {
        nextAmb = elapsed + 13 + Math.random() * 6;
        sfx.countdown(true);
        return;
      }
    }
    const r = Math.random();
    const kind = r < 0.55 ? 'scooter' : r < 0.88 ? 'car' : 'bus';
    const pool = Math.random() < 0.45 ? LANES.slice(0, 2) : LANES.slice(2);
    spawnIn(pool[Math.floor(Math.random() * pool.length)], kind);
  }

  /** 路口裡面是否還有某個方向的車 */
  function boxBusy(i, axis) {
    return cars.some((c) => {
      if (c.lane.axis !== axis) return false;
      const st = c.lane.stops.find((s) => s.i === i);
      return st && c.s + c.len / 2 > st.at + 3 && c.s - c.len / 2 < st.at + 5 + HALF * 2;
    });
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    timeLeft = Math.max(0, timeLeft - dt);

    lights.forEach((L, i) => {
      L.flash = Math.max(0, L.flash - dt);
      if (!L.next) return;
      L.t -= dt;
      // 路口淨空才放行另一個方向，不會相撞
      if (L.t <= 0 && !boxBusy(i, L.from)) {
        L.green = L.next;
        L.next = null;
      }
    });

    spawnT -= dt;
    if (spawnT <= 0) {
      spawn();
      spawnT = (0.62 - progress() * 0.3) * (0.7 + Math.random() * 0.6);
    }

    for (const lane of LANES) {
      const line = cars.filter((c) => c.lane === lane).sort((a, b) => b.s - a.s);
      line.forEach((c, k) => {
        c.age += dt;
        let limit = Infinity; // 車頭最遠能到哪
        const lead = line[k - 1];
        if (lead) limit = lead.s - lead.len / 2 - 7;
        const nose = c.s + c.len / 2;
        for (const st of lane.stops) {
          if (nose > st.at + 3) continue;
          const open = lights[st.i].green === lane.axis;
          // 出口塞住就不要進路口
          const exitFull = lead && lead.s - lead.len / 2 < st.at + 5 + HALF * 2 + c.len + 8 && lead.s + lead.len / 2 > st.at + 3 && lead.v < 20;
          if (!open || exitFull) limit = Math.min(limit, st.at);
          break;
        }
        const room = limit - nose;
        const want = room > 60 ? c.max : Math.max(0, Math.min(c.max, room * 3.4));
        c.v += Math.max(-520 * dt, Math.min(230 * dt, want - c.v));
        c.s += Math.max(0, Math.min(c.v * dt, Math.max(0, room)));
        if (c.v < 12) c.wait += dt;
      });

      // 入口塞滿
      const last = line[line.length - 1];
      const full = last && last.s - last.len / 2 < 6 && last.v < 10 && last.wait > 0.6;
      if (full) {
        jam[lane.id] += dt;
        if (jam[lane.id] > 1) {
          jam[lane.id] = 0;
          addScore(-25);
          const p = pos(last);
          floats.push({ str: '塞車 -25', x: Math.max(48, Math.min(312, p.x)), y: Math.max(74, Math.min(470, p.y)), life: 0.9, color: '#ffc2b8' });
          sfx.hit();
        }
      } else jam[lane.id] = 0;
    }

    for (const c of cars) {
      if (c.s - c.len / 2 < c.lane.length) continue;
      c.gone = true;
      passed++;
      const amb = c.kind === 'ambulance';
      const quick = Math.max(0, Math.round(10 - c.wait * 1.6));
      const pts = amb ? (c.wait < 4 ? 60 : 20) : 10 + quick;
      if (amb && c.wait < 4) rescued++;
      addScore(pts);
      const p = pos(c);
      floats.push({ str: amb && pts === 60 ? '救護車 +60' : `+${pts}`, x: Math.max(amb ? 60 : 26, Math.min(amb ? 300 : 334, p.x)), y: Math.max(66, Math.min(488, p.y)), life: 0.8, color: amb ? '#ffe066' : quick >= 9 ? '#9af0b4' : '#ffffff' });
      if (amb && pts === 60) sfx.powerup();
      else sfx.tick();
    }
    cars = cars.filter((c) => !c.gone);
    for (const f of floats) {
      f.y -= 22 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    if (timeLeft <= 0) {
      loop.stop();
      render();
      sfx.win();
      onGameOver(score, `疏導 ${passed} 輛 · 救護車 ${rescued} 輛`);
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

  function drawCar(c) {
    const p = pos(c);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(c.lane.axis === 'v' ? (c.lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : c.lane.dir > 0 ? 0 : Math.PI);
    const L = c.len;
    const W = c.wid;
    box(-L / 2 + 1, -W / 2 + 3, L, W, 5, 'rgba(0,0,0,0.25)');
    if (c.kind === 'scooter') {
      box(-L / 2, -2.5, L, 5, 2.5, '#263238');
      box(-L / 2 + 2, -4, L - 6, 8, 4, c.color);
      ctx.fillStyle = '#263238';
      ctx.fillRect(L / 2 - 6, -5.5, 2.5, 11);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1, 0, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#37474f';
      ctx.fillRect(1, -2.8, 2.4, 5.6);
    } else if (c.kind === 'bus') {
      box(-L / 2, -W / 2, L, W, 4, '#2e9e6b');
      box(-L / 2 + 3, -W / 2 + 3, L - 10, W - 6, 3, '#e8f5e9');
      ctx.fillStyle = '#263238';
      ctx.fillRect(L / 2 - 6, -W / 2 + 2, 4, W - 4);
      ctx.fillStyle = '#90a4ae';
      ctx.fillRect(-12, -4, 10, 8);
      ctx.fillRect(4, -4, 10, 8);
    } else if (c.kind === 'ambulance') {
      box(-L / 2, -W / 2, L, W, 4, '#ffffff');
      ctx.fillStyle = '#263238';
      ctx.fillRect(L / 2 - 11, -W / 2 + 2, 5, W - 4);
      ctx.fillStyle = '#e53935';
      ctx.fillRect(-11, -2, 11, 4);
      ctx.fillRect(-7.5, -5.5, 4, 11);
      const on = Math.sin(time * 18) > 0;
      ctx.fillStyle = on ? '#ff5252' : '#40c4ff';
      ctx.fillRect(3, -W / 2 + 1, 4, 6);
      ctx.fillStyle = on ? '#40c4ff' : '#ff5252';
      ctx.fillRect(3, W / 2 - 7, 4, 6);
    } else {
      box(-L / 2, -W / 2, L, W, 5, c.color);
      box(-L / 2 + 6, -W / 2 + 2, L - 14, W - 4, 3, '#263238');
      box(-L / 2 + 9, -W / 2 + 2, L - 21, W - 4, 2, c.color);
    }
    ctx.restore();
    // 等太久會不耐煩
    if (c.wait > 5 && Math.sin(time * 7 + c.age) > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x + 11, p.y - 11, 7, 0, Math.PI * 2);
      ctx.fill();
      text('!', p.x + 11, p.y - 6.5, 12, '#e53935', 'center', '900');
    }
  }

  function tree(x, y, r) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.arc(x + 2, y + 4, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f8f4f';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5bb06a';
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSignal(i) {
    const { x, y } = CROSS[i];
    const L = lights[i];
    const a = L.green || L.next;
    const wait = !!L.next;
    const size = 27 + (L.flash > 0 ? 3 : 0);
    ctx.fillStyle = '#17232b';
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = wait ? '#ffca28' : '#4cdb7f';
    ctx.lineWidth = 4;
    ctx.stroke();
    // 雙向粗箭頭指出目前（或即將）放行的方向
    ctx.save();
    ctx.translate(x, y);
    if (a === 'h') ctx.rotate(Math.PI / 2);
    ctx.fillStyle = wait ? '#ffca28' : '#4cdb7f';
    ctx.fillRect(-3.5, -9, 7, 18);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, s * 19);
      ctx.lineTo(-10, s * 7);
      ctx.lineTo(10, s * 7);
      ctx.fill();
    }
    ctx.restore();
    // 停止線旁的小燈
    const lamp = (px, py, axis) => {
      const color = L.green === axis ? '#4cdb7f' : wait && L.from === axis ? '#ffca28' : '#ff5252';
      ctx.fillStyle = '#17232b';
      ctx.beginPath();
      ctx.arc(px, py, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    };
    lamp(x - HALF - 8, y - HALF - 8, 'v');
    lamp(x + HALF + 8, y + HALF + 8, 'v');
    lamp(x - HALF - 8, y + HALF + 8, 'h');
    lamp(x + HALF + 8, y - HALF - 8, 'h');
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#a5d6a0';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // 街廓
    const lots = [
      [8, 52, 118, 62, '#f3c9a0'], [234, 52, 118, 62, '#b9d7ea'],
      [8, 216, 118, 98, '#f5b5b0'], [234, 216, 118, 98, '#f6dd97'],
      [8, 418, 118, 74, '#c9bfe8'], [234, 418, 118, 74, '#f3c9a0']
    ];
    for (const [x, y, w, h, color] of lots) {
      box(x + 3, y + 5, w, h, 8, 'rgba(40,80,50,0.22)');
      box(x, y, w, h, 8, color);
      box(x + 8, y + 8, w - 16, h - 16, 5, 'rgba(255,255,255,0.35)');
      for (let i = 0; i < 3; i++) box(x + 18 + i * 30, y + h / 2 - 9, 20, 18, 3, 'rgba(70,90,110,0.35)');
    }
    // 馬路
    ctx.fillStyle = '#596673';
    ctx.fillRect(180 - HALF, 0, HALF * 2, HEIGHT);
    for (const c of CROSS) ctx.fillRect(0, c.y - HALF, WIDTH, HALF * 2);
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(180, 0);
    ctx.lineTo(180, HEIGHT);
    for (const c of CROSS) {
      ctx.moveTo(0, c.y);
      ctx.lineTo(WIDTH, c.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    for (const { x, y } of CROSS) {
      ctx.fillStyle = '#596673';
      ctx.fillRect(x - HALF, y - HALF, HALF * 2, HALF * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 7; i++) {
        const o = -HALF + 5 + i * 11.6;
        ctx.fillRect(x + o, y - HALF - 3, 6, -9);
        ctx.fillRect(x + o, y + HALF + 3, 6, 9);
        ctx.fillRect(x - HALF - 3, y + o, -9, 6);
        ctx.fillRect(x + HALF + 3, y + o, 9, 6);
      }
    }
    for (const [x, y, r] of [[128, 212, 9], [230, 320, 9], [128, 322, 8], [232, 210, 8], [126, 412, 8], [236, 120, 7]]) tree(x, y, r);

    CROSS.forEach((_, i) => drawSignal(i));
    [...cars].sort((a, b) => (a.kind === 'ambulance') - (b.kind === 'ambulance')).forEach(drawCar);

    ctx.fillStyle = '#1f3340';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`⏱ ${Math.ceil(timeLeft)} 秒`, 14, 28, 17, timeLeft <= 10 ? '#ffb3a7' : '#ffffff');
    text(`通過 ${passed} 輛`, 346, 28, 16, '#ffe9b0', 'right');
    if (cars.some((c) => c.kind === 'ambulance')) text('救護車優先！', 180, 28, 15, Math.sin(time * 10) > 0 ? '#ff8a80' : '#ffffff', 'center', '900');
    else if (timeLeft > DURATION - 6) text('點路口換燈', 180, 28, 15, '#9af0b4', 'center');

    ctx.lineJoin = 'round';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = '900 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#1f3340';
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
    const { y } = toLocalCoords(e.clientX, e.clientY);
    if (y < TOP) return;
    toggle(y < (CROSS[0].y + CROSS[1].y) / 2 ? 0 : 1);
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
      if (action === 'up') toggle(0);
      else if (action === 'down') toggle(1);
      else if (action === 'action') {
        toggle(0);
        toggle(1);
      }
    }
  };
}
