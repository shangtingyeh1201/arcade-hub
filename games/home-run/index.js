import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createLabels } from '../_shared/label.js';
import { CAM_Y, paintStadium, project, SIGNS, wallAt } from './stadium.js';
import { drawBatter, drawPitcher } from './players.js';
import { fly } from './flight.js';

/**
 * 全壘打大賽 (Home Run Derby)
 * - 白圈縮到跟球一樣大的那一刻，點球的下半部，球就會飛出去
 * - 點得早往左飛、點得晚往右飛；點太低會打高飛，點太高會打滾地
 * - 沒打成全壘打就算 1 個出局，10 個出局或投滿 40 球結束；越後面球越快、越會轉彎
 */
export function createHomeRunGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 560;
  const TOP = 42;
  const OUTS = 10;
  const BALLS = 40; // 投手最多投這麼多球
  const NEAR = 900; // 打擊時的鏡頭（一個弧度幾個單位）
  const FAR = 340; // 看球飛的鏡頭
  const HORIZON = 150;
  const HAND = { x: -0.42, y: 2.25, z: 16.9 }; // 投手出手的位置
  const PLATE_Z = 0.1;
  const KINDS = {
    straight: { name: '直球', pace: 1, bx: 0, by: 0, late: 2, kmh: 1 },
    change: { name: '變速球', pace: 1.24, bx: 0, by: 0.05, late: 2, kmh: 0.86 },
    curve: { name: '曲球', pace: 1.14, bx: 0.1, by: 0.5, late: 2.1, kmh: 0.82 },
    slider: { name: '滑球', pace: 1.04, bx: 0.46, by: 0.1, late: 2.4, kmh: 0.93 },
    fork: { name: '指叉球', pace: 1.05, bx: 0, by: 0.42, late: 3.4, kmh: 0.92 }
  };

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';
  const scale = canvas.width / WIDTH;

  let score = 0;
  let outs = 0;
  let homers = 0;
  let streak = 0;
  let best = 0;
  let pitches = 0;
  let phase = 'ready'; // ready、windup、pitch、hit、fly、miss、end
  let clock = 0;
  let pitch = null;
  let swingAt = -1;
  let tap = null;
  let hit = null;
  let ballT = 0;
  let cam = { u: 0, f: NEAR, y: HORIZON };
  let notes = [];
  let sparks = [];
  let time = 0;
  let cut = 0;
  let cheer = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;

  /** 世界座標 → 目前鏡頭的畫面座標 */
  function P(x, y, z) {
    const p = project(x, y, z);
    return { x: WIDTH / 2 + (p.u - cam.u) * cam.f, y: cam.y + p.v * cam.f, d: p.d };
  }

  function nextPitch() {
    pitches++;
    const n = pitches;
    const pool = ['straight'];
    if (n > 3) pool.push('change');
    if (n > 6) pool.push('curve', 'slider');
    if (n > 11) pool.push('fork', 'curve', 'slider');
    const kind = KINDS[pool[Math.floor(Math.random() * pool.length)]];
    const base = Math.max(0.54, 1.24 - n * 0.021);
    const time0 = base * kind.pace * rand(0.96, 1.04);
    pitch = {
      kind,
      n,
      T: time0,
      x: rand(-0.2, 0.2),
      y: rand(0.56, 1.02),
      side: Math.random() < 0.5 ? -1 : 1,
      gold: n % 5 === 0,
      cue: n > 26 ? 0.5 : n > 16 ? 0.3 : 0, // 後面白圈會晚一點才出現
      window: Math.max(0.038, 0.079 - n * 0.0013),
      kmh: Math.round((96 / base) * kind.kmh * rand(0.98, 1.02) + 6)
    };
    phase = 'ready';
    clock = n === 1 ? 1.5 : 0.45;
    swingAt = -1;
    tap = null;
    hit = null;
    ballT = 0;
    cam = { u: 0, f: NEAR, y: HORIZON };
    cut = n === 1 ? 0 : 0.18;
  }

  function resetGame() {
    score = 0;
    outs = 0;
    homers = 0;
    streak = 0;
    best = 0;
    pitches = 0;
    notes = [];
    sparks = [];
    cheer = 0;
    nextPitch();
    onScore(0);
  }

  /** 投出去的球在時間 t 的位置：先往別的方向走，最後才彎進來 */
  function pitchAt(t) {
    const s = t / pitch.T;
    const { kind } = pitch;
    const bx = kind.bx * pitch.side;
    const bend = Math.min(1.15, s) ** kind.late;
    const arc = 0.32 * pitch.T * pitch.T * 4 * Math.min(1, s) * (1 - Math.min(1, s));
    return {
      x: mix(HAND.x, pitch.x - bx, s) + bx * bend,
      y: Math.max(0.1, mix(HAND.y, pitch.y + kind.by, s) - kind.by * bend + arc),
      z: mix(HAND.z, PLATE_Z, s)
    };
  }

  const note = (str, y, size, color, life = 1.2) => notes.push({ str, y, size, color, life, t: 0 });

  function burst(u, v, color) {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283 + rand(-0.1, 0.1);
      const p = rand(0.12, 0.3);
      sparks.push({ u, v, du: Math.cos(a) * p, dv: Math.sin(a) * p, life: rand(0.7, 1.1), color });
    }
  }

  function swing(px, py) {
    if (swingAt >= 0) return;
    if (phase !== 'pitch') return;
    swingAt = 0;
    tap = { x: px, y: py };
    const late = ballT - pitch.T - 0.015; // 手指碰到螢幕本來就會慢一點
    const goal = P(pitch.x, pitch.y, PLATE_Z);
    const dx = px - goal.x;
    const dy = py - goal.y;
    if (Math.abs(late) > pitch.window * 1.9) {
      hit = { miss: late < 0 ? '太早了' : '太晚了' };
      sfx.jump();
      return;
    }
    if (Math.abs(dx) > 50 || Math.abs(dy) > 34) {
      hit = { miss: '沒點到球' };
      sfx.jump();
      return;
    }
    const sharp = Math.exp(-((late / pitch.window) ** 2));
    const lift = 27 + (dy - 4) * 1.55;
    const solid = 1 - Math.min(0.3, ((dy - 4) / 34) ** 2 * 0.75) - Math.min(0.12, (Math.abs(dx) / 50) ** 2 * 0.12);
    const speed = (pitch.gold ? 55.5 : 52) * (0.62 + 0.38 * sharp) * solid * rand(0.97, 1.015);
    const side = (late / (pitch.window * 1.42)) * 45 + rand(-2, 2);
    const f = fly(speed, (clamp(lift, -8, 78) * Math.PI) / 180, (clamp(side, -72, 72) * Math.PI) / 180, pitch.y);
    hit = { ...f, late, sharp, lift };
    phase = 'hit';
    clock = 0.05 + sharp * 0.06;
    sfx.note(1300, 0.05, 0.08 + sharp * 0.14);
    sfx.drum();
  }

  function out(title, detail) {
    outs++;
    streak = 0;
    const y = hit?.pts ? 104 : 210; // 球飛出去時寫在天空，才不會蓋到計分板
    note(title, y, 34, '#ffb3a7', 1.3);
    if (detail) note(detail, y + 32, 19, '#ffffff', 1.3);
    note(`出局 ${outs}／${OUTS}`, y + (detail ? 58 : 34), 18, '#ffe066', 1.3);
    sfx.hurt();
  }

  /** 球停下來之後算分 */
  function judge() {
    const far = Math.round(hit.dist);
    const feel = Math.abs(hit.late) < 0.018 ? '時機剛剛好' : hit.late < 0 ? '早了一點，往左飛' : '晚了一點，往右飛';
    if (!hit.homer) {
      if (hit.foul) out('界外球', hit.late < 0 ? '太早揮棒了' : '太晚揮棒了');
      else {
        const pts = Math.max(1, Math.round(far / 5));
        score += pts;
        onScore(score);
        out(hit.wall ? '打到牆上！' : hit.lift < 12 ? '滾地球' : hit.lift > 48 ? '飛太高了' : `${far} 公尺`, `${hit.lift < 12 ? '點低一點球才會飛' : hit.lift > 48 ? '點高一點才會飛遠' : feel}　+${pts}`);
      }
      return;
    }
    homers++;
    streak++;
    best = Math.max(best, far);
    let pts = 100 + Math.max(0, (far - 100) * 2) + Math.min(5, streak - 1) * 20;
    const why = [];
    if (hit.sign) {
      pts += hit.sign.name === '計分板' ? 300 : 200;
      why.push(`打中${hit.sign.name}${hit.sign.name === '計分板' ? '' : '看板'}`);
    }
    if (hit.park) {
      pts += 100;
      why.push('飛出場外');
    }
    if (streak > 1) why.push(`連續 ${streak} 支`);
    if (pitch.gold) {
      pts *= 2;
      why.push('金球 2 倍');
    }
    score += pts;
    onScore(score);
    note('全壘打！', 98, 46, '#ffe066', 1.7);
    note(`${far} 公尺　+${pts}`, 131, 24, '#ffffff', 1.7);
    note(why.length ? why.join('・') : feel, 156, 18, why.length ? '#9af0b4' : '#cfe4ff', 1.7);
    cheer = 2.2;
    sfx.win();
    sfx.cheer?.();
    const end = hit.pts.at(-1);
    const p = project(...end);
    for (const [k, c] of [[-0.16, '#ff6b8b'], [0.02, '#ffd23f'], [0.18, '#6ed1ff']]) burst(p.u + k, p.v - 0.32 - Math.abs(k) * 0.3, c);
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    cut = Math.max(0, cut - dt);
    cheer = Math.max(0, cheer - dt);
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    for (const s of sparks) {
      s.u += s.du * dt;
      s.v += s.dv * dt;
      s.dv += 0.16 * dt;
      s.du *= 1 - dt * 1.4;
      s.life -= dt;
    }
    sparks = sparks.filter((s) => s.life > 0);
    if (swingAt >= 0) swingAt += dt;

    if (phase === 'ready') {
      clock -= dt;
      if (clock <= 0) {
        phase = 'windup';
        clock = 0;
      }
    } else if (phase === 'windup') {
      clock += dt / 0.95;
      if (clock >= 1) {
        phase = 'pitch';
        ballT = 0;
        sfx.tick();
      }
    } else if (phase === 'pitch') {
      ballT += dt;
      if (ballT > pitch.T + 0.17) {
        phase = 'miss';
        clock = 1.15;
        out(hit ? '揮空！' : '沒有揮棒', hit ? hit.miss : '白圈縮到跟球一樣大時點');
      }
    } else if (phase === 'hit') {
      clock -= dt; // 打到的瞬間停一下，比較有感覺
      if (clock <= 0) {
        phase = 'fly';
        ballT = 0;
        hit.done = false;
        hit.rush = 1;
      }
    } else if (phase === 'fly') {
      const end = hit.pts.length - 1;
      ballT = Math.min(end, ballT + dt * 60 * 1.55 * hit.rush);
      const [x, y, z] = at(ballT);
      const p = project(x, y, z);
      const k = 1 - Math.exp(-dt * 7);
      cam.f = mix(cam.f, ballT > end - 40 && hit.homer ? 430 : FAR, k * (cam.f > 500 ? 1.3 : 0.6));
      cam.u = mix(cam.u, clamp(p.u, -0.98, 0.98), k);
      cam.y = mix(cam.y, clamp(262 - p.v * cam.f, 262, 500), k);
      if (ballT >= end && !hit.done) {
        hit.done = true;
        clock = hit.homer ? 1.75 : 1.3;
        judge();
      }
      if (hit.done) clock -= dt;
      if (hit.done && clock <= 0) after();
    } else if (phase === 'miss') {
      clock -= dt;
      if (clock <= 0) after();
    } else if (phase === 'end') {
      clock -= dt;
      if (clock <= 0) {
        loop.stop();
        render();
        sfx.explode();
        onGameOver(score, `全壘打 ${homers} 支 · 最遠 ${best} 公尺 · 打了 ${pitches} 球`);
      }
    }
  }

  function after() {
    if (outs >= OUTS || pitches >= BALLS) {
      phase = 'end';
      clock = 0.2;
    } else nextPitch();
  }

  /** 飛行路徑第 i 格的位置（可以是小數） */
  function at(i) {
    const a = hit.pts[Math.floor(i)];
    const b = hit.pts[Math.min(hit.pts.length - 1, Math.floor(i) + 1)];
    const k = i - Math.floor(i);
    return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  // 會放大縮小的字用貼圖，手機才不會卡
  const label = createLabels(ctx, scale);

  function outlined(str, x, y, size, color) {
    ctx.font = `900 ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(5, size * 0.2);
    ctx.strokeStyle = '#121a3a';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function oval(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 打擊鏡頭一張、環景一張，都只畫一次
  const plate = document.createElement('canvas');
  plate.width = canvas.width;
  plate.height = canvas.height;
  {
    const g = plate.getContext('2d');
    g.setTransform(scale, 0, 0, canvas.height / HEIGHT, 0, 0);
    paintStadium(g, NEAR, WIDTH / 2, HORIZON, WIDTH, HEIGHT);
  }
  const PAN = { w: 880, h: 760, u: 440, v: 500 };
  const pan = document.createElement('canvas');
  const panScale = Math.min(2, scale);
  pan.width = Math.round(PAN.w * panScale);
  pan.height = Math.round(PAN.h * panScale);
  {
    const g = pan.getContext('2d');
    g.setTransform(panScale, 0, 0, panScale, 0, 0);
    paintStadium(g, FAR, PAN.u, PAN.v, PAN.w, PAN.h);
  }

  // 計分板的字在比數變動時才重畫
  const board = document.createElement('canvas');
  board.width = 480;
  board.height = 250;
  let boardKey = '';

  function drawScoreboard() {
    const s = SIGNS[2];
    const r = wallAt(s.a) + s.back;
    const a = P(-Math.sin(s.half) * r, s.y1, r);
    const b = P(Math.sin(s.half) * r, s.y0, r);
    const w = b.x - a.x;
    if (b.y < TOP || a.x > WIDTH || b.x < 0) return;
    if (boardKey !== `${homers}/${outs}`) {
      boardKey = `${homers}/${outs}`;
      const g = board.getContext('2d');
      g.clearRect(0, 0, 480, 250);
      g.textAlign = 'center';
      for (const [str, x, y, size, color] of [['全壘打', 144, 110, 72, '#ffb02e'], [String(homers), 346, 134, 125, '#ff5a4a'], [`出局 ${outs}`, 240, 226, 72, '#8ff0b0']]) {
        g.font = `900 ${size}px sans-serif`;
        g.fillStyle = color;
        g.fillText(str, x, y);
      }
    }
    ctx.drawImage(board, a.x, a.y, w, (w * 250) / 480);
  }

  function drawBall(x, y, r, spin = 0) {
    oval(x, y, r, r, pitch.gold ? '#ffd23f' : '#ffffff');
    if (r < 5) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.clip();
    ctx.strokeStyle = '#d8353b';
    ctx.lineWidth = Math.max(1, r * 0.13);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(spin) * s * r * 1.25, y + Math.sin(spin) * s * r * 1.25, r * 0.95, 0, 7);
      ctx.stroke();
    }
    oval(x + r * 0.3, y + r * 0.45, r, r, 'rgba(20,30,70,0.13)');
    ctx.restore();
  }

  function drawPitch() {
    const shown = Math.min(ballT, pitch.T + 0.17);
    const p = pitchAt(shown);
    const q = P(p.x, p.y, p.z);
    const goal = P(pitch.x, pitch.y, PLATE_Z);
    const s = shown / pitch.T;
    // 好球帶
    const a = P(-0.27, 1.16, PLATE_Z);
    const b = P(0.27, 0.42, PLATE_Z);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    // 白圈：縮到跟球一樣大就是揮棒的時機
    if (s >= pitch.cue && swingAt < 0 && s < 1.12) {
      const r = 14 + Math.max(0, 1 - s) * 62;
      const now = Math.abs(shown - pitch.T) < 0.045;
      ctx.strokeStyle = now ? '#7dff9a' : pitch.gold ? '#ffe066' : '#ffffff';
      ctx.lineWidth = now ? 5 : 3.2;
      ctx.globalAlpha = clamp((s - pitch.cue) * 7, 0, 0.95);
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, r, 0, 7);
      ctx.stroke();
      ctx.globalAlpha *= 0.4;
      oval(goal.x, goal.y, 14, 14, ctx.strokeStyle);
      ctx.globalAlpha = 1;
    }
    // 球影和球
    const g = P(p.x, 0, p.z);
    oval(g.x, g.y, (0.075 * cam.f) / g.d, (0.03 * cam.f) / g.d, 'rgba(0,0,0,0.3)');
    if (pitch.gold) oval(q.x, q.y, (0.12 * cam.f) / q.d + 2, (0.12 * cam.f) / q.d + 2, 'rgba(255,220,90,0.35)');
    drawBall(q.x, q.y, Math.max(3.2, (0.062 * cam.f) / q.d), shown * 26);
  }

  function drawFly() {
    const [x, y, z] = at(ballT);
    const q = P(x, y, z);
    const from = Math.max(0, Math.floor(ballT) - 46);
    const r = clamp((0.075 * cam.f) / q.d, 3, 14);
    // 地上的影子
    if (Math.hypot(x, z) < wallAt(Math.atan2(x, z)) && y > 0.2) {
      const g = P(x, 0, z);
      oval(g.x, g.y, r * 1.3, r * 0.5, 'rgba(0,0,0,0.35)');
    }
    ctx.lineCap = 'round';
    const hot = hit.homer || hit.sharp > 0.8;
    for (let i = from; i < ballT - 1; i += 2) {
      const a = P(...hit.pts[i]);
      const b = P(...at(Math.min(ballT, i + 2)));
      const k = (i - from) / 46;
      ctx.strokeStyle = hot ? `rgba(255,${Math.round(120 + k * 110)},60,${k * 0.85})` : `rgba(255,255,255,${k * 0.55})`;
      ctx.lineWidth = 1 + k * r * 1.4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    if (hot) oval(q.x, q.y, r * 2.1, r * 2.1, 'rgba(255,190,70,0.35)');
    drawBall(q.x, q.y, r, ballT * 0.5);
    if (!hit.done) {
      // 旁邊即時顯示飛了多遠
      const now = Math.round(Math.min(hit.dist, Math.hypot(x, z)));
      outlined(`${now} 公尺`, clamp(q.x, 60, 300), clamp(q.y - 26, 74, 500), 21, '#ffffff');
    }
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    const near = phase === 'ready' || phase === 'windup' || phase === 'pitch' || phase === 'hit' || phase === 'miss' || !hit?.pts;
    if (near) ctx.drawImage(plate, 0, 0, WIDTH, HEIGHT);
    else {
      const k = cam.f / FAR;
      ctx.drawImage(pan, WIDTH / 2 - (PAN.u + cam.u * FAR) * k, cam.y - PAN.v * k, PAN.w * k, PAN.h * k);
      drawScoreboard();
    }

    for (const s of sparks) {
      ctx.globalAlpha = Math.min(1, s.life * 1.6);
      oval(WIDTH / 2 + (s.u - cam.u) * cam.f, cam.y + s.v * cam.f, 2.6, 2.6, s.color);
    }
    ctx.globalAlpha = 1;

    const m = P(0, 0.22, 18.4);
    const w = phase === 'ready' ? 0 : phase === 'windup' ? clock : 1 + Math.min(0.45, phase === 'pitch' ? ballT : 0.45);
    drawPitcher(ctx, m.x, m.y, cam.f / m.d / 40, w);
    if (phase === 'pitch') drawPitch();
    if (phase === 'hit') drawBall(tap.x, tap.y - 3, 14, 1);

    // 打者站在畫面左邊；鏡頭拉遠時會跟著變小、滑出畫面
    const feet = P(-0.655, CAM_Y - 1.93, 0.2);
    const size = cam.f / NEAR;
    const sw = swingAt < 0 ? 0 : swingAt < 0.05 ? 0.55 + swingAt * 9 : Math.min(2, 1 + (swingAt - 0.05 - (hit?.pts ? 0.05 : 0)) * 5);
    if (feet.x > -130) {
      const aimX = tap ? feet.x + (tap.x - (WIDTH / 2 - 0.655 * 205)) * size : 0;
      drawBatter(ctx, feet.x, feet.y, size * 0.94, Math.max(swingAt < 0 ? 0 : 0.55, sw), near && tap ? tap.x : aimX, near && tap ? tap.y : feet.y - 140 * size, time);
    }
    if (phase === 'hit') {
      // 打擊火花
      const k = 1 - clock / 0.11;
      ctx.strokeStyle = hit.sharp > 0.75 ? '#ffe066' : '#ffffff';
      ctx.lineWidth = 4;
      for (let i = 0; i < 10; i++) {
        const a = i * 0.628 + 0.2;
        ctx.beginPath();
        ctx.moveTo(tap.x + Math.cos(a) * (16 + k * 12), tap.y + Math.sin(a) * (16 + k * 12));
        ctx.lineTo(tap.x + Math.cos(a) * (28 + k * 26 * hit.sharp), tap.y + Math.sin(a) * (28 + k * 26 * hit.sharp));
        ctx.stroke();
      }
    }
    if (phase === 'fly') drawFly();
    if (cut > 0) {
      ctx.globalAlpha = cut / 0.18;
      ctx.fillStyle = '#0a1030';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = '#101838';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`全壘打 ${homers}`, 12, 28, 17, '#ffe066');
    text('出局', 122, 27, 13, '#aab6e6');
    for (let i = 0; i < OUTS; i++) oval(159 + i * 11.2, 22, 4.3, 4.3, i < outs ? '#ff6b5e' : '#3a4678');
    text(best ? `最遠 ${best}` : '', 350, 28, 15, '#cfe4ff', 'right');

    if (pitches <= 2 && (phase === 'ready' || phase === 'windup')) {
      label('白圈縮到跟球一樣大', 212, 300, 22, '#ffffff');
      label('就點球的下半部！', 212, 332, 22, '#ffe066');
    }
    if (phase === 'pitch' || phase === 'miss') {
      const info = `${pitch.gold ? '金球 2 倍　' : ''}${pitch.kind.name} ${pitch.kmh} 公里`;
      label(info, 212, 540, 17, pitch.gold ? '#ffe066' : '#ffffff');
    } else if (near && phase !== 'hit') {
      const rest = BALLS + 1 - pitches;
      if (rest <= 5) label(rest === 1 ? '最後一球！' : `剩下 ${rest} 球`, 212, 232, 22, '#ffffff');
      if (pitch.gold) label('這球是金球，分數 2 倍！', 212, 262, 20, '#ffe066');
    }
    for (const n of notes) {
      const k = Math.min(1, n.t / 0.12);
      ctx.globalAlpha = Math.min(1, (n.life - n.t) * 4);
      label(n.str, WIDTH / 2, n.y, n.size, n.color, 0.7 + 0.3 * k);
    }
    ctx.globalAlpha = 1;
  }

  // ==================== 操作 ====================
  const loop = createGameLoop({ update, render });
  const active = () => loop.isRunning() && !loop.isPaused();

  /** 結果出來後可以點一下加快 */
  function hurry() {
    if (phase === 'fly' && !hit.done && ballT > 45) hit.rush = 2.6;
    else if ((phase === 'fly' && hit.done) || phase === 'miss') clock = Math.min(clock, 0.35);
  }

  const onPointerDown = (e) => {
    if (!active() || e.button > 0) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    if (p.y < TOP) return;
    if (phase === 'pitch') swing(p.x, p.y);
    else hurry();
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
      if (!isDown || action !== 'action' || !active()) return;
      if (phase !== 'pitch') {
        hurry();
        return;
      }
      // 鍵盤只比時機，位置自動對準（會有一點誤差）
      const goal = P(pitch.x, pitch.y, PLATE_Z);
      swing(goal.x + rand(-9, 9), goal.y + 4 + rand(-7, 7));
    }
  };
}
