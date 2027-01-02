import { createRetroCanvas, fitCanvasToContainer } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { CH, CW, drawBack, drawCard, drawKin, drawRoom, write } from './art.js';
import { choose } from './brain.js';
import { beats, classify, deal, legal, power, TYPES } from './rules.js';

/**
 * 過年大老二 (Big Two)
 * - 跟表哥、阿嬤、小表妹打五局，梅花 3 先出，最先出完的人贏
 * - 輸的人每剩一張賠 10 元，剩 8 張以上兩倍、一張都沒出三倍；最後一局全部兩倍
 * - 一開始 1000 元，打完五局剩多少錢就是分數，輸光提早結束
 * - 規則在 rules.js、電腦怎麼想在 brain.js、圖案在 art.js
 */
export function createBigTwoGame(context) {
  const { container, onScore, onGameOver } = context;

  /**
   * 版面：手機是直的（手牌排兩排，螢幕長就拉開一點），電腦是橫的（手牌排一排、牌比較大）
   */
  function measure() {
    const cw = container.clientWidth || 360;
    const ch = container.clientHeight || 640;
    if (cw > ch * 1.05) {
      return {
        wide: true, W: 960, H: 600, mid: 480, zoom: 1.34, gap: 69, lift: 18, hand: 479, rail: 462,
        table: { x: 480, y: 252, rx: 400, ry: 186 }, lanterns: [250, 710], lanternY: 76, seeds: [232, 318], oranges: [716, 330],
        seats: [{ x: 480, y: 520 }, { x: 868, y: 232, k: 1.35 }, { x: 403, y: 88, k: 1.35 }, { x: 92, y: 232, k: 1.35 }],
        pile: 244, pz: 1.25, pill: 318, chips: 358, chipH: 28, by: 398, bh: 46, msg: 460,
        buttons: [[182, 120], [314, 120], [446, 120], [578, 200]], keys: true
      };
    }
    const H = Math.round(Math.min(760, Math.max(640, (360 * ch) / cw)) / 10) * 10;
    const e = H - 640;
    return {
      wide: false, W: 360, H, mid: 180, zoom: 1.07, gap: 49, lift: 13, hand: 431 + e * 0.7, rail: 424 + e * 0.7,
      table: { x: 180, y: 278 + e * 0.3, rx: 196, ry: 176 + e * 0.25 }, lanterns: [44, 316], lanternY: 76, seeds: [24, 284 + e * 0.4], oranges: [306, 292 + e * 0.4],
      seats: [{ x: 180, y: 520 + e }, { x: 322, y: 172 + e * 0.15, k: 1 }, { x: 123, y: 74, k: 1 }, { x: 38, y: 172 + e * 0.15, k: 1 }],
      pile: 232 + e * 0.28, pz: 0.86, pill: 276 + e * 0.42, chips: 310 + e * 0.5, chipH: 26, by: 345 + e * 0.57, bh: 42 + e * 0.04, msg: 412 + e * 0.66,
      buttons: [[7, 74], [87, 74], [167, 74], [247, 106]], keys: false
    };
  }
  let L = measure();
  const ROUNDS = 5;
  const MONEY = 1000;
  const PRIZE = 100; // 贏一局，阿公另外包紅包
  const NAMES = ['你', '表哥', '阿嬤', '小表妹'];
  const NOISE = [0, 0.7, 0.35, 1.3]; // 阿嬤最厲害、小表妹最常出錯
  const TALK = {
    play: [null, ['看我的！', '這個怎麼樣？', '接招！'], ['來，換你', '阿嬤出這個', '呵呵呵'], ['我出這個！', '嘿嘿～', '可以出嗎？']],
    big: [null, ['嚇到了吧！', '炸下去！'], ['薑是老的辣！', '免驚，來！'], ['哇！我有這個！', '超大的！']],
    pass: ['不出', 'Pass', '讓你', '沒有…'],
    last: [null, '剩一張囉！', '賰一張矣！', '我剩一張！']
  };

  const { canvas, ctx } = createRetroCanvas(container, L.W, L.H);
  const scale = canvas.width / L.W;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#4a0a10');
  const paintRoom = (v) => createSheet(v.W, v.H, scale, (g) => drawRoom(g, v));
  let room = paintRoom(L);
  const back = createSheet(26, 38, scale * 1.35, (g, w, h) => drawBack(g, w, h));
  // 牌面第一次用到才畫，開遊戲比較快
  let faces = [];
  const face = (c) => (faces[c] ||= createSheet(CW, CH, scale * L.zoom, (g, w, h) => drawCard(g, w, h, c)));

  /** 視窗大小變了（電腦拉視窗、手機網址列收起來）：換成適合的版面，牌局不會中斷 */
  function relayout() {
    const v = measure();
    if (v.W === L.W && v.H === L.H) return;
    const zoom = L.zoom;
    L = v;
    canvas.width = Math.round(L.W * scale);
    canvas.height = Math.round(L.H * scale);
    fitCanvasToContainer(canvas, container);
    room = paintRoom(L);
    if (zoom !== L.zoom) faces = [];
    hover = null;
    slide = null;
    notes = [];
    canvas.refreshSoon?.(); // 暫停中也要補畫
  }
  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * L.W, y: ((e.clientY - r.top) / r.height) * L.H };
  };

  let running = false;
  let hover = null; // 滑鼠指著的牌或按鈕
  let phase = 'deal'; // deal 發牌 → play → result 一局結算 → over 總結 → end
  let clock = 0;
  let phaseT = 0;
  let round = 1;
  let chips = [MONEY, MONEY, MONEY, MONEY];
  let hands = [[], [], [], []];
  let turn = 0;
  let turnT = 0;
  let plan = null; // 電腦已經想好的牌
  let table = null;
  let last = -1; // 桌上的牌是誰出的
  let first = true;
  let seen = [];
  let pile = []; // 桌上看得到的牌組
  let said = []; // 每個人頭上的話
  let sel = new Set();
  let options = null; // 我現在可以出的牌
  let hintAt = -1;
  let cursor = 0;
  let usingKeys = false;
  let wins = 0;
  let result = null;
  let notes = [];
  let mood = [];
  let bits = [];
  let slide = null;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  /** 跳出來的字：low 在手牌上面，不然在桌子中間 */
  const note = (str, low, color, size = 22, life = 1.3) => {
    notes = notes.filter((n) => n.low !== low);
    notes.push({ str, low, color, size, life, t: 0 });
  };
  const say = (who, str) => {
    said[who] = { str, t: 0 };
  };
  const others = (who) => [1, 2, 3].map((d) => hands[(who + d) % 4].length);

  function newRound() {
    hands = deal();
    table = null;
    last = -1;
    first = true;
    seen = [];
    pile = [];
    said = [];
    mood = ['', 'calm', 'calm', 'calm'];
    sel = new Set();
    options = null;
    hintAt = -1;
    cursor = 0;
    result = null;
    plan = null;
    phase = 'deal';
    phaseT = 0;
    turn = hands.findIndex((h) => h[0] === 0);
  }

  function resetGame() {
    clock = 0;
    round = 1;
    chips = [MONEY, MONEY, MONEY, MONEY];
    wins = 0;
    notes = [];
    bits = [];
    usingKeys = false;
    slide = null;
    newRound();
    onScore(MONEY);
  }

  // ==================== 出牌 ====================
  function begin(who) {
    turn = who;
    turnT = 0;
    plan = null;
    if (last === who) {
      // 大家都不出，換他重新開始
      table = null;
      pile = [];
      said = [];
    }
    if (who === 0) {
      options = legal(hands[0], table, first);
      hintAt = -1;
      if (options.length) sfx.note(784, 0.09, 0.05);
    }
  }

  function play(who, p) {
    const seat = L.seats[who];
    notes = notes.filter((n) => n.low); // 桌子中間要放牌，字先收掉
    hands[who] = hands[who].filter((c) => !p.cards.includes(c));
    seen.push(...p.cards);
    table = p;
    last = who;
    first = false;
    pile = pile.slice(-1);
    pile.push({ cards: p.cards, who, t: 0, x: seat.x, y: seat.y + 20, turn: (Math.random() - 0.5) * 0.16, dx: (Math.random() - 0.5) * 10 });
    sfx.knock(p.cards.length > 1 ? 0.8 : 0.5, 1.5);
    const big = power(p);
    if (big) {
      note(p.type === 'flush' ? '同花順！' : '鐵支！', false, '#ffe066', 38, 1.5);
      sfx.gong();
      sfx.explode();
      for (let i = 0; i < 26; i++) bits.push({ x: L.mid, y: L.pile, vx: (Math.random() - 0.5) * 360, vy: -Math.random() * 260, t: 0, life: 0.7 + Math.random() * 0.4, c: pick(['#ffd763', '#ff5a4a', '#fff3c4']) });
    }
    said[who] = null;
    if (who) say(who, hands[who].length === 1 ? TALK.last[who] : pick((big ? TALK.big : TALK.play)[who]));
    if (hands[who].length === 1) sfx.tick();
    if (!hands[who].length) endRound(who);
    else begin((who + 1) % 4);
  }

  function pass(who) {
    say(who, TALK.pass[who]);
    if (who) sfx.tick();
    else {
      sel.clear();
      sfx.blip();
    }
    begin((who + 1) % 4);
  }

  /** 每張 10 元，8 張以上兩倍、完全沒出三倍；最後一局再兩倍 */
  function penalty(n) {
    return n * 10 * (n === 13 ? 3 : n >= 8 ? 2 : 1) * (round === ROUNDS ? 2 : 1);
  }

  function endRound(who) {
    const pay = hands.map((h, i) => (h.length ? -Math.min(chips[i], penalty(h.length)) : 0));
    pay[who] = -pay.reduce((a, b) => a + b, 0);
    const gift = who ? 0 : PRIZE;
    if (!who) wins++;
    result = { who, pay, gift, lost: hands.map((h) => h.length) };
    chips = chips.map((c, i) => c + pay[i] + (i ? 0 : gift));
    for (let i = 1; i < 4; i++) mood[i] = i === who ? 'happy' : 'sad';
    options = null;
    sel.clear();
    phase = 'result';
    phaseT = -1.3; // 先看清楚最後一手，再出現結算
    onScore(chips[0]);
    if (who) sfx.hurt();
    else {
      sfx.win();
      sfx.cheer();
      for (let i = 0; i < 40; i++) bits.push({ x: Math.random() * L.W, y: 120 + Math.random() * 60, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 160, t: 0, life: 1 + Math.random() * 0.9, c: pick(['#ffd763', '#ff5a4a', '#ff9ec0', '#fff3c4']) });
    }
  }

  function next() {
    if (round >= ROUNDS || chips[0] <= 0 || chips.slice(1).every((c) => c <= 0)) {
      phase = 'over';
      phaseT = 0;
      sfx.gong();
      return;
    }
    round++;
    newRound();
  }

  function finish() {
    if (phase === 'end') return;
    phase = 'end';
    running = false;
    loop.stop();
    onGameOver(chips[0], `${chips[0] > MONEY ? `贏了 ${chips[0] - MONEY} 元` : chips[0] < MONEY ? `輸了 ${MONEY - chips[0]} 元` : '沒輸沒贏'} · 贏 ${wins} 局`);
  }

  // ==================== 我的操作 ====================
  const chosen = () => [...sel].sort((a, b) => a - b);
  const mine = () => phase === 'play' && turn === 0;

  function playMine() {
    if (!mine()) return;
    const cards = chosen();
    if (!cards.length) {
      note('先點要出的牌', true, '#ffffff', 18);
      sfx.blip();
      return;
    }
    const p = classify(cards);
    if (!p || !beats(p, table) || (first && !cards.includes(0))) {
      note(!p ? '這樣不是一組牌' : first && !cards.includes(0) ? '第一手要有梅花 3' : p.type !== table.type && !power(p) ? `要出${TYPES[table.type]}` : '要比桌上的大', true, '#ffc9bd', 19);
      sfx.hit();
      return;
    }
    sel.clear();
    play(0, p);
    cursor = clamp(cursor, 0, Math.max(0, hands[0].length - 1));
  }

  function passMine() {
    if (!mine()) return;
    if (!table) {
      note(first ? '你有梅花 3，要先出' : '輪到你先出，隨便出一組', true, '#ffffff', 18);
      sfx.blip();
      return;
    }
    pass(0);
  }

  const bySize = (a, b) => power(a) - power(b) || a.cards.length - b.cards.length || a.key - b.key;

  /** 提示：把能出的牌一組一組選給你看，最小的先；聰明的出法要自己想 */
  function hint() {
    if (!mine() || !options?.length) return;
    const list = [...options].sort(bySize);
    hintAt = (hintAt + 1) % list.length;
    sel = new Set(list[hintAt].cards);
    sfx.blip();
  }

  /** 快選：點牌型就把那種牌選起來，再點換下一組 */
  function quick(type) {
    if (!mine() || !options?.length) return;
    const list = options.filter((p) => p.type === type).sort(bySize);
    if (!list.length) return;
    const now = chosen().join();
    sel = new Set(list[(list.findIndex((p) => p.cards.join() === now) + 1) % list.length].cards);
    sfx.blip();
  }
  function quickPicks() {
    if (!mine() || !options?.length) return [];
    const have = Object.keys(TYPES).filter((t) => options.some((p) => p.type === t));
    if (have.length < 2) return [];
    const w = L.wide ? 74 : 54;
    const left = L.mid - (have.length * (w + 4) - 4) / 2;
    return have.map((type, i) => ({ type, x: left + i * (w + 4), y: L.chips, w, h: L.chipH }));
  }

  function clearPick() {
    if (!sel.size) return;
    sel.clear();
    hintAt = -1;
    sfx.blip();
  }

  /** 手牌的位置：手機多的時候排兩排，電腦一排 */
  function spots() {
    const h = hands[0];
    const n = h.length;
    const two = !L.wide && n > 7;
    const top = two ? Math.ceil(n / 2) : n;
    const cw = CW * L.zoom;
    const ch = CH * L.zoom;
    return h.map((c, i) => {
      const low = i >= top;
      const m = low ? n - top : top;
      const k = low ? i - top : i;
      const left = (L.W - (m - 1) * L.gap - cw) / 2;
      return { c, x: left + k * L.gap, y: L.hand + (two || L.wide ? 0 : 42) + (low ? ch + 4 : 0), w: k === m - 1 ? cw : L.gap, h: ch };
    });
  }
  function cardAt(x, y) {
    // 挑起來的牌往上凸，凸出來的地方也點得到
    return spots().find((s) => x >= s.x && x < s.x + s.w && y >= s.y - (sel.has(s.c) ? L.lift : 2) && y < s.y + s.h);
  }
  function toggle(c, on = !sel.has(c)) {
    if (on) sel.add(c);
    else sel.delete(c);
    sfx.tick();
  }

  const BUTTONS = [
    { id: 'pass', str: '不出', key: 'X', go: passMine },
    { id: 'clear', str: '重選', key: 'C', go: clearPick },
    { id: 'hint', str: '提示', key: 'H', go: hint },
    { id: 'play', str: '出牌', key: '空白鍵', go: playMine }
  ];
  const buttonAt = (x, y) => BUTTONS.find((b, i) => x >= L.buttons[i][0] - 3 && x <= L.buttons[i][0] + L.buttons[i][1] + 3 && y >= L.by - 4 && y <= L.by + L.bh + 7);
  const chipAt = (x, y) => quickPicks().find((b) => x >= b.x - 2 && x <= b.x + b.w + 2 && y >= b.y - 4 && y <= b.y + b.h + 4);

  function tapAt(x, y) {
    if (phase === 'deal') {
      phaseT = Math.max(phaseT, 0.9);
      return;
    }
    if (phase === 'result') {
      if (phaseT < 0) phaseT = 0;
      else if (phaseT > 0.5) next();
      return;
    }
    if (phase === 'over') {
      if (phaseT > 0.9) finish();
      return;
    }
    if (phase !== 'play') return;
    const s = cardAt(x, y);
    if (s) {
      toggle(s.c);
      slide = { on: sel.has(s.c), last: s.c };
      return;
    }
    const q = chipAt(x, y);
    const b = q ? null : buttonAt(x, y);
    if (q) quick(q.type);
    else if (b) b.go();
    else if (y < L.by - 10 && turn) turnT += 0.6; // 點牌桌可以催快一點
  }

  function onDown(e) {
    e.preventDefault?.();
    if (!running) return;
    if (e.button === 2) clearPick(); // 右鍵：全部放下
    if ((e.button ?? 0) > 0) return;
    usingKeys = false;
    const { x, y } = toLocal(e);
    tapAt(x, y);
  }
  function onMove(e) {
    if (!running) return;
    const { x, y } = toLocal(e);
    const s = phase === 'play' ? cardAt(x, y) : null;
    if (e.pointerType === 'mouse') {
      hover = phase === 'play' ? (s ? s.c : chipAt(x, y)?.type || buttonAt(x, y)?.id || null) : null;
      canvas.style.cursor = hover !== null || phase !== 'play' ? 'pointer' : 'default';
    }
    // 按著滑過去可以一次選好幾張
    if (!slide || phase !== 'play') return;
    if (!s || s.c === slide.last) return;
    slide.last = s.c;
    if (sel.has(s.c) !== slide.on) toggle(s.c, slide.on);
  }
  const onUp = () => {
    slide = null;
  };
  const onLeave = () => {
    hover = null;
  };
  const onMenu = (e) => e.preventDefault();
  const onKey = (e) => {
    if (e.repeat || !running || phase !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyH') hint();
    else if (e.code === 'KeyX') passMine();
    else if (e.code === 'KeyC') clearPick();
  };
  const watcher = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(relayout) : null;
  watcher?.observe(container);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('contextmenu', onMenu);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);

  /** 鍵盤：左右選牌、上鍵挑起、下鍵放下、空白鍵出牌（X 不出、C 重選、H 提示在 onKey） */
  function handleInput(action, pressed) {
    if (!pressed) return;
    if (phase !== 'play') {
      if (action === 'action') tapAt(-99, -99);
      return;
    }
    usingKeys = true;
    const n = hands[0].length;
    if (action === 'left') cursor = (cursor + n - 1) % n;
    else if (action === 'right') cursor = (cursor + 1) % n;
    else if (action === 'up') toggle(hands[0][cursor]);
    else if (action === 'down') {
      if (sel.has(hands[0][cursor])) toggle(hands[0][cursor], false);
    }
    else if (action === 'action') playMine();
  }

  // ==================== 每一格 ====================
  function update(dt) {
    clock += dt;
    phaseT += dt;
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    for (const p of pile) p.t += dt;
    for (const s of said) if (s) s.t += dt;
    for (const b of bits) {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 300 * dt;
    }
    bits = bits.filter((b) => b.t < b.life);
    if (phase === 'deal') {
      const k = Math.floor(phaseT / 0.07);
      if (k < 13 && k !== Math.floor((phaseT - dt) / 0.07)) sfx.tick();
      if (phaseT > 1.25) {
        phase = 'play';
        begin(turn);
        note(turn ? `${NAMES[turn]}有梅花 3，先出` : '你有梅花 3，你先出！', false, '#ffffff', 21, 1.5);
      }
      return;
    }
    if (phase !== 'play') return;
    turnT += dt;
    if (turn) {
      mood[turn] = 'think';
      const wait = table ? 0.62 : 0.9;
      if (!plan && turnT > 0.1) plan = { p: choose(hands[turn], { table, first, seen, others: others(turn), rival: last < 0 ? 13 : hands[last].length, noise: NOISE[turn] }) };
      if (plan && turnT > (plan.p ? wait : wait * 0.7)) {
        const who = turn;
        mood[who] = 'calm';
        const p = plan.p;
        if (p) play(who, p);
        else pass(who);
      }
    } else if (!options.length && turnT > 1.1) {
      note('沒有牌可以出', true, '#ffffff', 18);
      pass(0);
    }
  }

  // ==================== 畫面 ====================
  function box(x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function drawRivals() {
    for (let i = 1; i < 4; i++) {
      const s = L.seats[i];
      const on = phase === 'play' && turn === i;
      const n = phase === 'deal' ? Math.min(13, Math.floor(phaseT / 0.07)) : hands[i].length;
      const few = n <= 3 && phase === 'play';
      const top = i === 2;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.k, s.k);
      // 名牌：名字和錢
      if (top) box(0, -21, 114, 42, 14, 'rgba(50,6,10,.86)');
      else box(-35, 20, 70, 42, 12, 'rgba(50,6,10,.86)');
      // 剩幾張牌
      const bx = top ? 131 : i === 1 ? -47 : 47;
      for (let k = Math.min(n, 3) - 1; k >= 0; k--) ctx.drawImage(back, bx - 13 + (k - 1) * 3, -19 - k * 1.5, 26, 38);
      if (n) {
        ctx.fillStyle = few ? '#ff3b30' : '#2b0a0d';
        ctx.beginPath();
        ctx.arc(bx, 0, few ? 12.5 + Math.sin(clock * 8) : 11.5, 0, 7);
        ctx.fill();
        write(ctx, String(n), bx, 5.2, 15, '#ffffff');
      }
      if (on) {
        ctx.strokeStyle = `rgba(255,240,150,${0.65 + 0.35 * Math.sin(clock * 7)})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, 7);
        ctx.stroke();
      }
      drawKin(ctx, i - 1, 0, 0, 54, mood[i] || 'calm', clock);
      write(ctx, NAMES[i], top ? 36 : 0, top ? -3 : 41, 13.5, '#fff2cf', top ? 'left' : 'center');
      write(ctx, `${chips[i]} 元`, top ? 36 : 0, top ? 14 : 56, 12, '#ffd763', top ? 'left' : 'center', 700);
      ctx.restore();
    }
    // 對話泡泡
    for (let i = 0; i < 4; i++) {
      const b = said[i];
      if (!b || phase !== 'play') continue;
      const s = L.seats[i];
      const z = L.wide ? 17 : 14;
      ctx.font = `900 ${z}px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif`;
      const w = (ctx.measureText(b.str)?.width || 60) + 18;
      if (i === 0) continue; // 自己按的不用再說一次
      const x = i === 2 ? L.mid : i === 1 ? Math.min(L.W - 8 - w / 2, s.x) : Math.max(8 + w / 2, s.x);
      const y = i === 2 ? s.y + 41 * s.k : s.y - 44 * s.k;
      const no = b.str === TALK.pass[i];
      ctx.globalAlpha = clamp(b.t / 0.12, 0, 1) * (b.t > 2.4 && !no ? 0.55 : 1);
      box(x - w / 2, y - z, w, z * 1.75, 10, no ? '#cfc8bb' : '#fffdf5');
      write(ctx, b.str, x, y + z * 0.25, z, '#4a1a16');
      ctx.globalAlpha = 1;
    }
  }

  function drawPile() {
    pile.forEach((p, i) => {
      const top = i === pile.length - 1;
      const k = 1 - (1 - Math.min(1, p.t / 0.2)) ** 3;
      const n = p.cards.length;
      const z = L.pz;
      const cx = L.mid + (top ? 0 : p.dx * 2);
      const cy = L.pile + (top ? 0 : -18 * z);
      ctx.save();
      ctx.translate(p.x + (cx - p.x) * k, p.y + (cy - p.y) * k);
      ctx.rotate(p.turn * (top ? 0.25 : 1.2));
      ctx.globalAlpha = top ? 1 : 0.4;
      p.cards.forEach((c, j) => {
        const g = (n === 5 ? (L.wide ? 48 : 30) : 41) * z;
        ctx.drawImage(face(c), (j - (n - 1) / 2) * g - (CW * z) / 2, (-CH * z) / 2, CW * z, CH * z);
      });
      ctx.restore();
      ctx.globalAlpha = 1;
    });
  }

  /** 桌子下面的一行字：現在輪到誰、要壓過什麼 */
  function drawStatus() {
    if (phase !== 'play') return;
    const me = turn === 0;
    const whose = last ? NAMES[last] : '你';
    let str;
    if (!me) str = table ? `${whose}出 ${TYPES[table.type]}，${NAMES[turn]}想一下` : `輪到${NAMES[turn]}先出`;
    else if (!options?.length) str = `${whose}的${TYPES[table.type]}太大，壓不過`;
    else if (table) str = `換你了！壓過${whose}的${TYPES[table.type]}`;
    else str = first ? '換你了！第一手要有梅花 3' : '換你先出，什麼牌型都可以';
    const z = L.wide ? 18 : 14.5;
    const h = z * 1.75;
    ctx.font = `900 ${z}px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif`;
    const w = (ctx.measureText(str)?.width || 160) + 28;
    const go = me && options?.length;
    box(L.mid - w / 2, L.pill, w, h, h / 2, go ? '#ffe066' : 'rgba(4,40,28,.8)');
    write(ctx, str, L.mid, L.pill + h * 0.68, z, go ? '#5b1a00' : '#ffe9b0');
  }

  function drawHand() {
    const list = spots();
    const show = phase === 'deal' ? Math.floor(phaseT / 0.07) : 99;
    const can = mine() && table && !first ? new Set((options || []).flatMap((p) => p.cards)) : null;
    const cw = CW * L.zoom;
    const ch = CH * L.zoom;
    const r = 6.5 * L.zoom;
    list.forEach((s, i) => {
      if (i >= show) return;
      const on = sel.has(s.c);
      const y = s.y - (on ? L.lift : hover === s.c ? 5 : 0);
      ctx.drawImage(face(s.c), s.x, y, cw, ch);
      if (on) {
        ctx.strokeStyle = '#ffb700';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.roundRect(s.x + 1.4, y + 1.4, cw - 2.8, ch - 2.8, r - 1);
        ctx.stroke();
      } else if (can && !can.has(s.c)) {
        // 這一手用不到的牌變暗，但還是看得清楚
        ctx.fillStyle = 'rgba(38,26,40,.34)';
        ctx.beginPath();
        ctx.roundRect(s.x, y, cw, ch, r);
        ctx.fill();
      }
      if (usingKeys && i === cursor && phase === 'play') {
        const x = s.x + s.w / 2;
        ctx.fillStyle = '#35a0ff';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y - 1);
        ctx.lineTo(x - 10, y - 15);
        ctx.lineTo(x + 10, y - 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    });
  }

  function drawButtons() {
    const me = mine();
    const p = sel.size ? classify(chosen()) : null;
    const good = me && p && beats(p, table) && (!first || sel.has(0));
    for (const q of quickPicks()) {
      const on = p?.type === q.type;
      box(q.x, q.y, q.w, q.h, q.h / 2, on ? '#ffe066' : hover === q.type ? 'rgba(20,90,64,.95)' : 'rgba(4,40,28,.82)');
      write(ctx, TYPES[q.type], q.x + q.w / 2, q.y + q.h * 0.68, L.wide ? 16 : 14, on ? '#5b1a00' : '#ffe9b0');
    }
    BUTTONS.forEach((b, i) => {
      const [x, w] = L.buttons[i];
      const on = b.id === 'play' ? good : b.id === 'clear' ? sel.size > 0 : me && (b.id === 'pass' ? Boolean(table) : options?.length);
      const y = L.by;
      box(x, y + 3, w, L.bh, 13, 'rgba(30,2,4,.5)');
      box(x, y, w, L.bh, 13, !on ? '#75484a' : { play: '#ffc52e', hint: '#2f8cf0', clear: '#7a5bd0', pass: '#e8574a' }[b.id]);
      if (on) box(x + 5, y + 3, w - 10, 9, 5, 'rgba(255,255,255,.28)');
      if (on && hover === b.id) box(x, y, w, L.bh, 13, 'rgba(255,255,255,.18)');
      const ink = on ? (b.id === 'play' ? '#5b2600' : '#ffffff') : 'rgba(255,255,255,.55)';
      const str = b.id === 'play' && good ? `出 ${TYPES[p.type]}` : b.str;
      const ty = y + L.bh / 2 + 7;
      if (L.keys) {
        write(ctx, str, x + w / 2 - (b.id === 'play' ? 30 : 14), ty, 20, ink);
        write(ctx, b.key, x + w - (b.id === 'play' ? 36 : 24), ty - 1, 14, ink, 'center', 700);
      } else write(ctx, str, x + w / 2, ty, 18, ink);
    });
  }

  function drawHud() {
    const z = L.wide ? 19 : 16;
    box(6, 6, L.W - 12, 32, 11, 'rgba(50,6,10,.86)');
    write(ctx, `第 ${round} / ${ROUNDS} 局`, 20, 28, z, '#ffffff', 'left');
    if (round === ROUNDS) write(ctx, '最後一局 兩倍！', L.mid, 27.5, z - 2.5, '#ffb3a4');
    write(ctx, L.wide || round < ROUNDS ? `我的錢 ${chips[0]} 元` : `${chips[0]} 元`, L.W - 20, 28, z, '#ffd763', 'right');
  }

  /** 結算的板子：不管直的橫的都放在正中間 */
  function panel(draw) {
    ctx.fillStyle = `rgba(30,2,6,${0.68 * clamp(phaseT / 0.25, 0, 1)})`;
    ctx.fillRect(0, 0, L.W, L.H);
    const z = L.wide ? 1.3 : 1;
    ctx.save();
    ctx.translate(L.mid, L.H / 2);
    ctx.scale(z, z);
    ctx.translate(-180, -210);
    if (phaseT > 0.1) draw();
    ctx.restore();
  }
  function bigButton(str, y) {
    box(90, y + 3, 180, 44, 15, 'rgba(0,0,0,.35)');
    box(90, y, 180, 44, 15, '#ffc52e');
    box(96, y + 3, 168, 9, 5, 'rgba(255,255,255,.3)');
    write(ctx, str, 180, y + 30, 20, '#5b2600');
  }
  function portrait(who, x, y, r, m) {
    if (who) {
      drawKin(ctx, who - 1, x, y, r * 2, m, clock);
      return;
    }
    ctx.fillStyle = '#d8232f';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    write(ctx, '我', x, y + r * 0.37, r, '#fff');
  }

  function drawResult() {
    if (phaseT <= 0) return;
    panel(() => {
      box(20, 20, 320, 330, 20, '#fff4da');
      box(20, 20, 320, 58, [20, 20, 0, 0], result.who ? '#7d5c56' : '#d8232f');
      label(result.who ? `${NAMES[result.who]}贏了` : '你贏了！', 180, 60, 29, '#ffe066');
      for (let i = 0; i < 4; i++) {
        const y = 114 + i * 42;
        const n = result.lost[i];
        if (i === result.who) box(28, y - 27, 304, 40, 11, '#ffe39a');
        portrait(i, 52, y - 7, 16, mood[i]);
        write(ctx, NAMES[i], 78, y, 16, '#4a1a16', 'left');
        write(ctx, n ? `剩 ${n} 張${n === 13 ? '（三倍）' : n >= 8 ? '（兩倍）' : ''}` : '出完了', 198, y, 14, '#7a5a48', 'center', 700);
        write(ctx, `${result.pay[i] > 0 ? '+' : result.pay[i] < 0 ? '−' : ''}${Math.abs(result.pay[i])}`, 322, y, 18, result.pay[i] >= 0 ? '#c4161c' : '#2f6f40', 'right');
      }
      ctx.fillStyle = 'rgba(120,70,40,.3)';
      ctx.fillRect(40, 262, 280, 1.5);
      if (result.gift) {
        write(ctx, '阿公包的紅包', 44, 287, 15, '#4a1a16', 'left');
        write(ctx, `+${result.gift}`, 322, 288, 18, '#c4161c', 'right');
      }
      write(ctx, `我現在有 ${chips[0]} 元`, 180, 330, 21, '#a31018');
      if (phaseT > 0.4) bigButton(chips[0] > 0 && round < ROUNDS && chips.slice(1).some((v) => v > 0) ? '下一局' : '看總結', 366);
    });
  }

  function drawOver() {
    panel(() => {
      const rank = [0, 1, 2, 3].sort((a, b) => chips[b] - chips[a] || a - b);
      label(['今年手氣旺！', '小有收穫！', '明年再來！', '回家練習…'][rank.indexOf(0)], 180, 70, 34, '#ffe066');
      box(30, 100, 300, 212, 20, '#fff4da');
      rank.forEach((who, i) => {
        const y = 140 + i * 46;
        if (!who) box(38, y - 27, 284, 42, 12, '#ffdf8e');
        write(ctx, `${i + 1}`, 60, y + 1, 21, ['#d8232f', '#b9782c', '#7d6a5c', '#7d6a5c'][i]);
        portrait(who, 96, y - 6, 17, i ? 'calm' : 'happy');
        write(ctx, NAMES[who], 126, y, 17, '#4a1a16', 'left');
        write(ctx, `${chips[who]} 元`, 312, y, 19, '#a31018', 'right');
      });
      if (phaseT > 0.9) bigButton('看成績', 334);
    });
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(room, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawPile();
    drawRivals();
    drawStatus();
    drawHud();
    drawButtons();
    drawHand();
    if (phase === 'deal') label(`第 ${round} 局`, L.mid, L.pile + 14, L.wide ? 46 : 36, '#ffe066');
    if (phase === 'result') drawResult();
    if (phase === 'over' || phase === 'end') drawOver();
    for (const b of bits) {
      ctx.globalAlpha = clamp((b.life - b.t) / 0.3, 0, 1);
      ctx.fillStyle = b.c;
      ctx.fillRect(b.x - 2.5, b.y - 2.5 * Math.cos(b.t * 9), 5, 5 * Math.abs(Math.cos(b.t * 9)) + 0.6);
    }
    ctx.globalAlpha = 1;
    if (phase === 'play') {
      for (const n of notes) {
        ctx.globalAlpha = clamp((n.life - n.t) / 0.25, 0, 1);
        label(n.str, L.mid, n.low ? L.msg : L.pill + 22, n.size, n.color, n.t < 0.12 ? 0.6 + (n.t / 0.12) * 0.45 : 1);
        ctx.globalAlpha = 1;
      }
    }
  }

  const loop = createGameLoop({ update, render });

  return {
    start() {
      resetGame();
      running = true;
      loop.start();
    },
    pause() {
      running = false;
      slide = null;
      loop.pause();
    },
    resume() {
      running = true;
      loop.resume();
    },
    destroy() {
      running = false;
      loop.stop();
      watcher?.disconnect();
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('contextmenu', onMenu);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      canvas.remove();
    },
    handleInput
  };
}
