import { decide, rankDiscards } from './brain.js';
import { createMatch } from './match.js';
import { CAST } from './people.js';

/**
 * 牌桌管理：電腦什麼時候出牌、真人超過時間怎麼辦、一局打完什麼時候換下一局。
 * 單機跑在自己這邊；連線時只有房主跑，其他人把動作送過來。
 */
const TURN = 25; // 連線時每次出牌的秒數
const CLAIM = 12; // 要不要吃碰胡的秒數
const REST = 15; // 看結算的秒數

export function createTable({ seats, online = false, dealer }) {
  const m = createMatch({ seats, dealer });
  const wait = [null, null, null, null]; // 每個人這一次已經等多久
  const missed = [0, 0, 0, 0];
  let ready = [false, false, false, false];
  let rest = 0;

  const robot = (s) => seats[s].ai || seats[s].off;

  function step(s, dt) {
    const turn = m.S.phase === 'turn';
    const key = `${m.S.evId}|${m.S.phase}`;
    if (wait[s]?.key !== key) wait[s] = { key, t: 0, think: turn ? 0.75 + Math.random() * 0.55 : 0.55 + Math.random() * 0.3 };
    const w = wait[s];
    w.t += dt;
    const o = m.S.opts[s];
    if (robot(s)) {
      if (w.t >= w.think) m.act(s, decide(m.view(s), CAST[seats[s].who].skill));
      return;
    }
    // 已經聽牌：不能胡就自動打掉
    if (turn && m.S.listen[s] && !o.win) {
      if (w.t > 0.8) m.act(s, { t: 'discard', k: m.S.drawn });
      return;
    }
    if (!online || w.t < (turn ? TURN : CLAIM) + 1) return;
    // 超過時間：幫忙打掉，連續兩次就先請電腦代打，回來隨時可以接手
    missed[s]++;
    if (missed[s] >= 2) seats[s].off = true;
    if (o.win) m.act(s, { t: 'win' });
    else if (turn) m.act(s, { t: 'discard', k: m.S.listen[s] ? m.S.drawn : rankDiscards(m.view(s))[0].k });
    else m.act(s, { t: 'pass' });
  }

  return {
    m,
    seats,
    tick(dt) {
      if (m.S.phase === 'over') return;
      if (m.S.phase === 'end') {
        rest += dt;
        const people = seats.map((q, i) => i).filter((i) => !robot(i));
        if ((online && rest > REST) || (rest > 1 && people.length && people.every((i) => ready[i])) || (!people.length && rest > 4)) {
          rest = 0;
          ready = [false, false, false, false];
          m.next();
        }
        return;
      }
      for (const s of m.waiting()) if (m.waiting().includes(s)) step(s, dt);
    },
    /** 真人的動作；at 是他看到的畫面編號，太舊的動作不算 */
    act(s, a) {
      if (a.t === 'hello') {
        seats[s].off = false;
        missed[s] = 0;
        return true;
      }
      if (a.at !== undefined && a.at !== m.S.evId) return false;
      if (a.t === 'ready') {
        if (m.S.phase !== 'end') return false;
        ready[s] = true;
        return true;
      }
      const ok = m.act(s, a);
      if (ok) {
        missed[s] = 0;
        seats[s].off = false;
      }
      return ok;
    },
    view(s) {
      const v = m.view(s);
      v.at = m.S.evId;
      v.online = online;
      v.ready = ready;
      return v;
    },
    /** 還剩幾秒；單機不計時 */
    left(s) {
      if (!online) return -1;
      if (m.S.phase === 'end') return Math.max(0, REST - rest);
      const who = m.S.phase === 'claim' ? (m.S.opts[s] && !m.S.answers[s] ? s : -1) : m.S.turn;
      if (who < 0 || robot(who)) return -1;
      const limit = m.S.phase === 'turn' ? TURN : CLAIM;
      return Math.max(0, limit - (wait[who]?.key === `${m.S.evId}|${m.S.phase}` ? wait[who].t : 0));
    }
  };
}
