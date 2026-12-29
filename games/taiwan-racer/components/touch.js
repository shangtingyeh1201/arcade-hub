import { clamp } from '../config.js';
import { el, add } from './dom.js';

/** 觸控用的方向盤與踏板；手指按在方向盤哪一側就往哪一側轉，反應最直接 */
export class TouchPad {
  constructor(input) {
    this.input = input;
    this.ends = [];
    this.el = el('div', 'tr-touch');
    this.wheel = el('div', 'tr-wheel', null, { role: 'slider', 'aria-label': '方向盤', 'aria-valuemin': '-1', 'aria-valuemax': '1', 'aria-valuenow': '0' });
    this.wheel.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" class="rim"/><circle cx="60" cy="60" r="57" class="edge"/><path class="spoke" d="M13 56h32M75 56h32M60 78v28"/><circle cx="60" cy="60" r="16" class="hub"/><path class="mark" d="M52 6h16v9H52z"/></svg>';
    this.face = this.wheel.querySelector('svg');
    this.bind(this.wheel, (e) => {
      const r = this.wheel.getBoundingClientRect();
      const x = clamp((e.clientX - r.left - r.width / 2) / (r.width * 0.36), -1, 1);
      input.steer = Math.sign(x) * Math.abs(x) ** 1.25;
      this.face.style.transform = `rotate(${(input.steer * 95).toFixed(0)}deg)`;
    }, () => {
      input.steer = 0;
      this.face.style.transform = '';
    });
    const pedal = (key, name, value) => {
      const b = el('div', `tr-pedal ${key}`, null, { role: 'button', 'aria-label': name });
      add(b, el('span', '', name));
      this.bind(b, () => {
        input[key] = value;
        b.classList.add('on');
      }, () => {
        input[key] = value === 1 ? 0 : false;
        b.classList.remove('on');
      });
      return b;
    };
    this.pedals = add(el('div', 'tr-pedals'), pedal('hand', '甩尾', true), pedal('nitro', '噴射', true), pedal('brake', '煞車', 1), pedal('gas', '油門', 1));
    add(this.el, this.wheel, this.pedals);
  }

  bind(node, move, end) {
    let id = null;
    node.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId;
      e.preventDefault();
      try {
        node.setPointerCapture(id);
      } catch { /* 指標已放開 */ }
      move(e);
    });
    node.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) move(e);
    });
    const stop = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      end();
    };
    node.addEventListener('pointerup', stop);
    node.addEventListener('pointercancel', stop);
    node.addEventListener('contextmenu', (e) => e.preventDefault());
    this.ends.push(() => {
      id = null;
      end();
    });
  }

  release() {
    for (const f of this.ends) f();
  }
}
