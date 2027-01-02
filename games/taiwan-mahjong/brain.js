import { countOf, distance, isHonor } from './rules.js';

/**
 * 電腦怎麼打：只看 view（自己的牌和桌上看得到的牌），不偷看別人。
 * 先求離胡牌更近，再比「哪一張打掉之後，有用的牌最多」；有人聽牌而自己還很遠時，改打安全牌。
 * skill 0～1，越低越常打得隨便。
 */
function unseenOf(v) {
  const left = new Array(34).fill(4);
  const see = (k) => k >= 0 && k < 34 && left[k]--;
  v.hand.forEach(see);
  v.rivers.forEach((r) => r.forEach(see));
  v.melds.forEach((l) => l.forEach((m) => m.tiles.forEach(see)));
  return left;
}

/** 摸到會更靠近胡牌的牌還剩幾張 */
function useful(c, need, now, left) {
  let n = 0;
  for (let k = 0; k < 34; k++) {
    if (left[k] <= 0) continue;
    // 手上完全沒有靠近的牌，摸了也沒用
    if (!c[k] && (isHonor(k) || !((k % 9 > 0 && c[k - 1]) || (k % 9 > 1 && c[k - 2]) || (k % 9 < 8 && c[k + 1]) || (k % 9 < 7 && c[k + 2]))) && now > 0) continue;
    c[k]++;
    if (distance(c, need) < now) n += left[k];
    c[k]--;
  }
  return n;
}

const worth = (v, k) => (k >= 31 || k === 27 || k === 27 + ((v.me - v.dealer + 4) % 4) ? 1 : 0);

/** 每一張打掉的好壞，由好到壞 */
export function rankDiscards(v, skill = 1) {
  const c = countOf(v.hand);
  const need = 5 - v.melds[v.me].length;
  const left = unseenOf(v);
  const kinds = [...new Set(v.hand)];
  const list = kinds.map((k) => {
    c[k]--;
    const d = distance(c, need);
    c[k]++;
    return { k, d };
  });
  const near = Math.min(...list.map((q) => q.d));
  const scary = [0, 1, 2, 3].filter((i) => i !== v.me && (v.listen[i] || (v.remain < 30 && v.melds[i].length >= 4)));
  for (const q of list) {
    const k = q.k;
    q.v = -q.d * 100;
    if (q.d === near) {
      c[k]--;
      q.v += useful(c, need, q.d, left);
      c[k]++;
    }
    if (isHonor(k)) q.v += c[k] === 1 ? 3 - worth(v, k) * 1.5 - (left[k] > 1 ? 0.5 : 0) : -4 * worth(v, k);
    else q.v += Math.abs((k % 9) - 4) * 0.35; // 一樣好就先打邊邊的
    for (const i of scary) {
      const safe = v.rivers[i].includes(k) ? 0 : left[k] <= 0 && isHonor(k) ? 0.1 : isHonor(k) ? 0.5 : 1 - Math.abs((k % 9) - 4) * 0.08;
      q.v -= safe * (near >= 2 ? 160 : near === 1 ? 30 : 5) * (0.4 + 0.6 * skill);
    }
    q.v += (Math.random() - 0.5) * (1 - skill) * 26;
  }
  return list.sort((a, b) => b.v - a.v);
}

export function decide(v, skill = 1) {
  const o = v.opts;
  if (!o) return null;
  if (o.win) return { t: 'win' };
  const c = countOf(v.hand);
  const mine = v.melds[v.me];
  const need = 5 - mine.length;
  if (v.phase === 'turn') {
    if (v.listen[v.me]) return { t: 'discard', k: v.drawn };
    const ranked = rankDiscards(v, skill);
    for (const k of o.kong) {
      // 槓了不會離胡牌更遠才槓
      const n = c[k];
      c[k] = 0;
      const after = distance(c, n === 4 ? need - 1 : need);
      c[k] = n;
      if (after <= ranked[0].d) return { t: 'kong', k };
    }
    const k = ranked[0].k;
    return { t: 'discard', k, listen: o.listen.includes(k) && v.remain > 3 };
  }
  // 吃碰：拿了之後要真的更靠近胡牌
  const k = v.last.k;
  const now = distance(c, need);
  const best = (used) => {
    for (const t of used) c[t]--;
    let d = 99;
    for (let t = 0; t < 34; t++) {
      if (!c[t]) continue;
      c[t]--;
      d = Math.min(d, distance(c, need - 1));
      c[t]++;
    }
    for (const t of used) c[t]++;
    return d;
  };
  const open = mine.some((m) => m.type !== 'dark');
  const keen = open ? 1 : now <= 2 ? 0.9 : 0.55;
  if (o.kong && distance(Object.assign([...c], { [k]: 0 }), need - 1) <= now && (open || worth(v, k))) return { t: 'kong', k };
  if (o.pong) {
    const d = best([k, k]);
    if (d < now && Math.random() < (worth(v, k) ? 1 : keen)) return { t: 'pong' };
    if (d === now && worth(v, k) && Math.random() < 0.6) return { t: 'pong' };
  }
  let pick = null;
  for (const a of o.chow) {
    const d = best([a, a + 1, a + 2].filter((t) => t !== k));
    if (d < now && (!pick || d < pick.d)) pick = { d, a };
  }
  if (pick && Math.random() < keen * (0.55 + 0.45 * skill)) return { t: 'chow', k: pick.a };
  return { t: 'pass' };
}
