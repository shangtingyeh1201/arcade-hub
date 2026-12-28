import { beats, CELLS, COLS, DOWN, listMoves } from './rules.js';

/**
 * 電腦對手：只看得到翻開的棋，和「還沒翻開的有哪些」，不會偷看
 * think() 是分段執行的，每算一小段就把時間還給畫面
 */
export const LEVELS = [
  { nodes: 400, depth: 1, slip: 0.45, noise: 110 },
  { nodes: 9000, depth: 3, slip: 0.22, noise: 50 },
  { nodes: 70000, depth: 7, slip: 0, noise: 2 }
];

const DIST = Array.from({ length: CELLS }, (_, a) => Array.from({ length: CELLS }, (_, b) => Math.abs((a % COLS) - (b % COLS)) + Math.abs(((a / COLS) | 0) - ((b / COLS) | 0))));
const BASE = [0, 26, 150, 62, 92, 165, 300, 560];
const WIN = 100000;

export function createBrain(random = Math.random) {
  let board;
  let pool; // 還沒翻開的
  let nodes = 0;
  let limit = 0;
  const lists = Array.from({ length: 24 }, () => []);
  // 雙方每一種棋還活著幾顆（包含沒翻開的）：索引 = 棋子 + 7
  const alive = new Int8Array(15);
  const worth = new Float64Array(15);

  function price() {
    // 將怕卒：對方卒越多將越不值錢；對方的將還在，卒就比較有用
    for (const s of [1, -1]) {
      for (let r = 1; r <= 7; r++) worth[r * s + 7] = BASE[r];
      worth[7 * s + 7] = BASE[7] - 45 * alive[-s + 7];
      worth[s + 7] = alive[-7 * s + 7] ? BASE[1] + 34 : BASE[1];
      // 沒有天敵的棋最大
      for (let r = 3; r <= 6; r++) {
        let foes = 0;
        for (let q = r; q <= 7; q++) foes += alive[-q * s + 7];
        if (!foes) worth[r * s + 7] += 90;
      }
    }
  }

  /** 對 side 來說現在好不好 */
  function rate(side) {
    let v = 0;
    const mine = lists[22];
    const foes = lists[23];
    mine.length = foes.length = 0;
    for (let i = 0; i < CELLS; i++) {
      const p = board[i];
      if (!p || p === DOWN) continue;
      if (p * side > 0) mine.push(i);
      else foes.push(i);
    }
    for (let r = 1; r <= 7; r++) v += alive[r * side + 7] * worth[r * side + 7] - alive[-r * side + 7] * worth[-r * side + 7];
    for (const a of mine) {
      const pa = board[a] * side;
      for (const b of foes) {
        const pb = -board[b] * side;
        const near = 11 - DIST[a][b];
        // 追得到的靠近一點，會被吃的離遠一點
        if (beats(pa, pb)) v += near * worth[-pb * side + 7] * 0.0042;
        if (beats(pb, pa)) v -= near * worth[pa * side + 7] * 0.0042;
      }
    }
    return v;
  }

  function play(a, b) {
    const took = board[b];
    board[b] = board[a];
    board[a] = 0;
    if (took) alive[took + 7]--;
    return took;
  }
  function undo(a, b, took) {
    board[a] = board[b];
    board[b] = took;
    if (took) alive[took + 7]++;
  }

  /** 往後想 depth 步；depth 用完只再看吃子 */
  function look(side, depth, low, high, ply) {
    nodes++;
    const moves = listMoves(board, side, lists[ply]);
    if (!moves.length && !hidden) return -WIN + ply;
    const calm = rate(side);
    let best = -WIN;
    // 還有蓋著的棋，隨時可以改成翻棋，不會被逼著走壞棋
    if (depth <= 0 || hidden) best = calm - (depth > 0 ? 6 : 0);
    if (best >= high || ply > 18) return best;
    if (best > low) low = best;
    for (let i = 0; i < moves.length; i += 2) {
      const a = moves[i];
      const b = moves[i + 1];
      if (depth <= 0 && !board[b]) break;
      if (nodes > limit) break;
      const took = play(a, b);
      const v = took && !left(-side) ? WIN - ply : -look(-side, depth - 1, -high, -low, ply + 1);
      undo(a, b, took);
      if (v > best) {
        best = v;
        if (v > low) low = v;
        if (low >= high) break;
      }
    }
    return best === -WIN ? calm : best;
  }
  let hidden = 0;
  const left = (side) => {
    for (let r = 1; r <= 7; r++) if (alive[r * side + 7]) return true;
    return false;
  };

  /**
   * 決定下一步。seen(板子字串) 會說這個盤面出現過幾次，避免一直重複
   * 回傳 { flip: 格子 } 或 { from, to }
   */
  function* think(state, side, level, seen = () => 0) {
    const set = LEVELS[level];
    board = Int8Array.from(state.board);
    pool = state.pool;
    hidden = 0;
    alive.fill(0);
    for (let i = 0; i < 15; i++) {
      alive[i] += pool[i];
      hidden += pool[i];
    }
    for (let i = 0; i < CELLS; i++) if (board[i] && board[i] !== DOWN) alive[board[i] + 7]++;
    price();
    const root = [];
    const list = listMoves(board, side, []);
    for (let i = 0; i < list.length; i += 2) root.push({ from: list[i], to: list[i + 1], v: 0 });
    const total = hidden;
    let spent = 0;

    // 走棋：一層一層想深一點
    for (let depth = 1; depth <= set.depth; depth++) {
      const before = root.map((m) => m.v);
      let cut = false;
      for (const m of root) {
        nodes = 0;
        limit = Math.max(200, (set.nodes - spent) * 0.6);
        const took = play(m.from, m.to);
        let v = took && !left(-side) ? WIN : -look(-side, depth - 1, -WIN, WIN, 1);
        const again = seen(board);
        if (again) v -= v > 0 ? 70 * again : -20 * again;
        undo(m.from, m.to, took);
        m.v = v;
        spent += nodes;
        yield;
        if (spent > set.nodes) {
          cut = true;
          break;
        }
      }
      if (cut) {
        // 沒想完的這一層不算
        root.forEach((m, i) => (m.v = before[i]));
        break;
      }
      root.sort((a, b) => b.v - a.v);
      if (root[0]?.v > WIN - 60) break;
    }

    // 翻棋：每一種可能翻出來的棋都想一下，再照機率平均
    const deep = level === 2 ? 2 : 1;
    if (total) {
      const kinds = [];
      for (let i = 0; i < 15; i++) if (pool[i]) kinds.push([i - 7, pool[i] / total]);
      for (let c = 0; c < CELLS; c++) {
        if (board[c] !== DOWN) continue;
        let v = 0;
        for (const [p, chance] of kinds) {
          board[c] = p;
          hidden = total - 1;
          nodes = 0;
          limit = 900;
          v -= chance * look(-side, deep, -WIN, WIN, 1);
        }
        board[c] = DOWN;
        hidden = total;
        root.push({ flip: c, v: v - 4 });
        yield;
      }
    }
    if (!root.length) return null;
    if (random() < set.slip) return root[Math.floor(random() * root.length)];
    for (const m of root) m.v += (random() - 0.5) * set.noise;
    return root.reduce((a, b) => (b.v > a.v ? b : a));
  }

  return { think };
}
