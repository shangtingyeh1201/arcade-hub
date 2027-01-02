/**
 * 大盤象棋規則：9 × 10 的棋盤，紅方在下、黑方在上
 * 棋子用數字表示：正的是紅、負的是黑；1 兵 2 炮 3 馬 4 車 5 相 6 仕 7 帥，0 是空的
 * 一步棋 = from * 128 + to
 */
export const COLS = 9;
export const ROWS = 10;
export const CELLS = 90;
export const NAME = { 1: '兵', 2: '炮', 3: '傌', 4: '俥', 5: '相', 6: '仕', 7: '帥', '-1': '卒', '-2': '包', '-3': '馬', '-4': '車', '-5': '象', '-6': '士', '-7': '將' };
export const QUIET_LIMIT = 120; // 雙方合計 120 手沒有吃子就和棋

const at = (c, r) => (c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * COLS + c : -1);
const palace = (c, r) => c >= 3 && c <= 5 && (r <= 2 || r >= 7);
const sameHalf = (r, q) => r <= 4 === q <= 4;
const each = (fn) => Array.from({ length: CELLS }, (_, i) => fn(i % COLS, (i / COLS) | 0));
const SIDE4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const DIAG4 = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

const RAYS = each((c, r) => SIDE4.map(([dc, dr]) => {
  const out = [];
  for (let i = 1; at(c + dc * i, r + dr * i) >= 0; i++) out.push(at(c + dc * i, r + dr * i));
  return out;
}));
const KING = each((c, r) => (palace(c, r) ? SIDE4.filter(([x, y]) => palace(c + x, r + y) && at(c + x, r + y) >= 0).map(([x, y]) => at(c + x, r + y)) : []));
const GUARD = each((c, r) => (palace(c, r) ? DIAG4.filter(([x, y]) => palace(c + x, r + y) && at(c + x, r + y) >= 0).map(([x, y]) => at(c + x, r + y)) : []));
// 象：[去哪裡, 象眼, …]
const BISHOP = each((c, r) => DIAG4.flatMap(([x, y]) => (at(c + 2 * x, r + 2 * y) >= 0 && sameHalf(r, r + 2 * y) ? [at(c + 2 * x, r + 2 * y), at(c + x, r + y)] : [])));
// 馬：[去哪裡, 馬腳, …]
const HORSE = each((c, r) => SIDE4.flatMap(([x, y]) => [-1, 1].flatMap((k) => {
  const to = at(c + 2 * x + (x ? 0 : k), r + 2 * y + (y ? 0 : k));
  return to >= 0 ? [to, at(c + x, r + y)] : [];
})));
// 哪些馬位可以踩到這一格：[馬在哪裡, 牠的馬腳, …]
const HORSE_AT = each(() => []);
HORSE.forEach((list, from) => {
  for (let k = 0; k < list.length; k += 2) HORSE_AT[list[k]].push(from, list[k + 1]);
});
const PAWN_RED = each((c, r) => [at(c, r - 1), ...(r <= 4 ? [at(c - 1, r), at(c + 1, r)] : [])].filter((i) => i >= 0));
const PAWN_BLACK = each((c, r) => [at(c, r + 1), ...(r >= 5 ? [at(c - 1, r), at(c + 1, r)] : [])].filter((i) => i >= 0));

export function newBoard() {
  const b = new Int8Array(CELLS);
  [4, 3, 5, 6, 7, 6, 5, 3, 4].forEach((p, c) => {
    b[c] = -p;
    b[81 + c] = p;
  });
  b[19] = b[25] = -2;
  b[64] = b[70] = 2;
  for (let c = 0; c < 9; c += 2) {
    b[27 + c] = -1;
    b[54 + c] = 1;
  }
  return b;
}

/** 列出走法（還沒檢查自己會不會被將軍），寫進 out，回傳有幾步 */
export function listMoves(b, side, out, onlyTakes = false) {
  let n = 0;
  for (let i = 0; i < CELLS; i++) {
    const p = b[i] * side;
    if (p <= 0) continue;
    const head = i << 7;
    if (p === 4 || p === 2) {
      const rays = RAYS[i];
      for (let d = 0; d < 4; d++) {
        const ray = rays[d];
        let k = 0;
        while (k < ray.length && !b[ray[k]]) {
          if (!onlyTakes) out[n++] = head | ray[k];
          k++;
        }
        if (k >= ray.length) continue;
        if (p === 2) {
          k++;
          while (k < ray.length && !b[ray[k]]) k++;
          if (k >= ray.length) continue;
        }
        if (b[ray[k]] * side < 0) out[n++] = head | ray[k];
      }
    } else if (p === 3 || p === 5) {
      const list = p === 3 ? HORSE[i] : BISHOP[i];
      for (let k = 0; k < list.length; k += 2) {
        if (b[list[k + 1]]) continue;
        const q = b[list[k]] * side;
        if (q < 0 || (!q && !onlyTakes)) out[n++] = head | list[k];
      }
    } else {
      const list = p === 7 ? KING[i] : p === 6 ? GUARD[i] : side > 0 ? PAWN_RED[i] : PAWN_BLACK[i];
      for (let k = 0; k < list.length; k++) {
        const q = b[list[k]] * side;
        if (q < 0 || (!q && !onlyTakes)) out[n++] = head | list[k];
      }
    }
  }
  return n;
}

