import { beats, classify, listAll, rankOf } from './rules.js';

/**
 * 電腦怎麼出牌：把手牌拆成最少手數（每一組牌越難被壓過，就越不算一手），
 * 再比較「出這組之後剩下幾手」和「不出」哪個好。只看自己的牌和已經出過的牌，不偷看別人。
 */
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random());

/** 這組牌出去之後沒人壓得過的機會（粗估） */
function makeStrength(hand, seen, others) {
  const known = new Set([...hand, ...seen]);
  const hidden = [];
  for (let c = 0; c < 52; c++) if (!known.has(c)) hidden.push(c);
  const byRank = Array(13).fill(0);
  for (const c of hidden) byRank[rankOf(c)]++;
  const most = Math.max(...others);
  return (p) => {
    if (p.type === 'single') return 0.82 ** hidden.filter((c) => c > p.key).length;
    if (p.type === 'pair') {
      if (most < 2) return 1;
      let k = 0;
      for (let r = rankOf(p.key) + 1; r < 13; r++) if (byRank[r] >= 2) k++;
      return 0.72 ** k;
    }
    if (most < 5) return 1;
    if (p.type === 'straight') return 0.42 + 0.0085 * p.key;
    if (p.type === 'full') return 0.7 + 0.022 * p.key;
    return p.type === 'four' ? 0.96 : 0.99;
  };
}

/**
 * hand 手牌、table 桌上的牌（自己先出是 null）、first 第一手、seen 出過的牌、
 * others 其他三家剩幾張（下一家排第一個）、rival 桌上這手牌的主人剩幾張、noise 失誤的程度。回傳要出的牌，不出是 null
 */
export function choose(hand, { table, first, seen, others, rival = 13, noise = 0 }) {
  const every = listAll(hand);
  let options = every.filter((p) => beats(p, table) && (!first || p.cards.includes(0)));
  if (!options.length) return null;
  const out = options.find((p) => p.cards.length === hand.length);
  if (out) return out;
  // 有人剩最後一張：先出時不送單張；下一家剩一張時，單張要頂最大的
  const danger = others.includes(1);
  if (danger && !table && options.some((p) => p.type !== 'single')) options = options.filter((p) => p.type !== 'single');
  if (others[0] === 1 || (danger && !table)) {
    const top = Math.max(...options.filter((p) => p.type === 'single').map((p) => p.key));
    options = options.filter((p) => p.type !== 'single' || p.key === top);
  }
  // 桌上的牌是剩一張的人出的，或下一家剩一張：壓得過就不能放他走
  const must = table && (rival === 1 || (others[0] === 1 && table.type === 'single'));
  const strength = makeStrength(hand, seen, others);
  const at = new Map(hand.map((c, i) => [c, i]));
  const maskOf = (cards) => cards.reduce((m, c) => m | (1 << at.get(c)), 0);
  // 每一組牌掛在它最小的那張下面，拆牌時一定從最小的開始拿
  const groups = hand.map(() => []);
  for (const p of every) groups[at.get(p.cards[0])].push({ m: maskOf(p.cards), cost: 1 - 0.85 * strength(p) });
  const memo = new Map([[0, 0]]);
  const need = (mask) => {
    const had = memo.get(mask);
    if (had !== undefined) return had;
    let best = 99;
    for (const g of groups[31 - Math.clz32(mask & -mask)]) {
      if ((g.m & mask) === g.m) best = Math.min(best, g.cost + need(mask & ~g.m));
    }
    memo.set(mask, best);
    return best;
  };
  const all = (1 << hand.length) - 1;
  const least = Math.min(...others);
  // 還早就先留大牌；有人快出完了就要搶
  const save = least <= 2 ? -0.6 : least <= 5 ? -0.05 : 0.25;
  let best = null;
  let low = table && !must ? need(all) + gauss() * noise : 1e9;
  for (const p of options) {
    const rest = all & ~maskOf(p.cards);
    const s = strength(p);
    let v = need(rest) - 0.85 * s + save * s;
    if (!table) v -= 0.04 * p.cards.length;
    if (p.type === 'single' && danger) v += 1.2 * (1 - s); // 有人剩一張，單張盡量出大一點
    if (s > 0.95 && need(rest) < 1 && classify(hand.filter((c) => !p.cards.includes(c)))) v -= 20;
    v += gauss() * noise;
    if (v < low) {
      low = v;
      best = p;
    }
  }
  return best;
}
