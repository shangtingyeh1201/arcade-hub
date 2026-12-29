/**
 * 霓虹貪食蛇的規則（不碰畫面，方便單獨測試）
 * - 三顆心：撞到掉一顆心、掉三節尾巴，然後自動轉向，閃爍時不會被自己擋住
 * - 快撞上時會頓一下，給玩家最後的轉向機會
 * - 六個場景輪流過關，各有不同的障礙
 */
export const STAGES = [
  { name: '青青草原', tip: '吃水果，別撞到圍籬' },
  { name: '水果果園', tip: '小心樹樁', rocks: 4 },
  { name: '墾丁沙灘', tip: '螃蟹會走來走去', rocks: 2, crabs: 2 },
  { name: '熱鬧夜市', tip: '鑽進洞裡，從另一個洞出來', bars: 2, holes: true },
  { name: '合歡山雪地', tip: '雪人很多，慢慢繞', rocks: 5, bars: 1 },
  { name: '霓虹銀河', tip: '這裡沒有牆，可以穿過去', rocks: 4, wrap: true }
];
export const FRUITS = ['mango', 'banana', 'strawberry', 'watermelon', 'waxapple', 'peach', 'persimmon'];
export const TIMES = { gold: 7, item: 10, slow: 6, magnet: 8, combo: 4.5, warn: 1.4, ghost: 2 };
const AREA = 252; // 每種螢幕的格子總數都差不多，排行榜才公平
const GRACE = 0.2;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** 依照可用的空間選格子排法：直的手機高一點，電腦寬一點 */
export function pickBoard(w, h, margin, hud) {
  let best = { cols: 14, rows: 18 };
  if (!(w > 0 && h > 0)) return best;
  let size = 0;
  for (let cols = 12; cols <= 21; cols++) {
    const rows = Math.round(AREA / cols);
    const cell = Math.min(w / (cols + margin), h / (rows + margin + hud));
    if (cell > size) {
      size = cell;
      best = { cols, rows };
    }
  }
  return best;
}