/** 這一格會不會被對方（-side）吃到；帥將對面也算 */
export function attacked(b, sq, side) {
  const rays = RAYS[sq];
  for (let d = 0; d < 4; d++) {
    const ray = rays[d];
    let k = 0;
    while (k < ray.length && !b[ray[k]]) k++;
    if (k >= ray.length) continue;
    const p = -b[ray[k]] * side;
    if (p === 4) return true;
    if (p === 7 && d < 2 && b[sq] * side === 7) return true;
    if (k === 0) {
      // 紅兵往上走、黑卒往下走，過河才能左右
      if (p === 1 && (side > 0 ? PAWN_BLACK : PAWN_RED)[ray[0]].includes(sq)) return true;
      if (p === 7 && KING[ray[0]].includes(sq)) return true;
    }
    k++;
    while (k < ray.length && !b[ray[k]]) k++;
    if (k < ray.length && -b[ray[k]] * side === 2) return true;
  }
  const h = HORSE_AT[sq];
  for (let k = 0; k < h.length; k += 2) if (-b[h[k]] * side === 3 && !b[h[k + 1]]) return true;
  const s = BISHOP[sq];
  for (let k = 0; k < s.length; k += 2) if (-b[s[k]] * side === 5 && !b[s[k + 1]]) return true;
  const g = GUARD[sq];
  for (let k = 0; k < g.length; k++) if (-b[g[k]] * side === 6) return true;
  return false;
}

export const kingOf = (b, side) => b.indexOf(7 * side);
export const inCheck = (b, side) => attacked(b, kingOf(b, side), side);

/** 真的可以走的棋（走完自己不會被將軍） */
export function legalMoves(b, side) {
  const list = [];
  const n = listMoves(b, side, list);
  const out = [];
  for (let k = 0; k < n; k++) {
    const from = list[k] >> 7;
    const to = list[k] & 127;
    const took = b[to];
    b[to] = b[from];
    b[from] = 0;
    if (!inCheck(b, side)) out.push(list[k]);
    b[from] = b[to];
    b[to] = took;
  }
  return out;
}

/** 一步棋的中文記譜，例如 炮二平五、馬8進7；b 是走之前的棋盤 */
export function notation(b, from, to) {
  const p = b[from];
  const side = Math.sign(p);
  const kind = Math.abs(p);
  const col = (i) => (side > 0 ? 9 - (i % COLS) : (i % COLS) + 1);
  const num = (n) => (side > 0 ? '一二三四五六七八九'[n - 1] : String(n));
  const ahead = (i) => (side > 0 ? 9 - ((i / COLS) | 0) : (i / COLS) | 0);
  const mates = [];
  for (let i = from % COLS; i < CELLS; i += COLS) if (b[i] === p) mates.push(i);
  mates.sort((x, y) => ahead(y) - ahead(x));
  const k = mates.indexOf(from);
  let head = NAME[p] + num(col(from));
  if (mates.length > 1 && kind < 5) {
    const words = mates.length === 2 ? '前後' : mates.length === 3 ? '前中後' : '一二三四五';
    head = words[k] + NAME[p];
  }
  const step = ahead(to) - ahead(from);
  if (!step) return `${head}平${num(col(to))}`;
  const straight = kind === 1 || kind === 2 || kind === 4 || kind === 7;
  return `${head}${step > 0 ? '進' : '退'}${num(straight ? Math.abs(step) : col(to))}`;
}

/**
 * 同樣的盤面重複第三次時怎麼判：marks 是每一手走完的 { key, check, side }
 * check 代表這一手有沒有將軍對方。回傳 null 還沒重複到；0 和棋；1 或 -1 是贏的那一方
 */
export function judgeRepeat(marks, times = 3) {
  const last = marks.at(-1);
  const same = [];
  marks.forEach((m, i) => {
    if (m.key === last.key) same.push(i);
  });
  if (same.length < times) return null;
  const loop = marks.slice(same[same.length - times] + 1);
  const always = (side) => loop.filter((m) => m.side === side).every((m) => m.check);
  const red = always(1);
  const black = always(-1);
  if (red === black) return 0;
  return red ? -1 : 1; // 一直將軍的那一方犯規
}

/** 雙方都沒有能過河進攻的棋 */
export const noForce = (b) => !b.some((p) => p && Math.abs(p) <= 4);
