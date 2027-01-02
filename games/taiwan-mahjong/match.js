import { countOf, distance, scoreHand, waitsOf, wins } from './rules.js';

/**
 * 一場牌局（東風圈，四個人各當一次莊，莊家胡牌或流局就連莊）。
 * 這裡只管規則，不管畫面和時間：單機時跑在自己手機上，連線時跑在房主那邊。
 * 每個人只拿得到 view(自己) 的內容，看不到別人的手牌。
 */
export const BASE = 100;
export const TAI = 20;
export const START = 3000;
const DEAD = 16; // 最後留 16 張不摸

export function createMatch({ seats, dealer = Math.floor(Math.random() * 4), rng = Math.random }) {
  const S = {
    chips: [START, START, START, START], first: dealer, dealer, handNo: 0, streak: 0, phase: 'turn', turn: 0,
    wall: [], head: 0, hands: [], melds: [], flowers: [], rivers: [], listen: [], drawn: -1, last: null,
    opts: [], answers: [], result: null, ev: [], evId: 0, tailDraw: false, calm: true, stats: [0, 1, 2, 3].map(() => ({ win: 0, lose: 0 }))
  };
  const remain = () => Math.max(0, S.wall.length - S.head - DEAD);
  const log = (type, who, k = -1, more) => {
    S.ev.push({ id: ++S.evId, type, who, k, ...more });
    if (S.ev.length > 10) S.ev.shift();
  };
  const need = (w) => 5 - S.melds[w].length;
  const sort = (w) => S.hands[w].sort((a, b) => a - b);
  const drop = (w, k, n = 1) => {
    for (; n > 0; n--) S.hands[w].splice(S.hands[w].indexOf(k), 1);
  };

  /** 摸一張，摸到花就補到不是花為止；沒牌了回傳 -1 */
  function take(w, tail = false) {
    let k = tail ? S.wall.pop() : S.wall[S.head++];
    while (k >= 34) {
      S.flowers[w].push(k);
      log('flower', w, k);
      if (S.wall.length <= S.head) return -1;
      k = S.wall.pop();
    }
    return k;
  }

  function newHand() {
    S.wall = [];
    for (let k = 0; k < 34; k++) S.wall.push(k, k, k, k);
    for (let k = 34; k < 42; k++) S.wall.push(k);
    for (let i = S.wall.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [S.wall[i], S.wall[j]] = [S.wall[j], S.wall[i]];
    }
    S.head = 0;
    for (const key of ['hands', 'melds', 'flowers', 'rivers']) S[key] = [[], [], [], []];
    S.listen = [false, false, false, false];
    S.result = null;
    S.last = null;
    S.drawn = -1;
    S.ev = [];
    S.calm = true;
    log('deal', S.dealer);
    for (let i = 0; i < 4; i++) {
      const w = (S.dealer + i) % 4;
      for (let n = 0; n < 16; n++) S.hands[w].push(take(w));
      sort(w);
    }
    draw(S.dealer);
  }

  function draw(w, tail = false) {
    S.opts = [null, null, null, null];
    S.answers = [null, null, null, null];
    if (!tail && remain() <= 0) return finish(null);
    const k = take(w, tail);
    if (k < 0) return finish(null);
    S.turn = w;
    S.phase = 'turn';
    S.drawn = k;
    S.tailDraw = tail;
    S.hands[w].push(k);
    log('draw', w);
    S.opts[w] = turnOptions(w);
  }

  function turnOptions(w) {
    const hand = S.hands[w];
    const c = countOf(hand);
    const o = { discard: true, win: false, kong: [], listen: [] };
    if (S.drawn >= 0) {
      o.win = S.flowers[w].length === 8 || wins(c, need(w));
      if (!S.listen[w] && remain() > 0) {
        for (let k = 0; k < 34; k++) {
          if (c[k] === 4) o.kong.push(k);
          else if (c[k] && S.melds[w].some((m) => m.type === 'pong' && m.tiles[0] === k)) o.kong.push(k);
        }
      }
    }
    if (!S.listen[w] && remain() > 0) {
      for (let k = 0; k < 34; k++) {
        if (!c[k]) continue;
        c[k]--;
        if (distance(c, need(w)) === 0 && waitsOf(c, need(w)).length) o.listen.push(k);
        c[k]++;
      }
    }
    return o;
  }

  /** 有人打出一張（或加槓）之後，其他人能做什麼 */
  function offer(from, k, robbing) {
    S.phase = 'claim';
    S.last = { who: from, k, robbing };
    S.opts = [null, null, null, null];
    S.answers = [null, null, null, null];
    for (let d = 1; d < 4; d++) {
      const w = (from + d) % 4;
      const c = countOf(S.hands[w]);
      const o = { win: false, pong: false, kong: false, chow: [] };
      c[k]++;
      o.win = wins(c, need(w));
      c[k]--;
      if (!robbing && !S.listen[w] && remain() > 0) {
        o.pong = c[k] >= 2;
        o.kong = c[k] === 3;
        if (d === 1 && k < 27) {
          for (let a = k - 2; a <= k; a++) {
            if (a < 0 || Math.floor(a / 9) !== Math.floor(k / 9) || a % 9 > 6) continue;
            if ([a, a + 1, a + 2].every((t) => t === k || c[t])) o.chow.push(a);
          }
        }
      }
      if (o.win || o.pong || o.kong || o.chow.length) S.opts[w] = o;
    }
    settle();
  }

  const rank = (w, t) => (t === 'win' ? 30 - ((w - S.last.who + 4) % 4) : t === 'pong' || t === 'kong' ? 20 : t === 'chow' ? 10 : 0);
  const mostOf = (w) => {
    const o = S.opts[w];
    return rank(w, o.win ? 'win' : o.pong || o.kong ? 'pong' : 'chow');
  };

  /** 已經沒有人能搶在前面，就照最優先的做；胡 > 碰槓 > 吃 */
  function settle() {
    let best = -1;
    let top = 0;
    for (let w = 0; w < 4; w++) {
      const r = S.answers[w] ? rank(w, S.answers[w].t) : 0;
      if (r > top) {
        top = r;
        best = w;
      }
    }
    for (let w = 0; w < 4; w++) if (S.opts[w] && !S.answers[w] && mostOf(w) > top) return;
    const { who, k, robbing } = S.last;
    if (best < 0) {
      if (robbing) return addKong(who, k);
      return draw((who + 1) % 4);
    }
    const a = S.answers[best];
    if (a.t === 'win') return finish(best);
    S.rivers[who].pop();
    S.calm = false;
    if (a.t === 'chow') {
      const tiles = [a.k, a.k + 1, a.k + 2];
      for (const t of tiles) if (t !== k) drop(best, t);
      S.melds[best].push({ type: 'chow', tiles, got: k, from: who });
    } else {
      const n = a.t === 'pong' ? 2 : 3;
      drop(best, k, n);
      S.melds[best].push({ type: a.t, tiles: new Array(n + 1).fill(k), got: k, from: who });
    }
    log(a.t, best, k);
    if (a.t === 'kong') return draw(best, true);
    S.turn = best;
    S.phase = 'turn';
    S.drawn = -1;
    S.tailDraw = false;
    S.opts = [null, null, null, null];
    S.answers = [null, null, null, null];
    S.opts[best] = turnOptions(best);
  }

  function addKong(w, k) {
    drop(w, k);
    const m = S.melds[w].find((q) => q.type === 'pong' && q.tiles[0] === k);
    m.type = 'kong';
    m.tiles.push(k);
    draw(w, true);
  }

  function act(w, a) {
    const o = S.opts[w];
    if (!o || !a || S.phase === 'end' || S.phase === 'over') return false;
    if (S.phase === 'claim') {
      if (S.answers[w]) return false;
      if (a.t === 'win' ? !o.win : a.t === 'pong' ? !o.pong : a.t === 'kong' ? !o.kong : a.t === 'chow' ? !o.chow.includes(a.k) : a.t !== 'pass') return false;
      S.answers[w] = { t: a.t, k: a.k };
      settle();
      return true;
    }
    if (a.t === 'win') {
      if (!o.win) return false;
      finish(w);
      return true;
    }
    if (a.t === 'kong') {
      if (!o.kong.includes(a.k)) return false;
      S.calm = false;
      sort(w);
      if (S.hands[w].filter((t) => t === a.k).length === 4) {
        drop(w, a.k, 4);
        S.melds[w].push({ type: 'dark', tiles: [a.k, a.k, a.k, a.k], got: -1, from: w });
        log('dark', w);
        draw(w, true);
      } else {
        log('kong', w, a.k);
        offer(w, a.k, true);
      }
      return true;
    }
    if (a.t !== 'discard' || !S.hands[w].includes(a.k)) return false;
    if (S.listen[w] && a.k !== S.drawn) return false;
    if (a.listen) {
      if (!o.listen.includes(a.k)) return false;
      S.listen[w] = true;
      log('listen', w);
    }
    drop(w, a.k);
    sort(w);
    S.drawn = -1;
    S.rivers[w].push(a.k);
    log('discard', w, a.k);
    offer(w, a.k, false);
    return true;
  }

  /** 一局結束；w 是 null 就是流局 */
  function finish(w) {
    const self = S.phase === 'turn';
    S.phase = 'end';
    S.opts = [null, null, null, null];
    const pay = [0, 0, 0, 0];
    if (w === null) {
      S.result = { who: -1, pay, fans: [] };
      log('even', S.dealer);
    } else {
      const k = self ? S.drawn : S.last.k;
      const wind = (w - S.dealer + 4) % 4;
      const hand = self ? S.hands[w] : [...S.hands[w], k];
      const fans = scoreHand({
        hand, melds: S.melds[w], flowers: S.flowers[w], tile: k, self, seatWind: wind, listened: S.listen[w],
        robbed: !self && S.last.robbing, afterKong: self && S.tailDraw, lastTile: remain() === 0,
        heaven: self && S.calm && !S.rivers[w].length && !S.melds[w].length
      });
      const tai = fans.reduce((a, b) => a + b.tai, 0);
      const extra = 1 + 2 * S.streak; // 莊家 1 台，每連一次多 2 台
      const from = self ? [0, 1, 2, 3].filter((i) => i !== w) : [S.last.who];
      for (const i of from) {
        const t = tai + (w === S.dealer || i === S.dealer ? extra : 0);
        const money = Math.min(S.chips[i], BASE + TAI * t);
        pay[i] -= money;
        pay[w] += money;
        if (!self) S.stats[i].lose++;
      }
      const mine = w === S.dealer || (!self && S.last.who === S.dealer);
      if (mine) fans.push({ name: S.streak ? `莊家 連${S.streak}拉${S.streak}` : '莊家', tai: extra });
      S.stats[w].win++;
      if (!self) {
        S.hands[w].push(k);
        if (!S.last.robbing) S.rivers[S.last.who].pop();
      }
      S.result = { who: w, self, k, from: self ? -1 : S.last.who, fans, tai: fans.reduce((a, b) => a + b.tai, 0), pay };
      log(self ? 'zimo' : 'hu', w, k);
    }
    for (let i = 0; i < 4; i++) S.chips[i] += pay[i];
  }

  function next() {
    if (S.phase !== 'end') return false;
    const keep = S.result.who < 0 || S.result.who === S.dealer;
    if (keep) S.streak++;
    else {
      S.streak = 0;
      S.handNo++;
      S.dealer = (S.dealer + 1) % 4;
    }
    if (S.handNo > 3 || S.chips.some((c) => c <= 0)) {
      S.phase = 'over';
      return true;
    }
    newHand();
    return true;
  }

  function view(w) {
    const show = S.phase === 'end' || S.phase === 'over';
    return {
      me: w, seats: seats.map((s) => ({ name: s.name, who: s.who, ai: Boolean(s.ai), off: Boolean(s.off) })),
      chips: S.chips, dealer: S.dealer, handNo: S.handNo, streak: S.streak, remain: remain(), phase: S.phase, turn: S.turn,
      hand: S.hands[w], drawn: S.turn === w && S.phase === 'turn' ? S.drawn : -1, counts: S.hands.map((h) => h.length),
      melds: S.melds.map((l, i) => l.map((m) => (m.type === 'dark' && i !== w && !show ? { ...m, tiles: [-1, -1, -1, -1] } : m))),
      flowers: S.flowers, rivers: S.rivers, listen: S.listen, last: S.last, opts: S.answers[w] ? null : S.opts[w], result: S.result, ev: S.ev,
      show: show ? S.hands : null, stats: S.stats
    };
  }

  newHand();
  /** 還在等誰決定 */
  const waiting = () => (S.phase === 'turn' ? [S.turn] : S.phase === 'claim' ? [0, 1, 2, 3].filter((i) => S.opts[i] && !S.answers[i]) : []);
  return { S, act, next, view, waiting, remain, seats };
}
