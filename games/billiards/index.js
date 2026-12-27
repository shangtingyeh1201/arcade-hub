import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createLabels } from '../_shared/label.js';
import { createTable, CUSHIONS, POCKETS, R, TABLE_L, TABLE_W } from './physics.js';
import { createBallArt } from './balls.js';

/**
 * 撞球高手 (Billiards)
 * - 真實物理：球會滾、會旋轉，可以推桿、拉桿、加側旋
 * - 15 顆球打哪顆都可以；連續進球分數越高，發光的球多 50 分
 * - 沒進或母球洗袋扣 1 次機會，5 次用完結束；清檯加分再補 1 次
 */
export function createBilliardsGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 608;
  const TOP = 42;
  const OX = 31; // 檯面左上角
  const OY = 75;
  const LIVES = 5;
  const PULL = 190; // 往下拉多長是全力
  const SPIN = { x: 333, y: 84, r: 17 };
  const BAR = { x: 317, y: 126, w: 32, h: 446 };
  const PAD = { x: 156, y: 318, r: 74 }; // 旋轉面板

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';
  const scale = canvas.width / WIDTH;
  const art = createBallArt(scale);
  const table = createTable();
  const coarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);

  let score = 0;
  let lives = LIVES;
  let streak = 0;
  let bestStreak = 0;
  let potted = 0;
  let cleared = 0;
  let shots = 0;
  let phase = 'aim'; // aim 瞄準、strike 出桿、roll 球在跑、rack 擺球、end 結束
  let clock = 0;
  let opening = true;
  let aim = -Math.PI / 2;
  let power = 0;
  let keyPower = 0.55;
  let usingKeys = false;
  let spin = { x: 0, y: 0 };
  let spinOpen = false;
  let star = null;
  let shotPots = 0;
  let scratch = false;
  let falls = [];
  let floats = [];
  let drag = null;
  let held = { left: false, right: false, up: false, down: false };
  let holdT = 0;
  let time = 0;
  let dry = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const left = () => table.balls.filter((b) => b.on && b.n);
  const say = (str, x, y, color = '#ffffff', size = 19, life = 1.3) => floats.push({ str, x: clamp(x, 80, 236), y: clamp(y, 100, 560), color, size, life });

  function pickStar() {
    const list = left();
    star = list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }

  /** 換下一桿：先幫忙對著最近、中間沒有擋住的球 */
  function nextShot() {
    const c = table.cue();
    let best = Infinity;
    for (const b of left()) {
      const a = Math.atan2(b.y - c.y, b.x - c.x);
      const d = Math.hypot(b.x - c.x, b.y - c.y) + (table.look(a).ball === b ? 0 : 900);
      if (d < best) {
        best = d;
        aim = a;
      }
    }
    phase = 'aim';
    power = 0;
    spin = { x: 0, y: 0 };
    shotPots = 0;
    scratch = false;
  }

  function newRack() {
    table.rack();
    opening = true;
    pickStar();
    nextShot();
    aim = -Math.PI / 2;
  }

  function resetGame() {
    score = 0;
    lives = LIVES;
    streak = 0;
    bestStreak = 0;
    potted = 0;
    cleared = 0;
    shots = 0;
    falls = [];
    floats = [];
    drag = null;
    spinOpen = false;
    usingKeys = false;
    keyPower = 0.55;
    held = { left: false, right: false, up: false, down: false };
    newRack();
    onScore(0);
  }

  function shoot(p) {
    if (phase !== 'aim') return;
    power = clamp(p, 0.04, 1);
    phase = 'strike';
    clock = 0.09;
    spinOpen = false;
    drag = null;
    shots++;
  }

  function pot(e) {
    const p = POCKETS[e.pocket];
    const b = table.balls.find((o) => o.n === e.n);
    falls.push({ b, x: e.x, y: e.y, px: p.x, py: p.y, t: 0 });
    sfx.drum();
    const x = OX + p.x;
    const y = OY + p.y;
    if (!e.n) {
      scratch = true;
      say('母球洗袋！', x, y, '#ffb3a7', 21);
      return;
    }
    potted++;
    shotPots++;
    const chain = Math.min(5, streak + 1);
    let pts = chain * 10;
    const why = [];
    if (e.rails) {
      pts += 20;
      why.push('顆星');
    }
    if (shotPots > 1) {
      pts += 20;
      why.push(`一桿 ${shotPots} 顆`);
    }
    if (b === star) {
      pts += 50;
      why.push('發光球');
      star = null;
    }
    score += pts;
    onScore(score);
    say(`${why.join('・')} +${pts}`.trim(), x, y + (shotPots - 1) * 24, why.length ? '#ffe066' : '#ffffff', 21);
    sfx.coin();
  }

  function settle() {
    const good = shotPots > 0 && !scratch;
    if (good) {
      streak++;
      bestStreak = Math.max(bestStreak, streak);
    } else if (scratch || !opening) {
      lives--;
      streak = 0;
      if (!scratch) say('沒進，少 1 次機會', 156, 330, '#ffb3a7', 21);
      sfx.hurt();
    }
    opening = false;
    if (lives <= 0) {
      phase = 'end';
      clock = 1.3;
      return;
    }
    if (!left().length) {
      cleared++;
      score += 200;
      onScore(score);
      lives = Math.min(LIVES, lives + 1);
      say('清檯！+200', 156, 290, '#ffe066', 34, 2);
      say('多 1 次機會，再來一盤', 156, 326, '#ffffff', 19, 2);
      sfx.win();
      phase = 'rack';
      clock = 1.9;
      return;
    }
    if (scratch) table.respot();
    if (!star) pickStar();
    nextShot();
  }

  function hear() {
    let n = 0;
    for (const e of table.events.splice(0)) {
      if (e.type === 'pot') pot(e);
      else if (n++ < 4) {
        const v = Math.min(1, e.v / 700);
        if (e.type === 'ball') sfx.note(1750 + Math.random() * 350, 0.035, 0.02 + v * 0.13);
        else sfx.note(170, 0.06, 0.02 + v * 0.1);
      }
    }
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    if (phase === 'aim') {
      const turn = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const lift = (held.up ? 1 : 0) - (held.down ? 1 : 0);
      holdT = turn || lift ? holdT + dt : 0;
      aim += turn * dt * Math.min(1.5, 0.12 + holdT * 0.9);
      keyPower = clamp(keyPower + lift * dt * 0.6, 0.05, 1);
    } else if (phase === 'strike') {
      clock -= dt;
      if (clock <= 0) {
        table.shoot(aim, power, spin.x, spin.y, opening ? 1.75 : 1);
        sfx.note(900, 0.05, 0.05 + power * 0.12);
        phase = 'roll';
        dry = 0;
      }
    } else if (phase === 'roll') {
      dry += dt;
      table.advance(dt * (table.topSpeed() < 55 ? 2.2 : 1));
      hear();
      if ((!table.busy() || dry > 25) && !falls.length) settle();
    } else {
      clock -= dt;
      if (clock <= 0 && phase === 'rack') newRack();
      else if (clock <= 0) {
        lives = 0;
        loop.stop();
        render();
        sfx.explode();
        onGameOver(score, `打進 ${potted} 顆 · 最多連進 ${bestStreak} 桿 · 清檯 ${cleared} 盤`);
        return;
      }
    }
    for (const f of falls) f.t += dt / 0.26;
    falls = falls.filter((f) => f.t < 1);
    for (const f of floats) {
      f.life -= dt;
      f.y -= 16 * dt;
    }
    floats = floats.filter((f) => f.life > 0);
  }

  // ==================== 繪圖 ====================
  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  // 描邊字只描一次，之後貼圖就好
  const label = createLabels(ctx, scale, '#10231c');

  // 球檯不會變，只畫一次
  const scene = document.createElement('canvas');
  scene.width = canvas.width;
  scene.height = canvas.height;
  {
    const g = scene.getContext('2d');
    g.setTransform(scale, 0, 0, canvas.height / HEIGHT, 0, 0);
    const poly = (pts) => {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(OX + x, OY + y) : g.moveTo(OX + x, OY + y)));
      g.closePath();
      g.fill();
    };
    // 地毯
    g.fillStyle = '#1f2338';
    g.fillRect(0, 0, WIDTH, HEIGHT);
    g.fillStyle = '#272c47';
    for (let y = 0; y < 26; y++) for (let x = 0; x < 16; x++) if ((x + y) % 2) g.fillRect(x * 24, y * 24, 24, 24);
    // 木框
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.beginPath();
    g.roundRect(8, 54, 298, 550, 18);
    g.fill();
    const wood = g.createLinearGradient(6, 0, 306, 0);
    for (const [k, c] of [[0, '#8a4a22'], [0.05, '#5f2f13'], [0.5, '#7a3f1c'], [0.95, '#5f2f13'], [1, '#8a4a22']]) wood.addColorStop(k, c);
    g.fillStyle = wood;
    g.beginPath();
    g.roundRect(6, 50, 300, 550, 17);
    g.fill();
    g.strokeStyle = 'rgba(255,214,160,0.16)';
    g.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(9 + i * 1.7, 74);
      g.bezierCurveTo(6 + i * 2, 220, 13 + i * 1.6, 400, 9 + i * 1.7, 576);
      g.moveTo(288 + i * 1.7, 74);
      g.bezierCurveTo(292 + i * 1.7, 220, 286 + i * 1.8, 400, 288 + i * 1.7, 576);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,225,180,0.35)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(7, 51, 298, 548, 16);
    g.stroke();
    // 檯布
    const cloth = g.createRadialGradient(OX + 125, OY + 210, 30, OX + 125, OY + 250, 330);
    for (const [k, c] of [[0, '#2ba377'], [0.55, '#1b8560'], [1, '#0f5f45']]) cloth.addColorStop(k, c);
    g.fillStyle = cloth;
    g.fillRect(OX - 10, OY - 10, TABLE_W + 20, TABLE_L + 20);
    g.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 700; i++) g.fillRect(OX + ((i * 73.7) % TABLE_W), OY + ((i * 191.3) % TABLE_L), 1.6, 0.6);
    // 庫邊：上面受光、靠檯面有陰影
    g.fillStyle = 'rgba(0,20,12,0.3)';
    g.fillRect(OX, OY, TABLE_W, 5);
    g.fillRect(OX, OY, 5, TABLE_L);
    CUSHIONS.forEach((pts, i) => {
      g.fillStyle = ['#1f9169', '#157252', '#1f9169', '#1f9169', '#157252', '#157252'][i];
      poly(pts);
      g.strokeStyle = 'rgba(190,255,225,0.4)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(OX + pts[0][0], OY + pts[0][1]);
      g.lineTo(OX + pts[1][0], OY + pts[1][1]);
      g.stroke();
    });
    // 開球線、置球點
    g.strokeStyle = 'rgba(255,255,255,0.2)';
    g.beginPath();
    g.moveTo(OX, OY + 375);
    g.lineTo(OX + TABLE_W, OY + 375);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath();
    g.arc(OX + 125, OY + 142, 2, 0, 7);
    g.fill();
    // 袋口
    POCKETS.forEach((p, i) => {
      const side = i === 2 || i === 3;
      const r = side ? 14.5 : 17;
      g.fillStyle = '#2b1a10';
      g.beginPath();
      g.arc(OX + p.x, OY + p.y, r + 2.5, 0, 7);
      g.fill();
      const hole = g.createRadialGradient(OX + p.x, OY + p.y + 3, 2, OX + p.x, OY + p.y, r);
      hole.addColorStop(0, '#000000');
      hole.addColorStop(0.75, '#0a0a0c');
      hole.addColorStop(1, '#26262b');
      g.fillStyle = hole;
      g.beginPath();
      g.arc(OX + p.x, OY + p.y, r, 0, 7);
      g.fill();
    });
    // 鑽石點
    g.fillStyle = '#f3ead2';
    const dot = (x, y) => {
      g.beginPath();
      g.arc(x, y, 1.9, 0, 7);
      g.fill();
    };
    for (const k of [0.25, 0.5, 0.75]) {
      dot(OX + TABLE_W * k, 57);
      dot(OX + TABLE_W * k, 593);
    }
    for (const k of [0.125, 0.25, 0.375, 0.625, 0.75, 0.875]) {
      dot(13, OY + TABLE_L * k);
      dot(299, OY + TABLE_L * k);
    }
    // 力道槽
    g.fillStyle = '#12152a';
    g.beginPath();
    g.roundRect(BAR.x, BAR.y, BAR.w, BAR.h, 14);
    g.fill();
    g.strokeStyle = '#4a5280';
    g.lineWidth = 1.5;
    g.stroke();
  }

  /** 球桿：尖端在 (0,0)，往右延伸 */
  function drawStick(x, y, angle, gap) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI);
    ctx.translate(R + 3 + gap, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.moveTo(4, 5);
    ctx.lineTo(230, 9);
    ctx.lineTo(230, 15);
    ctx.lineTo(4, 9);
    ctx.fill();
    const part = (x0, x1, w0, w1, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x0, -w0);
      ctx.lineTo(x1, -w1);
      ctx.lineTo(x1, w1);
      ctx.lineTo(x0, w0);
      ctx.fill();
    };
    part(0, 3, 1.9, 2, '#4a86d8');
    part(3, 9, 2, 2.1, '#f7f3e8');
    part(9, 120, 2.1, 3.3, '#e8c48a');
    part(120, 126, 3.3, 3.4, '#f7f3e8');
    part(126, 176, 3.4, 4, '#7c1f2a');
    part(176, 182, 4, 4, '#f2c14e');
    part(182, 230, 4, 4.6, '#26262e');
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(3, -1.4, 225, 1);
    ctx.restore();
  }

  function drawGuide() {
    const c = table.cue();
    const s = table.look(aim);
    const x = OX + s.x;
    const y = OY + s.y;
    const reach = [92, 64, 44][Math.min(2, cleared)]; // 清檯後輔助線會變短
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(OX + c.x + Math.cos(aim) * (R + 3), OY + c.y + Math.sin(aim) * (R + 3));
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x, y, R - 0.6, 0, 7);
    ctx.stroke();
    if (s.ball) {
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(OX + s.ball.x, OY + s.ball.y);
      ctx.lineTo(OX + s.ball.x + s.ox * reach * (0.35 + 0.65 * s.full), OY + s.ball.y + s.oy * reach * (0.35 + 0.65 * s.full));
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + s.cx * 38, y + s.cy * 38);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + s.rx * 46, y + s.ry * 46);
      ctx.stroke();
    }
  }

  function drawBar() {
    const now = phase === 'aim' && usingKeys && !power ? keyPower : power;
    const y = BAR.y + 12 + now * PULL;
    // 力道刻度
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = i / 20 < now ? `hsl(${125 - i * 6.3} 85% 55%)` : '#2b3157';
      ctx.fillRect(BAR.x + 6, BAR.y + 14 + i * (PULL / 20), 20, 6);
    }
    // 小球桿
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(BAR.x, BAR.y, BAR.w, BAR.h, 14);
    ctx.clip();
    const cx = BAR.x + BAR.w / 2;
    ctx.fillStyle = '#4a86d8';
    ctx.fillRect(cx - 3, y, 6, 5);
    ctx.fillStyle = '#e8c48a';
    ctx.fillRect(cx - 3.5, y + 5, 7, 110);
    ctx.fillStyle = '#7c1f2a';
    ctx.fillRect(cx - 5, y + 115, 10, 70);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(cx - 5, y + 113, 10, 4);
    ctx.fillStyle = '#26262e';
    ctx.fillRect(cx - 5.5, y + 185, 11, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(cx - 2, y + 5, 1.6, 240);
    ctx.restore();
    text('力道', BAR.x + BAR.w / 2, 120, 12.5, '#cfd6ff', 'center');
    text(now > 0.02 ? `${Math.round(now * 100)}` : '往下拉', BAR.x + BAR.w / 2, 590, now > 0.02 ? 17 : 12, now > 0.02 ? '#ffe066' : '#cfd6ff', 'center');
  }

  function drawCueFace(x, y, r) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(x + r * 0.05, y + r * 0.1, r, 0, 7);
    ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.7, '#efe9d8');
    g.addColorStop(1, '#b9b19b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#d6282f';
    ctx.beginPath();
    ctx.arc(x + spin.x * r * 1.3, y - spin.y * r * 1.3, Math.max(3, r * 0.13), 0, 7);
    ctx.fill();
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.drawImage(scene, 0, 0, WIDTH, HEIGHT);
    art.begin(table.balls);

    // 影子先畫，再畫球
    ctx.fillStyle = 'rgba(0,25,15,0.34)';
    for (const b of table.balls) {
      if (!b.on) continue;
      ctx.beginPath();
      ctx.ellipse(OX + b.x + 3.2, OY + b.y + 4.2, R * 1.02, R * 0.92, 0.6, 0, 7);
      ctx.fill();
    }
    if (star?.on) {
      const k = 0.5 + 0.5 * Math.sin(time * 5);
      ctx.fillStyle = `rgba(255,224,102,${0.28 + k * 0.25})`;
      ctx.beginPath();
      ctx.arc(OX + star.x, OY + star.y, R + 5 + k * 2.5, 0, 7);
      ctx.fill();
    }
    if (phase === 'aim' && loop.isRunning()) drawGuide();
    for (const f of falls) {
      const k = f.t;
      ctx.globalAlpha = 1 - k * k;
      art.draw(ctx, f.b, OX + f.x + (f.px - f.x) * k, OY + f.y + (f.py - f.y) * k, 1 - k * 0.45);
      ctx.globalAlpha = 1;
    }
    for (const b of table.balls) if (b.on) art.draw(ctx, b, OX + b.x, OY + b.y);
    if (star?.on) {
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(OX + star.x, OY + star.y, R + 1.6, 0, 7);
      ctx.stroke();
    }
    if (phase === 'aim' || phase === 'strike') {
      const pull = phase === 'aim' ? 5 + power * 62 : (5 + power * 62) * Math.max(0, clock / 0.09);
      drawStick(OX + table.cue().x, OY + table.cue().y, aim, pull);
    }

    drawBar();
    ctx.fillStyle = '#12152a';
    ctx.beginPath();
    ctx.arc(SPIN.x, SPIN.y, SPIN.r + 4, 0, 7);
    ctx.fill();
    drawCueFace(SPIN.x, SPIN.y, SPIN.r);
    text('旋轉', SPIN.x, 58, 12.5, '#cfd6ff', 'center');

    ctx.fillStyle = '#0f1226';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`第 ${cleared + 1} 盤・剩 ${left().length} 顆`, 12, 28, 15.5, '#ffffff');
    text(streak ? `連進 ${streak}` : '', 184, 28, 16, '#ffe066', 'center');
    text('機會', 254, 28, 14, '#aab3e6', 'right');
    for (let i = 0; i < LIVES; i++) {
      ctx.fillStyle = i < lives ? '#ff7d6e' : '#343a63';
      ctx.beginPath();
      ctx.arc(268 + i * 18, 22, 6.2, 0, 7);
      ctx.fill();
    }

    if (phase === 'aim' && shots === 0 && !spinOpen && loop.isRunning()) {
      label(coarse ? '在球檯上拖曳來瞄準' : '移動滑鼠瞄準', 156, OY + 300, 22, '#ffffff');
      label(coarse ? '右邊往下拉，放開就出桿' : '按住往後拉，放開就出桿', 156, OY + 328, 18, '#ffe066');
    }
    if (spinOpen) {
      ctx.fillStyle = 'rgba(8,12,28,0.78)';
      ctx.fillRect(0, TOP, WIDTH, HEIGHT - TOP);
      text('要打母球的哪裡？', PAD.x, PAD.y - 116, 22, '#ffffff', 'center');
      drawCueFace(PAD.x, PAD.y, PAD.r);
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD.x - PAD.r, PAD.y);
      ctx.lineTo(PAD.x + PAD.r, PAD.y);
      ctx.moveTo(PAD.x, PAD.y - PAD.r);
      ctx.lineTo(PAD.x, PAD.y + PAD.r);
      ctx.stroke();
      text('打上面：往前跟', PAD.x, PAD.y - 86, 15, '#ffe066', 'center');
      text('打下面：往回拉', PAD.x, PAD.y + 100, 15, '#ffe066', 'center');
      text('打左右：碰庫會轉彎', PAD.x, PAD.y + 124, 15, '#cfd6ff', 'center');
      text('點旁邊就關掉', PAD.x, PAD.y + 160, 15, '#9aa3d4', 'center');
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 2.4);
      label(f.str, f.x, f.y, f.size, f.color);
    }
    ctx.globalAlpha = 1;
  }

  // ==================== 操作 ====================
  const loop = createGameLoop({ update, render });
  const active = () => loop.isRunning() && !loop.isPaused();
  const toward = (p) => Math.atan2(p.y - OY - table.cue().y, p.x - OX - table.cue().x);

  function setSpin(p) {
    const x = (p.x - PAD.x) / PAD.r / 1.3;
    const y = (PAD.y - p.y) / PAD.r / 1.3;
    const k = Math.min(1, 0.5 / (Math.hypot(x, y) || 1));
    spin = { x: x * k, y: y * k };
  }

  const onPointerDown = (e) => {
    if (!active() || phase !== 'aim' || drag || e.button > 0) return;
    e.preventDefault();
    const p = toLocalCoords(e.clientX, e.clientY);
    usingKeys = false;
    const base = { id: e.pointerId, x: p.x, y: p.y };
    if (spinOpen) {
      if (Math.hypot(p.x - PAD.x, p.y - PAD.y) > PAD.r + 12) spinOpen = false;
      else {
        setSpin(p);
        drag = { ...base, mode: 'spin' };
      }
      sfx.tick();
      return;
    }
    if (Math.hypot(p.x - SPIN.x, p.y - SPIN.y) < SPIN.r + 9) {
      spinOpen = true;
      sfx.tick();
      return;
    }
    if (p.x > 309 && p.y > 108) drag = { ...base, mode: 'power' };
    else if (p.y > TOP) {
      if (e.pointerType === 'mouse') drag = { ...base, mode: 'pull', angle: aim };
      else drag = { ...base, mode: 'aim', last: toward(p), moved: 0, t: time };
    }
  };
  const onPointerMove = (e) => {
    if (!active() || phase !== 'aim') return;
    const p = toLocalCoords(e.clientX, e.clientY);
    if (!drag) {
      // 滑鼠不用按，移到哪就瞄哪
      if (e.pointerType === 'mouse' && !spinOpen && p.x < 309 && p.y > TOP + 4 && p.x > 0 && p.y < HEIGHT) {
        aim = toward(p);
        usingKeys = false;
      }
      return;
    }
    if (e.pointerId !== drag.id) return;
    if (drag.mode === 'spin') setSpin(p);
    else if (drag.mode === 'power') power = clamp((p.y - drag.y - 6) / PULL, 0, 1);
    else if (drag.mode === 'pull') power = clamp((-(p.x - drag.x) * Math.cos(aim) - (p.y - drag.y) * Math.sin(aim) - 6) / 150, 0, 1);
    else {
      // 手指繞著母球轉多少，球桿就轉多少；動得慢就轉得更細
      const now = toward(p);
      const turn = Math.atan2(Math.sin(now - drag.last), Math.cos(now - drag.last));
      const far = Math.hypot(p.x - OX - table.cue().x, p.y - OY - table.cue().y);
      const pace = Math.hypot(p.x - drag.x, p.y - drag.y);
      drag.moved += pace;
      if (drag.moved > 3) aim += turn * Math.min(1, far / 110) * clamp(pace / 5, 0.3, 1);
      drag.last = now;
      drag.x = p.x;
      drag.y = p.y;
    }
  };
  const onPointerUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!active() || phase !== 'aim') return;
    if (e.type === 'pointercancel') power = 0;
    else if (d.mode === 'power' || d.mode === 'pull') {
      if (power > 0.05) shoot(power);
      else power = 0;
    } else if (d.mode === 'aim' && d.moved <= 3 && time - d.t < 0.4) aim = toward({ x: d.x, y: d.y }); // 點一下就對準那裡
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
      drag = null;
      if (phase === 'aim') power = 0;
      held = { left: false, right: false, up: false, down: false };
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
      if (action in held) held[action] = isDown;
      if (!isDown || !active() || phase !== 'aim') return;
      usingKeys = true;
      if (spinOpen) spinOpen = false;
      else if (action === 'action' && !drag) shoot(keyPower);
    }
  };
}
