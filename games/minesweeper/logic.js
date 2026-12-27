/**
 * 踩地雷的推理與佈雷（不碰畫面，可以單獨測試）
 *
 * 推理只用人也做得到的三種方法，而且只看已經翻開的數字：
 *   1. 看一個數字：雷已經找齊，或是剩下的格子剛好全都是雷
 *   2. 兩個數字比一比：把兩邊共用的格子扣掉，看剩下的
 *   3. 算剩下的雷數
 *
 * 佈雷時會先自己從頭推一遍。推到卡住，就把卡住那一小塊的雷搬走再重推，
 * 直到整盤都推得出來為止，所以玩家永遠不用猜。
 */

export const UNKNOWN = 0;
export const OPEN = 1;
export const MINE = 2;
export const SAFE = 3; // 推得出來是安全的，但還沒翻開（只有提示會用到）

/** near：周圍 8 格；far：兩步以內的格子，數字要這麼近才有共用的格子 */
export function neighbours(w, h) {
  const near = [];
  const far = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = [];
      const b = [];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          b.push(ny * w + nx);
          if (Math.abs(dx) < 2 && Math.abs(dy) < 2) a.push(ny * w + nx);
        }
      }
      near.push(a);
      far.push(b);
    }
  }
  return { near, far };
}

/** 三種推理方法。推出來的格子放在 safe 和 mines */
function createRules(near, count) {
  const stamp = new Int32Array(count);
  let tick = 0;
  const safe = [];
  const mines = [];
  const mineOnly = [];
  const yoursOnly = [];
  const shared = [];

  function clear() {
    safe.length = 0;
    mines.length = 0;
  }

  /** 這一塊格子裡的雷在 min～max 顆之間 */
  function judge(cells, min, max) {
    if (!cells.length) return;
    if (max === 0) safe.push(...cells);
    else if (min === cells.length) mines.push(...cells);
  }

  function single(i, known, num) {
    clear();
    let left = num[i];
    shared.length = 0;
    for (const c of near[i]) {
      if (known[c] === MINE) left--;
      else if (known[c] === UNKNOWN) shared.push(c);
    }
    judge(shared, left, left);
    return safe.length + mines.length > 0;
  }

  function pair(i, j, known, num) {
    clear();
    tick += 2;
    mineOnly.length = 0;
    yoursOnly.length = 0;
    shared.length = 0;
    let a = num[i];
    let b = num[j];
    for (const c of near[i]) {
      if (known[c] === MINE) a--;
      else if (known[c] === UNKNOWN) stamp[c] = tick;
    }
    for (const c of near[j]) {
      if (known[c] === MINE) b--;
      else if (known[c] === UNKNOWN) {
        if (stamp[c] === tick) {
          stamp[c] = tick + 1;
          shared.push(c);
        } else yoursOnly.push(c);
      }
    }
    if (!shared.length) return false;
    for (const c of near[i]) if (known[c] === UNKNOWN && stamp[c] === tick) mineOnly.push(c);
    const lo = Math.max(0, a - mineOnly.length, b - yoursOnly.length);
    const hi = Math.min(shared.length, a, b);
    judge(mineOnly, a - hi, a - lo);
    judge(yoursOnly, b - hi, b - lo);
    judge(shared, lo, hi);
    return safe.length + mines.length > 0;
  }

  return { safe, mines, single, pair };
}

/**
 * 佈雷。step(毫秒) 每次只做一小段，做完才回傳盤面，手機才不會卡住
 * @returns {{ step(ms: number): null | { mine: Uint8Array, num: Int8Array, fixes: number, restarts: number, sure: boolean } }}
 */
