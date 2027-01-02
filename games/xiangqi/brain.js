import { attacked, CELLS, COLS, inCheck, kingOf, legalMoves, listMoves, newBoard } from './rules.js';

/** 象棋電腦對手：往後想幾步，挑對自己最好的一步。在背景執行（worker.js），畫面不會停住 */
const MATE = 30000;
const BAN = 20000; // 長將犯規
const WORTH = [0, 100, 450, 420, 920, 200, 205, 10000];

// 每種棋站在哪裡比較好（紅方的角度，黑方上下對稱）
const PLACE = WORTH.map((base, kind) => Array.from({ length: CELLS }, (_, i) => {
  if (!kind) return 0;
  const c = i % COLS;
  const up = 9 - ((i / COLS) | 0); // 0 是自己的底線
  const mid = 4 - Math.abs(c - 4);
  let v = base;
  if (kind === 1) {
    if (up >= 5) v += 70 + mid * 14 + (up === 9 ? -75 : [0, 12, 26, 30][up - 5]);
    else v += up === 4 ? 8 + (c === 4 ? 10 : 0) : c === 4 ? 14 : c === 2 || c === 6 ? -4 : 0;
  } else if (kind === 2) {
    v += c === 4 ? (up === 2 ? 34 : 24) : mid * 2;
    if (up === 9) v += 14;
    if (up === 0) v -= 6;
  } else if (kind === 3) {
    v += Math.min(up, 7) * 7 + mid * 6;
    if (up === 0) v -= 22;
    if (c === 0 || c === 8) v -= 14;
    if (up >= 8) v -= 14;
  } else if (kind === 4) {
    v += up === 0 && (c === 0 || c === 8) ? -24 : mid * 3 + (up >= 5 ? 14 : 6);
    if (up === 8) v += 10;
  } else if (kind === 5) {
    v += c === 4 ? 12 : c === 0 || c === 8 ? -14 : 0;
  } else if (kind === 6) {
    v += c === 4 ? 8 : up === 2 ? -6 : 0;
  } else v += [6, -18, -40][up] ?? -40;
  if (kind === 7 && c === 4) v += 4;
  return v;
}));
const value = (p, i) => (p > 0 ? PLACE[p][i] : -PLACE[-p][(9 - ((i / COLS) | 0)) * COLS + (i % COLS)]);

// 每種棋在每一格的代號，組合起來就是整個盤面的代號
let seed = 20270102;
const roll = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return seed | 0;
};
const CODE_A = Int32Array.from({ length: 15 * 128 }, roll);
const CODE_B = Int32Array.from({ length: 15 * 128 }, roll);
const TURN_A = roll();
const TURN_B = roll();

const BITS = 17;
const memoKey = new Int32Array(1 << BITS);
const memoMove = new Int16Array(1 << BITS);
const memoInfo = new Int8Array(1 << BITS); // 深度 * 4 + 種類
const memoScore = new Int16Array(1 << BITS);
const lists = Array.from({ length: 96 }, () => new Int32Array(128));
const ranks = Array.from({ length: 96 }, () => new Int32Array(128));
const killers = new Int32Array(96 * 2);
const habit = new Int32Array(128 * 128);

let b;
let side;
let keyA;
let keyB;
let score; // 紅方的角度
let trail; // 走過的盤面 { a, b, check, took }
let kings; // [黑, 紅]
let nodes;
let limit;
let stop;
const now = () => performance.now();

function setUp(moves) {
  b = newBoard();
  side = 1;
  score = 0;
  keyA = keyB = 0;
  for (let i = 0; i < CELLS; i++) {
    if (!b[i]) continue;
    score += value(b[i], i);
    keyA ^= CODE_A[(b[i] + 7) * 128 + i];
    keyB ^= CODE_B[(b[i] + 7) * 128 + i];
  }
  kings = [kingOf(b, -1), 0, kingOf(b, 1)];
  trail = [{ a: keyA, b: keyB, check: false, took: 1 }];
  for (const m of moves) {
    play(m);
    trail.at(-1).check = danger(side);
  }
}

const danger = (s) => attacked(b, kings[s + 1], s);

function play(m) {
  const from = m >> 7;
  const to = m & 127;
  const p = b[from];
  const took = b[to];
  if (took) {
    score -= value(took, to);
    keyA ^= CODE_A[(took + 7) * 128 + to];
    keyB ^= CODE_B[(took + 7) * 128 + to];
  }
  score += value(p, to) - value(p, from);
  keyA ^= CODE_A[(p + 7) * 128 + from] ^ CODE_A[(p + 7) * 128 + to] ^ TURN_A;
  keyB ^= CODE_B[(p + 7) * 128 + from] ^ CODE_B[(p + 7) * 128 + to] ^ TURN_B;
  b[to] = p;
  b[from] = 0;
  if (p === 7 || p === -7) kings[side + 1] = to;
  side = -side;
  trail.push({ a: keyA, b: keyB, check: false, took });
}

function back(m, was) {
  const { took } = trail.pop();
  const from = m >> 7;
  const to = m & 127;
  side = -side;
  b[from] = b[to];
  b[to] = took;
  if (b[from] === 7 || b[from] === -7) kings[side + 1] = from;
  score = was;
  keyA = trail.at(-1).a;
  keyB = trail.at(-1).b;
}

