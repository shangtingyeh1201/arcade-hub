import { RANK_BONUS, formatTime } from '../config.js';
import { el, add, button, shield } from './dom.js';

/** 完賽成績單 */
export function resultPanel({ race, result, record, onSubmit, onAgain, onGarage }) {
  const { track, level } = race;
  const box = el('section', 'tr-result', null, { 'aria-label': '比賽結果' });
  const bonus = RANK_BONUS[result.place - 1] || 0;
  const parts = [['時間', result.score - bonus - result.style], ['名次', bonus], ['甩尾', result.style]];
  const table = el('ol');
  result.rows.forEach((r, i) => add(table, add(el('li', r.isPlayer ? 'me' : ''), el('b', '', String(i + 1)), el('span', '', r.name), el('small', '', r.car), el('time', '', `${r.sure ? '' : '約 '}${formatTime(r.time)}`))));
  const time = add(el('p', 'time'), el('b', '', formatTime(result.time)), record ? el('em', '', '新紀錄') : null);
  const submit = button('tr-go', '登錄成績', onSubmit);
  add(box,
    add(el('header'), shield(track.meta), add(el('div'), el('h2', '', result.place === 1 ? '冠軍！' : `第 ${result.place} 名`), el('p', '', `${track.meta.title}・${race.laps > 1 ? `${race.laps} 圈・` : ''}${level.title}・${race.wet ? '濕地' : '乾地'}`))),
    time,
    result.bestLap && race.laps > 1 ? el('p', 'lap', `最快單圈 ${formatTime(result.bestLap)}`) : null,
    add(el('div', 'score'), add(el('div', 'sum'), el('span', '', '總分'), el('b', '', result.score.toLocaleString())), ...parts.map(([k, v]) => add(el('div'), el('span', '', k), el('b', '', `+${v.toLocaleString()}`)))),
    table,
    add(el('footer'), button('tr-back', '遊戲主頁', onGarage), button('tr-back', '再跑一次', onAgain), submit));
  return { el: box, submit };
}