export function createPlanter(w, h, total, start, random = Math.random) {
  const count = w * h;
  const { near, far } = neighbours(w, h);
  const rules = createRules(near, count);
  const mine = new Uint8Array(count);
  const num = new Int8Array(count);
  const known = new Uint8Array(count);
  const queued = new Uint8Array(count);
  const changed = new Uint8Array(count);
  const queue = [];
  const compare = [];
  const pick = (list) => list[Math.floor(random() * list.length)];
  let opened = 0;
  let found = 0;
  let fixes = 0;
  let restarts = 0;
  let spent = 0;
  let ready = false;

  function put(i, on) {
    if (mine[i] === (on ? 1 : 0)) return;
    mine[i] = on ? 1 : 0;
    for (const c of near[i]) num[c] += on ? 1 : -1;
  }

  /** 隨機放雷，第一下和它周圍一定沒有雷 */
  function scatter() {
    mine.fill(0);
    num.fill(0);
    const free = [];
    for (let i = 0; i < count; i++) if (i !== start && !near[start].includes(i)) free.push(i);
    for (let k = 0; k < total; k++) {
      const at = k + Math.floor(random() * (free.length - k));
      [free[k], free[at]] = [free[at], free[k]];
      put(free[k], true);
    }
    fixes = 0;
    ready = true;
  }

  function wake(i) {
    for (const c of near[i]) {
      if (known[c] !== OPEN) continue;
      if (!queued[c]) {
        queued[c] = 1;
        queue.push(c);
      }
    }
  }

  function learn() {
    for (const c of rules.safe) {
      if (known[c] !== UNKNOWN) continue;
      known[c] = OPEN;
      opened++;
      if (!queued[c]) {
        queued[c] = 1;
        queue.push(c);
      }
      wake(c);
    }
    for (const c of rules.mines) {
      if (known[c] !== UNKNOWN) continue;
      known[c] = MINE;
      found++;
      wake(c);
    }
  }

  /** 從第一下開始推，推得完就回傳 true */
  function solve() {
    known.fill(UNKNOWN);
    queued.fill(0);
    changed.fill(0);
    queue.length = 0;
    compare.length = 0;
    opened = 1;
    found = 0;
    known[start] = OPEN;
    queued[start] = 1;
    queue.push(start);
    for (;;) {
      while (queue.length) {
        const i = queue.pop();
        queued[i] = 0;
        if (rules.single(i, known, num)) learn();
        else if (!changed[i]) {
          changed[i] = 1;
          compare.push(i);
        }
      }
      if (opened === count - total) return true;
      let more = false;
      while (compare.length && !more) {
        const i = compare.pop();
        changed[i] = 0;
        for (const j of far[i]) {
          if (known[j] === OPEN && num[j] && rules.pair(i, j, known, num)) {
            learn();
            more = true;
            // 這個數字還沒跟所有鄰居比完，留著下次再比
            if (!changed[i]) {
              changed[i] = 1;
              compare.push(i);
            }
            break;
          }
        }
      }
      if (more) continue;
      return found === total; // 雷都找齊了，剩下的全部安全
    }
  }

  /** 推到卡住：把卡住那一小塊的雷搬到還沒碰到的地方（或反過來補滿） */
  function loosen() {
    const spots = [];
    const wild = [];
    const rest = [];
    let low = 9;
    for (let i = 0; i < count; i++) {
      if (known[i] === OPEN) {
        let cells = 0;
        let has = 0;
        for (const c of near[i]) {
          if (known[c] !== UNKNOWN) continue;
          cells++;
          has += mine[c];
        }
        if (!cells) continue;
        const cost = Math.min(has, cells - has);
        if (cost < low) {
          low = cost;
          spots.length = 0;
        }
        if (cost === low) spots.push(i);
      } else if (known[i] === UNKNOWN) {
        (near[i].some((c) => known[c] === OPEN) ? rest : wild).push(i);
      }
    }

    if (!spots.length) {
      // 整塊被雷圍起來，推理進不去：拆掉一顆圍牆上的雷
      const wall = [];
      for (let i = 0; i < count; i++) {
        if (known[i] === MINE && near[i].some((c) => known[c] === UNKNOWN) && near[i].some((c) => known[c] === OPEN)) wall.push(i);
      }
      const free = wild.filter((c) => !mine[c]);
      if (!wall.length || !free.length) return false;
      put(pick(wall), false);
      put(pick(free), true);
      return true;
    }

    const at = pick(spots);
    const group = near[at].filter((c) => known[c] === UNKNOWN);
    const bombs = group.filter((c) => mine[c]);
    const gaps = group.filter((c) => !mine[c]);
    const outside = (list, has) => list.filter((c) => mine[c] === has && !group.includes(c));
    const move = (from, to) => {
      for (let k = from.length - 1; k > 0; k--) {
        const r = Math.floor(random() * (k + 1));
        [from[k], from[r]] = [from[r], from[k]];
      }
      to.forEach((c, k) => {
        put(from[k], !mine[from[k]]);
        put(c, !mine[c]);
      });
    };
    const empty = () => {
      let room = outside(wild, 0);
      if (room.length < bombs.length) room = room.concat(outside(rest, 0));
      if (room.length < bombs.length) return false;
      move(room, bombs);
      return true;
    };
    const fill = () => {
      let room = outside(wild, 1);
      if (room.length < gaps.length) room = room.concat(outside(rest, 1));
      if (room.length < gaps.length) return false;
      move(room, gaps);
      return true;
    };
    return bombs.length <= gaps.length ? empty() || fill() : fill() || empty();
  }

  return {
    step(ms) {
      const from = performance.now();
      for (;;) {
        if (!ready) scatter();
        const sure = solve();
        const used = performance.now() - from;
        // 正常不到半秒就排好；真的排太久就先開局，不讓玩家一直等
        if (sure || spent + used > 6000) return { mine, num, fixes, restarts, sure };
        if (fixes++ > 160 || !loosen()) {
          ready = false;
          restarts++;
        }
        if (used > ms) {
          spent += used;
          return null;
        }
      }
    }
  };
}

