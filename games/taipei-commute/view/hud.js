import { spanAt } from '../map/pathfind.js';
import { JAM_COLORS } from './renderer.js';

/** 建立元素的小工具 */
export function el(tag, cls, text, attrs) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  if (attrs) for (const k of Object.keys(attrs)) n.setAttribute(k, attrs[k]);
  return n;
}
export const add = (parent, ...kids) => {
  for (const k of kids) parent.appendChild(k);
  return parent;
};

export const hhmm = (min) => {
  const m = Math.floor(min + 1e-6);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  straight: svg('<path d="M12 21V4M6 10l6-6 6 6"/>'),
  left: svg('<path d="M18 21v-8a3 3 0 0 0-3-3H5M10 4.500 4.500 10l5.500 5.500"/>'),
  right: svg('<path d="M6 21v-8a3 3 0 0 1 3-3h10M14 4.500 19.500 10 14 15.500"/>'),
  uturn: svg('<path d="M18 21V9a5 5 0 0 0-10 0v8M4 13l4 4 4-4"/>'),
  hook: svg('<path d="M7 21V7h11M18 7v-3M14 3l4-1 1 4" stroke-width="2.400"/><rect x="13.500" y="10" width="7" height="6"/>'),
  flag: svg('<path d="M6 21V4h12l-3 4 3 4H6"/>')
};
const JAM_TEXT = ['順暢', '車多', '壅塞'];
const LIGHT = { r: ['#ff5a4f', '紅燈'], y: ['#ffc02e', '黃燈'], g: ['#35e08a', '綠燈'] };
const dist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.max(0, Math.round(m / 10) * 10)} 公尺`);

export class Hud {
  constructor(root) {
    this.root = el('div', 'tc-hud');
    const r = this.root;

    this.nav = el('div', 'tc-card tc-nav');
    this.navIcon = el('div');
    const t = el('div');
    this.navDist = el('b');
    this.navName = el('span');
    add(t, this.navDist, this.navName);
    this.navTip = el('em');
    add(this.nav, this.navIcon, t, this.navTip);

    this.clock = el('div', 'tc-card tc-clock');
    this.clockNow = el('b');
    this.clockEta = el('span');
    add(this.clock, this.clockNow, this.clockEta);

    this.mapBtn = el('button', 'tc-map', null, { type: 'button', 'aria-label': '小地圖，點一下切換附近路網與完整路線' });
    this.mapCanvas = el('canvas');
    add(this.mapBtn, this.mapCanvas);

    this.trip = el('div', 'tc-card tc-trip');
    const row = (label, wide) => {
      const d = el('div', wide ? 'wide' : '');
      const b = el('b');
      add(d, el('span', '', label), b);
      add(this.trip, d);
      return b;
    };
    this.left = row('剩餘');
    this.jam = row('路況');
    this.jam.className = 'tc-jam';
    this.hits = row('擦撞');
    this.tix = row('罰單');

    this.speed = el('div', 'tc-card tc-speed');
    this.kmh = el('b', '', '0');
    add(this.speed, this.kmh, el('span', '', 'km/h'));

    this.sig = el('div', 'tc-card tc-sig');
    this.sigText = el('span');
    add(this.sig, el('i'), this.sigText);

    this.blL = el('div', 'tc-bl l', '◀', { 'aria-hidden': 'true' });
    this.blR = el('div', 'tc-bl r', '▶', { 'aria-hidden': 'true' });
    this.toasts = el('div', 'tc-toasts', null, { role: 'status', 'aria-live': 'polite' });
    add(r, this.nav, this.clock, this.mapBtn, this.trip, this.speed, this.sig, this.blL, this.blR, this.toasts);
    add(root, r);
    this.memo = new Map();
    this.live = [];
    this.timer = 0;
  }

  set(node, key, value) {
    const k = this.memo.get(node) || {};
    if (k[key] === value) return;
    k[key] = value;
    this.memo.set(node, k);
    node[key] = value;
  }

  reset() {
    for (const t of this.live) t.node.remove();
    this.live = [];
    this.turnAt = null;
    this.timer = 0;
  }

  toast(text, kind = '', secs = 2) {
    const same = this.live.find((t) => t.text === text);
    if (same) {
      same.left = secs;
      return;
    }
    while (this.live.length > 1) this.live.shift().node.remove();
    const node = el('div', `tc-toast ${kind}`, text);
    add(this.toasts, node);
    this.live.push({ node, text, left: secs });
  }

  /** 回傳前方最近號誌，給音效用 */
  update(w, dt) {
    for (const t of this.live) t.left -= dt;
    this.live = this.live.filter((t) => {
      if (t.left <= 0) t.node.remove();
      return t.left > 0;
    });
    const on = (w.time * 2.6) % 1 < 0.55;
    this.set(this.blL, 'className', `tc-bl l${w.blink === -1 && on ? ' on' : ''}`);
    this.set(this.blR, 'className', `tc-bl r${w.blink === 1 && on ? ' on' : ''}`);
    this.timer -= dt;
    if (this.timer > 0) return this.light;
    this.timer = 0.1;

    const p = w.player;
    const route = w.route;
    this.set(this.kmh, 'textContent', String(Math.round(Math.abs(p.v) * 3.6)));
    this.set(this.clockNow, 'textContent', hhmm(w.clock));
    this.set(this.clock, 'className', `tc-card tc-clock${w.eta > 540 ? ' late' : ''}`);
    this.set(this.clockEta, 'textContent', `預估 ${hhmm(w.eta)} 到，09:00 打卡`);
    this.set(this.left, 'textContent', dist(w.remaining));
    this.set(this.jam, 'textContent', JAM_TEXT[w.jam]);
    this.jam.style.color = JAM_COLORS[w.jam];
    this.set(this.hits, 'textContent', `${w.crashes}/5`);
    this.set(this.tix, 'textContent', String(w.rules.tickets.length));

    // 下一個轉彎
    const turn = route.turns.find((t) => t.d > w.progress - 8);
    const to = turn ? turn.d - w.progress : w.remaining;
    const hook = Boolean(turn?.hook && to < 170);
    const waiting = hook && w.rules.cross?.parked;
    this.set(this.nav, 'className', `tc-card tc-nav${hook ? ' hook' : ''}`);
    this.set(this.navIcon, 'innerHTML', ICONS[!turn ? 'flag' : hook ? 'hook' : to > 320 ? 'straight' : turn.kind]);
    this.set(this.navDist, 'textContent', dist(to));
    const verb = { left: '左轉', right: '右轉', uturn: '迴轉' }[turn?.kind];
    const here = p.edge.name || spanAt(route, w.progress).e.name || '無名巷道';
    this.set(this.navName, 'textContent', !turn ? `${here}，前方打卡` : to > 320 ? `沿${here}直行` : `${verb}進入${turn.name || '巷道'}`);
    this.set(this.navTip, 'textContent', waiting ? '待轉中：等橫向綠燈再走' : hook ? '兩段式左轉：直行到待轉區停妥' : '');
    this.navTip.hidden = !hook;
    this.turnCue = turn && to < 130 && this.turnAt !== turn ? turn : null;
    if (this.turnCue) this.turnAt = turn;

    // 前方號誌
    this.light = null;
    let stop = null;
    let gap = 0;
    for (const s of route.spans) {
      if (!s.e.stop) continue;
      const d = s.d0 + s.e.stop.s - s.s0;
      if (d < w.progress - 1) continue;
      gap = d - w.progress;
      stop = s.e.stop;
      break;
    }
    if (waiting) {
      stop = turn.hook.gate;
      gap = 0;
    }
    if (stop && gap < 170) {
      this.light = w.signals.state(stop);
      const [color, name] = LIGHT[this.light.color];
      this.sig.style.color = color;
      this.set(this.sigText, 'textContent', `${name} ${Math.ceil(this.light.left)} 秒`);
      this.sig.hidden = false;
    } else this.sig.hidden = true;
    return this.light;
  }
}
