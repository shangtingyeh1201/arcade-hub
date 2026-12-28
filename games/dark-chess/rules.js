/**
 * 台灣暗棋規則：4 × 8 的棋盤，32 顆棋全部蓋著
 * - 大的吃小的：將 > 士 > 象 > 車 > 馬 > 包 > 卒，但是卒可以吃將、將不能吃卒
 * - 包（炮）要隔著一顆棋跳過去吃，什麼都能吃
 * 棋子用數字表示：正的是紅、負的是黑；0 空格；DOWN 還沒翻開
 */
export const COLS = 4;
export const ROWS = 8;
export const CELLS = COLS * ROWS;
export const DOWN = 99;
export const COUNT = [0, 5, 2, 2, 2, 2, 2, 1];
export const NAME = { 1: '兵', 2: '炮', 3: '傌', 4: '俥', 5: '相', 6: '仕', 7: '帥', '-1': '卒', '-2': '包', '-3': '馬', '-4': '車', '-5': '象', '-6': '士', '-7': '將' };

export const NEAR = Array.from({ length: CELLS }, (_, i) => {
  const c = i % COLS;
  return [i >= COLS ? i - COLS : -1, i < CELLS - COLS ? i + COLS : -1, c > 0 ? i - 1 : -1, c < COLS - 1 ? i + 1 : -1].filter((k) => k >= 0);
});
/** 從每一格往四個方向看出去的格子，給包用 */
export const RAYS = Array.from({ length: CELLS }, (_, i) => {
  const c = i % COLS;
  const r = (i / COLS) | 0;
  const line = (dc, dr) => {
    const out = [];
    for (let x = c + dc, y = r + dr; x >= 0 && x < COLS && y >= 0 && y < ROWS; x += dc, y += dr) out.push(y * COLS + x);
    return out;
  };
  return [line(0, -1), line(0, 1), line(-1, 0), line(1, 0)].filter((l) => l.length > 1);
});

/** a 走到旁邊能不能吃掉 b（只看大小，顏色另外看） */
export function beats(a, b) {
  if (a === 2) return false;
  if (a === 7 && b === 1) return false;
  return (a === 1 && b === 7) || a >= b;
}

/** 列出 side（1 紅、-1 黑）可以走的步：[從, 到, 從, 到…]，吃子排前面 */
export function listMoves(board, side, out = []) {
  out.length = 0;
  const quiet = [];
  for (let i = 0; i < CELLS; i++) {
    const p = board[i] * side;
    if (p <= 0 || p === DOWN || p === -DOWN) continue;
    for (const k of NEAR[i]) {
      const q = board[k];
      if (!q) quiet.push(i, k);
      else if (q !== DOWN && q * side < 0 && beats(p, -q * side)) out.push(i, k);
    }
    if (p === 2) {
      for (const ray of RAYS[i]) {
        let jumped = false;
        for (const k of ray) {
          const q = board[k];
          if (!q) continue;
          if (jumped) {
            if (q !== DOWN && q * side < 0) out.push(i, k);
            break;
          }
          jumped = true;
        }
      }
    }
  }
  for (const v of quiet) out.push(v);
  return out;
}

/** 開一盤新棋：board 是看得到的樣子，secret 是底下真正的棋 */
export function newBoard(random = Math.random) {
  const secret = [];
  for (let r = 1; r <= 7; r++) for (let n = 0; n < COUNT[r]; n++) secret.push(r, -r);
  for (let i = secret.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [secret[i], secret[k]] = [secret[k], secret[i]];
  }
  return { board: new Int8Array(CELLS).fill(DOWN), secret };
}

/** 還沒翻開的棋各剩幾顆（用看得到的資訊就能數出來）；索引 = 棋子 + 7 */
export function unseen(secret, board) {
  const pool = new Int8Array(15);
  for (let i = 0; i < CELLS; i++) if (board[i] === DOWN) pool[secret[i] + 7]++;
  return pool;
}
