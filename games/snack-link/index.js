import { createRetroCanvas } from '../_shared/canvas.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createLabels } from '../_shared/label.js';
import { CAT, CLOCK, SNACKS } from './art.js';
import { paintMarket } from './market.js';

/**
 * 夜市連連看 (Snack Link)
 * - 點兩個一樣的小吃，中間的路沒被擋住、最多轉兩個彎，就能連走
 * - 連得快有連擊加分，每連一對會補一點時間；時間用完就結束
 * - 每一關小吃會往不同方向移動；鬧鐘加時間、招財貓加分
 */
export function createSnackLinkGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 580;
  const TOP = 42;
  const COLS = 8;
  const ROWS = 9;
  const TW = 41;
  const TH = 46;
  const BX = (WIDTH - COLS * TW) / 2;
  const BY = 82;
  const FULL = 70; // 時間條最多幾秒
  const REFILL = 15; // 過關補幾秒
  const COMBO = 3.2; // 幾秒內再連一對才算連擊
  const KINDS = [10, 12, 14, 15, 16, 17, 18, 19, 20];
  const CLOCK_ID = SNACKS.length;
  const CAT_ID = SNACKS.length + 1;
  // 每一關小吃怎麼移動
  const MODES = [
    ['still', '小吃不會動'],
    ['down', '小吃會往下掉'],
    ['left', '小吃會往左靠'],
    ['up', '小吃會往上飄'],
    ['apart', '小吃會往兩邊分開'],
    ['right', '小吃會往右靠'],
    ['gather', '小吃會往中間擠'],
    ['updown', '小吃會往上下分開']
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'pointer';
  canvas.style.webkitTapHighlightColor = 'transparent'; // 不然手機每點一下整個畫面會閃一下
  const scale = canvas.width / WIDTH;

  let score = 0;
  let level = 1;
  let grid = [];
  let pick = null;
  let left = FULL;
  let hints = 3;
  let shuffles = 2;
  let combo = 0;
  let comboT = 0;
  let bestCombo = 0;
  let pairs = 0;
  let phase = 'deal'; // deal、play、clear、over
  let phaseT = 0;
  let hint = null;
  let hintT = 0;
  let gone = []; // 剛連走、正在消失的小吃
  let lines = [];
  let sparks = [];
  let floats = [];
  let shake = 0;
  let beep = 99;
  let time = 0;
  let veiled = false;
  let cursor = null; // 用鍵盤時才出現

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const inside = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
  const at = (c, r) => (inside(c, r) ? grid[r * COLS + c] : null);
  const cx = (c) => BX + (c + 0.5) * TW;
  const cy = (r) => BY + (r + 0.5) * TH;
  const mode = () => MODES[(level - 1) % MODES.length];
  const gain = () => Math.max(0.2, 1.9 - (level - 1) * 0.3); // 連一對補幾秒
  const mix = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [list[i], list[k]] = [list[k], list[i]];
    }
    return list;
  };

  function say(str, x, y, color, size = 22, life = 1.1) {
    if (floats.length > 7) floats.shift();
    floats.push({ str, x: clamp(x, 70, 290), y: clamp(y, 84, 480), color, size, life });
  }

  function burst(x, y, colors, n = 10) {
    for (let i = 0; i < n && sparks.length < 260; i++) {
      const a = rand(0, 6.283);
      const v = rand(40, 170);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, c: colors[i % colors.length], life: rand(0.35, 0.7), r: rand(1.6, 3.6) });
    }
  }

  // ==================== 找路 ====================
  /** 從 a 連到 b 最短的路（最多兩個彎），連不到就回傳 null */
  function route(a, b) {
    const open = (c, r) => {
      const t = at(c, r);
      return !t || t === a || t === b;
    };
    const row = (r, c0, c1) => {
      for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) if (!open(c, r)) return false;
      return true;
    };
    const col = (c, r0, r1) => {
      for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) if (!open(c, r)) return false;
      return true;
    };
    let best = null;
    let short = Infinity;
    for (let k = -1; k <= COLS; k++) {
      const len = Math.abs(a.c - k) + Math.abs(b.c - k) + Math.abs(a.r - b.r);
      if (len < short && row(a.r, a.c, k) && col(k, a.r, b.r) && row(b.r, k, b.c)) {
        short = len;
        best = [[a.c, a.r], [k, a.r], [k, b.r], [b.c, b.r]];
      }
    }
    for (let k = -1; k <= ROWS; k++) {
      const len = Math.abs(a.r - k) + Math.abs(b.r - k) + Math.abs(a.c - b.c);
      if (len < short && col(a.c, a.r, k) && row(k, a.c, b.c) && col(b.c, k, b.r)) {
        short = len;
        best = [[a.c, a.r], [a.c, k], [b.c, k], [b.c, b.r]];
      }
    }
    return best;
  }

  function groups() {
    const map = new Map();
    for (const t of grid) {
      if (!t) continue;
      if (map.has(t.kind)) map.get(t.kind).push(t);
      else map.set(t.kind, [t]);
    }
    return [...map.values()];
  }

  /** 目前連得到的小吃；all = false 時找到一對就停 */
  function matches(all = true) {
    const found = [];
    for (const list of groups()) {
      for (let i = 0; i < list.length; i++) {
        for (let k = i + 1; k < list.length; k++) {
          if (!route(list[i], list[k])) continue;
          found.push([list[i], list[k]]);
          if (!all) return found;
        }
      }
    }
    return found;
  }

  // ==================== 排牌 ====================
  function deal() {
    const kinds = Math.min(SNACKS.length, KINDS[Math.min(level, KINDS.length) - 1]);
    const menu = mix([...SNACKS.keys()]).slice(0, kinds);
    const total = (COLS * ROWS) / 2;
    const bag = [CLOCK_ID, CLOCK_ID, CAT_ID, CAT_ID];
    for (let i = 0; bag.length < total * 2; i++) bag.push(menu[i % kinds], menu[i % kinds]);
    mix(bag);
    grid = bag.map((kind, i) => {
      const c = i % COLS;
      const r = Math.floor(i / COLS);
      return { kind, c, r, x: cx(c), y: cy(r) };
    });
    ensure();
    pick = null;
    hint = null;
    phase = 'deal';
    phaseT = 0;
  }

  /** 一定要有得連：真的沒有，就把兩排最上面的換成一樣的 */
  function ensure() {
    const rest = grid.filter(Boolean);
    if (!rest.length) return;
    for (let i = 0; i < 24 && !matches(false).length; i++) {
      const kinds = mix(rest.map((t) => t.kind));
      rest.forEach((t, k) => (t.kind = kinds[k]));
    }
    if (matches(false).length) return;
    const tops = [];
    for (let c = 0; c < COLS; c++) {
      const t = rest.filter((v) => v.c === c).sort((a, b) => a.r - b.r);
      if (t[0]) tops.push(t[0]);
      if (t[1] && tops.length < 2) tops.push(t[1]);
    }
    const [a, b] = [tops[0], rest.filter((t) => t.c === tops[0].c).length === rest.length ? tops[1] : tops.find((t) => t.c !== tops[0].c)];
    const twin = rest.find((t) => t !== a && t.kind === a.kind);
    [twin.kind, b.kind] = [b.kind, twin.kind];
  }

  function shuffle(free) {
    const rest = grid.filter(Boolean);
    const kinds = mix(rest.map((t) => t.kind));
    rest.forEach((t, i) => {
      t.kind = kinds[i];
      t.x = 180 + (t.x - 180) * 0.2; // 先收到中間再散開
      t.y = 290 + (t.y - 290) * 0.2;
    });
    ensure();
    pick = null;
    hint = null;
    say(free ? '沒得連了，免費洗牌！' : '洗牌！', 180, 280, '#8ff0ff', 25, 1.3);
    sfx.powerup();
  }

  /** 照這一關的規則，把小吃往指定的方向推 */
  function slide() {
    const lane = (n, cell) => {
      const cells = Array.from({ length: n }, (_, i) => cell(i));
      const list = cells.map(([c, r]) => at(c, r)).filter(Boolean);
      cells.forEach(([c, r], i) => {
        const t = list[i] || null;
        grid[r * COLS + c] = t;
        if (t) [t.c, t.r] = [c, r];
      });
    };
    const half = COLS / 2;
    const upper = Math.floor(ROWS / 2);
    const m = mode()[0];
    for (let c = 0; c < COLS; c++) {
      if (m === 'down') lane(ROWS, (i) => [c, ROWS - 1 - i]);
      else if (m === 'up') lane(ROWS, (i) => [c, i]);
      else if (m === 'updown') {
        lane(upper, (i) => [c, i]);
        lane(ROWS - upper, (i) => [c, ROWS - 1 - i]);
      }
    }
    for (let r = 0; r < ROWS; r++) {
      if (m === 'left') lane(COLS, (i) => [i, r]);
      else if (m === 'right') lane(COLS, (i) => [COLS - 1 - i, r]);
      else if (m === 'apart') {
        lane(half, (i) => [i, r]);
        lane(half, (i) => [COLS - 1 - i, r]);
      } else if (m === 'gather') {
        lane(half, (i) => [half - 1 - i, r]);
        lane(half, (i) => [half + i, r]);
      }
    }
  }

  // ==================== 連線 ====================
  function link(a, b, path) {
    const x = (cx(a.c) + cx(b.c)) / 2;
    const y = (cy(a.r) + cy(b.r)) / 2;
    combo = comboT > 0 ? combo + 1 : 1;
    comboT = COMBO;
    bestCombo = Math.max(bestCombo, combo);
    pairs++;
    let pts = 10 + Math.min(10, combo - 1) * 5 + (level - 1) * 2;
    left = Math.min(FULL, left + gain());
    if (a.kind === CLOCK_ID) {
      left = Math.min(FULL, left + 12);
      say('時間 +12 秒！', x, y + 24, '#8ff0ff', 23, 1.4);
      sfx.powerup();
    } else if (a.kind === CAT_ID) {
      pts += 200;
      say('招財貓！', x, y + 26, '#ffd9f0', 23, 1.4);
      sfx.win();
    } else {
      const steps = [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397];
      const f = steps[Math.min(10, combo - 1)];
      sfx.note(f, 0.12, 0.1);
      sfx.note(f * 1.5, 0.2, 0.05);
    }
    score += pts;
    onScore(score);
    say(combo > 1 ? `${combo} 連擊 +${pts}` : `+${pts}`, x, y - 6, combo >= 5 ? '#ffe066' : '#ffffff', Math.min(30, 20 + combo));
    lines.push({ pts: path.map(([c, r]) => [cx(clamp(c, -0.72, COLS - 0.28)), cy(clamp(r, -0.76, ROWS - 0.24))]), t: 0 });
    for (const t of [a, b]) {
      grid[t.r * COLS + t.c] = null;
      gone.push({ kind: t.kind, x: cx(t.c), y: cy(t.r), t: 0 });
      burst(cx(t.c), cy(t.r), ['#ffe066', '#ffffff', '#ff9d5c'], combo >= 5 ? 12 : 8);
    }
    pick = null;
    hint = null;
    slide();
    const rest = grid.filter(Boolean).length;
    if (!rest) {
      const bonus = Math.round(left) * 5 + level * 100;
      score += bonus;
      onScore(score);
      hints++;
      if (level % 2 === 0) shuffles++;
      phase = 'clear';
      phaseT = 0;
      floats = [];
      lines[0].bonus = bonus;
      sfx.win();
      sfx.cheer?.();
      for (let i = 0; i < 6; i++) burst(rand(60, 300), rand(150, 420), ['#ff5d8f', '#ffe066', '#7be0ff', '#9ad86a'], 18);
    } else if (!matches(false).length) shuffle(true);
  }

  function tapTile(t) {
    if (!t) {
      pick = null;
      return;
    }
    if (t === pick) {
      pick = null;
      sfx.tick();
      return;
    }
    if (pick && pick.kind === t.kind) {
      const path = route(pick, t);
      if (path) {
        link(pick, t, path);
        return;
      }
      shake = 0.3;
      say('路被擋住了', cx(t.c), cy(t.r) - 26, '#ffb8ad', 19, 0.8);
      sfx.hit();
    } else sfx.blip();
    pick = t;
  }

  function useHint() {
    if (phase !== 'play') return;
    if (hints <= 0 || hint) {
      sfx.hit();
      return;
    }
    // 先提示鬧鐘和招財貓，再來是離得近的
    const far = ([a, b]) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r) - (a.kind >= CLOCK_ID ? 99 : 0);
    const list = matches().sort((p, q) => far(p) - far(q));
    if (!list.length) return;
    hints--;
    hint = list[0];
    hintT = 5;
    sfx.coin();
  }

  function useShuffle() {
    if (phase !== 'play') return;
    if (shuffles <= 0) {
      sfx.hit();
      return;
    }
    shuffles--;
    shuffle(false);
  }

  const BUTTONS = [
    { x: 16, y: 516, w: 158, h: 50, run: useHint },
    { x: 186, y: 516, w: 158, h: 50, run: useShuffle }
  ];

  function tap(x, y) {
    if (phase !== 'play') return;
    for (const b of BUTTONS) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y - 5 && y <= b.y + b.h + 8) {
        b.run();
        return;
      }
    }
    const c = Math.floor((x - BX) / TW);
    const r = Math.floor((y - BY) / TH);
    if (inside(c, r)) tapTile(at(c, r));
  }

  function resetGame() {
    score = 0;
    level = 1;
    left = FULL;
    hints = 3;
    shuffles = 2;
    combo = 0;
    comboT = 0;
    bestCombo = 0;
    pairs = 0;
    gone = [];
    lines = [];
    sparks = [];
    floats = [];
    shake = 0;
    beep = 99;
    cursor = null;
    veiled = false;
    onScore(0);
    deal();
  }

  function update(dt) {
    if (dt <= 0) return;
    time += dt;
    phaseT += dt;
    shake = Math.max(0, shake - dt);
    comboT = Math.max(0, comboT - dt);
    if (comboT <= 0) combo = 0;
    if (hint) {
      hintT -= dt;
      if (hintT <= 0) hint = null;
    }

    if (phase === 'deal' && phaseT > 1.25) phase = 'play';
    else if (phase === 'play') {
      left -= dt;
      const tick = Math.ceil(left);
      if (tick <= 10 && tick !== beep && tick > 0) sfx.countdown();
      beep = tick;
      if (left <= 0) {
        left = 0;
        phase = 'over';
        phaseT = 0;
        pick = null;
        hint = null;
        sfx.gong();
      }
    } else if (phase === 'clear' && phaseT > 2.1) {
      level++;
      left = Math.min(FULL, left + REFILL);
      deal();
    } else if (phase === 'over' && phaseT > 1.7) {
      loop.stop();
      render();
      onGameOver(score, `到第 ${level} 關 · 連了 ${pairs} 對 · 最高 ${bestCombo} 連擊`);
      return;
    }

    const k = 1 - Math.exp(-dt * 15);
    for (const t of grid) {
      if (!t) continue;
      t.x += (cx(t.c) - t.x) * k;
      t.y += (cy(t.r) - t.y) * k;
    }
    for (const g of gone) g.t += dt;
    gone = gone.filter((g) => g.t < 0.3);
    for (const l of lines) l.t += dt;
    if (phase !== 'clear') lines = lines.filter((l) => l.t < 0.42);
    for (const p of sparks) {
      p.life -= dt;
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    sparks = sparks.filter((p) => p.life > 0);
    for (const f of floats) {
      f.life -= dt;
      f.y -= 26 * dt;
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
  const label = createLabels(ctx, scale, '#1d1138');

  const layer = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * scale);
    c.height = Math.ceil(h * scale);
    const g = c.getContext('2d');
    g.setTransform(scale, 0, 0, scale, 0, 0);
    draw(g);
    return c;
  };
  // 背景和每一種小吃牌都只畫一次
  const market = layer(WIDTH, HEIGHT, (g) => {
    paintMarket(g, WIDTH, HEIGHT);
    g.fillStyle = 'rgba(14,8,36,0.42)';
    g.beginPath();
    g.roundRect(4, TOP + 28, WIDTH - 8, HEIGHT - TOP - 100, 14);
    g.fill();
  });
  const tint = ['#fff6dc', '#e6f6ff', '#ffeaf1', '#ecfade', '#f3ecff'];
  const faces = [...SNACKS, CLOCK, CAT].map((art, i) =>
    layer(TW + 4, TH + 4, (g) => {
      const x = 3;
      const w = TW - 2;
      const special = i >= CLOCK_ID;
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      g.roundRect(x + 0.5, 5, w, TH - 2, 8);
      g.fill();
      g.fillStyle = special ? '#e08a1c' : '#c98d4e';
      g.beginPath();
      g.roundRect(x, 3, w, TH - 2, 8);
      g.fill();
      g.fillStyle = special ? '#ffe27a' : tint[(i * 2) % 5];
      g.beginPath();
      g.roundRect(x, 2, w, TH - 5.5, 8);
      g.fill();
      g.strokeStyle = special ? '#b5650a' : '#9a6b3a';
      g.lineWidth = 1.2;
      g.stroke();
      g.save();
      g.translate(x + w / 2, 2 + (TH - 5.5) / 2);
      g.scale(0.81, 0.81);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      art.draw(g);
      g.restore();
    })
  );
  const back = layer(TW + 4, TH + 4, (g) => {
    g.fillStyle = '#8f1f2c';
    g.beginPath();
    g.roundRect(3, 3, TW - 2, TH - 2, 8);
    g.fill();
    g.fillStyle = '#d6404c';
    g.beginPath();
    g.roundRect(3, 2, TW - 2, TH - 5.5, 8);
    g.fill();
    g.fillStyle = '#ffd98a';
    g.font = '900 20px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('夜', 3 + (TW - 2) / 2, 23);
  });

  function drawTile(img, x, y, k = 1, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, x - (TW / 2 + 2) * k, y - (TH / 2 + 1) * k, (TW + 4) * k, (TH + 4) * k);
    ctx.globalAlpha = 1;
  }

  function ring(x, y, color, k = 1, w = 3.4) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.roundRect(x - 20 * k, y - 22 * k, 40 * k, 42 * k, 9);
    ctx.stroke();
  }

  function drawButton(b, label, count, icon) {
    const on = count > 0 && phase === 'play';
    ctx.fillStyle = '#1b0f33';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y + 4, b.w, b.h, 14);
    ctx.fill();
    ctx.fillStyle = on ? (icon === 'bulb' ? '#f5a524' : '#2f9fd8') : '#5b5278';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.roundRect(b.x + 5, b.y + 4, b.w - 10, 14, 8);
    ctx.fill();
    const x = b.x + 32;
    const y = b.y + 25;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (icon === 'bulb') {
      ctx.fillStyle = '#fff8d0';
      ctx.beginPath();
      ctx.arc(x, y - 4, 10, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(x - 5, y + 6, 10, 7, 2.5);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      for (const s of [1, -1]) {
        ctx.moveTo(x - 12, y - 7 * s);
        ctx.bezierCurveTo(x, y - 7 * s, x, y + 7 * s, x + 10, y + 7 * s);
        ctx.moveTo(x + 5, y + 7 * s - 5);
        ctx.lineTo(x + 11, y + 7 * s);
        ctx.lineTo(x + 5, y + 7 * s + 5);
      }
      ctx.stroke();
    }
    text(label, b.x + 52, b.y + 33, 22, '#ffffff', 'left', '900');
    ctx.fillStyle = on ? '#ffffff' : '#8d84a8';
    ctx.beginPath();
    ctx.arc(b.x + b.w - 28, b.y + 25, 14.5, 0, 7);
    ctx.fill();
    text(String(count), b.x + b.w - 28, b.y + 32, 20, '#33204f', 'center', '900');
  }

  function render() {
    ctx.textBaseline = 'alphabetic';
    ctx.drawImage(market, 0, 0, WIDTH, HEIGHT);

    // 時間條
    const near = left <= 10 && phase === 'play';
    ctx.fillStyle = '#1b0f33';
    ctx.beginPath();
    ctx.roundRect(14, 49, 332, 15, 7.5);
    ctx.fill();
    ctx.fillStyle = near ? (Math.sin(time * 14) > 0 ? '#ff5a4a' : '#ff9a7a') : left < 25 ? '#ffb02e' : '#5fd068';
    ctx.beginPath();
    ctx.roundRect(16, 51, Math.max(8, 328 * (left / FULL)), 11, 5.5);
    ctx.fill();

    // 小吃
    const sway = shake > 0 ? Math.sin(shake * 60) * 3 : 0;
    for (const t of grid) {
      if (!t || t === pick) continue;
      let { x, y } = t;
      if (phase === 'deal') {
        const k = clamp((phaseT - (t.c + t.r) * 0.035) / 0.3, 0, 1);
        if (k <= 0) continue;
        y -= (1 - k) * (1 - k) * 120;
        drawTile(faces[t.kind], x, y, 0.7 + 0.3 * k, k);
      } else drawTile(veiled ? back : faces[t.kind], x, y, 1, phase === 'over' ? 0.55 : 1);
    }
    if (hint && !veiled) {
      const k = 1.02 + Math.sin(time * 9) * 0.05;
      for (const t of hint) if (t !== pick) ring(t.x, t.y, '#37e06d', k, 4);
    }
    if (pick) {
      drawTile(veiled ? back : faces[pick.kind], pick.x + sway, pick.y - 3, 1.12);
      ring(pick.x + sway, pick.y - 3, '#ffcf1f', 1.12, 4);
    }
    if (cursor && cursor.r < ROWS) ring(cx(cursor.c), cy(cursor.r), '#ffffff', 1.08, 3);

    for (const g of gone) {
      const k = g.t / 0.3;
      drawTile(faces[g.kind], g.x, g.y, 1 + k * 0.45, 1 - k);
    }
    // 連線
    for (const l of lines) {
      if (l.t > 0.42) continue;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 1 - Math.max(0, l.t - 0.18) / 0.24;
      for (const [w, c] of [[11, '#ff8a1f'], [6, '#ffe066'], [2.4, '#ffffff']]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        l.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const p of sparks) {
      ctx.globalAlpha = Math.min(1, p.life * 3);
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    ctx.globalAlpha = 1;

    drawButton(BUTTONS[0], '提示', hints, 'bulb');
    drawButton(BUTTONS[1], '洗牌', shuffles, 'mix');
    if (cursor && cursor.r >= ROWS) {
      const b = BUTTONS[cursor.c < COLS / 2 ? 0 : 1];
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.roundRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6, 16);
      ctx.stroke();
    }

    // 上方資訊
    ctx.fillStyle = '#150b2c';
    ctx.fillRect(0, 0, WIDTH, TOP);
    text(`第 ${level} 關`, 12, 28, 17, '#ffe066', 'left', '900');
    const count = grid.filter(Boolean).length / 2;
    text(`剩 ${count} 對`, 348, 28, 16, '#ffffff', 'right');
    if (combo > 1) {
      text(`${combo} 連擊`, 180, 27, 19, '#ff9d5c', 'center', '900');
      ctx.fillStyle = '#ff9d5c';
      ctx.fillRect(180 - 34 * (comboT / COMBO), 34, 68 * (comboT / COMBO), 3.4);
    } else text(level === 1 && pairs < 2 ? '點兩個一樣的小吃連起來' : mode()[1], 180, 28, 15, '#d9ccff', 'center');

    if (phase === 'deal') {
      const k = Math.min(1, phaseT / 0.25);
      label(`第 ${level} 關`, 180, 262, 44, '#ffe066', 0.6 + 0.4 * k);
      label(level === 1 ? '中間的路最多轉兩個彎' : mode()[1], 180, 304, 24, '#ffffff');
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life * 3);
      label(f.str, f.x, f.y, f.size, f.color);
    }
    ctx.globalAlpha = 1;
    if (phase === 'clear') {
      const k = Math.min(1, phaseT / 0.3);
      label('全部連完！', 180, 246, 50, '#ffe066', 0.6 + 0.4 * k);
      const bonus = lines.find((l) => l.bonus)?.bonus || 0;
      label(`過關加分 +${bonus}`, 180, 294, 27, '#ffffff');
      label(`提示 +1　${level % 2 ? '' : '洗牌 +1　'}時間 +${REFILL} 秒`, 180, 330, 20, '#8ff0ff');
    }
    if (phase === 'over') {
      label('時間到！', 180, 262, 52, '#ff9d8a');
      label(`${score} 分`, 180, 312, 32, '#ffffff');
    }
    if (near && left > 0) label(String(Math.ceil(left)), 180, 72, 28, '#ff8a7a');
  }

  // ==================== 操作 ====================
  const loop = createGameLoop({ update, render });
  const active = () => loop.isRunning() && !loop.isPaused();
  const onPointerDown = (e) => {
    if (!active() || e.button > 0) return;
    e.preventDefault();
    cursor = null;
    const p = toLocalCoords(e.clientX, e.clientY);
    tap(p.x, p.y);
  };
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    start() {
      resetGame();
      loop.start();
    },
    pause() {
      loop.pause();
      if (!loop.isRunning()) return;
      veiled = true; // 暫停時把牌蓋起來，不能偷看
      render();
    },
    resume() {
      veiled = false;
      loop.resume();
    },
    destroy() {
      loop.stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.remove();
    },
    handleInput(action, isDown) {
      if (!isDown || !active()) return;
      const step = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[action];
      if (!cursor && (step || action === 'action')) {
        cursor = { c: 3, r: 4 };
        return;
      }
      if (step) {
        // 最下面再往下一格是提示和洗牌按鈕
        if (cursor.r >= ROWS && step[0]) cursor.c = step[0] < 0 ? 1 : 6;
        else cursor.c = (cursor.c + step[0] + COLS) % COLS;
        cursor.r = clamp(cursor.r + step[1], 0, ROWS);
        sfx.tick();
      } else if (action === 'action' && phase === 'play') {
        if (cursor.r >= ROWS) BUTTONS[cursor.c < COLS / 2 ? 0 : 1].run();
        else tapTile(at(cursor.c, cursor.r));
      }
    }
  };
}