/** 走到重複的盤面：沒有重複回傳 null；一直將軍的那一方算輸 */
function repeated(ply) {
  const n = trail.length - 1;
  let they = trail[n].check; // 剛走完的那一方
  let we = true;
  if (trail[n].took) return null;
  for (let k = n - 1; k >= 0; k--) {
    const t = trail[k];
    const mine = (n - k) % 2 === 1;
    if (!mine && t.a === keyA && t.b === keyB) {
      if (they === we) return 0;
      return they ? BAN - ply : ply - BAN;
    }
    if (mine) we = we && t.check;
    else they = they && t.check;
    if (t.took) return null;
  }
  return null;
}

function order(list, n, rank, best, ply) {
  for (let k = 0; k < n; k++) {
    const m = list[k];
    const took = b[m & 127];
    if (m === best) rank[k] = 1 << 30;
    else if (took) rank[k] = (1 << 24) + WORTH[Math.abs(took)] * 16 - WORTH[Math.abs(b[m >> 7])];
    else if (m === killers[ply * 2] || m === killers[ply * 2 + 1]) rank[k] = 1 << 23;
    else rank[k] = habit[m];
  }
}

function pick(list, rank, k, n) {
  let top = k;
  for (let j = k + 1; j < n; j++) if (rank[j] > rank[top]) top = j;
  const m = list[top];
  list[top] = list[k];
  rank[top] = rank[k];
  list[k] = m;
  return m;
}

