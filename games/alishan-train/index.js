import { createRetroCanvas } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { drawBadge, drawCar, drawLand, drawMist, drawStation, LINES, write } from './art.js';
import { layout, MAPS, STAGES } from './maps.js';

/**
 * 阿里山小火車 (Alishan Train)
 * - 火車從隧道開出來，點轉轍器切換鐵軌，把每一班送到同顏色、同圖案的車站
 * - 從竹崎一路開到祝山，越高岔路越多、車越密；祝山之後沒有終點，速度一直加快
 * - 三顆心，開錯站扣一顆，過一關補一顆；連續送對有加分，金色的日出特快車三倍
 */
export function createAlishanTrainGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 640;
  const TOUCH = 46;
  const CAR = 28; // 每節車的間隔
  const HEARTS = 3;

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const scale = canvas.width / WIDTH;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#173a2a');

  const sheet = (w, h, draw) => createSheet(w, h, scale, draw);
  const stations = LINES.map((_, i) => sheet(60, 60, (g, w, h) => drawStation(g, w, h, i)));
  const badges = LINES.map((_, i) => sheet(34, 34, (g, w, h) => drawBadge(g, w / 2, h / 2, 14, i)));
  const goldBadges = LINES.map((_, i) => sheet(34, 34, (g, w, h) => drawBadge(g, w / 2, h / 2, 14, i, true)));
  const cars = LINES.map((_, i) => [0, 1].map((part) => sheet(36, 26, (g, w, h) => drawCar(g, w, h, i, part, false))));
  const goldCars = [0, 1].map((part) => sheet(36, 26, (g, w, h) => drawCar(g, w, h, 0, part, true)));
  const mist = sheet(190, 90, drawMist);

  let phase = 'intro'; // intro 站名 → play → clear 過關 → over
  let clock = 0;
  let phaseT = 0;
  let stage = 0;
  let info = null;
  let net = null;
  let land = null;
  let names = []; // 第幾個終點是哪一條線
  let points = {}; // 轉轍器現在選哪一邊
  let flips = {}; // 剛切換的動畫
  let trains = [];
  let queue = [];
  let wait = 0;
  let sent = 0;
  let score = 0;
  let hearts = HEARTS;
  let combo = 0;
  let bestCombo = 0;
  let done = 0;
  let wrong = 0; // 這一關開錯幾班
  let puffs = [];
  let bits = [];
  let notes = [];
  let cursor = 'a';
  let usingKeys = false;
  let shake = 0;
  let touched = false;
  let cheers = [];

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const note = (str, x, y, color, size = 20, life = 1.2) => {
    const half = Math.max(62, (str.length * size) / 2 + 10); // 長的字往中間靠，不要被邊邊切掉
    notes.push({ str, x: clamp(x, half, WIDTH - half), y, color, size, life, t: 0 });
  };

  /** 第 n 關的設定；七關跑完之後，後面三張大圖輪流，越來越快 */
  function stageInfo(n) {
    if (n < STAGES.length) return { ...STAGES[n] };
    const k = n - STAGES.length + 1;
    return { map: [3, 4, 5][n % 3], trains: 20, speed: Math.min(190, 84 + k * 9), gap: Math.max(0.85, 2.1 * 0.9 ** k), name: '雲端', high: 2451 + k * 111, look: 3 - (k % 2) };
  }

  function setStage(n) {
    stage = n;
    info = stageInfo(n);
    net = layout(MAPS[info.map]);
    const [seed, look, here] = [info.map * 7 + n, info.look, net];
    land = sheet(WIDTH, HEIGHT, (g) => drawLand(g, WIDTH, HEIGHT, here, look, seed));
    // 每次車站的位置都重新洗牌
    const pool = LINES.map((_, i) => i);
    names = [];
    for (let i = 0; i < net.ends; i++) names.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    points = {};
    flips = {};
    for (const id of net.turns) {
      points[id] = Math.random() < 0.5 ? 0 : 1;
      flips[id] = 9;
    }
    cheers = names.map(() => 0);
    trains = [];
    queue = [];
    // 前面先確定每一站都有車，後面再隨機；同一站不會連續超過兩班
    while (queue.length < info.trains) {
      const bag = names.map((_, i) => i).sort(() => Math.random() - 0.5);
      for (const e of bag) {
        const l = queue.length;
        if (l >= info.trains) break;
        if (l > 1 && queue[l - 1].end === e && queue[l - 2].end === e) continue;
        queue.push({ end: e, gold: false });
      }
    }
    const lucky = 3 + Math.floor(Math.random() * (info.trains - 4));
    queue[lucky].gold = true;
    wait = 0.7;
    sent = 0;
    wrong = 0;
    cursor = 'a';
    phase = 'intro';
    phaseT = 0;
  }

  function resetGame() {
    clock = 0;
    score = combo = bestCombo = done = 0;
    hearts = HEARTS;
    puffs = [];
    bits = [];
    notes = [];
    touched = false;
    usingKeys = false;
    setStage(0);
    onScore(0);
  }

  // ==================== 火車 ====================
  function launch() {
    const q = queue[sent++];
    trains.push({ line: names[q.end], end: q.end, gold: q.gold, legs: [net.nodes.s.legs[0]], s: -8, n: q.gold ? 3 : 2 + (Math.random() < 0.3 ? 1 : 0), smoke: 0, home: false, out: 0 });
    sfx.note(q.gold ? 880 : 660, 0.1, 0.05);
    sfx.note(q.gold ? 1108 : 880, 0.22, 0.05);
  }

  /** 沿著這班車走過的軌道，回推某個距離的位置 */
  function spot(t, s) {
    if (s < 0) {
      const p = t.legs[0].pts[0];
      return { x: p.x, y: p.y - s, a: p.a };
    }
    for (const l of t.legs) {
      if (s <= l.len) return l.pts[Math.min(l.pts.length - 1, Math.floor(s / 2))];
      s -= l.len;
    }
    return null;
  }

  function arrive(t) {
    const end = Number(t.legs[t.legs.length - 1].to);
    const at = net.nodes[end];
    t.home = true;
    if (end === t.end) {
      combo++;
      done++;
      bestCombo = Math.max(bestCombo, combo);
      const pts = (10 + stage * 5 + Math.min(10, combo - 1) * 2) * (t.gold ? 3 : 1);
      score += pts;
      onScore(score);
      cheers[end] = 1;
      note(`+${pts}`, at.x, at.y - 46, t.gold ? '#ffe066' : '#ffffff', t.gold ? 26 : 21);
      if (combo >= 5 && combo % 5 === 0) note(`連續 ${combo} 班！`, WIDTH / 2, 74, '#ffe066', 24, 1.3);
      for (let i = 0; i < (t.gold ? 18 : 9); i++) bits.push({ x: at.x, y: at.y - 24, vx: rand(-70, 70), vy: rand(-130, -40), t: 0, life: rand(0.5, 0.9), c: t.gold ? '#ffd43b' : LINES[t.line].c, r: rand(2, 3.6) });
      sfx.coin();
      if (t.gold) sfx.powerup();
    } else {
      hearts--;
      combo = 0;
      wrong++;
      shake = 0.4;
      note(`開錯站了！要去${LINES[t.line].name}`, at.x, at.y - 46, '#ffc0b5', 18, 1.8);
      sfx.hurt();
      if (hearts <= 0) {
        phase = 'over';
        phaseT = 0;
        sfx.gong();
      }
    }
  }

  function updateTrain(t, dt) {
    t.s += info.speed * dt * (t.gold ? 1.04 : 1);
    if (!t.home) {
      let sum = 0;
      for (const l of t.legs) sum += l.len;
      if (t.s >= sum) {
        const to = net.nodes[t.legs[t.legs.length - 1].to];
        if (to.turn) t.legs.push(to.legs[points[t.legs[t.legs.length - 1].to]]);
        else arrive(t);
      }
      t.smoke -= dt;
      if (t.smoke <= 0) {
        t.smoke = 0.17;
        const p = spot(t, Math.max(0, t.s + 8)) || spot(t, t.s);
        if (p && puffs.length < 60) puffs.push({ x: p.x, y: p.y - 4, t: 0, r: rand(3, 5) });
      }
    } else t.out += info.speed * dt;
  }

  function update(dt) {
    clock += dt;
    phaseT += dt;
    shake = Math.max(0, shake - dt);
    for (const id of Object.keys(flips)) flips[id] += dt;
    for (let i = 0; i < cheers.length; i++) cheers[i] = Math.max(0, cheers[i] - dt * 1.6);
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    for (const p of puffs) {
      p.t += dt;
      p.y -= 13 * dt;
      p.x += 5 * dt;
    }
    puffs = puffs.filter((p) => p.t < 0.8);
    for (const b of bits) {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 260 * dt;
    }
    bits = bits.filter((b) => b.t < b.life);
    if (phase === 'intro') {
      if (phaseT > 2.3) {
        phase = 'play';
        phaseT = 0;
      }
      return;
    }
    if (phase === 'over') {
      if (phaseT > 2.4) finish();
      return;
    }
    if (phase === 'clear') {
      if (phaseT > 2.6) setStage(stage + 1);
      return;
    }
    for (const t of trains) {
      updateTrain(t, dt);
      if (phase !== 'play') return;
    }
    trains = trains.filter((t) => t.out < t.n * CAR + 10);
    if (sent < queue.length) {
      wait -= dt;
      // 第一班車等玩家看懂；畫面上沒車時不用乾等
      if (wait <= 0) {
        launch();
        const k = sent / queue.length;
        wait = Math.max(info.gap * (1.12 - 0.24 * k), ((trains[trains.length - 1].n + 1) * CAR + 14) / info.speed);
        if (!stage && sent < 3) wait += 1.2;
      }
    } else if (!trains.length) {
      phase = 'clear';
      phaseT = 0;
      const prize = 50 * (stage + 1) + (wrong ? 0 : 50);
      score += prize;
      onScore(score);
      hearts = Math.min(HEARTS, hearts + 1);
      info.prize = prize;
      sfx.win();
    }
  }

  function finish() {
    if (phase === 'end') return;
    phase = 'end';
    loop.stop();
    onGameOver(score, `開到第 ${stage + 1} 站 ${info.name} · 送對 ${done} 班 · 最多連續 ${bestCombo} 班`);
  }

  // ==================== 操作 ====================
  function flip(id) {
    points[id] = 1 - points[id];
    flips[id] = 0;
    touched = true;
    sfx.knock(0.4, 0.8);
  }

  function tapAt(x, y) {
    if (phase === 'intro') {
      if (phaseT > 0.4) phaseT = Math.max(phaseT, 2.1);
    } else if (phase === 'clear') {
      if (phaseT > 0.8) phaseT = 9;
      return;
    } else if (phase === 'over') {
      if (phaseT > 0.9) finish();
      return;
    }
    // 站名還在畫面上的時候也可以先調軌道
    let best = null;
    let near = TOUCH;
    for (const id of net.turns) {
      const n = net.nodes[id];
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < near) {
        near = d;
        best = id;
      }
    }
    if (best) flip(best);
  }

  function onDown(e) {
    e.preventDefault?.();
    if ((e.button ?? 0) > 0) return;
    usingKeys = false;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    tapAt(x, y);
  }
  canvas.addEventListener('pointerdown', onDown);

  /** 鍵盤：方向鍵選轉轍器，空白鍵切換 */
  function handleInput(action, pressed) {
    if (!pressed) return;
    if (phase === 'clear' || phase === 'over') {
      if (action === 'action') tapAt(-999, -999);
      return;
    }
    if (action === 'action') {
      if (!usingKeys) usingKeys = true;
      flip(cursor);
      return;
    }
    usingKeys = true;
    const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[action] || [0, 0];
    const from = net.nodes[cursor];
    let best = null;
    let cost = 1e9;
    for (const id of net.turns) {
      if (id === cursor) continue;
      const n = net.nodes[id];
      const along = (n.x - from.x) * dx + (n.y - from.y) * dy;
      const side = Math.abs((n.x - from.x) * dy) + Math.abs((n.y - from.y) * dx);
      if (along < 12) continue;
      const c = along + side * 1.7;
      if (c < cost) {
        cost = c;
        best = id;
      }
    }
    if (best) {
      cursor = best;
      sfx.blip();
    }
  }

  // ==================== 畫面 ====================
  function box(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function drawSwitch(id) {
    const n = net.nodes[id];
    const pick = n.legs[points[id]];
    const other = n.legs[1 - points[id]];
    const k = Math.min(1, flips[id] / 0.16);
    // 不通的那一邊擋一支紅白桿
    const q = other.pts[22];
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(q.a + Math.PI / 2);
    ctx.fillStyle = 'rgba(30,20,10,.35)';
    ctx.fillRect(-10, 0, 20, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-10, -3, 20, 5);
    ctx.fillStyle = '#e23b2e';
    for (const x of [-10, -2, 6]) ctx.fillRect(x, -3, 4, 5);
    ctx.restore();
    const r = 15 + (1 - k) * 5;
    ctx.fillStyle = 'rgba(20,40,30,.3)';
    ctx.beginPath();
    ctx.arc(n.x, n.y + 3, r + 2, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#7a4a00';
    ctx.beginPath();
    ctx.arc(n.x, n.y, r + 1.5, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffd22e';
    ctx.beginPath();
    ctx.arc(n.x, n.y, r - 1, 0, 7);
    ctx.fill();
    // 沿著選到的軌道畫箭頭
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const tip = Math.round(27 * (0.55 + 0.45 * k));
    for (const [w, c] of [[11, '#7a4a00'], [6.5, '#fff6c8']]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(n.x, n.y);
      for (let i = 2; i <= tip; i += 3) ctx.lineTo(pick.pts[i].x, pick.pts[i].y);
      const p = pick.pts[tip];
      ctx.lineTo(p.x, p.y);
      ctx.moveTo(p.x - Math.cos(p.a - 0.75) * 11, p.y - Math.sin(p.a - 0.75) * 11);
      ctx.lineTo(p.x, p.y);
      ctx.lineTo(p.x - Math.cos(p.a + 0.75) * 11, p.y - Math.sin(p.a + 0.75) * 11);
      ctx.stroke();
    }
    if (usingKeys && cursor === id) {
      ctx.strokeStyle = '#2f7dff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 25 + Math.sin(clock * 6) * 1.5, 0, 7);
      ctx.stroke();
    }
  }

  function drawTrain(t) {
    const set = t.gold ? goldCars : cars[t.line];
    for (let i = t.n; i >= 0; i--) {
      const p = spot(t, t.s - i * CAR);
      if (!p || p.y > HEIGHT + 30) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.drawImage(set[i ? 1 : 0], -18, -13, 36, 26);
      ctx.restore();
    }
  }

  function drawFlag(t) {
    // 目的地牌子浮在車頭旁邊，一眼就看得到
    const p = t.home ? null : spot(t, t.s);
    if (!p || p.y > HEIGHT + 6) return;
    const y = Math.min(HEIGHT - 18, p.y) + Math.sin(clock * 5 + t.legs.length) * 1.2;
    const x = clamp(p.x + (p.x > WIDTH - 60 ? -23 : 23), 18, WIDTH - 18);
    ctx.drawImage((t.gold ? goldBadges : badges)[t.line], x - 17, y - 17, 34, 34);
  }

  function drawHud() {
    box(6, 6, WIDTH - 12, 38, 12, 'rgba(18,44,32,.78)');
    write(ctx, info.name, 18, 31, 18, '#ffffff', 'left');
    const w = ctx.measureText(info.name)?.width || 40;
    write(ctx, `海拔 ${info.high} 公尺`, 25 + w, 30, 12, '#bfe8cf', 'left', 700);
    const left = queue.length - sent + trains.filter((t) => !t.home).length;
    write(ctx, `還有 ${left} 班`, 262, 31, 15, '#ffe9a8', 'right');
    for (let i = 0; i < HEARTS; i++) {
      const x = 284 + i * 24;
      const on = i < hearts;
      ctx.fillStyle = on ? '#ff5a5a' : 'rgba(255,255,255,.22)';
      ctx.beginPath();
      ctx.moveTo(x, 33);
      ctx.bezierCurveTo(x - 15, 23, x - 8, 13, x, 20);
      ctx.bezierCurveTo(x + 8, 13, x + 15, 23, x, 33);
      ctx.fill();
    }
  }

  function drawNext() {
    if (sent >= queue.length) return;
    const q = queue[sent];
    const s = net.nodes.s;
    const x = s.x > 200 ? s.x - 74 : s.x + 74;
    box(x - 35, 603, 70, 32, 10, 'rgba(18,44,32,.78)');
    write(ctx, '下一班', x - 9, 623.5, 12, '#ffffff');
    ctx.drawImage((q.gold ? goldBadges : badges)[names[q.end]], x + 10, 607, 24, 24);
  }

  function banner(title, line, y = 262) {
    const k = clamp(Math.min(phaseT / 0.22, 1), 0, 1);
    ctx.globalAlpha = k;
    box(24, y, WIDTH - 48, 116, 18, 'rgba(18,44,32,.86)');
    label(title, WIDTH / 2, y + 50, 31, '#ffe066', 0.8 + 0.2 * k);
    write(ctx, line, WIDTH / 2, y + 88, 16, '#ffffff', 'center', 700);
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(land, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (shake) ctx.translate(Math.sin(shake * 60) * shake * 9, 0);
    // 薄霧慢慢飄過
    const many = info.look >= 2 ? 3 : 1;
    ctx.globalAlpha = 0.4;
    for (let i = 0; i < many; i++) {
      const x = ((clock * (9 + i * 4) + i * 190) % (WIDTH + 260)) - 220;
      ctx.drawImage(mist, x, 86 + i * 168, 230, 100);
    }
    ctx.globalAlpha = 1;
    for (const id of net.turns) drawSwitch(id);
    for (const t of trains) drawTrain(t);
    for (const p of puffs) {
      ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - p.t / 0.8)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + p.t * 7, 0, 7);
      ctx.fill();
    }
    names.forEach((line, i) => {
      const n = net.nodes[i];
      const hop = Math.sin(cheers[i] * Math.PI * 3) * cheers[i] * 5;
      ctx.drawImage(stations[line], n.x - 30, n.y - 46 - Math.abs(hop), 60, 60);
      ctx.drawImage(badges[line], n.x - 17, n.y - 53 - Math.abs(hop), 34, 34);
    });
    for (const t of trains) drawFlag(t);
    for (const b of bits) {
      ctx.globalAlpha = 1 - b.t / b.life;
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawHud();
    if (phase === 'play' || phase === 'intro') drawNext();
    if (!touched && phase === 'play' && !usingKeys) {
      // 第一次玩：圈出轉轍器
      const n = net.nodes.a;
      const b = (clock * 1.2) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${1 - b})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 18 + b * 26, 0, 7);
      ctx.stroke();
      label('點這裡切換鐵軌', clamp(n.x, 90, 270), n.y + 52, 18, '#ffffff');
    }
    for (const n of notes) {
      ctx.globalAlpha = clamp((n.life - n.t) / 0.3, 0, 1);
      label(n.str, n.x, n.y - n.t * 16, n.size, n.color, n.t < 0.12 ? 0.6 + (n.t / 0.12) * 0.45 : 1);
      ctx.globalAlpha = 1;
    }
    if (phase === 'intro') banner(`第 ${stage + 1} 站 ${info.name}`, stage ? `${net.ends} 個車站，${info.trains} 班車` : '把火車送到同顏色、同圖案的車站');
    if (phase === 'clear') banner(wrong ? '全部開完！' : '一班都沒錯！', `獎勵 +${info.prize}，準備往上爬`);
    if (phase === 'over' || phase === 'end') banner('今天先收班', `送對 ${done} 班，開到 ${info.name}`);
  }

  const loop = createGameLoop({ update, render });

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
      canvas.removeEventListener('pointerdown', onDown);
      canvas.remove();
    },
    handleInput
  };
}
