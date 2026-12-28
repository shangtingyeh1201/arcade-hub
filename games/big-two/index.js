import { createRetroCanvas } from '../_shared/canvas.js';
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

  const WIDTH = 360;
  const HEIGHT = 640;
  const ROUNDS = 5;
  const MONEY = 1000;
  const PRIZE = 100; // 贏一局，阿公另外包紅包
  const ROW = 432; // 手牌第一排
  const NAMES = ['你', '表哥', '阿嬤', '小表妹'];
  const NOISE = [0, 0.7, 0.35, 1.3]; // 阿嬤最厲害、小表妹最常出錯
  // 座位：自己在下面，順序是右、上、左
  const SEATS = [{ x: 180, y: 520 }, { x: 322, y: 168 }, { x: 180, y: 84 }, { x: 38, y: 168 }];
  const TALK = {
    play: [null, ['看我的！', '這個怎麼樣？', '接招！'], ['來，換你', '阿嬤出這個', '呵呵呵'], ['我出這個！', '嘿嘿～', '可以出嗎？']],
    big: [null, ['嚇到了吧！', '炸下去！'], ['薑是老的辣！', '免驚，來！'], ['哇！我有這個！', '超大的！']],
    pass: ['不出', 'Pass', '讓你', '沒有…'],
    last: [null, '剩一張囉！', '賰一張矣！', '我剩一張！']
  };

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const scale = canvas.width / WIDTH;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#4a0a10');
  const room = createSheet(WIDTH, HEIGHT, scale, (g) => drawRoom(g, WIDTH, HEIGHT));
  const back = createSheet(22, 32, scale, (g, w, h) => drawBack(g, w, h));
  // 牌面第一次用到才畫，開遊戲比較快
  const faces = [];
  const face = (c) => (faces[c] ||= createSheet(CW, CH, scale, (g, w, h) => drawCard(g, w, h, c)));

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
  const note = (str, y, color, size = 22, life = 1.3) => {
    notes = notes.filter((n) => Math.abs(n.y - y) > 20);
    notes.push({ str, y, color, size, life, t: 0 });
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
    const seat = SEATS[who];
    notes = notes.filter((n) => n.y > 400); // 桌子中間要放牌，字先收掉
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
      note(p.type === 'flush' ? '同花順！' : '鐵支！', 300, '#ffe066', 38, 1.5);
      sfx.gong();
      sfx.explode();
      for (let i = 0; i < 26; i++) bits.push({ x: 180, y: 240, vx: (Math.random() - 0.5) * 360, vy: -Math.random() * 260, t: 0, life: 0.7 + Math.random() * 0.4, c: pick(['#ffd763', '#ff5a4a', '#fff3c4']) });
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
    const pay = hands.map((h) => (h.length ? -Math.min(chips[hands.indexOf(h)], penalty(h.length)) : 0));
    pay[who] = -pay.reduce((a, b) => a + b, 0);
    const gift = who ? 0 : PRIZE;
    if (!who) wins++;
    result = { who, pay, gift, lost: hands.map((h) => h.length) };
    chips = chips.map((c, i) => c + pay[i] + (i ? 0 : gift));
    for (let i = 1; i < 4; i++) mood[i] = i === who ? 'happy' : 'sad';
    options = null;
    sel.clear();
    phase = 'result';
    phaseT = 0;
    onScore(chips[0]);
    if (who) sfx.hurt();
    else {
      sfx.win();
      sfx.cheer();
      for (let i = 0; i < 40; i++) bits.push({ x: Math.random() * WIDTH, y: 120 + Math.random() * 60, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 160, t: 0, life: 1 + Math.random() * 0.9, c: pick(['#ffd763', '#ff5a4a', '#ff9ec0', '#fff3c4']) });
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
      note('先點要出的牌', 421, '#ffffff', 18);
      sfx.blip();
      return;
    }
    const p = classify(cards);
    if (!p || !beats(p, table) || (first && !cards.includes(0))) {
      note(!p ? '這樣不是一組牌' : first && !cards.includes(0) ? '第一手要有梅花 3' : p.type !== table.type && !power(p) ? `要出${TYPES[table.type]}` : '要比桌上的大', 421, '#ffc9bd', 19);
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
      note(first ? '你有梅花 3，要先出' : '輪到你先出，隨便出一組', 421, '#ffffff', 18);
      sfx.blip();
      return;
    }
    pass(0);
  }

  /** 提示：把能出的牌一組一組選給你看，最小的先；聰明的出法要自己想 */
  function hint() {
    if (!mine() || !options?.length) return;
    const list = [...options].sort((a, b) => power(a) - power(b) || a.cards.length - b.cards.length || a.key - b.key);
    hintAt = (hintAt + 1) % list.length;
    sel = new Set(list[hintAt].cards);
    sfx.blip();
  }

  /** 手牌的位置：多的時候排兩排，少的時候一排 */
  function spots() {
    const h = hands[0];
    const n = h.length;
    const top = n > 7 ? Math.ceil(n / 2) : n;
    return h.map((c, i) => {
      const low = i >= top;
      const m = low ? n - top : top;
      const k = low ? i - top : i;
      const gap = Math.min(48.5, CW + 4);
      const left = (WIDTH - (m - 1) * gap - CW) / 2;
      return { c, x: left + k * gap, y: ROW + (n > 7 ? 0 : 40) + (low ? 86 : 0), w: k === m - 1 ? CW : gap };
    });
  }
  function cardAt(x, y) {
    return spots().find((s) => x >= s.x && x < s.x + s.w && y >= s.y - 14 && y < s.y + CH);
  }
  function toggle(c, on = !sel.has(c)) {
    if (on) sel.add(c);
    else sel.delete(c);
    sfx.tick();
  }

  const BUTTONS = [
    { id: 'pass', x: 14, w: 92, str: '不出', go: passMine },
    { id: 'hint', x: 114, w: 92, str: '提示', go: hint },
    { id: 'play', x: 214, w: 132, str: '出牌', go: playMine }
  ];
  const BY = 354;
  const BH = 42;

  function tapAt(x, y) {
    if (phase === 'deal') {
      phaseT = Math.max(phaseT, 0.9);
      return;
    }
    if (phase === 'result') {
      if (phaseT > 0.7) next();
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
    const b = BUTTONS.find((q) => x >= q.x - 4 && x <= q.x + q.w + 4 && y >= BY - 6 && y <= BY + BH + 6);
    if (b) b.go();
    else if (y < BY - 10 && turn) turnT += 0.6; // 點牌桌可以催快一點
  }

  function onDown(e) {
    e.preventDefault?.();
    if ((e.button ?? 0) > 0) return;
    usingKeys = false;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    tapAt(x, y);
  }
  function onMove(e) {
    // 按著滑過去可以一次選好幾張
    if (!slide || phase !== 'play') return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    const s = cardAt(x, y);
    if (!s || s.c === slide.last) return;
    slide.last = s.c;
    if (sel.has(s.c) !== slide.on) toggle(s.c, slide.on);
  }
  const onUp = () => {
    slide = null;
  };
  const onKey = (e) => {
    if (e.code === 'KeyH' && !e.repeat) hint();
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);

  /** 鍵盤：左右選牌、上鍵挑起或放下、空白鍵出牌、下鍵不出 */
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
    else if (action === 'down') passMine();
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
        note(turn ? `${NAMES[turn]}有梅花 3，先出` : '你有梅花 3，你先出！', 300, '#ffffff', 21, 1.5);
      }
      return;
    }
    if (phase !== 'play') return;
    turnT += dt;
    if (turn) {
      mood[turn] = 'think';
      const wait = table ? 0.62 : 0.9;
      if (!plan && turnT > 0.1) plan = { p: choose(hands[turn], { table, first, seen, others: others(turn), noise: NOISE[turn] }) };
      if (plan && turnT > (plan.p ? wait : wait * 0.7)) {
        const who = turn;
        mood[who] = 'calm';
        const p = plan.p;
        if (p) play(who, p);
        else pass(who);
      }
    } else if (!options.length && turnT > 1.1) {
      note('沒有牌可以出', 421, '#ffffff', 18);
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
      const s = SEATS[i];
      const on = phase === 'play' && turn === i;
      if (on) {
        ctx.strokeStyle = `rgba(255,240,150,${0.6 + 0.4 * Math.sin(clock * 7)})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 34, 0, 7);
        ctx.stroke();
      }
      const n = hands[i].length;
      // 手上的牌：蓋著排在旁邊
      const show = phase === 'deal' ? Math.min(n, Math.floor(phaseT / 0.07)) : n;
      for (let k = 0; k < show; k++) {
        if (i === 2) ctx.drawImage(back, 220 + k * 6.4, 66, 22, 32);
        else ctx.drawImage(back, i === 1 ? 333 - k * 5.4 : 5 + k * 5.4, s.y + 50, 22, 32);
      }
      drawKin(ctx, i - 1, s.x, s.y, 56, mood[i] || 'calm', clock);
      box(s.x - 33, s.y + 23, 66, 18, 9, 'rgba(50,6,10,.85)');
      write(ctx, NAMES[i], s.x, s.y + 36.5, 12.5, '#ffe9b0');
      const few = n <= 3 && phase === 'play';
      const bx = i === 2 ? 135 : s.x + (i === 1 ? -36 : 36);
      ctx.fillStyle = few ? '#ff3b30' : '#3a0a0e';
      ctx.beginPath();
      ctx.arc(bx, s.y - 16, few ? 12 + Math.sin(clock * 8) : 11.5, 0, 7);
      ctx.fill();
      write(ctx, String(n), bx, s.y - 11, 14, '#ffffff');
      write(ctx, `${chips[i]} 元`, i === 2 ? 252 : s.x, i === 2 ? 118 : s.y - 36, 11.5, '#ffd763', 'center', 700);
    }
    // 對話泡泡
    for (let i = 0; i < 4; i++) {
      const b = said[i];
      if (!b || phase !== 'play') continue;
      const s = SEATS[i];
      ctx.font = '900 14px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
      const w = (ctx.measureText(b.str)?.width || 60) + 18;
      const x = i === 0 ? 180 : i === 2 ? 180 : i === 1 ? WIDTH - 8 - w / 2 : 8 + w / 2;
      const y = i === 0 ? 330 : i === 2 ? 136 : s.y + 98;
      const k = Math.min(1, b.t / 0.12);
      ctx.globalAlpha = clamp(k, 0, 1) * (b.t > 2.4 ? 0.55 : 1);
      box(x - w / 2, y - 14, w, 25, 10, b.str === TALK.pass[i] ? '#d9d2c5' : '#fffdf5');
      write(ctx, b.str, x, y + 4, 14, '#4a1a16');
      ctx.globalAlpha = 1;
    }
  }

  function drawPile() {
    pile.forEach((p, i) => {
      const top = i === pile.length - 1;
      const k = 1 - (1 - Math.min(1, p.t / 0.2)) ** 3;
      const n = p.cards.length;
      const z = 0.86;
      const cx = 180 + (top ? 0 : p.dx * 2);
      const cy = 226 + (top ? 6 : -14);
      const x = p.x + (cx - p.x) * k;
      const y = p.y + (cy - p.y) * k;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.turn * (top ? 0.5 : 1.4));
      ctx.globalAlpha = top ? 1 : 0.5;
      p.cards.forEach((c, j) => {
        const g = n === 5 ? 29 : 34;
        ctx.drawImage(face(c), (j - (n - 1) / 2) * g - (CW * z) / 2, (-CH * z) / 2, CW * z, CH * z);
      });
      ctx.restore();
      ctx.globalAlpha = 1;
    });
    if (table && phase === 'play') {
      const str = `${last ? NAMES[last] : '你'}出 ${TYPES[table.type]}`;
      box(180 - 56, 276, 112, 23, 11, 'rgba(4,40,28,.72)');
      write(ctx, str, 180, 292.5, 14, '#ffe9b0');
    } else if (phase === 'play' && !notes.length) write(ctx, turn ? `${NAMES[turn]}先出` : '輪到你先出，出什麼都可以', 180, 236, 15, 'rgba(255,240,200,.85)');
  }

  function drawHand() {
    const list = spots();
    const show = phase === 'deal' ? Math.floor(phaseT / 0.07) : 99;
    const dim = phase === 'play' && turn === 0 && options && !options.length;
    const can = mine() && options?.length && table && !first ? new Set(options.flatMap((p) => p.cards)) : null;
    list.forEach((s, i) => {
      if (i >= show) return;
      const up = sel.has(s.c) ? 13 : 0;
      ctx.drawImage(face(s.c), s.x, s.y - up, CW, CH);
      if (up) {
        ctx.strokeStyle = '#ffb700';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(s.x + 1, s.y - up + 1, CW - 2, CH - 2, 6);
        ctx.stroke();
      } else if (dim || (can && !can.has(s.c))) {
        // 這一手用不到的牌變暗
        ctx.fillStyle = 'rgba(60,20,20,.42)';
        ctx.beginPath();
        ctx.roundRect(s.x, s.y, CW, CH, 6.5);
        ctx.fill();
      }
      if (usingKeys && i === cursor && phase === 'play') {
        ctx.fillStyle = '#35a0ff';
        ctx.beginPath();
        ctx.moveTo(s.x + 24, s.y - up - 3);
        ctx.lineTo(s.x + 15, s.y - up - 16);
        ctx.lineTo(s.x + 33, s.y - up - 16);
        ctx.fill();
      }
    });
  }

  function drawButtons() {
    const me = mine();
    const p = sel.size ? classify(chosen()) : null;
    const good = me && p && beats(p, table) && (!first || sel.has(0));
    for (const b of BUTTONS) {
      const on = b.id === 'play' ? good : me && (b.id === 'pass' ? Boolean(table) : options?.length);
      box(b.x, BY + 3, b.w, BH, 13, 'rgba(30,2,4,.5)');
      box(b.x, BY, b.w, BH, 13, !on ? '#75484a' : b.id === 'play' ? '#ffc52e' : b.id === 'hint' ? '#2f8cf0' : '#e8574a');
      if (on) box(b.x + 5, BY + 3, b.w - 10, 9, 5, 'rgba(255,255,255,.28)');
      write(ctx, b.id === 'play' && p ? `出 ${TYPES[p.type]}` : b.str, b.x + b.w / 2, BY + 28, 18, on ? (b.id === 'play' ? '#5b2600' : '#ffffff') : 'rgba(255,255,255,.55)');
    }
  }

  function drawHud() {
    box(6, 6, WIDTH - 12, 32, 11, 'rgba(50,6,10,.82)');
    write(ctx, `第 ${round} / ${ROUNDS} 局`, 18, 28, 16, '#ffffff', 'left');
    if (round === ROUNDS) write(ctx, '最後一局 兩倍！', 180, 27.5, 13.5, '#ff9d8a');
    write(ctx, `我的錢 ${chips[0]} 元`, WIDTH - 18, 28, 16, '#ffd763', 'right');
  }

  function drawResult() {
    const k = clamp(phaseT / 0.25, 0, 1);
    ctx.fillStyle = `rgba(30,2,6,${0.62 * k})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (k < 0.5) return;
    box(24, 150, 312, 318, 20, '#fff4da');
    box(24, 150, 312, 58, [20, 20, 0, 0], result.who ? '#7d5c56' : '#d8232f');
    label(result.who ? `${NAMES[result.who]}贏了` : '你贏了！', 180, 190, 29, '#ffe066');
    for (let i = 0; i < 4; i++) {
      const y = 244 + i * 40;
      if (i) drawKin(ctx, i - 1, 58, y - 6, 30, mood[i], clock);
      else {
        ctx.fillStyle = '#d8232f';
        ctx.beginPath();
        ctx.arc(58, y - 6, 16, 0, 7);
        ctx.fill();
        write(ctx, '我', 58, y, 16, '#fff');
      }
      write(ctx, NAMES[i], 84, y, 16, '#4a1a16', 'left');
      write(ctx, result.lost[i] ? `剩 ${result.lost[i]} 張${result.lost[i] === 13 ? '（三倍）' : result.lost[i] >= 8 ? '（兩倍）' : ''}` : '出完了', 206, y, 13.5, '#8a6a58', 'center', 700);
      write(ctx, `${result.pay[i] >= 0 ? '+' : '−'}${Math.abs(result.pay[i])}`, 318, y, 18, result.pay[i] >= 0 ? '#c4161c' : '#3b7a4a', 'right');
    }
    ctx.fillStyle = 'rgba(120,70,40,.3)';
    ctx.fillRect(44, 380, 272, 1.5);
    if (result.gift) {
      write(ctx, '阿公包的紅包', 48, 404, 15, '#4a1a16', 'left');
      write(ctx, `+${result.gift}`, 318, 405, 18, '#c4161c', 'right');
    }
    write(ctx, `我現在有 ${chips[0]} 元`, 180, 441, 21, '#a31018');
    if (phaseT > 0.9) write(ctx, chips[0] > 0 && round < ROUNDS ? '點一下，下一局' : '點一下看總結', 180, 498, 16, 'rgba(255,255,255,.9)');
  }

  function drawOver() {
    ctx.fillStyle = 'rgba(30,2,6,.72)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const rank = [0, 1, 2, 3].sort((a, b) => chips[b] - chips[a] || a - b);
    const mineAt = rank.indexOf(0);
    label(['今年手氣旺！', '小有收穫！', '明年再來！', '回家練習…'][mineAt], 180, 176, 34, '#ffe066');
    box(34, 206, 292, 212, 20, '#fff4da');
    rank.forEach((who, i) => {
      const y = 246 + i * 46;
      if (!who) box(42, y - 27, 276, 42, 12, '#ffdf8e');
      write(ctx, `${i + 1}`, 62, y + 1, 21, ['#d8232f', '#b9782c', '#7d6a5c', '#7d6a5c'][i]);
      if (who) drawKin(ctx, who - 1, 98, y - 6, 34, i ? 'calm' : 'happy', clock);
      else {
        ctx.fillStyle = '#d8232f';
        ctx.beginPath();
        ctx.arc(98, y - 6, 18, 0, 7);
        ctx.fill();
        write(ctx, '我', 98, y, 17, '#fff');
      }
      write(ctx, NAMES[who], 128, y, 17, '#4a1a16', 'left');
      write(ctx, `${chips[who]} 元`, 308, y, 19, '#a31018', 'right');
    });
    if (phaseT > 0.9) write(ctx, '點一下看成績', 180, 456, 16, 'rgba(255,255,255,.9)');
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(room, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawPile();
    drawRivals();
    drawHud();
    drawButtons();
    drawHand();
    if (phase === 'deal') label(`第 ${round} 局`, 180, 246, 36, '#ffe066');
    if (mine() && turnT < 1 && options?.length) label('換你了', 180, 334, 20, '#ffffff', 1 + 0.08 * Math.sin(turnT * 14));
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
        label(n.str, 180, n.y, n.size, n.color, n.t < 0.12 ? 0.6 + (n.t / 0.12) * 0.45 : 1);
        ctx.globalAlpha = 1;
      }
    }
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
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      canvas.remove();
    },
    handleInput
  };
}
