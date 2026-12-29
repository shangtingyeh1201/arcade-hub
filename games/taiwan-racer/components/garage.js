import { CARS, TYRES, RIMS, NITROS, LIVERIES, buildSpec, abilityBars, carOf, liveryOf } from '../vehicles/specs.js';
import { swatch } from '../vehicles/liveries.js';
import { el, add, button, text } from './dom.js';

/** 車庫介面：選車、換零件、即時能力條。3D 畫面由 showroom.js 負責 */
const pct = (v) => `${v > 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))}%`;
const diff = (label, now, base) => (Math.abs(now / base - 1) < 0.004 ? null : `${label} ${pct(now / base - 1)}`);

/** 每種零件實際改變了什麼，直接由規格算出來，不會和物理對不上 */
export const EFFECTS = {
  tyre: (t) => [diff('乾地', t.dry, 1), `濕地 ${pct(t.wet - 1)}`, diff('車尾', t.rear, 1), diff('集氣', t.charge, 1)],
  rim: (r) => [diff('加速', r.accel, 1), diff('轉向', r.turn, 1), diff('極速', r.top, 1)],
  nitro: (n) => [`推力 ×${n.thrust}`, `續航 ×${n.last}`, n.bursts > 1 ? `短噴 ${n.bursts} 段` : null]
};

const TABS = [
  { id: 'tyre', title: '輪胎', list: TYRES },
  { id: 'rim', title: '輪框', list: RIMS },
  { id: 'nitro', title: '噴射', list: NITROS },
  { id: 'livery', title: '塗裝', list: LIVERIES }
];

export class Garage {
  /** onChange(setup)、onLook(分頁)、onNext() */
  constructor({ setup, onChange, onLook, onNext, onTick }) {
    this.setup = setup;
    this.onChange = onChange;
    this.onLook = onLook;
    this.onTick = onTick;
    this.tab = 'tyre';
    this.el = el('section', 'tr-garage', null, { 'aria-label': '車庫' });

    const head = add(el('header', 'tr-head'), add(el('h1'), el('span', '', '台灣疾速'), el('small', '', '環島競飆')));

    // 車款
    this.cars = add(el('div', 'tr-cars', null, { role: 'group', 'aria-label': '選擇車款' }), ...CARS.map((c) => {
      const b = add(button('tr-car', '', () => this.pick({ car: c.id }, 'car'), { 'data-id': c.id }), el('strong', '', c.name), el('small', '', c.kind));
      return b;
    }));

    // 能力條
    this.note = el('p', 'tr-note');
    this.bars = {};
    const bars = el('dl', 'tr-bars');
    for (const [id, name] of [['top', '極速'], ['accel', '加速'], ['turn', '操控'], ['nitro', '氮氣']]) {
      const fill = el('i');
      const value = el('b');
      this.bars[id] = { fill, value };
      add(bars, el('dt', '', name), add(el('dd'), add(el('span'), fill), value));
    }

    // 零件
    this.tabs = add(el('div', 'tr-tabs', null, { role: 'tablist' }), ...TABS.map((t) => button('', t.title, () => this.open(t.id), { role: 'tab', 'data-id': t.id })));
    this.options = el('div', 'tr-options', null, { role: 'tabpanel' });
    const next = button('tr-go', '選擇賽道', onNext);
    this.next = next;

    add(this.el, head, this.cars, add(el('div', 'tr-stats'), this.note, bars), add(el('div', 'tr-parts'), this.tabs, this.options, next));
    this.open('tyre', true);
    this.sync();
  }

  pick(change, look) {
    this.setup = { ...this.setup, ...change };
    this.sync();
    this.onTick('pick');
    this.onChange(this.setup);
    if (look) this.onLook(look);
  }

  open(id, silent = false) {
    this.tab = id;
    for (const b of this.tabs.children) b.setAttribute('aria-selected', String(b.getAttribute('data-id') === id));
    const tab = TABS.find((t) => t.id === id);
    this.options.textContent = '';
    this.items = [];
    for (const item of tab.list) {
      if (id === 'livery') {
        const row = el('div', 'tr-paint');
        const chips = item.colors.map((_, i) => {
          const c = swatch(item.id, i);
          const b = button('tr-chip', '', () => this.pick({ livery: item.id, color: i }), { 'aria-label': `${item.name} 配色 ${i + 1}` });
          const step = 100 / c.length;
          b.style.setProperty('--c', c.length === 1 ? c[0] : `linear-gradient(115deg, ${c.map((v, k) => `${v} ${k * step}% ${(k + 1) * step}%`).join(', ')})`);
          this.items.push({ node: b, on: () => this.setup.livery === item.id && this.setup.color === i });
          return b;
        });
        add(this.options, add(row, el('strong', '', item.name), add(el('div', 'chips'), ...chips)));
        continue;
      }
      const effects = EFFECTS[id](item).filter(Boolean);
      const b = add(button('tr-item', '', () => this.pick({ [id]: item.id })), el('strong', '', item.name), el('small', '', item.note));
      add(b, add(el('span', 'fx'), ...(effects.length ? effects : ['標準']).map((t) => el('em', t.includes('−') ? 'down' : t.includes('+') ? 'up' : '', t))));
      this.items.push({ node: b, on: () => this.setup[id] === item.id });
      add(this.options, b);
    }
    this.mark();
    if (!silent) {
      this.onTick('tab');
      this.onLook(id);
    }
  }

  mark() {
    for (const { node, on } of this.items) node.setAttribute('aria-pressed', String(on()));
    for (const b of this.cars.children) b.setAttribute('aria-pressed', String(b.getAttribute('data-id') === this.setup.car));
  }

  sync() {
    const { setup } = this;
    const k = buildSpec(setup);
    const v = abilityBars(setup);
    const to100 = zeroTo100(k);
    const shown = { top: `${Math.round(k.vmax * 3.6)} km/h`, accel: `${to100.toFixed(1)} 秒`, turn: String(Math.round(v.turn * 100)), nitro: `${k.nitro.last.toFixed(1)} 秒` };
    for (const [id, bar] of Object.entries(this.bars)) {
      bar.fill.style.setProperty('--v', v[id].toFixed(3));
      text(bar.value, shown[id]);
    }
    text(this.note, carOf(setup.car).note);
    this.mark();
  }

  get summary() {
    const { setup } = this;
    return `${carOf(setup.car).name}・${liveryOf(setup.livery).name}`;
  }
}

/** 零到一百公里的秒數，和物理用同一條動力公式 */
export function zeroTo100(k) {
  let u = 0;
  let t = 0;
  while (u < 27.78 && t < 12) {
    u += (Math.min(k.launch, k.power / Math.max(u, 1)) - k.drag * u * u) * 0.005;
    t += 0.005;
  }
  return t;
}