/** 互相吃子還沒吃完時不能停下來算分 */
function settle(alpha, beta, ply) {
  nodes++;
  const check = trail.at(-1).check;
  const was = score;
  let best = -MATE + ply;
  if (!check) {
    best = score * side;
    if (best >= beta) return best;
    if (best > alpha) alpha = best;
  }
  if (ply >= 40) return score * side;
  const list = lists[ply];
  const rank = ranks[ply];
  const n = listMoves(b, side, list, !check);
  order(list, n, rank, 0, ply);
  for (let k = 0; k < n; k++) {
    const m = pick(list, rank, k, n);
    const took = b[m & 127];
    if (!check && best > -BAN && WORTH[Math.abs(took)] + was * side + 120 < alpha) continue;
    play(m);
    if (danger(-side)) {
      back(m, was);
      continue;
    }
    trail.at(-1).check = danger(side);
    const v = -settle(-beta, -alpha, ply + 1);
    back(m, was);
    if (v > best) {
      best = v;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
  }
  return best;
}

function search(depth, alpha, beta, ply, quiet) {
  if ((++nodes & 511) === 0 && now() > limit) stop = true;
  if (stop) return 0;
  const again = repeated(ply);
  if (again !== null) return again;
  const check = trail.at(-1).check;
  if (check && ply < 30) depth++;
  if (depth <= 0) return settle(alpha, beta, ply);
  if (ply >= 60) return score * side;

  const slot = keyA & ((1 << BITS) - 1);
  let hint = 0;
  if (memoKey[slot] === keyB) {
    hint = memoMove[slot];
    const info = memoInfo[slot];
    const v = memoScore[slot];
    if (info >> 2 >= depth && Math.abs(v) < BAN - 200) {
      const kind = info & 3;
      if (kind === 0 || (kind === 1 && v >= beta) || (kind === 2 && v <= alpha)) return v;
    }
  }
  const was = score;
  // 讓對方多走一步還是很好，就不用細想了
  if (!check && quiet && depth >= 3 && beta < BAN - 200 && score * side >= beta && hasForce()) {
    side = -side;
    keyA ^= TURN_A;
    keyB ^= TURN_B;
    trail.push({ a: keyA, b: keyB, check: false, took: 1 });
    const v = -search(depth - 3, -beta, 1 - beta, ply + 1, false);
    trail.pop();
    side = -side;
    keyA ^= TURN_A;
    keyB ^= TURN_B;
    if (stop) return 0;
    if (v >= beta) return v;
  }

  const list = lists[ply];
  const rank = ranks[ply];
  const n = listMoves(b, side, list);
  order(list, n, rank, hint, ply);
  let best = -MATE + ply;
  let bestMove = 0;
  let kind = 2;
  let tried = 0;
  for (let k = 0; k < n; k++) {
    const m = pick(list, rank, k, n);
    const took = b[m & 127];
    play(m);
    if (danger(-side)) {
      back(m, was);
      continue;
    }
    const hits = danger(side);
    trail.at(-1).check = hits;
    tried++;
    let v;
    if (tried === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
    else {
      const less = depth >= 3 && tried > 5 && !took && !check && !hits ? (tried > 16 && depth >= 5 ? 2 : 1) : 0;
      v = -search(depth - 1 - less, -alpha - 1, -alpha, ply + 1, true);
      if (v > alpha && less) v = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
      if (v > alpha && v < beta) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
    }
    back(m, was);
    if (stop) return 0;
    if (v > best) {
      best = v;
      bestMove = m;
      if (v > alpha) {
        alpha = v;
        kind = 0;
      }
      if (v >= beta) {
        kind = 1;
        if (!took) {
          if (killers[ply * 2] !== m) {
            killers[ply * 2 + 1] = killers[ply * 2];
            killers[ply * 2] = m;
          }
          habit[m] += depth * depth;
          if (habit[m] > 1 << 20) for (let i = 0; i < habit.length; i++) habit[i] >>= 2;
        }
        break;
      }
    }
  }
  if (bestMove) {
    memoKey[slot] = keyB;
    memoMove[slot] = bestMove;
    memoInfo[slot] = Math.min(depth, 30) * 4 + kind;
    memoScore[slot] = best;
  }
  return best;
}

function hasForce() {
  for (let i = 0; i < CELLS; i++) {
    const p = b[i] * side;
    if (p === 2 || p === 3 || p === 4) return true;
  }
  return false;
}

// 開局常見的走法，讓每一盤不會都一樣
const sq = (c, r) => r * COLS + c;
const mv = (c, r, x, y) => (sq(c, r) << 7) | sq(x, y);
const OPEN_RED = [mv(7, 7, 4, 7), mv(1, 7, 4, 7), mv(7, 9, 6, 7), mv(6, 9, 4, 7), mv(2, 9, 4, 7), mv(6, 6, 6, 5), mv(2, 6, 2, 5)];
const OPEN_BLACK = [mv(7, 0, 6, 2), mv(1, 0, 2, 2)];

/**
 * 想一步棋。moves：從開局到現在的每一步；level 0 小弟、1 阿伯、2 棋王
 * 回傳 { move, score, depth }，沒有棋可走時 move 是 0
 */
export function think(moves, level, ms = 1500, random = Math.random) {
  setUp(moves);
  nodes = 0;
  stop = false;
  const list = legalMoves(b, side);
  if (!list.length) return { move: 0, score: -MATE, depth: 0 };
  if (list.length === 1) return { move: list[0], score: 0, depth: 0 };
  if (moves.length < 2 && level > 0) {
    const book = (moves.length ? OPEN_BLACK : OPEN_RED).filter((m) => list.includes(m));
    return { move: book[Math.floor(random() * book.length)], score: 0, depth: 0 };
  }
  killers.fill(0);
  for (let i = 0; i < habit.length; i++) habit[i] >>= 3;
  memoKey.fill(0);
  const t0 = now();
  limit = t0 + ms;
  const was = score;
  const scores = new Map(list.map((m) => [m, -MATE]));

  if (level < 2) {
    // 只想淺淺幾步，而且判斷會有誤差；小弟偶爾還會看漏
    const depth = level ? 2 : 0;
    const noise = level ? 26 : 95;
    const blind = !level && random() < 0.16;
    for (const m of list) {
      play(m);
      trail.at(-1).check = danger(side);
      let v = blind ? -score * side : -search(depth, -MATE, MATE, 1, true);
      if (stop) v = -score * side;
      back(m, was);
      if (v < BAN - 200) v += (random() + random() - 1) * noise;
      scores.set(m, v);
    }
    list.sort((x, y) => scores.get(y) - scores.get(x));
    return { move: list[0], score: scores.get(list[0]), depth: depth + 1 };
  }

  let done = { move: list[0], score: 0, depth: 0 };
  for (let depth = 1; depth <= 24; depth++) {
    let alpha = -MATE;
    let best = 0;
    for (let k = 0; k < list.length; k++) {
      const m = list[k];
      play(m);
      trail.at(-1).check = danger(side);
      let v;
      if (!k) v = -search(depth - 1, -MATE, MATE, 1, true);
      else {
        v = -search(depth - 1, -alpha - 1, -alpha, 1, true);
        if (!stop && v > alpha) v = -search(depth - 1, -MATE, -alpha, 1, true);
      }
      back(m, was);
      if (stop) break;
      if (!k || v > alpha) {
        alpha = v;
        best = m;
        // 找到更好的就先排到最前面，時間到了也能用
        list.splice(k, 1);
        list.unshift(m);
        done = { move: m, score: v, depth };
      }
    }
    if (stop || !best) break;
    if (Math.abs(alpha) > BAN - 200 || now() - t0 > ms * 0.55) break;
  }
  return { ...done, nodes };
}

/** 哪些自己的棋快被吃掉、而且划不來（給新手的提醒） */
export function weakSpots(board, me) {
  const out = new Set();
  for (const m of legalMoves(board, -me)) {
    const to = m & 127;
    const victim = Math.abs(board[to]);
    if (!board[to]) continue;
    const killer = Math.abs(board[m >> 7]);
    if (WORTH[killer] + 60 < WORTH[victim]) {
      out.add(to);
      continue;
    }
    // 吃掉之後我能不能吃回來
    const keep = board[to];
    board[to] = board[m >> 7];
    board[m >> 7] = 0;
    const back1 = legalMoves(board, me).some((k) => (k & 127) === to);
    board[m >> 7] = board[to];
    board[to] = keep;
    if (!back1) out.add(to);
  }
  return [...out].filter((i) => Math.abs(board[i]) !== 7);
}
export { inCheck };