/**
 * 提示：只看翻開的數字，找出下一格一定安全的格子，並記下是怎麼推出來的
 * @param {object} state known 只能有 UNKNOWN / OPEN / MINE（已經爆掉的雷）
 * @param {(cell: number) => number} distance 離玩家現在看的地方多遠，近的優先
 */
export function findHint({ w, h, total, known: seen, num, distance }) {
  const count = w * h;
  const { near, far } = neighbours(w, h);
  const rules = createRules(near, count);
  const known = Uint8Array.from(seen);
  const numbers = [];
  for (let i = 0; i < count; i++) if (known[i] === OPEN && num[i]) numbers.push(i);
  numbers.sort((a, b) => distance(a) - distance(b));

  const around = (from) => {
    const set = new Set();
    for (const i of from) for (const c of near[i]) if (known[c] === MINE) set.add(c);
    return [...set];
  };
  const answer = (how, from) => ({ how, from, safe: [...rules.safe], mines: around(from) });
  const mark = () => {
    let fresh = false;
    for (const c of rules.mines) {
      if (known[c] !== UNKNOWN) continue;
      known[c] = MINE;
      fresh = true;
    }
    return fresh;
  };

  for (;;) {
    // 能用一個數字講清楚的優先，再來才是兩個數字
    let fresh = false;
    for (const i of numbers) {
      if (!rules.single(i, known, num)) continue;
      if (rules.safe.length) return answer(1, [i]);
      if (mark()) fresh = true;
    }
    if (fresh) continue;
    for (const i of numbers) {
      for (const j of far[i]) {
        if (known[j] !== OPEN || !num[j] || !rules.pair(i, j, known, num)) continue;
        if (rules.safe.length) return answer(2, [i, j]);
        if (mark()) fresh = true;
      }
      if (fresh) break;
    }
    if (fresh) continue;
    let found = 0;
    const rest = [];
    for (let i = 0; i < count; i++) {
      if (known[i] === MINE) found++;
      else if (known[i] === UNKNOWN) rest.push(i);
    }
    if (found === total && rest.length) return { how: 3, from: [], safe: rest.sort((a, b) => distance(a) - distance(b)), mines: [] };
    return null;
  }
}
