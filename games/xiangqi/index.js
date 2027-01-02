import { createRetroCanvas, fitCanvasToContainer } from '../_shared/canvas.js';
import { createLabels } from '../_shared/label.js';
import { createGameLoop } from '../_shared/loop.js';
import { sfx } from '../_shared/sfx.js';
import { createSheet } from '../_shared/sheet.js';
import { createPieces, drawRival } from '../dark-chess/table.js';
import { drawRoom } from './art.js';
import { think, weakSpots } from './brain.js';
import { CELLS, COLS, inCheck, judgeRepeat, kingOf, legalMoves, listMoves, NAME, newBoard, noForce, notation, QUIET_LIMIT, ROWS } from './rules.js';

/**
 * 大盤象棋 (Xiangqi)
 * - 三位對手：隔壁小弟（×1）、廟口阿伯（×2）、公園棋王（×3），也可以兩個人用同一台玩
 * - 規則在 rules.js、電腦對手在 brain.js（由 worker.js 在背景執行）、背景在 art.js
 */
export function createXiangqiGame(context) {
  const { container, onScore, onGameOver } = context;
  const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
  const POINTS = [0, 10, 45, 40, 90, 20, 20, 0];
  const HELP = 3; // 悔棋和提示各幾次
  const RIVALS = [
    { name: '隔壁小弟', tag: '簡單', times: 1, about: '剛學會，常常會看漏', hi: '大盤我也會喔！', take: ['吃掉囉！', '這顆我的！'], ouch: ['啊！我沒看到…', '等一下啦'], check: '將軍！快跑！', win: '我贏了！請我吃冰！', lose: '我要回家練習了…' },
    { name: '廟口阿伯', tag: '普通', times: 2, about: '下了三十年，不好騙', hi: '少年欸，來一盤！', take: ['這顆我收下', '多謝啦！'], ouch: ['哎呀，看走眼', '夭壽喔'], check: '將軍啦！', win: '薑還是老的辣！', lose: '後生可畏啊！' },
    { name: '公園棋王', tag: '高手', times: 3, about: '會往後想好幾步', hi: '起手無回，請。', take: ['在我算計中', '承讓了'], ouch: ['喔？有意思', '這步不錯'], check: '將軍。', win: '再練十年吧。', lose: '好棋！我服了。' }
  ];

  // ==================== 版面 ====================
  function measure() {
    const cw = container.clientWidth || 360;
    const ch = container.clientHeight || 640;
    if (cw > ch * 1.05) {
      return {
        wide: true, W: 960, H: 640, cell: 63, bx: 50, by: 36.5, pad: 30, r: 29, mx: 302, my: 320,
        lost: { x: 622, y: 142, r: 9.5, gap: 20 }, mine: { x: 622, y: 452, r: 9.5, gap: 20 },
        buttons: [[608, 478, 162, 50], [780, 478, 162, 50], [608, 538, 334, 46]]
      };
    }
    const H = Math.round(Math.min(760, Math.max(640, (360 * ch) / cw)) / 10) * 10;
    const e = H - 640;
    const by = 124 + e * 0.3;
    return {
      wide: false, W: 360, H, cell: 40, bx: 20, by, pad: 19, r: 18, mx: 180, my: by + 180,
      lost: { x: 18, y: 92 + e * 0.22, r: 9, gap: 19 }, mine: { x: 18, y: by + 394 + e * 0.08, r: 9, gap: 19 },
      status: by + 424 + e * 0.15,
      buttons: [0, 1, 2].map((i) => [9 + i * 116, 566 + e * 0.6, 110, 44 + e * 0.05])
    };
  }
  let L = measure();
  const { canvas, ctx } = createRetroCanvas(container, L.W, L.H);
  const scale = canvas.width / L.W;
  canvas.style.webkitTapHighlightColor = 'transparent';
  const label = createLabels(ctx, scale, '#3a0f05');
  const piece = createPieces(scale);
  const paintRoom = (v) => createSheet(v.W, v.H, scale, (g) => drawRoom(g, v));
  let room = paintRoom(L);

  /** 視窗大小變了：換成適合的版面，棋局不會中斷 */
  function relayout() {
    const v = measure();
    if (v.W === L.W && v.H === L.H) return;
    L = v;
    canvas.width = Math.round(L.W * scale);
    canvas.height = Math.round(L.H * scale);
    fitCanvasToContainer(canvas, container);
    room = paintRoom(L);
    press = null;
    notes = [];
    flying = [];
    dirty = true;
    canvas.refreshSoon?.();
  }

  // ==================== 狀態 ====================
  let phase = 'pick'; // pick 選對手 → play → over
  let paused = false;
  let stopped = false; // 已經交出成績
  let two = false; // 兩個人用同一台
  let level = 1;
  let first = true; // 我先走（紅）
  let me = 1;
  let clock = 0;
  let board = newBoard();
  let side = 1;
  let log = []; // { m, took, name, side }
  let marks = [];
  let quiet = 0;
  let legal = [];
  let sel = -1;
  let targets = [];
  let weak = [];
  let cursor = 67;
  let menuAt = 1;
  let usingKeys = false;
  let hover = -1;
  let undos = HELP;
  let hints = HELP;
  let hint = null; // { from, to, why }
  let sure = null; // 等第二次確認的按鈕 { id, t }
  let move = null;
  let flying = [];
  let notes = [];
  let wait = 0;
  let job = null; // 電腦或提示正在想
  let jobId = 0;
  let talk = null;
  let mood = 'calm';
  let moodT = 0;
  let ending = null;
  let press = null;
  let dirty = true;
  let stale = 0;
  let paid = -1;
  let buttons = [];

  const times = () => RIVALS[level].times;
  const flipped = () => !two && me < 0;
  const spot = (i) => {
    const k = flipped() ? CELLS - 1 - i : i;
    return { x: L.bx + (k % COLS) * L.cell, y: L.by + ((k / COLS) | 0) * L.cell };
  };
  const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const oneOf = (list) => list[Math.floor(Math.random() * list.length)];
  const note = (str, color, size = 30, life = 1.3, dy = 0) => notes.push({ str, color, size, t: 0, life, dy });
  const myTurn = () => two || side === me;
  const busy = () => !!move || wait > 0;
  const points = () => (two ? 0 : log.reduce((s, q) => s + (q.side === me && q.took ? POINTS[Math.abs(q.took)] : 0), 0) * times());
  const sideName = (s) => (s > 0 ? '紅方' : '黑方');
  const open = () => phase === 'play' && !ending && !paused;

  function say(str, face, life = 2.4) {
    if (two) return;
    talk = { str, t: 0, life };
    if (face) {
      mood = face;
      moodT = 1.6;
    }
  }

  // ==================== 電腦對手（背景執行） ====================
  let worker = null;
  let workerBad = false;

  function ask(kind, lv, ms, need) {
    const id = ++jobId;
    job = { id, kind, lv, ms, need, t: 0, got: undefined };
    const moves = log.map((q) => q.m);
    if (!workerBad && !worker && typeof Worker !== 'undefined') {
      try {
        worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => {
          if (job && data.id === job.id) job.got = data.move;
        };
        worker.onerror = () => {
          workerBad = true;
          worker?.terminate();
          worker = null;
          if (job && job.got === undefined) job.local = true;
        };
      } catch {
        workerBad = true;
      }
    }
    if (worker) worker.postMessage({ id, moves, level: lv, ms });
    else job.local = true;
  }

  function dropJob() {
    job = null;
    jobId++;
  }

  // ==================== 流程 ====================
  function resetGame() {
    phase = 'pick';
    clock = 0;
    dropJob();
    talk = ending = press = move = hint = sure = null;
    notes = [];
    flying = [];
    log = [];
    sel = -1;
    targets = [];
    wait = 0;
    dirty = true;
    onScore(0);
  }

  function begin(n) {
    two = n === 3;
    if (!two) level = n;
    me = two || first ? 1 : -1;
    phase = 'play';
    clock = 0;
    undos = hints = HELP;
    ending = null;
    mood = 'calm';
    moodT = 0;
    talk = null;
    paid = -1;
    cursor = me > 0 ? 67 : 22;
    rebuild([]);
    say(RIVALS[level].hi, null, 3);
    note(two ? '紅方先走' : first ? '你是紅方，先走' : '你是黑方，後走', '#ffe9b8', L.wide ? 44 : 30, 1.8);
    wait = two || first ? 0 : 1;
    sfx.powerup();
    onScore(0);
  }

  const keyNow = () => `${board.join()}|${side}`;

  /** 從頭排一次，走到 list 的最後一步（悔棋也用這個） */
  function rebuild(list) {
    board = newBoard();
    side = 1;
    log = [];
    quiet = 0;
    marks = [{ key: keyNow(), check: false, side: -1 }];
    for (const m of list) apply(m);
    move = hint = sure = press = null;
    flying = [];
    dropJob();
    ready();
  }

  function apply(m) {
    const from = m >> 7;
    const to = m & 127;
    const q = { m, took: board[to], name: notation(board, from, to), side };
    board[to] = board[from];
    board[from] = 0;
    side = -side;
    q.check = inCheck(board, side);
    log.push(q);
    quiet = q.took ? 0 : quiet + 1;
    marks.push({ key: keyNow(), check: q.check, side: -side });
    return q;
  }

  /** 換人走之前先把可以走的棋算好 */
  function ready() {
    sel = -1;
    targets = [];
    legal = legalMoves(board, side);
    weak = !two && level === 0 && side === me ? weakSpots(board, me) : [];
  }

  function go(m) {
    const from = m >> 7;
    const to = m & 127;
    const p = board[from];
    const a = spot(from);
    const b = spot(to);
    const q = apply(m);
    move = { p, m, to, q, t: 0, far: Math.hypot(b.x - a.x, b.y - a.y) / L.cell, jump: Math.abs(p) === 2 && !!q.took };
    hint = sure = null;
    dropJob();
    ready();
    wait = q.check ? 0.75 : q.took ? 0.4 : 0.12;
    if (q.took) onScore(points());
  }

  function land() {
    const { q, to } = move;
    move = null;
    const byMe = two || q.side === me;
    sfx.knock(q.took ? 1 : 0.6, q.took ? 0.75 : 0.95);
    if (q.took) {
      const mineSide = two ? q.side > 0 : byMe;
      const slot = log.filter((x) => x.took && x.side === q.side).length - 1;
      const s = spot(to);
      flying.push({ p: q.took, x: s.x, y: s.y, slot, mine: mineSide, t: 0 });
      const big = POINTS[Math.abs(q.took)] >= 40;
      if (!two && byMe) {
        notes.push({ str: `+${POINTS[Math.abs(q.took)] * times()}`, color: '#ffe066', size: L.wide ? 30 : 22, t: 0, life: 1.1, x: s.x, y: s.y - L.r });
        sfx.coin();
        if (big || Math.random() < 0.35) say(oneOf(RIVALS[level].ouch), 'sad');
      } else if (!two) {
        sfx.hit();
        if (big || Math.random() < 0.35) say(oneOf(RIVALS[level].take), 'happy');
      }
    }
    ending = verdict();
    if (ending) return;
    if (q.check) {
      note('將軍！', '#ff6a4d', L.wide ? 76 : 52, 1.15);
      sfx.drum();
      if (!byMe) say(RIVALS[level].check, 'happy');
    }
    const again = judgeRepeat(marks, 2);
    if (again !== null && q.side === side * -1) {
      if (again === -q.side && byMe) note('一直將軍算犯規，要換一步', '#ffffff', L.wide ? 28 : 20, 2.4, 60);
      else if (again === 0) note('同樣的盤面再出現一次就和棋', '#ffffff', L.wide ? 28 : 20, 2.2, 60);
    }
    if (quiet === QUIET_LIMIT - 20) note('再 10 回合沒有吃子就和棋', '#ffffff', L.wide ? 28 : 20, 2.2, 60);
  }

  /** win：1 紅贏、-1 黑贏、0 和棋 */
  function verdict() {
    if (!legal.length) return { win: -side, why: inCheck(board, side) ? '將死！' : '困斃，沒有棋可以走', t: 0 };
    const j = judgeRepeat(marks);
    if (j === 0) return { win: 0, why: '同樣的盤面出現三次', t: 0 };
    if (j) return { win: j, why: `${sideName(-j)}一直將軍，犯規`, t: 0 };
    if (noForce(board)) return { win: 0, why: '雙方都沒有棋能進攻了', t: 0 };
    if (quiet >= QUIET_LIMIT) return { win: 0, why: `${QUIET_LIMIT / 2} 回合沒有吃子`, t: 0 };
    return null;
  }

  function finishMatch() {
    phase = 'over';
    clock = 0;
    sure = null;
    const rounds = Math.ceil(log.length / 2);
    ending.rounds = rounds;
    if (two) {
      ending.rows = [];
      ending.sum = 0;
      sfx.win();
      if (ending.win) sfx.cheer();
      return;
    }
    const k = times();
    const won = ending.win === me;
    const rows = [['吃掉的棋', points()]];
    if (won) {
      rows.push(['贏了這盤', 1000 * k]);
      const quick = Math.max(0, 100 - rounds) * 5 * k;
      if (quick) rows.push([`${rounds} 回合獲勝`, quick]);
      const saved = (undos + hints) * 50 * k;
      if (saved) rows.push(['沒用完的悔棋和提示', saved]);
    } else if (!ending.win) rows.push(['和棋', 300 * k]);
    ending.rows = rows;
    ending.sum = rows.reduce((s, r) => s + r[1], 0);
    onScore(ending.sum);
    talk = null;
    say(won ? RIVALS[level].lose : ending.win ? RIVALS[level].win : '不錯，再來一盤！', won ? 'sad' : 'happy', 99);
    moodT = 99;
    if (won) {
      sfx.win();
      sfx.cheer();
    } else sfx.hurt();
  }

  function finish() {
    stopped = true;
    loop.stop();
    const r = RIVALS[level];
    const how = ending.win === me ? `贏了${r.name}` : ending.win ? `輸給${r.name}` : `和${r.name}平手`;
    onGameOver(ending.sum, `${how} · ${ending.rounds} 回合`);
  }

  // ==================== 每一格 ====================
  function update(dt) {
    clock += dt;
    const lively = !!move || flying.length || notes.length || sel >= 0 || press || hint || job || phase !== 'play' || ending || log.at(-1)?.check;
    if (talk && (talk.t += dt) > talk.life) talk = null;
    if (moodT > 0 && (moodT -= dt) <= 0) mood = 'calm';
    for (const n of notes) n.t += dt;
    notes = notes.filter((n) => n.t < n.life);
    for (const f of flying) f.t += dt / 0.45;
    flying = flying.filter((f) => f.t < 1);
    if (sure && (sure.t += dt) > 3) sure = null;
    if (move) {
      move.t += dt / (0.2 + Math.min(0.16, move.far * 0.022));
      if (move.t >= 1) land();
    } else if (wait > 0) wait = Math.max(0, wait - dt);
    if (phase === 'play') {
      if (ending) {
        if (!busy() && (ending.t += dt) > 0.6) finishMatch();
      } else if (job) runJob(dt);
      else if (!myTurn() && !busy()) {
        ask('rival', level, 1500, 0.45 + Math.random() * 0.5);
        if (moodT <= 0) mood = 'think';
      }
    } else if (phase === 'over' && !two && clock > 20) finish();
    // 沒有東西在動時不用每一格都重畫，手機比較省電
    stale += dt;
    if (lively || stale > 0.09) {
      dirty = true;
      stale = 0;
    }
  }

  function runJob(dt) {
    job.t += dt;
    if (job.got === undefined && (job.local || job.t > 9)) {
      // 背景不能用就直接在這裡想，時間短一點
      job.local = false;
      job.got = think(log.map((q) => q.m), job.lv, 160).move;
    }
    if (job.got === undefined || job.t < job.need || busy()) return;
    const { kind, got } = job;
    dropJob();
    if (mood === 'think') mood = 'calm';
    if (!got || !legal.includes(got)) return;
    if (kind === 'rival') go(got);
    else showHint(got);
  }

  // ==================== 悔棋、提示、認輸 ====================
  function askHint() {
    if (!open() || two || !myTurn() || busy() || hint || job) return;
    if (!hints) {
      note('提示用完了', '#ffffff', 26, 1, 60);
      return;
    }
    hints--;
    sfx.blip();
    ask('hint', 2, 900, 0);
  }

  function showHint(m) {
    const from = m >> 7;
    const to = m & 127;
    const keep = board[to];
    board[to] = board[from];
    board[from] = 0;
    const check = inCheck(board, -side);
    board[from] = board[to];
    board[to] = keep;
    const scared = inCheck(board, side);
    const why = keep ? `可以吃掉${NAME[keep]}` : scared ? '先躲開將軍' : check ? '可以將軍' : weakSpots(board, side).includes(from) ? '這顆快被吃了，先跑' : '這樣走比較好';
    hint = { from, to, why };
    choose(from);
  }

  function undo() {
    if (!open() || move || job?.kind === 'hint') return;
    const n = two ? log.length - 1 : side === me ? log.length - 2 : log.length - 1;
    if (n < 0 || (!two && !log.slice(n).some((q) => q.side === me))) {
      note('還沒有棋可以悔', '#ffffff', 24, 1, 60);
      return;
    }
    if (!two) {
      if (!undos) {
        note('悔棋用完了', '#ffffff', 26, 1, 60);
        return;
      }
      undos--;
    }
    rebuild(log.slice(0, n).map((q) => q.m));
    wait = 0.15;
    mood = 'calm';
    talk = null;
    sfx.knock(0.4, 1.4);
    onScore(points());
  }

  /** 認輸、和棋要按兩次才算 */
  function confirm(id) {
    if (!open()) return;
    sfx.blip();
    if (sure?.id !== id) {
      sure = { id, t: 0 };
      return;
    }
    dropJob();
    move = null;
    wait = 0;
    ending = id === 'draw' ? { win: 0, why: '雙方同意和棋', t: 0 } : { win: two ? -side : -me, why: `${two ? sideName(side) : '你'}認輸了`, t: 0 };
  }

  // ==================== 操作 ====================
  function choose(i) {
    sel = i;
    targets = legal.filter((m) => m >> 7 === i).map((m) => m & 127);
    dirty = true;
  }

  const clear = () => {
    sel = -1;
    targets = [];
  };

  function touch(i) {
    if (!open() || !myTurn() || busy()) return;
    if (sel >= 0 && targets.includes(i)) {
      go((sel << 7) | i);
      return;
    }
    if (board[i] * side > 0) {
      if (sel === i) clear();
      else {
        choose(i);
        sfx.blip();
        if (!targets.length) note('這顆現在不能動', '#ffffff', L.wide ? 26 : 20, 1, 60);
      }
      return;
    }
    if (sel >= 0) {
      const all = [];
      const n = listMoves(board, side, all);
      if (all.slice(0, n).includes((sel << 7) | i)) {
        note(inCheck(board, side) ? '正在被將軍，要先解圍' : '這樣走會被將軍', '#ffffff', L.wide ? 28 : 21, 1.4, 60);
        sfx.tick();
      }
    }
    clear();
  }

  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * L.W, y: ((e.clientY - r.top) / r.height) * L.H };
  };
  function cellAt(x, y) {
    const c = Math.round((x - L.bx) / L.cell);
    const r = Math.round((y - L.by) / L.cell);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return -1;
    const k = r * COLS + c;
    return flipped() ? CELLS - 1 - k : k;
  }
  const buttonAt = (x, y) => buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);

  function pressButton(id) {
    if (id === 'undo') undo();
    else if (id === 'hint') askHint();
    else if (id === 'resign' || id === 'draw') confirm(id);
    else if (id === 'score') finish();
    else if (id === 'again') begin(3);
    else if (id === 'menu') resetGame();
    else if (id === 'red' || id === 'black') {
      first = id === 'red';
      sfx.blip();
    } else if (id.startsWith('rival')) begin(Number(id.slice(5)));
    dirty = true;
  }

  function onDown(e) {
    if (e.button > 0 || paused) return;
    e.preventDefault?.();
    usingKeys = false;
    const { x, y } = toLocal(e);
    const b = buttonAt(x, y);
    if (b) {
      if (phase === 'play' || clock > (phase === 'over' ? 0.8 : 0.25)) pressButton(b.id);
      return;
    }
    if (phase !== 'play') return;
    sure = null;
    const i = cellAt(x, y);
    if (i < 0) {
      clear();
      return;
    }
    if (open() && myTurn() && !busy() && board[i] * side > 0) {
      const again = sel === i;
      if (!again) touch(i);
      press = { id: e.pointerId, i, x, y, nx: x, ny: y, again, drag: false };
      canvas.setPointerCapture?.(e.pointerId);
    } else touch(i);
  }

  function onMove(e) {
    const { x, y } = toLocal(e);
    if (press && e.pointerId === press.id) {
      if (Math.hypot(x - press.x, y - press.y) > L.cell * 0.3) press.drag = true;
      press.nx = x;
      press.ny = y;
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const i = phase === 'play' ? cellAt(x, y) : -1;
    const can = open() && myTurn() && !busy() && i >= 0 && (board[i] * side > 0 || targets.includes(i));
    hover = can ? i : -1;
    canvas.style.cursor = can || buttonAt(x, y) ? 'pointer' : 'default';
  }

  function onUp(e) {
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    press = null;
    dirty = true;
    if (e.type === 'pointercancel') return;
    if (p.drag) {
      const i = cellAt(p.nx, p.ny);
      if (i >= 0 && i !== p.i && !(board[i] * side > 0)) {
        touch(i);
      }
    } else if (p.again) clear();
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  function onKey(e) {
    if (e.repeat || paused || phase !== 'play') return;
    if (e.code === 'KeyH') askHint();
    else if (e.code === 'KeyU') undo();
  }
  window.addEventListener('keydown', onKey);

  function handleInput(action, pressed) {
    if (!pressed || paused) return;
    usingKeys = true;
    dirty = true;
    if (phase === 'pick') {
      if (action === 'up') menuAt = (menuAt + 3) % 4;
      else if (action === 'down') menuAt = (menuAt + 1) % 4;
      else if (action === 'left') first = true;
      else if (action === 'right') first = false;
      else if (action === 'action' && clock > 0.25) begin(menuAt);
      if (action !== 'action') sfx.blip();
      return;
    }
    if (phase === 'over') {
      if (action === 'action' && clock > 0.8) pressButton(two ? 'again' : 'score');
      return;
    }
    if (action === 'action') {
      touch(cursor);
      return;
    }
    const f = flipped() ? -1 : 1;
    const c = (cursor % COLS) + (action === 'left' ? -f : action === 'right' ? f : 0);
    const r = ((cursor / COLS) | 0) + (action === 'up' ? -f : action === 'down' ? f : 0);
    if (c >= 0 && c < COLS && r >= 0 && r < ROWS) cursor = r * COLS + c;
  }

  // ==================== 畫面 ====================
  function text(str, x, y, size, color, align = 'center', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function box(x, y, w, h, r, fill, line, width = 2) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (line) {
      ctx.strokeStyle = line;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function button(id, str, x, y, w, h, color, on = true, size = 17) {
    box(x, y + 3, w, h, 11, 'rgba(20,6,0,.45)');
    box(x, y, w, h, 11, on ? color : '#75655a');
    if (on) box(x + 3, y + 2, w - 6, h * 0.36, 8, 'rgba(255,255,255,.2)');
    text(str, x + w / 2, y + h / 2 + size * 0.36, size, on ? '#ffffff' : '#cbbfb4', 'center', 900);
    buttons.push({ id, x, y, w, h });
  }

  function drawPick() {
    ctx.fillStyle = L.wide ? 'rgba(38,14,5,.84)' : 'rgba(38,14,5,.66)';
    ctx.fillRect(0, 0, L.W, L.H);
    const ox = (L.W - 360) / 2;
    const top = (L.H - 640) * 0.4;
    label('大盤象棋', ox + 180, top + 64, 46, '#ffe2a0');
    text('想跟誰下棋？對手越強，分數越高', ox + 180, top + 96, 15, '#fff2d6');
    RIVALS.forEach((r, i) => {
      const x = ox + 20;
      const y = top + 112 + i * 104;
      const on = usingKeys && menuAt === i;
      box(x, y + 4, 320, 94, 15, 'rgba(20,6,0,.5)');
      box(x, y, 320, 94, 15, on ? '#fff3cf' : '#fbe3b8', on ? '#e2582c' : '#a5692c', on ? 4 : 2);
      box(x + 8, y + 8, 84, 78, 10, ['#bfe3c4', '#ffd08f', '#b9d1e8'][i]);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + 8, y + 8, 84, 78, 10);
      ctx.clip();
      drawRival(ctx, i, x + 50, y + 54, 0.94, 'calm', clock + i);
      ctx.restore();
      text(r.name, x + 106, y + 34, 22, '#4a2608', 'left', 900);
      box(x + 248, y + 15, 58, 25, 12, ['#4d9a57', '#dd8420', '#c23a2b'][i]);
      text(r.tag, x + 277, y + 33, 14, '#ffffff', 'center', 900);
      text(r.about, x + 106, y + 57, 14, '#6d4a26', 'left');
      text(`分數 × ${r.times}`, x + 106, y + 80, 15, '#b0411e', 'left', 900);
      buttons.push({ id: `rival${i}`, x, y, w: 320, h: 94 });
    });
    const y = top + 434;
    text('跟電腦下時，誰先走？', ox + 180, y + 12, 15, '#fff2d6');
    [['red', '我先走（紅）', first, '#c4281e'], ['black', '對手先（我黑）', !first, '#33302e']].forEach(([id, str, on, color], i) => {
      const x = ox + 20 + i * 164;
      box(x, y + 22, 156, 42, 11, on ? color : 'rgba(255,240,210,.14)', on ? '#ffe2a0' : 'rgba(255,240,210,.35)', on ? 3 : 1.5);
      text(`${on ? '✓ ' : ''}${str}`, x + 78, y + 49, 16, on ? '#ffffff' : '#e5cfae', 'center', 900);
      buttons.push({ id, x, y: y + 22, w: 156, h: 42 });
    });
    button('rival3', '兩個人用同一台玩（不計分）', ox + 20, y + 84, 320, 48, '#2f7fd6', true, 17);
    if (usingKeys && menuAt === 3) box(ox + 17, y + 81, 326, 54, 13, null, '#fff3cf', 4);
    if (usingKeys) text('上下選對手，左右選誰先走，空白鍵開始', ox + 180, y + 158, 13, '#ffeecb');
  }

  function strip(s, list, isMine) {
    const air = flying.filter((f) => f.mine === isMine).length + (move?.q.took && (two ? move.q.side > 0 : move.q.side === me) === isMine ? 1 : 0);
    for (let i = 0; i < list.length - air; i++) piece(ctx, list[i], s.x + i * s.gap, s.y, s.r);
  }
  const taken = (isMine) => log.filter((q) => q.took && (two ? q.side > 0 : q.side === me) === isMine).map((q) => q.took);

  function ring(i, color, w) {
    const { x, y } = spot(i);
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(x, y, L.r + w * 0.6, 0, 7);
    ctx.stroke();
  }

  /** 四個角的框，標出剛才那一步 */
  function corners(i, color) {
    const { x, y } = spot(i);
    const d = L.cell * 0.47;
    const n = L.cell * 0.17;
    ctx.strokeStyle = color;
    ctx.lineWidth = L.cell * 0.065;
    ctx.beginPath();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        ctx.moveTo(x + sx * d, y + sy * (d - n));
        ctx.lineTo(x + sx * d, y + sy * d);
        ctx.lineTo(x + sx * (d - n), y + sy * d);
      }
    }
    ctx.stroke();
  }

  function drawGame() {
    const beat = 0.5 + 0.5 * Math.sin(clock * 6);
    const last = log.at(-1);
    if (last) {
      corners(last.m >> 7, 'rgba(30,110,200,.75)');
      corners(last.m & 127, 'rgba(30,110,200,.95)');
    }
    const held = press?.drag ? press.i : -1;
    for (let i = 0; i < CELLS; i++) {
      const p = board[i];
      if (!p || i === held || (move && move.to === i)) continue;
      const { x, y } = spot(i);
      piece(ctx, p, x, y, L.r, sel === i ? { lift: L.r * (0.16 + beat * 0.08), zoom: 1.05 } : hover === i ? { lift: L.r * 0.1 } : undefined);
    }
    if (last?.check && !move) {
      const k = kingOf(board, side);
      ring(k, `rgba(232,38,26,${0.55 + beat * 0.45})`, L.r * 0.17);
    }
    for (const i of open() && !busy() ? weak : []) {
      const { x, y } = spot(i);
      ctx.fillStyle = '#e8352a';
      ctx.beginPath();
      ctx.arc(x + L.r * 0.74, y - L.r * 0.74, L.r * 0.36, 0, 7);
      ctx.fill();
      text('!', x + L.r * 0.74, y - L.r * 0.5, L.r * 0.62, '#ffffff', 'center', 900);
    }
    if (sel >= 0 && !move) {
      ring(sel, '#1f8f3c', L.r * 0.15);
      for (const i of targets) {
        if (board[i]) ring(i, `rgba(226,40,30,${0.6 + beat * 0.4})`, L.r * 0.18);
        else {
          const { x, y } = spot(i);
          ctx.fillStyle = '#fff6df';
          ctx.beginPath();
          ctx.arc(x, y, L.cell * 0.19, 0, 7);
          ctx.fill();
          ctx.fillStyle = `rgba(24,140,54,${0.75 + beat * 0.25})`;
          ctx.beginPath();
          ctx.arc(x, y, L.cell * 0.145, 0, 7);
          ctx.fill();
        }
      }
    }
    if (hint) arrow(spot(hint.from), spot(hint.to));
    if (usingKeys && myTurn() && !ending) corners(cursor, '#ffffff');
    if (held >= 0) piece(ctx, board[held], press.nx, press.ny, L.r, { lift: L.r * 0.5, zoom: 1.14 });
    if (move) {
      const t = ease(move.t);
      const a = spot(move.m >> 7);
      const b = spot(move.to);
      if (move.q.took) piece(ctx, move.q.took, b.x, b.y, L.r);
      piece(ctx, move.p, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, L.r, { lift: Math.sin(t * Math.PI) * L.r * (move.jump ? 1.7 : 0.5), zoom: 1.07 });
    }
    for (const f of flying) {
      const t = ease(f.t);
      const s = f.mine ? L.mine : L.lost;
      piece(ctx, f.p, f.x + (s.x + f.slot * s.gap - f.x) * t, f.y + (s.y - f.y) * t, L.r, { zoom: 1 + (s.r / L.r - 1) * t, lift: Math.sin(t * Math.PI) * 30 });
    }
  }

  function arrow(a, b) {
    const k = Math.atan2(b.y - a.y, b.x - a.x);
    const s = L.cell / 40;
    ctx.strokeStyle = ctx.fillStyle = 'rgba(30,110,240,.92)';
    ctx.lineWidth = 5.5 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x + Math.cos(k) * 12 * s, a.y + Math.sin(k) * 12 * s);
    ctx.lineTo(b.x - Math.cos(k) * 14 * s, b.y - Math.sin(k) * 14 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x - Math.cos(k) * 2 * s, b.y - Math.sin(k) * 2 * s);
    ctx.lineTo(b.x - Math.cos(k - 0.55) * 18 * s, b.y - Math.sin(k - 0.55) * 18 * s);
    ctx.lineTo(b.x - Math.cos(k + 0.55) * 18 * s, b.y - Math.sin(k + 0.55) * 18 * s);
    ctx.fill();
  }

  function status() {
    if (ending) return ending.why;
    if (job?.kind === 'hint') return '幫你想一下…';
    if (hint) return hint.why;
    const danger = log.at(-1)?.check && !move;
    if (two) return `換${sideName(side)}走${danger ? '，正在被將軍！' : ''}`;
    if (!myTurn()) return `${RIVALS[level].name}在想…`;
    return danger ? '被將軍了！快解圍' : `換你走（${me > 0 ? '紅' : '黑'}棋）`;
  }

  function bubble(str, x, y, max) {
    ctx.font = `700 14px ${FONT}`;
    const w = Math.min(max, (ctx.measureText(str)?.width || str.length * 14) + 22);
    ctx.fillStyle = '#fffdf4';
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 9);
    ctx.lineTo(x - 9, y + 18);
    ctx.lineTo(x + 3, y + 21);
    ctx.fill();
    box(x, y, w, 30, 11, '#fffdf4');
    text(str, x + w / 2, y + 20, 14, '#4a2c0f');
  }

  /** 對手的半身像和名字；兩人同桌時改成顯示輪到誰 */
  function drawHead(x, y, w, h) {
    box(x, y, w, h, 13, 'rgba(30,10,2,.55)', 'rgba(255,215,150,.28)', 1.5);
    if (two) {
      const r = h * 0.3;
      for (const [s, cx] of [[1, x + w * 0.25], [-1, x + w * 0.75]]) {
        const on = side === s && !ending;
        if (on) box(cx - w * 0.22, y + 6, w * 0.44, h - 12, 10, 'rgba(255,214,120,.3)', '#ffd76b', 2.5);
        piece(ctx, 7 * s, cx - w * 0.1, y + h / 2, Math.round(r));
        text(sideName(s), cx + w * 0.07, y + h / 2 + 6, 17, on ? '#ffffff' : '#c9ad8d', 'center', 900);
      }
      return;
    }
    const r = RIVALS[level];
    box(x + 6, y + 6, h - 12, h - 12, 9, ['#bfe3c4', '#ffd08f', '#b9d1e8'][level]);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 6, y + 6, h - 12, h - 12, 9);
    ctx.clip();
    drawRival(ctx, level, x + h / 2, y + h * 0.56, h / 92, mood, clock);
    ctx.restore();
    text(r.name, x + h + 6, y + 23, 16, '#ffe9c0', 'left', 900);
    text(`分數 × ${r.times}`, x + w - 12, y + 23, 13, '#ffcf6b', 'right', 900);
    if (talk) bubble(talk.str, x + h + 12, y + h - 42, w - h - 20);
    else if (job?.kind === 'rival' || (!myTurn() && !ending)) bubble('嗯…'.slice(0, 1 + Math.floor(clock * 3) % 3), x + h + 12, y + h - 42, 90);
  }

  function drawRecord(x, y, w, h) {
    box(x, y, w, h, 11, 'rgba(255,240,208,.93)', '#a5692c', 2);
    text('棋譜', x + 14, y + 22, 14, '#8a4f1f', 'left', 900);
    text('紅', x + w * 0.42, y + 22, 14, '#c4161c', 'center', 900);
    text('黑', x + w * 0.78, y + 22, 14, '#1c1a1a', 'center', 900);
    const lines = Math.floor((h - 36) / 21);
    const rounds = Math.ceil(log.length / 2);
    const from = Math.max(0, rounds - lines);
    for (let k = from; k < rounds; k++) {
      const yy = y + 45 + (k - from) * 21;
      if (k === rounds - 1) {
        ctx.fillStyle = 'rgba(255,190,80,.35)';
        ctx.fillRect(x + 6, yy - 15, w - 12, 20);
      }
      text(`${k + 1}.`, x + 38, yy, 13, '#8a6a45', 'right');
      text(log[k * 2].name, x + w * 0.42, yy, 15, '#a8231a', 'center');
      if (log[k * 2 + 1]) text(log[k * 2 + 1].name, x + w * 0.78, yy, 15, '#2b2622', 'center');
    }
    if (!rounds) text('下了棋，這裡會記下每一步', x + w / 2, y + h / 2 + 10, 14, '#8a6a45');
  }

  function drawPanel() {
    const mine = taken(true);
    const lost = taken(false);
    const msg = status();
    const hot = !ending && !hint && log.at(-1)?.check && !move && (two || side === me);
    if (L.wide) {
      drawHead(606, 10, 338, 108);
      box(606, 124, 338, 36, 10, 'rgba(30,10,2,.42)');
      box(606, 168, 338, 40, 10, hot ? '#c8331f' : hint ? '#2468bd' : myTurn() && !ending ? '#2f7f46' : 'rgba(30,10,2,.55)');
      text(msg, 775, 195, 19, '#ffffff', 'center', 900);
      drawRecord(606, 216, 338, 212);
      box(606, 434, 338, 36, 10, 'rgba(30,10,2,.42)');
      if (!lost.length) text(two ? '黑方吃掉的棋' : '對手吃掉的棋', 775, 147, 13, 'rgba(255,233,200,.5)');
      if (!mine.length) text(two ? '紅方吃掉的棋' : '你吃掉的棋', 775, 457, 13, 'rgba(255,233,200,.5)');
      text(two ? 'U 悔棋　方向鍵＋空白鍵也能走' : 'U 悔棋　H 提示　方向鍵＋空白鍵也能走', 775, 612, 13, '#e8c9a0');
    } else {
      drawHead(4, 4, 352, 72);
      const y = L.status;
      const last = log.at(-1);
      text(msg, 12, y, 16, hot ? '#ff8f75' : hint ? '#9ccbff' : '#ffe9c0', 'left', 900);
      if (last) text(`上一步 ${last.name}`, 348, y, 14, '#e2bd8e', 'right');
    }
    strip(L.lost, lost, false);
    strip(L.mine, mine, true);
    const [a, b, c] = L.buttons;
    const can = open() && !move;
    button('undo', two ? '悔棋' : `悔棋 ${undos}`, ...a, '#a8642a', can && log.length > 0 && (two || undos > 0));
    if (two) button('draw', sure?.id === 'draw' ? '確定和棋？' : '和棋', ...b, sure?.id === 'draw' ? '#d07a12' : '#5b7a4c', open());
    else button('hint', `提示 ${hints}`, ...b, '#2f7fd6', can && myTurn() && hints > 0 && !job && !hint);
    button('resign', sure?.id === 'resign' ? '確定認輸？' : two ? `${sideName(side)}認輸` : '認輸', ...c, sure?.id === 'resign' ? '#d8281e' : '#7d4a3a', open());
  }

  function drawOver() {
    const k = Math.min(1, clock / 0.3);
    ctx.fillStyle = `rgba(30,10,2,${0.5 * k})`;
    ctx.fillRect(0, 0, L.W, L.H);
    const rows = ending.rows;
    const h = two ? 196 : 200 + rows.length * 31;
    const w = 300;
    const x = L.mx - w / 2;
    const y = Math.max(90, L.my - h / 2 - 20) + (1 - ease(k)) * 60;
    box(x, y + 6, w, h, 18, 'rgba(20,6,0,.5)');
    box(x, y, w, h, 18, '#fdebc8', '#a5692c', 3);
    const title = !ending.win ? '和棋' : two ? `${sideName(ending.win)}贏了！` : ending.win === me ? '你贏了！' : '輸了…';
    label(title, L.mx, y + 52, 38, !ending.win || (!two && ending.win !== me) ? '#ffffff' : '#ffe066');
    text(`${ending.why} · ${ending.rounds} 回合`, L.mx, y + 82, 14, '#6d4a26');
    if (two) {
      button('again', '再來一盤', x + 20, y + 112, 126, 50, '#2f7f46');
      button('menu', '回選單', x + 154, y + 112, 126, 50, '#a8642a');
      return;
    }
    rows.forEach(([name, v], i) => {
      if (clock < 0.4 + i * 0.18) return;
      text(name, x + 22, y + 114 + i * 31, 16, '#4a2608', 'left');
      text(`+${v}`, x + w - 22, y + 114 + i * 31, 18, '#b0411e', 'right', 900);
    });
    const done = 0.4 + rows.length * 0.18;
    const yy = y + 100 + rows.length * 31;
    ctx.fillStyle = '#c9a063';
    ctx.fillRect(x + 20, yy, w - 40, 2);
    if (clock > done) {
      const s = Math.round(ending.sum * Math.min(1, (clock - done) / 0.4));
      if (s !== paid) {
        paid = s;
        if (clock - done < 0.4) sfx.tick();
      }
      text('總分', x + 22, yy + 32, 19, '#4a2608', 'left', 900);
      text(String(s), x + w - 22, yy + 34, 26, '#c4161c', 'right', 900);
    }
    button('score', '看成績', x + 60, yy + 48, w - 120, 42, '#2f7f46');
  }

  function render() {
    // 暫停或結束時會被叫來補畫（顯示卡重新啟動後畫面是空的），一定要畫
    if (!dirty && !paused && !stopped) return;
    dirty = false;
    buttons = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(room, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (phase === 'pick') {
      drawPick();
      return;
    }
    drawPanel();
    drawGame();
    for (const n of notes) {
      const k = n.t < 0.14 ? 0.5 + (n.t / 0.14) * 0.6 : n.t < 0.22 ? 1.1 - ((n.t - 0.14) / 0.08) * 0.1 : 1;
      ctx.globalAlpha = Math.min(1, (n.life - n.t) / 0.3);
      label(n.str, n.x === undefined ? L.mx : Math.max(L.mx - L.cell * 4, Math.min(L.mx + L.cell * 4, n.x)), (n.y ?? L.my + n.dy) - n.t * 14, n.size, n.color, k);
      ctx.globalAlpha = 1;
    }
    if (phase === 'over') {
      buttons = [];
      drawOver();
    }
  }

  const watcher = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(relayout) : null;
  watcher?.observe(container);
  window.addEventListener('resize', relayout);

  const loop = createGameLoop({ update, render });

  return {
    start() {
      paused = stopped = false;
      resetGame();
      loop.start();
    },
    pause() {
      paused = true;
      press = null;
      loop.pause();
    },
    resume() {
      paused = false;
      dirty = true;
      loop.resume();
    },
    destroy() {
      loop.stop();
      worker?.terminate();
      worker = null;
      watcher?.disconnect();
      window.removeEventListener('resize', relayout);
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