export function createCore({ cols, rows, rnd = Math.random }) {
  const s = {};
  const events = [];
  const emit = (type, more) => events.push({ type, ...more });
  const same = (a, b) => Boolean(a && b && a.x === b.x && a.y === b.y);
  const inside = (c) => c.x >= 0 && c.y >= 0 && c.x < cols && c.y < rows;
  const gap = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const near = (a, b, n) => Math.abs(a.x - b.x) <= n && Math.abs(a.y - b.y) <= n;
  const theme = () => STAGES[(s.stage - 1) % STAGES.length];
  const onBody = (c, from = 0) => s.snake.some((b, i) => i >= from && same(b, c));

  function reset() {
    const y = rows >> 1;
    const x = Math.max(3, (cols >> 1) - 2);
    Object.assign(s, {
      cols, rows, dir: { x: 1, y: 0 }, queue: [], grow: 0, acc: 0, grace: 0, waiting: false,
      snake: [0, 1, 2].map((i) => ({ x: x - i, y, dx: 1, dy: 0 })),
      fruits: [], gold: null, item: null, rocks: [], crabs: [], holes: null, wrap: false,
      hearts: 3, stage: 1, got: 0, need: 6, eaten: 0, score: 0, best: 3,
      combo: 0, comboLeft: 0, slow: 0, magnet: 0, ghost: 0, hold: 2.6, started: false, over: null
    });
    s.tail = { ...s.snake[2] };
    events.length = 0;
    addFruit();
    addFruit();
  }

  // ---------- 格子 ----------
  /** 往某個方向的下一格；銀河可以穿牆，夜市的洞會通到另一個洞 */
  function ahead(c, dx, dy) {
    let x = c.x + dx;
    let y = c.y + dy;
    if (s.wrap) {
      x = (x + cols) % cols;
      y = (y + rows) % rows;
    }
    if (s.holes?.open) {
      const i = s.holes.at.findIndex((h) => h.x === x && h.y === y);
      const to = i < 0 ? null : s.holes.at[1 - i];
      if (to && !onBody(to)) return { x: to.x, y: to.y, dx, dy, jump: true };
    }
    return { x, y, dx, dy };
  }
  function blockedBy(c, ghost = s.ghost > 0) {
    if (!inside(c)) return 'wall';
    if (s.rocks.some((r) => r.solid && same(r, c))) return 'rock';
    if (s.crabs.some((r) => r.solid && same(r, c))) return 'crab';
    // 沒長大時尾巴這一步會移走，走進尾巴原本的格子是安全的
    const last = s.snake.length - (s.grow > 0 ? 0 : 1);
    if (!ghost && s.snake.some((b, i) => i < last && same(b, c))) return 'self';
    return null;
  }
  /** 還沒有東西的格子裡抽一格 */
  function freeCell(ok = () => true) {
    const used = new Set();
    const put = (c) => c && used.add(c.y * cols + c.x);
    s.snake.forEach(put);
    [...s.fruits, s.gold, s.item, ...s.rocks, ...s.crabs, ...(s.holes?.at ?? [])].forEach(put);
    const list = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!used.has(y * cols + x) && ok({ x, y })) list.push({ x, y });
    return list.length ? list[Math.floor(rnd() * list.length)] : null;
  }
  const corner = (c) => (c.x === 0 || c.x === cols - 1) && (c.y === 0 || c.y === rows - 1);

  function addFruit() {
    const c = freeCell((p) => !corner(p) && gap(p, s.snake[0]) > 2) ?? freeCell();
    if (c) s.fruits.push({ ...c, kind: FRUITS[Math.floor(rnd() * FRUITS.length)], age: 0 });
  }

  // ---------- 關卡 ----------
  function setStage(n) {
    s.stage = n;
    s.got = 0;
    s.need = n === 1 ? 6 : 8;
    const t = theme();
    const lap = Math.floor((n - 1) / STAGES.length); // 第二輪開始障礙變多
    s.rocks = [];
    s.crabs = [];
    s.holes = null;
    s.wrap = Boolean(t.wrap);
    // 障礙之間、障礙和牆之間都留路，不會出現死巷
    const roomy = (p) => p.x > 1 && p.y > 1 && p.x < cols - 2 && p.y < rows - 2 && gap(p, s.snake[0]) > 4 &&
      !s.rocks.some((r) => near(r, p, 2)) && !s.crabs.some((r) => r.y === p.y) && !s.holes?.at.some((r) => near(r, p, 2));
    if (t.holes) {
      const a = freeCell((p) => roomy(p) && p.x > 2 && p.y > 2 && p.x < cols - 3 && p.y < rows - 3);
      const b = a && freeCell((p) => roomy(p) && p.x > 2 && p.y > 2 && p.x < cols - 3 && p.y < rows - 3 && gap(p, a) > 7);
      if (b) s.holes = { at: [a, b], age: 0, open: false };
    }
    for (let i = 0; i < (t.crabs ?? 0) + (t.crabs ? lap : 0); i++) {
      const c = freeCell(roomy);
      if (c) s.crabs.push({ ...c, px: c.x, py: c.y, dx: rnd() < 0.5 ? 1 : -1, wait: 0.5, age: 0, solid: false });
    }
    for (let i = 0; i < (t.bars ?? 0) + (t.bars ? lap : 0); i++) {
      const across = rnd() < 0.5;
      const trio = (p) => [-1, 0, 1].map((k) => ({ x: p.x + (across ? k : 0), y: p.y + (across ? 0 : k) }));
      const c = freeCell((p) => trio(p).every((q) => roomy(q) && !onBody(q) && ![...s.fruits, s.gold, s.item].some((f) => same(f, q))));
      if (c) s.rocks.push(...trio(c).map((q) => ({ ...q, age: 0, solid: false })));
    }
    for (let i = 0; i < (t.rocks ?? 0) + (t.rocks ? lap * 2 : 0); i++) {
      const c = freeCell(roomy);
      if (c) s.rocks.push({ ...c, age: 0, solid: false });
    }
  }
  /** 新障礙先閃一陣子才變硬；蛇在上面或正要經過就再等一下 */
  function harden(o, dt) {
    o.age += dt;
    if (o.solid || o.age < TIMES.warn || onBody(o)) return;
    const h = s.snake[0];
    if (gap(o, h) <= 2) return;
    o.solid = true;
  }
  function moveCrabs(dt) {
    for (const c of s.crabs) {
      harden(c, dt);
      c.wait -= dt;
      if (c.wait > 0) continue;
      c.wait = 0.5;
      c.px = c.x;
      const to = { x: c.x + c.dx, y: c.y };
      const h = s.snake[0];
      const front = [1, 2].map((k) => ({ x: h.x + s.dir.x * k, y: h.y + s.dir.y * k })); // 不突然擋在蛇的正前方
      if (!inside(to) || onBody(to) || front.some((f) => same(f, to)) || s.rocks.some((r) => same(r, to)) || s.crabs.some((r) => r !== c && same(r, to))) c.dx = -c.dx;
      else c.x = to.x;
    }
  }

  // ---------- 吃東西 ----------
  function addScore(n, at, more) {
    s.score += n;
    emit('score', { n, at: { x: at.x, y: at.y }, ...more });
  }
  function eat(f) {
    s.fruits.splice(s.fruits.indexOf(f), 1);
    s.grow++;
    s.eaten++;
    s.got++;
    s.combo = s.comboLeft > 0 ? s.combo + 1 : 1;
    s.comboLeft = TIMES.combo;
    emit('eat', { at: { x: f.x, y: f.y }, kind: f.kind, combo: s.combo });
    addScore(10 + Math.min(5, s.combo - 1) * 2, f, { combo: s.combo });
    if (s.got >= s.need) {
      const bonus = 20 + Math.min(6, s.stage) * 5;
      addScore(bonus, s.snake[0], { clear: true });
      setStage(s.stage + 1);
      emit('stage', { stage: s.stage, bonus });
    }
    addFruit();
    if (s.eaten % 6 === 0 && !s.gold) {
      const c = freeCell((p) => gap(p, s.snake[0]) > 3);
      if (c) s.gold = { ...c, life: TIMES.gold, age: 0 };
    }
    if (s.eaten % 7 === 3 && !s.item) {
      const list = ['slow', 'magnet', 'magnet'];
      if (s.snake.length > 13) list.push('cut', 'cut');
      if (s.hearts < 3) list.push('heart', 'heart');
      const c = freeCell((p) => gap(p, s.snake[0]) > 3);
      if (c) s.item = { ...c, kind: list[Math.floor(rnd() * list.length)], life: TIMES.item, age: 0 };
    }
  }
  /** 剪掉尾巴，最短留三節 */
  function shed(n) {
    const cut = s.snake.splice(Math.max(3, s.snake.length - n));
    s.grow = 0;
    s.tail = { ...s.snake.at(-1) };
    return cut.map((c) => ({ x: c.x, y: c.y }));
  }
  function pick() {
    const h = s.snake[0];
    const f = s.fruits.find((o) => same(o, h));
    if (f) eat(f);
    if (same(s.gold, h)) {
      const n = 30 + Math.ceil(s.gold.life) * 5;
      s.gold = null;
      emit('gold', { at: { x: h.x, y: h.y } });
      addScore(n, h, { gold: true });
    }
    if (same(s.item, h)) {
      const { kind } = s.item;
      s.item = null;
      let cells = [];
      if (kind === 'slow') s.slow = TIMES.slow;
      else if (kind === 'magnet') s.magnet = TIMES.magnet;
      else if (kind === 'heart') s.hearts = Math.min(3, s.hearts + 1);
      else cells = shed(6);
      emit('item', { kind, at: { x: h.x, y: h.y }, cells });
    }
  }
  /** 磁鐵：附近的水果每一步往蛇頭靠近一格 */
  function pull() {
    const h = s.snake[0];
    for (const f of [...s.fruits, s.gold]) {
      if (!f || gap(f, h) > 4) continue;
      const ax = h.x - f.x;
      const ay = h.y - f.y;
      const ways = [[Math.sign(ax), 0, Math.abs(ax)], [0, Math.sign(ay), Math.abs(ay)]].filter((w) => w[2]).sort((a, b) => b[2] - a[2]);
      for (const [dx, dy] of ways) {
        const to = { x: f.x + dx, y: f.y + dy };
        const busy = onBody(to, 1) || [...s.rocks, ...s.crabs, ...s.fruits, s.gold, s.item, ...(s.holes?.at ?? [])].some((o) => o !== f && same(o, to));
        if (busy) continue;
        f.x = to.x;
        f.y = to.y;
        break;
      }
    }
  }

  // ---------- 移動 ----------
  function roomAt(c) {
    const seen = new Set([c.y * cols + c.x]);
    const todo = [c];
    while (todo.length && seen.size < 90) {
      const p = todo.pop();
      for (const [dx, dy] of DIRS) {
        const n = ahead(p, dx, dy);
        const k = n.y * cols + n.x;
        if (seen.has(k) || blockedBy(n, false)) continue;
        seen.add(k);
        todo.push(n);
      }
    }
    return seen.size;
  }
  /** 撞到以後，自動轉向活動空間比較大的一邊 */
  function escape() {
    const h = s.snake[0];
    let best = null;
    let top = -1;
    for (const [dx, dy] of DIRS) {
      if (dx === -s.dir.x && dy === -s.dir.y) continue;
      const n = ahead(h, dx, dy);
      if (blockedBy(n, true)) continue;
      const room = blockedBy(n, false) ? 0 : roomAt(n);
      if (room > top) {
        top = room;
        best = { x: dx, y: dy };
      }
    }
    return best;
  }
  function crash(kind) {
    const h = s.snake[0];
    s.queue = [];
    s.acc = stepTime();
    if (s.ghost <= 0) {
      s.hearts--;
      s.combo = 0;
      s.comboLeft = 0;
      if (s.hearts <= 0) {
        s.over = kind;
        emit('over', { kind, at: { x: h.x, y: h.y } });
        return;
      }
      emit('crash', { kind, at: { x: h.x, y: h.y }, cells: shed(3) });
      s.hold = 0.45;
    } else s.hold = 0.06;
    s.ghost = Math.max(s.ghost, TIMES.ghost);
    s.dir = escape() ?? s.dir;
  }
  function step() {
    if (s.queue.length) s.dir = s.queue.shift();
    const to = ahead(s.snake[0], s.dir.x, s.dir.y);
    const hit = blockedBy(to);
    if (hit) return crash(hit);
    s.tail = { ...s.snake.at(-1) };
    if (to.jump) emit('hole', { at: { x: to.x, y: to.y } });
    s.snake.unshift({ x: to.x, y: to.y, dx: to.dx, dy: to.dy });
    if (s.grow > 0) s.grow--;
    else s.snake.pop();
    pick();
    if (s.magnet > 0) {
      pull();
      pick();
    }
    s.best = Math.max(s.best, s.snake.length);
  }
  function stepTime() {
    const base = Math.max(0.084, 0.152 - s.eaten * 0.0017);
    return s.slow > 0 ? base * 1.5 : base;
  }

  function update(dt) {
    if (s.over) return;
    for (const f of [...s.fruits, s.gold, s.item]) if (f) f.age += dt;
    if (s.hold > 0) {
      s.hold -= dt;
      if (s.hold > 0) return;
      s.started = true;
    }
    s.comboLeft = Math.max(0, s.comboLeft - dt);
    if (!s.comboLeft) s.combo = 0;
    s.slow = Math.max(0, s.slow - dt);
    s.magnet = Math.max(0, s.magnet - dt);
    s.ghost = Math.max(0, s.ghost - dt);
    if (s.gold && (s.gold.life -= dt) <= 0) s.gold = null;
    if (s.item && (s.item.life -= dt) <= 0) s.item = null;
    s.rocks.forEach((r) => harden(r, dt));
    moveCrabs(dt);
    if (s.holes) {
      s.holes.age += dt;
      if (s.holes.age > TIMES.warn) s.holes.open = true;
    }

    s.acc += dt;
    while (s.acc >= stepTime() && !s.over && s.hold <= 0) {
      const d = s.queue[0] ?? s.dir;
      if (blockedBy(ahead(s.snake[0], d.x, d.y)) && s.grace < GRACE && s.ghost <= 0) {
        // 快撞上了：停一下下，讓玩家還有機會轉向
        s.grace += dt;
        s.waiting = true;
        s.acc = stepTime();
        return;
      }
      s.waiting = false;
      s.grace = 0;
      s.acc -= stepTime();
      step();
    }
  }

  function turn(x, y) {
    if (s.over) return;
    if (s.waiting) {
      // 頓住的時候重新決定方向，不能直接回頭
      if (x === -s.dir.x && y === -s.dir.y) return;
      s.queue = x === s.dir.x && y === s.dir.y ? [] : [{ x, y }];
      return;
    }
    if (!s.started) {
      if (x === -s.dir.x && y === -s.dir.y) return;
      s.hold = Math.min(s.hold, 0.01); // 一按方向就出發
    }
    const last = s.queue.at(-1) ?? s.dir;
    if (last.x === x || last.y === y) return; // 同方向或直接回頭都不算
    if (s.queue.length < 2) s.queue.push({ x, y });
  }

  reset();
  return { s, events, reset, update, turn, stepTime, ahead, blockedBy, setStage, theme, ready: (t) => (s.hold = Math.max(s.hold, t)) };
}
