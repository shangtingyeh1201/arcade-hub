/**
 * 大老二的規則。牌用 0～51 表示：數字越大牌越大。
 * 點數 c >> 2：0 是 3，1 是 4 … 11 是 A，12 是 2；花色 c & 3：梅花 < 方塊 < 紅心 < 黑桃。
 */
export const rankOf = (c) => c >> 2;
export const suitOf = (c) => c & 3;
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export const TYPES = { single: '單張', pair: '對子', straight: '順子', full: '葫蘆', four: '鐵支', flush: '同花順' };

/** 可以壓任何牌的等級：鐵支 1、同花順 2、其他 0 */
export const power = (p) => (p.type === 'flush' ? 2 : p.type === 'four' ? 1 : 0);

/** 順子的大小：A2345 最小、10JQKA 第二大、23456 最大；不是順子回傳 -1 */
function straightKey(cards) {
  const r = cards.map(rankOf);
  for (let i = 1; i < 5; i++) if (r[i] === r[i - 1]) return -1;
  const s = r.join();
  if (s === '0,1,2,11,12') return suitOf(cards[2]); // A2345 看 5 的花色
  if (s === '0,1,2,3,12') return 40 + suitOf(cards[4]); // 23456 看 2 的花色
  if (r[4] - r[0] === 4 && r[4] < 12) return (r[4] - 3) * 4 + suitOf(cards[4]);
  return -1;
}

/** 看這幾張是什麼牌型；cards 要由小到大。不能出的回傳 null */
export function classify(cards) {
  const n = cards.length;
  if (n === 1) return { type: 'single', key: cards[0], cards };
  if (n === 2) return rankOf(cards[0]) === rankOf(cards[1]) ? { type: 'pair', key: cards[1], cards } : null;
  if (n !== 5) return null;
  const r = cards.map(rankOf);
  if (r[0] === r[3] || r[1] === r[4]) return { type: 'four', key: r[2], cards };
  if ((r[0] === r[2] && r[3] === r[4]) || (r[0] === r[1] && r[2] === r[4])) return { type: 'full', key: r[2], cards };
  const key = straightKey(cards);
  if (key < 0) return null;
  const same = cards.every((c) => suitOf(c) === suitOf(cards[0]));
  return { type: same ? 'flush' : 'straight', key, cards };
}

/** a 能不能壓過桌上的 b */
export function beats(a, b) {
  if (!a) return false;
  if (!b) return true;
  const [pa, pb] = [power(a), power(b)];
  if (pa !== pb) return pa > pb;
  return a.type === b.type && a.key > b.key;
}

/** 手上所有排得出來的牌型 */
export function listAll(hand) {
  const h = [...hand].sort((a, b) => a - b);
  const n = h.length;
  const r = h.map(rankOf);
  const out = h.map((c) => ({ type: 'single', key: c, cards: [c] }));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n && rankOf(h[j]) === rankOf(h[i]); j++) out.push({ type: 'pair', key: h[j], cards: [h[i], h[j]] });
  for (let a = 0; a < n - 4; a++)
    for (let b = a + 1; b < n - 3; b++)
      for (let c = b + 1; c < n - 2; c++)
        for (let d = c + 1; d < n - 1; d++)
          for (let e = d + 1; e < n; e++) {
            // 先看點數像不像五張的牌型，不像的直接跳過（一手牌有 1287 種五張，每種都細看手機會卡）
            const like =
              r[a] === r[b] || r[b] === r[c] || r[c] === r[d] || r[d] === r[e]
                ? r[a] === r[d] || r[b] === r[e] || (r[a] === r[b] && r[d] === r[e])
                : r[e] - r[a] === 4 || (r[a] === 0 && r[e] === 12);
            if (!like) continue;
            const p = classify([h[a], h[b], h[c], h[d], h[e]]);
            if (p) out.push(p);
          }
  return out;
}

/** 現在可以出的牌；first 表示第一手一定要有梅花 3 */
export function legal(hand, table, first = false) {
  return listAll(hand).filter((p) => beats(p, table) && (!first || p.cards.includes(0)));
}

export function deal() {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return [0, 1, 2, 3].map((k) => deck.slice(k * 13, k * 13 + 13).sort((a, b) => a - b));
}
