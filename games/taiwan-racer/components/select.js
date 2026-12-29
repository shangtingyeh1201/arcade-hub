import { LEVELS, QUALITIES, formatTime } from '../config.js';
import { bestKey, lapsFor } from '../save.js';
import { TRACKS, trackMeta } from '../tracks/index.js';
import { el, add, button, text, shield } from './dom.js';
import { outlineOf, profileOf, trackFacts } from './outline.js';

/** 選擇賽道與比賽設定 */
export class TrackSelect {
  /** load(id) 取得賽道資料、onChange(設定)、onBack()、onGo() */
  constructor({ save, load, onChange, onBack, onGo, onTick }) {
    this.save = save;
    this.load = load;
    this.groups = [];
    this.onChange = onChange;
    this.onTick = onTick;
    this.el = el('section', 'tr-select', null, { 'aria-label': '選擇賽道' });
    this.cards = add(el('div', 'tr-tracks', null, { role: 'group', 'aria-label': '選擇賽道' }), ...TRACKS.map((t) => this.card(t)));

    this.map = el('div', 'tr-map');
    this.name = el('h2');
    this.road = el('p', 'road');
    this.note = el('p', 'tr-note');
    this.facts = el('dl', 'tr-facts');
    this.best = el('p', 'tr-best');
    const about = add(el('div', 'tr-about'), this.name, this.road, this.note, this.facts, this.best);

    const sets = add(el('div', 'tr-sets'),
      this.group('對手', LEVELS, () => save.level, (id) => ({ level: id })),
      this.lapSet = this.group('圈數', [{ id: 1, title: '1 圈' }, { id: 3, title: '3 圈' }], () => lapsFor(save), (id) => ({ laps: id })),
      this.group('路面', [{ id: 'dry', title: '乾地' }, { id: 'wet', title: '濕地' }], () => (this.wet ? 'wet' : 'dry'), (id) => ({ wet: id === 'wet' })),
      this.group('動態配速', [{ id: 'on', title: '開' }, { id: 'off', title: '關' }], () => (save.rubber ? 'on' : 'off'), (id) => ({ rubber: id === 'on' })),
      this.group('畫質', QUALITIES, () => save.quality, (id) => ({ quality: id })));
    this.go = button('tr-go', '開車上路', onGo);
    const foot = add(el('footer', 'tr-foot'), button('tr-back', '回車庫', onBack), this.go);
    const credit = el('p', 'tr-credit', '路線、街道與樓房 © OpenStreetMap 貢獻者（ODbL）；路寬與標線依國土測繪中心空照圖量測');
    add(this.el, this.cards, add(el('div', 'tr-detail'), this.map, about, sets, foot, credit));
    this.show();
    for (const t of TRACKS) this.thumb(t.id);
  }

  get wet() {
    return this.save.wet ?? trackMeta(this.save.track).wet;
  }

  card(meta) {
    const art = el('span', 'art');
    const b = add(button('tr-track', '', () => this.pick(meta.id), { 'data-id': meta.id }), shield(meta), add(el('span', 'txt'), el('strong', '', meta.title), el('small', '', meta.tags.join('・'))), art);
    b.art = art;
    return b;
  }

  async thumb(id) {
    try {
      const track = await this.load(id);
      const card = [...this.cards.children].find((c) => c.getAttribute('data-id') === id);
      card.art.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="${outlineOf(track, 60, 6).path}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
      if (id === this.save.track) this.draw(track);
    } catch { /* 按「開車上路」時會再試一次並顯示原因 */ }
  }

  pick(id) {
    if (this.save.track !== id) this.save.wet = null; // 換賽道就回到那條路原本的路況
    this.save.track = id;
    this.onTick('pick');
    this.onChange();
    this.show();
  }

  group(title, list, now, change) {
    const box = el('div', 'tr-seg', null, { role: 'group', 'aria-label': title });
    const nodes = list.map((o) => {
      const b = button('', o.title, () => {
        Object.assign(this.save, change(o.id));
        this.onTick('tab');
        this.onChange();
        this.mark();
      });
      return { b, id: o.id };
    });
    this.groups.push(() => nodes.forEach(({ b, id }) => b.setAttribute('aria-pressed', String(id === now()))));
    return add(el('div', 'tr-set'), el('span', '', title), add(box, ...nodes.map((n) => n.b)));
  }

  mark() {
    for (const f of this.groups) f();
    const best = this.save.best[bestKey(this.save.track, lapsFor(this.save))];
    text(this.best, best ? `你的最佳紀錄 ${formatTime(best.time)}${best.lap && best.lap < best.time ? `，最快單圈 ${formatTime(best.lap)}` : ''}` : '這條路還沒有紀錄');
    for (const b of this.cards.children) b.setAttribute('aria-pressed', String(b.getAttribute('data-id') === this.save.track));
  }

  show() {
    const meta = trackMeta(this.save.track);
    text(this.name, meta.title);
    text(this.road, meta.road);
    text(this.note, meta.note);
    this.lapSet.hidden = meta.laps.length < 2;
    this.mark();
    // 手機上賽道卡片是橫向捲動，選中的那張要看得到
    requestAnimationFrame(() => {
      const on = /** @type {HTMLElement} */ (this.cards.querySelector(`[data-id=${meta.id}]`));
      if (on) this.cards.scrollLeft = on.offsetLeft - this.cards.offsetLeft - (this.cards.clientWidth - on.offsetWidth) / 2;
    });
    this.load(meta.id).then((track) => {
      if (this.save.track === meta.id) this.draw(track);
    }).catch(() => {});
  }

  draw(track) {
    const o = outlineOf(track, 300, 26);
    const p = profileOf(track, 300, 54);
    const f = trackFacts(track);
    const dot = ([x, y], c) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${c}" stroke="#fff" stroke-width="2.2"/>`;
    this.map.innerHTML = `<svg class="plan" viewBox="0 0 300 300" role="img" aria-label="${track.meta.title}路線圖"><path d="${o.path}" class="edge"/><path d="${o.path}" class="lane"/><path d="${o.path}" class="mid"/>${track.closed ? '' : dot(o.finish, '#16181b')}${dot(o.start, '#e2231a')}</svg><svg class="hill" viewBox="0 0 300 54" preserveAspectRatio="none" aria-hidden="true"><path d="${p.area}" class="fill"/><path d="${p.line}" class="top"/></svg>`;
    this.facts.textContent = '';
    const rows = [[track.closed ? '一圈' : '全長', `${f.km.toFixed(1)} 公里`], ['高低差', `${Math.round(f.hi - f.lo)} 公尺`], ['路寬', `約 ${f.wide.toFixed(1)} 公尺`], ['最急彎', `半徑 ${f.radius} 公尺`]];
    for (const [k, v] of rows) add(this.facts, el('dt', '', k), el('dd', '', v));
  }
}
