import { createRetroCanvas } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { createBrain } from './brain.js';
import { CELLS, COLS, DOWN, listMoves, newBoard, ROWS, unseen } from './rules.js';
import { createPieces, drawRival, drawTable } from './table.js';

/**
 * 台灣暗棋 (Dark Chess)
 * - 32 顆棋全部蓋著，翻到什麼顏色就是哪一邊；大吃小、卒吃將、包要隔一顆跳著吃
 * - 三位對手：隔壁小弟（×1）、廟口阿伯（×2）、公園棋王（×3）
 * - 規則在 rules.js、電腦對手在 brain.js、圖案在 table.js
 */
export function createDarkChessGame(context) {
  const { container, onScore, onGameOver } = context;

  const WIDTH = 360;
  const HEIGHT = 640;
  const CELL = 61;
  const BX = (WIDTH - COLS * CELL) / 2;
  const BY = 107;
  const R = 26;
  const IDLE = 30; // 連續幾手沒有吃子也沒有翻棋就結算
  const POINTS = [0, 10, 30, 20, 25, 30, 40, 60];
  const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
  const RIVALS = [
    { name: '隔壁小弟', tag: '簡單', times: 1, hi: '我才學三天，要讓我喔！', take: ['吃掉囉！', '耶！'], ouch: ['啊！我的棋…', '你好厲害'], flip: ['翻翻看～', '是什麼呢？'], win: '我贏了！請我吃冰！', lose: '我要回家練習了…' },
    { name: '廟口阿伯', tag: '普通', times: 2, hi: '少年欸，來一盤！', take: ['這顆我收下', '呷掉！'], ouch: ['哎呀，看走眼', '夭壽喔'], flip: ['翻這顆看看', '碰個運氣'], win: '薑還是老的辣！', lose: '後生可畏啊！' },
    { name: '公園棋王', tag: '高手', times: 3, hi: '下棋要動腦，不要急。', take: ['在我算計中', '承讓了'], ouch: ['喔？有意思', '這步不錯'], flip: ['且看天意', '翻一顆'], win: '再練十年吧。', lose: '好棋！我服了。' }
  ];

  const { canvas, ctx, toLocalCoords } = createRetroCanvas(container, WIDTH, HEIGHT);
  const scale = canvas.width / WIDTH;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#3b1c06');
  const piece = createPieces(scale);
  const brain = createBrain();
  const table = createSheet(WIDTH, HEIGHT, scale, (g) => drawTable(g, WIDTH, HEIGHT, BX, BY, CELL, COLS, ROWS));

  let phase = 'pick'; // pick 選對手 → play → over
  let level = 1;
  let clock = 0;
  let board = null;
  let secret = null;
  let me = 0; // 我的顏色：1 紅、-1 黑，第一顆翻開才知道
  let myTurn = true;
  let sel = -1;
  let targets = []; // 可以去的格子
  let danger = [];
  let cursor = 14;
  let usingKeys = false;
  let mine = []; // 我吃掉的
  let lost = [];
  let idle = 0;
  let turns = 0;
  let points = 0;
  let hints = 3;
  let hint = null;
  let move = null; // 正在動的棋
  let flips = [];
  let flying = [];
  let last = null;
  let job = null;
  let wait = 0;
  let talk = null;
  let mood = 'calm';
  let moodT = 0;
  let notes = [];
  let seen = new Map();
  let ending = null;
  let press = null;
  let dirty = true;
  let paid = 0;

  const cx = (i) => BX + (i % COLS) * CELL + CELL / 2;
  const cy = (i) => BY + ((i / COLS) | 0) * CELL + CELL / 2;
  const times = () => RIVALS[level].times;
  const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const oneOf = (list) => list[Math.floor(Math.random() * list.length)];
  const note = (str, x, y, color, size = 20, life = 1.3) => notes.push({ str, x, y, color, size, t: 0, life });

  function say(str, face, life = 2.2) {
    talk = { str, t: 0, life };
    if (face) {
      mood = face;
      moodT = 1.5;
    }
  }

  function resetGame() {
    phase = 'pick';
    clock = 0;
    board = null;
    talk = null;
    notes = [];
    job = null;
    ending = null;
    press = null;
    sel = -1;
    targets = [];
    dirty = true;
    points = paid = 0;
    onScore(0);
  }

  function begin(n) {
    level = n;
    const b = newBoard();
    board = b.board;
    secret = b.secret;
    phase = 'play';
    clock = 0;
    me = 0;
    myTurn = true;
    sel = -1;
    targets = [];
    danger = [];
    mine = [];
    lost = [];
    idle = turns = 0;
    points = paid = 0;
    hints = 3;
    hint = null;
    move = null;
    flips = [];
    flying = [];
    last = null;
    job = null;
    wait = 0;
    seen = new Map();
    ending = null;
    mood = 'calm';
    say(RIVALS[n].hi, null, 3);
    sfx.powerup();
  }

  // ==================== 下棋 ====================
  function flip(i, byMe) {
    board[i] = secret[i];
    if (!me) me = byMe ? Math.sign(secret[i]) : -Math.sign(secret[i]);
    flips.push({ i, t: 0 });
    last = { to: i };
    idle = 0;
    seen.clear();
    sfx.knock(0.35, 1.5);
    if (!byMe && Math.random() < 0.3) say(oneOf(RIVALS[level].flip));
    if (turns === 0) note(`你是${me > 0 ? '紅' : '黑'}色`, WIDTH / 2, 330, me > 0 ? '#ff8d7e' : '#ffffff', 34, 1.8);
    passTurn(0.42);
  }

  function go(from, to, byMe) {
    const p = board[from];
    const took = board[to];
    board[to] = p;
    board[from] = 0;
    move = { p, from, to, took, t: 0, byMe, far: Math.hypot(cx(to) - cx(from), cy(to) - cy(from)) };
    last = { from, to };
    sel = -1;
    targets = [];
    if (took) {
      idle = 0;
      seen.clear();
      const worth = POINTS[Math.abs(took)];
      (byMe ? mine : lost).push(took);
      if (byMe) {
        points += worth * times();
        onScore(points);
      }
    } else {
      idle++;
      const k = String(board);
      seen.set(k, (seen.get(k) || 0) + 1);
    }
    passTurn(took ? 0.62 : 0.34);
  }

  function land() {
    const m = move;
    move = null;
    if (!m.took) {
      sfx.knock(0.45, 1);
      return;
    }
    sfx.knock(1, 0.8);
    const side = m.byMe ? mine : lost;
    flying.push({ p: m.took, x: cx(m.to), y: cy(m.to), slot: side.length - 1, mine: m.byMe, t: 0 });
    const big = Math.abs(m.took);
    if (m.byMe) {
      note(`+${POINTS[big] * times()}`, cx(m.to), cy(m.to) - 22, '#ffe066', big >= 6 ? 30 : 23);
      sfx.coin();
      if (Math.abs(m.p) === 1 && big === 7) note('小兵立大功！', WIDTH / 2, 330, '#ffe066', 32, 1.8);
      if (big >= 5 || Math.random() < 0.4) say(oneOf(RIVALS[level].ouch), 'sad');
    } else {
      if (big >= 5 || Math.random() < 0.4) say(oneOf(RIVALS[level].take), 'happy');
      sfx.hit();
    }
  }

  function passTurn(delay) {
    turns++;
    myTurn = !myTurn;
    wait = delay;
    hint = null;
    danger = [];
    job = null;
    const over = check();
    if (over) {
      ending = { ...over, t: 0 };
      return;
    }
    if (myTurn && level === 0 && me) {
      // 簡單的對手會提醒哪些棋快被吃掉
      const m = listMoves(board, -me);
      for (let i = 1; i < m.length; i += 2) if (board[m[i]]) danger.push(m[i]);
    }
    if (idle === IDLE - 10) note('再 10 手沒吃子就結算', WIDTH / 2, 330, '#ffffff', 23, 2);
  }

  const total = (side) => {
    let n = 0;
    let v = 0;
    for (let i = 0; i < CELLS; i++) {
      const p = board[i] === DOWN ? secret[i] : board[i];
      if (p * side > 0) {
        n++;
        v += POINTS[Math.abs(p)];
      }
    }
    return { n, v };
  };

  function check() {
    if (!me) return null;
    const a = total(me);
    const b = total(-me);
    if (!b.n) return { win: 1, why: '對方的棋全被你吃光' };
    if (!a.n) return { win: -1, why: '你的棋被吃光了' };
    const side = myTurn ? me : -me;
    const stuck = !board.includes(DOWN) && !listMoves(board, side).length;
    if (stuck) return { win: myTurn ? -1 : 1, why: myTurn ? '你沒有棋可以走了' : '對方沒有棋可以走了' };
    if (idle >= IDLE) return { win: Math.sign(a.v - b.v), why: `${IDLE} 手沒有吃子，比剩下的棋` };
    return null;
  }

  function finishMatch() {
    phase = 'over';
    clock = 0;
    const left = total(me);
    const k = times();
    const rows = [['吃掉的棋', points]];
    if (ending.win > 0) {
      rows.push(['打贏對手', 600 * k], ['剩下的棋', left.v * k]);
      const quick = Math.max(0, 200 - turns) * k;
      if (quick) rows.push(['速戰速決', quick]);
    } else if (!ending.win) rows.push(['平手', 150 * k]);
    ending.rows = rows;
    ending.sum = rows.reduce((s, r) => s + r[1], 0);
    ending.left = left.n;
    points = ending.sum;
    onScore(points);
    say(ending.win > 0 ? RIVALS[level].lose : ending.win < 0 ? RIVALS[level].win : '不錯，再來一盤！', ending.win > 0 ? 'sad' : 'happy', 99);
    moodT = 99;
    if (ending.win > 0) {
      sfx.win();
      sfx.cheer();
    } else sfx.hurt();
  }

  function finish() {
    loop.stop();
    const r = RIVALS[level];
    const how = ending.win > 0 ? `贏了${r.name}` : ending.win < 0 ? `輸給${r.name}` : `和${r.name}平手`;
    onGameOver(ending.sum, `${how} · 吃 ${mine.length} 顆 · 剩 ${ending.left} 顆`);
  }

  // ==================== 每一格 ====================
  const busy = () => !!move || flips.length > 0 || wait > 0;

  function update(dt) {
    clock += dt;
    if (talk) {
      talk.t += dt;
      if (talk.t > talk.life) talk = null;
    }
    if (moodT > 0) {
      moodT -= dt;
      if (moodT <= 0) mood = 'calm';
    }
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    for (const f of flips) f.t += dt / 0.36;
    flips = flips.filter((f) => f.t < 1);
    for (const f of flying) f.t += dt / 0.42;
    flying = flying.filter((f) => f.t < 1);
    if (move) {
      move.t += dt / (move.far > CELL * 1.5 ? 0.32 : 0.2);
      if (move.t >= 1) land();
    }
    if (wait > 0) wait = Math.max(0, wait - dt);
    if (phase === 'play') {
      if (ending) {
        if (!busy()) {
          ending.t += dt;
          if (ending.t > 0.5) finishMatch();
        }
      } else if (!myTurn && !busy()) rivalTurn(dt);
      else if (myTurn && hint?.job) seek();
    } else if (phase === 'over' && clock > 9) finish();
    dirty = true;
  }

  /** 對手想一想：分段算，畫面不會停住；太快想好也會裝作想一下 */
  function rivalTurn(dt) {
    if (!job) {
      job = { run: brain.think({ board, pool: unseen(secret, board) }, me ? -me : 1, level, (b) => seen.get(String(b)) || 0), t: 0, need: 0.45 + Math.random() * 0.5, got: undefined };
      if (moodT <= 0) mood = 'think';
    }
    job.t += dt;
    if (job.got === undefined) {
      const t0 = performance.now();
      while (performance.now() - t0 < 9) {
        const r = job.run.next();
        if (r.done) {
          job.got = r.value;
          break;
        }
      }
    }
    if (job.got === undefined || job.t < job.need) return;
    const m = job.got;
    job = null;
    if (mood === 'think') mood = 'calm';
    if (!m) return;
    if (m.flip !== undefined) flip(m.flip, false);
    else go(m.from, m.to, false);
  }

  // ==================== 提示 ====================
  function askHint() {
    if (phase !== 'play' || !myTurn || busy() || ending || hint) return;
    if (!hints) {
      note('提示用完了', WIDTH / 2, 330, '#ffffff', 24);
      return;
    }
    hints--;
    sfx.blip();
    if (!me) {
      hint = { flip: 14 };
      return;
    }
    hint = { job: brain.think({ board, pool: unseen(secret, board) }, me, 2, (b) => seen.get(String(b)) || 0) };
  }

  function seek() {
    const t0 = performance.now();
    while (performance.now() - t0 < 9) {
      const r = hint.job.next();
      if (r.done) {
        hint = r.value ? { ...r.value } : null;
        return;
      }
    }
  }

  // ==================== 操作 ====================
  function choose(i) {
    sel = i;
    targets = [];
    const list = listMoves(board, me);
    for (let k = 0; k < list.length; k += 2) if (list[k] === i) targets.push(list[k + 1]);
    sfx.blip();
  }

  /** 點了一格 */
  function touch(i) {
    if (phase !== 'play' || !myTurn || busy() || ending) return;
    const p = board[i];
    if (sel >= 0 && targets.includes(i)) {
      go(sel, i, true);
      return;
    }
    if (p === DOWN) {
      if (sel >= 0) {
        // 先取消選取，免得不小心翻到
        sel = -1;
        targets = [];
        return;
      }
      flip(i, true);
      return;
    }
    if (p && p * me > 0) {
      if (sel === i) {
        sel = -1;
        targets = [];
      } else choose(i);
      return;
    }
    if (sel >= 0 && p) {
      // 點了吃不到的棋，說明為什麼
      const a = Math.abs(board[sel]);
      const b = Math.abs(p);
      const near = Math.abs((sel % COLS) - (i % COLS)) + Math.abs(((sel / COLS) | 0) - ((i / COLS) | 0)) === 1;
      const why = a === 2 ? '包要隔著一顆棋才能吃' : !near ? '只能吃旁邊的棋' : a === 7 && b === 1 ? '將帥不能吃兵卒' : '對方比較大，吃不動';
      note(why, WIDTH / 2, Math.max(150, cy(i) - 34), '#ffffff', 19, 1.5);
      sfx.tick();
    }
    sel = -1;
    targets = [];
  }

  function cellAt(x, y) {
    const c = Math.floor((x - BX) / CELL);
    const r = Math.floor((y - BY) / CELL);
    return c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * COLS + c : -1;
  }
  const inHint = (x, y) => x > 262 && y > 602;
  const card = (i) => ({ x: 26, y: 208 + i * 122, w: 308, h: 108 });

  function onDown(e) {
    e.preventDefault?.();
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    usingKeys = false;
    if (phase === 'pick') {
      if (clock < 0.25) return;
      for (let i = 0; i < 3; i++) {
        const c = card(i);
        if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) {
          begin(i);
          return;
        }
      }
      return;
    }
    if (phase === 'over') {
      if (clock > 1.2) finish();
      return;
    }
    if (inHint(x, y)) {
      askHint();
      return;
    }
    const i = cellAt(x, y);
    if (i < 0) {
      sel = -1;
      targets = [];
      return;
    }
    // 自己的棋可以直接拖到要去的格子
    const own = myTurn && !busy() && !ending && board[i] !== DOWN && board[i] * me > 0;
    if (own) {
      const again = sel === i;
      if (!again) choose(i);
      press = { id: e.pointerId, i, x, y, again, drag: false };
      canvas.setPointerCapture?.(e.pointerId);
    } else touch(i);
  }

  function onMove(e) {
    if (!press || e.pointerId !== press.id) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    if (Math.hypot(x - press.x, y - press.y) > 9) press.drag = true;
    press.nx = x;
    press.ny = y;
  }

  function onUp(e) {
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    press = null;
    if (e.type === 'pointercancel' || phase !== 'play') return;
    if (p.drag) {
      const i = cellAt(p.nx, p.ny);
      if (i >= 0 && i !== p.i && targets.includes(i)) touch(i);
    } else if (p.again) {
      sel = -1;
      targets = [];
    }
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  function onKey(e) {
    if (e.code === 'KeyH' && !e.repeat) askHint();
  }
  window.addEventListener('keydown', onKey);

  function handleInput(action, pressed) {
    if (!pressed) return;
    usingKeys = true;
    if (phase === 'pick') {
      if (action === 'up') level = (level + 2) % 3;
      else if (action === 'down') level = (level + 1) % 3;
      else if (action === 'action' && clock > 0.25) begin(level);
      if (action !== 'action') sfx.blip();
      return;
    }
    if (phase === 'over') {
      if (action === 'action' && clock > 1.2) finish();
      return;
    }
    const c = cursor % COLS;
    const r = (cursor / COLS) | 0;
    if (action === 'left' && c > 0) cursor--;
    else if (action === 'right' && c < COLS - 1) cursor++;
    else if (action === 'up' && r > 0) cursor -= COLS;
    else if (action === 'down' && r < ROWS - 1) cursor += COLS;
    else if (action === 'action') touch(cursor);
  }

  // ==================== 畫面 ====================
  function text(str, x, y, size, color, align = 'center', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function box(x, y, w, h, r, fill, line) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (line) {
      ctx.strokeStyle = line;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function bubble(str, x, y) {
    ctx.font = `700 14px ${FONT}`;
    const w = Math.min(214, (ctx.measureText(str)?.width || str.length * 14) + 22);
    box(x, y, w, 30, 11, '#fffdf4', '#5b3a18');
    ctx.fillStyle = '#fffdf4';
    ctx.beginPath();
    ctx.moveTo(x + 1.5, y + 11);
    ctx.lineTo(x - 8, y + 19);
    ctx.lineTo(x + 1.5, y + 20);
    ctx.fill();
    ctx.strokeStyle = '#5b3a18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + 11);
    ctx.lineTo(x - 8, y + 19);
    ctx.lineTo(x, y + 20);
    ctx.stroke();
    text(str, x + w / 2, y + 20, 14, '#4a2c0f');
  }

  function drawPick() {
    ctx.fillStyle = 'rgba(40,22,6,.45)';
    ctx.fillRect(0, 92, WIDTH, HEIGHT - 92);
    label('台灣暗棋', WIDTH / 2, 152, 40, '#ffe9b8');
    text('想跟誰下棋？對手越強，分數越高', WIDTH / 2, 186, 16, '#fff6dc');
    RIVALS.forEach((r, i) => {
      const c = card(i);
      const on = usingKeys && level === i;
      box(c.x, c.y, c.w, c.h, 16, on ? '#fff3cf' : '#fbe6bf', on ? '#e2582c' : '#8a5a24');
      box(c.x + 8, c.y + 8, 92, c.h - 16, 11, ['#bfe3c4', '#ffd9a0', '#bcd3ea'][i]);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(c.x + 8, c.y + 8, 92, c.h - 16, 11);
      ctx.clip();
      drawRival(ctx, i, c.x + 54, c.y + 62, 1.02, 'calm', clock + i);
      ctx.restore();
      text(r.name, c.x + 114, c.y + 38, 23, '#4a2608', 'left', 900);
      box(c.x + 236, c.y + 18, 58, 26, 13, ['#4d9a57', '#dd8420', '#c23a2b'][i]);
      text(r.tag, c.x + 265, c.y + 36, 14, '#ffffff', 'center', 900);
      text(['剛學會，會看錯棋', '下了三十年，不好騙', '會往後想好幾步'][i], c.x + 114, c.y + 64, 14, '#6d4a26', 'left');
      text(`分數 × ${r.times}`, c.x + 114, c.y + 90, 16, '#b0411e', 'left', 900);
    });
    text('包（炮）要隔一顆棋跳著吃 · 卒（兵）可以吃將（帥）', WIDTH / 2, 602, 13, '#ffeecb');
  }

  function slot(n, isMine) {
    // 吃掉的棋疊在棋盤兩旁
    const y = isMine ? BY + ROWS * CELL - 13 - n * 30.4 : BY + 13 + n * 30.4;
    return { x: isMine ? 27 : WIDTH - 27, y };
  }

  function drawSides() {
    for (const [list, isMine] of [[mine, true], [lost, false]]) {
      const air = flying.filter((f) => f.mine === isMine).length + (move?.took && move.byMe === isMine ? 1 : 0);
      list.slice(0, list.length - air).forEach((p, i) => {
        const s = slot(i, isMine);
        piece(ctx, p, s.x, s.y, 14);
      });
    }
  }

  function mark(i, color, w = 3) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.roundRect(cx(i) - CELL / 2 + 3, cy(i) - CELL / 2 + 3, CELL - 6, CELL - 6, 9);
    ctx.stroke();
  }

  function drawBoard() {
    if (last) {
      ctx.fillStyle = 'rgba(255,240,150,.38)';
      for (const i of [last.from, last.to]) if (i !== undefined) ctx.fillRect(cx(i) - CELL / 2 + 1, cy(i) - CELL / 2 + 1, CELL - 2, CELL - 2);
    }
    const beat = 0.5 + 0.5 * Math.sin(clock * 6);
    for (let i = 0; i < CELLS; i++) {
      const p = board[i];
      if (!p || (move && move.to === i)) continue;
      const f = flips.find((q) => q.i === i);
      if (f) {
        const t = ease(f.t);
        piece(ctx, t < 0.5 ? 0 : p, cx(i), cy(i), R, { sx: Math.max(0.04, Math.abs(Math.cos(t * Math.PI))), lift: Math.sin(t * Math.PI) * 13, zoom: 1 + Math.sin(t * Math.PI) * 0.14 });
        continue;
      }
      if (press?.drag && press.i === i) continue;
      piece(ctx, p === DOWN ? 0 : p, cx(i), cy(i), R, sel === i ? { lift: 5 + beat * 2, zoom: 1.05 } : undefined);
    }
    for (const i of danger) {
      ctx.fillStyle = '#e8352a';
      ctx.beginPath();
      ctx.arc(cx(i) + 19, cy(i) - 19, 8.5, 0, 7);
      ctx.fill();
      text('!', cx(i) + 19, cy(i) - 14, 14, '#ffffff', 'center', 900);
    }
    if (sel >= 0) {
      mark(sel, '#2f8f3f', 3.4);
      for (const i of targets) {
        if (board[i]) mark(i, `rgba(226,40,30,${0.6 + beat * 0.4})`, 4);
        else {
          ctx.fillStyle = `rgba(38,150,62,${0.55 + beat * 0.35})`;
          ctx.beginPath();
          ctx.arc(cx(i), cy(i), 9 + beat * 2, 0, 7);
          ctx.fill();
        }
      }
    }
    if (hint && !hint.job) {
      const a = hint.flip ?? hint.from;
      mark(a, `rgba(40,120,255,${0.55 + beat * 0.45})`, 5);
      if (hint.to !== undefined) {
        mark(hint.to, `rgba(40,120,255,${0.55 + beat * 0.45})`, 5);
        arrow(cx(hint.from), cy(hint.from), cx(hint.to), cy(hint.to));
      }
    }
    if (usingKeys && myTurn) mark(cursor, '#ffffff', 3);
    if (press?.drag) piece(ctx, board[press.i], press.nx, press.ny, R, { lift: 9, zoom: 1.12 });
    if (move) {
      const t = ease(move.t);
      if (move.took) piece(ctx, move.took, cx(move.to), cy(move.to), R);
      const hop = move.far > CELL * 1.5 ? 34 : 8;
      piece(ctx, move.p, cx(move.from) + (cx(move.to) - cx(move.from)) * t, cy(move.from) + (cy(move.to) - cy(move.from)) * t, R, { lift: Math.sin(t * Math.PI) * hop, zoom: 1.06 });
    }
    for (const f of flying) {
      const t = ease(f.t);
      const s = slot(f.slot, f.mine);
      piece(ctx, f.p, f.x + (s.x - f.x) * t, f.y + (s.y - f.y) * t, R, { zoom: 1 + (14 / R - 1) * t, lift: Math.sin(t * Math.PI) * 30 });
    }
  }

  function arrow(x0, y0, x1, y1) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    ctx.strokeStyle = ctx.fillStyle = 'rgba(40,120,255,.95)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + Math.cos(a) * 16, y0 + Math.sin(a) * 16);
    ctx.lineTo(x1 - Math.cos(a) * 20, y1 - Math.sin(a) * 20);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1 - Math.cos(a) * 8, y1 - Math.sin(a) * 8);
    ctx.lineTo(x1 - Math.cos(a - 0.5) * 24, y1 - Math.sin(a - 0.5) * 24);
    ctx.lineTo(x1 - Math.cos(a + 0.5) * 24, y1 - Math.sin(a + 0.5) * 24);
    ctx.fill();
  }

  function drawTop() {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WIDTH, 94);
    ctx.clip();
    drawRival(ctx, level, 92, 58, 1, mood, clock);
    ctx.restore();
    const r = RIVALS[level];
    box(212, 7, 140, 42, 10, 'rgba(60,32,8,.74)');
    text(r.name, 221, 25, 14, '#ffedc4', 'left', 900);
    text(`分數 × ${r.times}`, 343, 25, 12, '#ffcf6b', 'right');
    if (me) {
      text(me > 0 ? '你是紅色' : '你是黑色', 221, 42, 13, me > 0 ? '#ffa99c' : '#ffffff', 'left', 900);
      text(`${total(me).n} 比 ${total(-me).n}`, 343, 42, 13, '#ffedc4', 'right');
    } else text('先翻一顆決定顏色', 221, 42, 12, '#ffedc4', 'left');
    if (talk) bubble(talk.str, 134, 56);
    else if (phase === 'play' && !ending) bubble(myTurn ? (me ? '換你了' : '你先翻一顆') : '嗯…', 134, 56);
  }

  function drawBottom() {
    const y = 604;
    box(8, y, 246, 30, 9, 'rgba(60,32,8,.72)');
    const order = me < 0 ? '將士象車馬包卒' : '帥仕相俥傌炮兵';
    text('大', 17, y + 20, 12, '#ffcf6b', 'left');
    [...order].forEach((c, i) => {
      text(c, 43 + i * 25, y + 21, 16, me < 0 ? '#ffffff' : '#ffb1a4', 'center', 900);
      if (i < 6) text('›', 55.5 + i * 25, y + 20, 13, '#ffcf6b');
    });
    text('小', 246, y + 20, 12, '#ffcf6b', 'right');
    const on = hints > 0 && myTurn && !ending;
    box(264, y, 88, 30, 9, on ? '#2f7fd6' : '#7b7468');
    text(hint?.job ? '想一下…' : `提示 ${hints}`, 308, y + 21, 15, '#ffffff', 'center', 900);
  }

  function drawOver() {
    const k = Math.min(1, clock / 0.3);
    ctx.fillStyle = `rgba(35,18,4,${0.55 * k})`;
    ctx.fillRect(0, 94, WIDTH, HEIGHT);
    const h = 176 + ending.rows.length * 32;
    const y = 212 + (1 - ease(k)) * 60;
    box(38, y, 284, h, 18, '#fdebc8', '#8a5a24');
    label(ending.win > 0 ? '你贏了！' : ending.win < 0 ? '輸了…' : '平手', WIDTH / 2, y + 50, 38, ending.win > 0 ? '#ffe066' : '#ffffff');
    text(ending.why, WIDTH / 2, y + 80, 14, '#6d4a26');
    ending.rows.forEach(([name, v], i) => {
      if (clock < 0.45 + i * 0.22) return;
      text(name, 64, y + 114 + i * 32, 17, '#4a2608', 'left');
      text(`+${v}`, 296, y + 114 + i * 32, 18, '#b0411e', 'right', 900);
    });
    const done = 0.45 + ending.rows.length * 0.22;
    if (clock > done) {
      const s = Math.round(ending.sum * Math.min(1, (clock - done) / 0.4));
      if (s !== paid) {
        paid = s;
        if (clock - done < 0.4) sfx.tick();
      }
      ctx.fillStyle = '#c9a063';
      ctx.fillRect(62, y + 98 + ending.rows.length * 32, 236, 2);
      text('總分', 64, y + 134 + ending.rows.length * 32, 20, '#4a2608', 'left', 900);
      text(String(s), 296, y + 136 + ending.rows.length * 32, 27, '#c4161c', 'right', 900);
    }
    if (clock > 1.8) text('點一下看成績', WIDTH / 2, y + h + 30, 16, '#fff3d2');
  }

  function render() {
    if (!dirty) return;
    dirty = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(table, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (phase === 'pick') {
      drawPick();
      return;
    }
    drawTop();
    drawSides();
    drawBoard();
    drawBottom();
    for (const n of notes) {
      const k = n.t < 0.14 ? 0.5 + (n.t / 0.14) * 0.6 : 1;
      ctx.globalAlpha = Math.min(1, (n.life - n.t) / 0.35);
      label(n.str, n.x, n.y - n.t * 16, n.size, n.color, k);
      ctx.globalAlpha = 1;
    }
    if (phase === 'over') drawOver();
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
      dirty = true;
      loop.resume();
    },
    destroy() {
      loop.stop();
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.remove();
    },
    handleInput
  };
}
