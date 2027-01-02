/**
 * 台灣十六張麻將的規則和台數。
 * 牌用數字表示：0～8 萬、9～17 筒、18～26 條、27～30 東南西北、31～33 中發白、34～41 花（春夏秋冬梅蘭竹菊）。
 * 手牌常用「每種有幾張」的 34 格陣列；胡牌是五組加一對眼睛。
 */
export const WINDS = '東南西北';
const NUM = '一二三四五六七八九';
export const nameOf = (k) => (k < 27 ? NUM[k % 9] + '萬筒條'[Math.floor(k / 9)] : '東南西北中發白春夏秋冬梅蘭竹菊'[k - 27] + (k < 31 ? '風' : ''));
export const isHonor = (k) => k >= 27 && k < 34;

export function countOf(tiles) {
  const c = new Array(34).fill(0);
  for (const k of tiles) c[k]++;
  return c;
}

// ==================== 離聽牌還差幾步 ====================
// 每一門牌各自算「幾組、有沒有眼睛時，最多還有幾個搭子」，算過的記起來
let memo = new Map();

function blocks(c, honor) {
  const key = (honor ? 'z' : '') + c.join('');
  const had = memo.get(key);
  if (had) return had;
  let i = 0;
  while (i < c.length && !c[i]) i++;
  const out = new Int8Array(12).fill(-1); // [有沒有眼睛 * 6 + 幾組]
  if (i === c.length) {
    out[0] = 0;
  } else {
    const take = (list, set, head, pair) => {
      if (list.some((j) => j >= c.length || !c[j])) return;
      const d = c.slice();
      for (const j of list) {
        if (!d[j]) return;
        d[j]--;
      }
      const sub = blocks(d, honor);
      for (let p = 0; p + head < 2; p++) {
        for (let m = 0; m + set < 6; m++) {
          const t = sub[p * 6 + m];
          if (t < 0) continue;
          const at = (p + head) * 6 + m + set;
          out[at] = Math.max(out[at], Math.min(5, t + pair));
        }
      }
    };
    take([i], 0, 0, 0);
    if (c[i] >= 3) take([i, i, i], 1, 0, 0);
    if (c[i] >= 2) {
      take([i, i], 0, 1, 0);
      take([i, i], 0, 0, 1);
    }
    if (!honor) {
      take([i, i + 1, i + 2], 1, 0, 0);
      take([i, i + 1], 0, 0, 1);
      take([i, i + 2], 0, 0, 1);
    }
  }
  if (memo.size > 60000) memo = new Map();
  memo.set(key, out);
  return out;
}

/** 還差幾步：-1 胡了、0 聽牌、1 差一步就聽…；need 是手上還要湊幾組 */
export function distance(c, need) {
  let now = new Int8Array(12).fill(-1);
  now[0] = 0;
  for (let s = 0; s < 4; s++) {
    const b = blocks(s < 3 ? c.slice(s * 9, s * 9 + 9) : c.slice(27, 34), s === 3);
    const sum = new Int8Array(12).fill(-1);
    for (let i = 0; i < 12; i++) {
      if (now[i] < 0) continue;
      for (let j = 0; j < 12; j++) {
        if (b[j] < 0 || (i > 5 && j > 5)) continue;
        const m = Math.min(5, (i % 6) + (j % 6));
        const at = (i > 5 || j > 5 ? 6 : 0) + m;
        sum[at] = Math.max(sum[at], now[i] + b[j]);
      }
    }
    now = sum;
  }
  let best = 99;
  for (let i = 0; i < 12; i++) {
    if (now[i] < 0) continue;
    const m = Math.min(need, i % 6);
    best = Math.min(best, 2 * (need - m) - Math.min(now[i], need - m) - (i > 5 ? 1 : 0));
  }
  return best;
}

export const wins = (c, need) => distance(c, need) === -1;

/** 聽哪幾張；c 是還沒摸牌的手牌 */
export function waitsOf(c, need) {
  const out = [];
  if (distance(c, need) !== 0) return out;
  for (let k = 0; k < 34; k++) {
    if (c[k] >= 4) continue;
    c[k]++;
    if (wins(c, need)) out.push(k);
    c[k]--;
  }
  return out;
}

/** 把胡牌的手牌拆成每一種「幾組加眼睛」的排法 */
function splits(c, need) {
  const out = [];
  const walk = (left, sets, pair) => {
    const i = c.findIndex((n) => n > 0);
    if (i < 0) {
      if (!left && pair >= 0) out.push({ sets: [...sets], pair });
      return;
    }
    if (pair < 0 && c[i] >= 2) {
      c[i] -= 2;
      walk(left, sets, i);
      c[i] += 2;
    }
    if (!left) return;
    if (c[i] >= 3) {
      c[i] -= 3;
      walk(left - 1, [...sets, { run: false, k: i }], pair);
      c[i] += 3;
    }
    if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) {
      c[i]--, c[i + 1]--, c[i + 2]--;
      walk(left - 1, [...sets, { run: true, k: i }], pair);
      c[i]++, c[i + 1]++, c[i + 2]++;
    }
  };
  walk(need, [], -1);
  return out;
}

/**
 * 算台。hand 是手牌（含胡的那張）、melds 是吃碰槓、tile 是胡的牌。
 * seatWind 門風 0～3、roundWind 圈風。莊家和連莊另外算，因為每個人付的不一樣。
 */
export function scoreHand({ hand, melds, flowers, tile, self, seatWind, roundWind = 0, listened = false, robbed = false, afterKong = false, lastTile = false, heaven = false }) {
  const base = [];
  const add = (list, name, tai) => list.push({ name, tai });
  // 花
  for (const from of [34, 38]) {
    if ([0, 1, 2, 3].every((i) => flowers.includes(from + i))) add(base, '花槓', 2);
    else if (flowers.includes(from + seatWind)) add(base, `正花 ${nameOf(from + seatWind)}`, 1);
  }
  if (flowers.length === 8) return [{ name: '八仙過海', tai: 8 }];
  const open = melds.filter((m) => m.type !== 'dark');
  if (heaven) add(base, seatWind ? '地胡' : '天胡', seatWind ? 16 : 24);
  else if (!open.length && self) add(base, '門清一摸三', 3);
  else if (!open.length) add(base, '門清', 1);
  else if (self) add(base, '自摸', 1);
  if (listened) add(base, '聽牌', 1);
  if (robbed) add(base, '搶槓', 1);
  if (afterKong) add(base, '槓上開花', 1);
  if (lastTile) add(base, self ? '海底撈月' : '河底撈魚', 1);
  const need = 5 - melds.length;
  if (!need && open.length === 5) add(base, self ? '半求人' : '全求人', self ? 1 : 2);

  const before = countOf(hand);
  before[tile]--;
  const waits = waitsOf(before, need);
  const all = [...hand, ...melds.flatMap((m) => m.tiles)];
  const suits = new Set(all.filter((k) => k < 27).map((k) => Math.floor(k / 9)));
  const honors = all.some(isHonor);

  let best = null;
  let most = -1;
  for (const sp of splits(countOf(hand), need)) {
    // 胡的那張可能在不同的位置，挑台數最多的算
    const places = sp.sets.map((s, i) => (s.run ? tile >= s.k && tile <= s.k + 2 && tile < 27 : s.k === tile) && i).filter((i) => i !== false);
    if (sp.pair === tile) places.push(-1);
    for (const at of places) {
      const f = [];
      const trips = [...sp.sets.filter((s) => !s.run).map((s) => s.k), ...melds.filter((m) => m.type !== 'chow').map((m) => m.tiles[0])];
      const hidden = sp.sets.filter((s, i) => !s.run && (self || i !== at)).length + melds.length - open.length;
      const dragons = trips.filter((k) => k >= 31).length;
      const winds = trips.filter((k) => k >= 27 && k < 31).length;
      if (dragons === 3) add(f, '大三元', 8);
      else if (dragons === 2 && sp.pair >= 31) add(f, '小三元', 4);
      else for (const k of trips) if (k >= 31) add(f, `${'中發白'[k - 31]}刻`, 1);
      if (winds === 4) add(f, '大四喜', 16);
      else if (winds === 3 && sp.pair >= 27 && sp.pair < 31) add(f, '小四喜', 8);
      else {
        if (trips.includes(27 + roundWind)) add(f, `圈風 ${WINDS[roundWind]}`, 1);
        if (trips.includes(27 + seatWind)) add(f, `門風 ${WINDS[seatWind]}`, 1);
      }
      if (!suits.size) add(f, '字一色', 16);
      else if (suits.size === 1) add(f, honors ? '混一色' : '清一色', honors ? 4 : 8);
      if (trips.length === 5) add(f, '碰碰胡', 4);
      if (hidden >= 3) add(f, ['三暗刻', '四暗刻', '五暗刻'][hidden - 3], [2, 5, 8][hidden - 3]);
      const s = sp.sets[at];
      const both = s?.run && ((tile === s.k && s.k % 9 < 6) || (tile === s.k + 2 && s.k % 9 > 0));
      if (!trips.length && !honors && !flowers.length && !self && both && waits.length > 1) add(f, '平胡', 2);
      else if (waits.length === 1 && need) add(f, '獨聽', 1);
      const sum = f.reduce((a, b) => a + b.tai, 0);
      if (sum > most) {
        most = sum;
        best = f;
      }
    }
  }
  const list = [...base, ...(best || [])];
  return list.length ? list : [{ name: '雞胡', tai: 0 }];
}
