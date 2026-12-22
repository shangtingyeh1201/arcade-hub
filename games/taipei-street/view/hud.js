import { el, add, hhmm } from '../../taipei-commute/view/hud.js';
import { nearestOn } from '../../taipei-commute/map/geom.js';
import { nearestSeg } from '../../taipei-commute/map/graph.js';
import { STARS } from '../config.js';
import { spec, gearLabel } from '../sim/makes.js';
import { title } from '../sim/talk.js';

export const cash = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const LIGHT = { r: '#ff4133', y: '#ffc21a', g: '#25d98a' };
const SAYS = 5;

/** 遊戲中的抬頭資訊。只在內容改變時更新 DOM */
export class Hud {
  constructor(root, map, touch) {
    this.map = map;
    this.touch = touch;
    const h = (this.el = el('div', 'ts-hud'));
    this.dot = el('div', 'ts-dot');
    this.hurt = el('div', 'ts-hurt');
    this.money = el('div', 'ts-money');
    this.clock = el('div', 'ts-clock');
    this.stars = el('div', 'ts-stars');
    this.alert = el('div', 'ts-alert', '', { role: 'status' });
    const top = add(el('div', 'ts-top'), this.money, this.clock, this.stars);
    this.canvas = el('canvas');
    this.hp = el('i');
    this.street = el('div', 'ts-street');
    const box = this.mapBox = add(el('div', 'ts-map'), this.canvas, add(el('div', 'ts-hp'), this.hp), this.street);
    this.speed = el('strong');
    this.light = el('span', 'ts-light');
    this.carName = el('span', '', '', { style: 'margin:0' });
    this.gear = el('b', 'ts-gear');
    this.revs = el('i');
    this.speedBox = add(el('div', 'ts-speed'), add(el('div', 'ts-rev'), this.revs), this.gear, this.speed, el('span', '', 'km/h'), add(el('em'), this.light, this.carName));
    this.jobText = el('small');
    this.jobTo = el('strong');
    this.jobTime = el('b');
    this.jobBox = add(el('div', 'ts-job'), add(el('div'), this.jobText, this.jobTo), this.jobTime);
    this.prompt = el('div', 'ts-prompt');
    this.toasts = el('div', 'ts-toasts', null, { 'aria-live': 'polite' });
    this.arrestBar = el('i');
    this.arrestText = el('span');
    this.arrest = add(el('div', 'ts-arrest'), this.arrestText, this.arrestBar);
    this.says = Array.from({ length: SAYS }, () => el('div', 'ts-say'));
    // 對話框：稱呼、個性、情緒、台詞與選項
    this.talkWho = el('strong');
    this.talkTrait = el('span', 'chip');
    this.talkMood = el('span', 'chip');
    this.talkLine = el('p');
    this.talkOpts = el('div', 'opts');
    this.talkBox = add(el('div', 'ts-talk', null, { role: 'dialog', 'aria-live': 'polite' }), add(el('header'), this.talkWho, this.talkTrait, this.talkMood), this.talkLine, this.talkOpts);
    this.talkBox.hidden = true;
    add(h, this.hurt, this.dot, ...this.says, top, box, this.speedBox, this.jobBox, this.prompt, this.arrest, this.alert, this.toasts, this.talkBox);
    add(root, h);
    this.last = {};
    this.mapT = 0;
    this.red = 0;
  }

  set(key, node, text) {
    if (this.last[key] === text) return;
    this.last[key] = text;
    node.textContent = text;
  }

  show(node, on) {
    if (node.hidden === !on) return;
    node.hidden = !on;
  }

  toast(text, kind = '', sec = 2.6) {
    const t = el('div', `ts-toast ${kind}`, text);
    while (this.toasts.children.length > 2) this.toasts.firstChild.remove();
    add(this.toasts, t);
    setTimeout(() => t.remove(), sec * 1000);
  }

  clear() {
    this.toasts.textContent = '';
    this.red = 0;
    this.hideTalk();
  }

  /** 顯示對話；onPick(id) 在選擇選項時呼叫 */
  showTalk(v, onPick) {
    clearTimeout(this.talkTimer);
    this.talkBox.hidden = false;
    this.talkWho.textContent = v.who;
    this.talkTrait.textContent = v.trait;
    this.talkMood.textContent = v.mood;
    this.talkMood.style.background = v.color;
    this.talkLine.textContent = `「${v.line}」`;
    this.talkOpts.textContent = '';
    this.talkPick = v.options.filter((o) => !o.off).length ? v.options : [];
    v.options.forEach((o, i) => {
      const b = el('button', '', null, { type: 'button' });
      if (!this.touch) add(b, el('kbd', '', String(i + 1)));
      add(b, document.createTextNode(o.label));
      b.disabled = Boolean(o.off);
      b.addEventListener('click', () => onPick(o.id));
      add(this.talkOpts, b);
    });
    if (v.end) this.talkTimer = setTimeout(() => this.hideTalk(), 2600);
  }

  hideTalk() {
    clearTimeout(this.talkTimer);
    this.talkBox.hidden = true;
    this.talkPick = [];
  }

  /** 數字鍵選第 n 個選項 */
  pickNth(n) {
    const o = this.talkPick?.[n];
    return o && !o.off ? o.id : null;
  }

  update(city, scene, dt) {
    const p = city.player;
    const c = p.car;
    this.set('money', this.money, cash(city.money));
    this.set('clock', this.clock, city.mode === 'day' ? `${hhmm(city.clock)} 下班 22:00` : hhmm(city.clock));
    const { stars } = city.police;
    if (this.last.stars !== stars) {
      this.last.stars = stars;
      this.stars.textContent = '';
      add(this.stars, el('b', '', '★'.repeat(stars)), document.createTextNode('★'.repeat(STARS.length - stars)));
      this.stars.setAttribute('aria-label', `警方關注 ${stars} 星`);
    }
    this.show(this.stars, stars > 0);
    this.stars.classList.toggle('hide', stars > 0 && city.police.hidden > 4);
    this.hp.style.transform = `scaleX(${Math.max(0, (c ? Math.min(p.hp, c.hp) : p.hp) / 100)})`;
    this.hp.style.background = (c ? Math.min(p.hp, c.hp) : p.hp) < 35 ? '#ff5a4d' : '';
    this.red = Math.max(0, this.red - dt * 1.2);
    this.hurt.style.opacity = Math.min(1, this.red + Math.max(0, 0.45 - p.hp / 100));
    this.show(this.dot, !c);

    this.show(this.speedBox, Boolean(c));
    if (c) {
      this.set('speed', this.speed, String(Math.round(Math.abs(c.v) * 3.6)));
      const l = city.lightAhead();
      this.show(this.light, Boolean(l));
      if (l) this.light.style.background = LIGHT[l.color];
      this.set('car', this.carName, c.dead ? '拋錨了，換台車吧' : c.flat ? '爆胎了' : spec(c).title);
      const geared = c.kind !== 'scooter';
      this.show(this.gear, geared);
      this.show(this.revs.parentNode, geared);
      if (geared) {
        this.set('gear', this.gear, gearLabel(c));
        this.revs.style.transform = `scaleX(${Math.min(1, c.rpm || 0).toFixed(3)})`;
        this.revs.classList.toggle('red', (c.rpm || 0) > 0.88);
      }
    }

    const { job, gps } = city.jobs;
    this.show(this.jobBox, Boolean(job));
    if (job) {
      const left = gps ? Math.max(0, gps.len - nearestOn(gps.pts, gps.cum, p.x, p.y).s) : Math.hypot(job.to.x - p.x, job.to.y - p.y);
      this.set('job', this.jobText, `${job.conf.title}　${left > 950 ? `${(left / 1000).toFixed(1)} 公里` : `${Math.round(left / 10) * 10} 公尺`}`);
      this.set('to', this.jobTo, c && left < 45 ? '快到了，靠右停在光柱旁' : `${job.type === 'fare' ? '載到' : '送到'} ${job.to.name}`);
      this.set('time', this.jobTime, `${Math.floor(job.left / 60)}:${String(Math.floor(job.left % 60)).padStart(2, '0')}`);
      this.jobTime.classList.toggle('low', job.left < 20);
    }
    const a = city.police.arrest / city.police.arrestAt;
    this.show(this.arrest, a > 0.02);
    if (a > 0.02) this.set('arrest', this.arrestText, stars === 1 && c ? '停好別動，警察開單中' : '警察靠近，快離開！');
    const { state } = city.police;
    this.show(this.alert, state !== 'idle' && a <= 0.02);
    this.set('alert', this.alert, { stop: '警察要你靠邊停車', chase: '追捕中', search: '警察搜索中，先躲好' }[state] || '');
    if (this.last.alertKind !== state) {
      this.last.alertKind = state;
      this.alert.dataset.kind = state;
    }
    this.arrestBar.style.transform = `scaleX(${Math.min(1, a)})`;

    const near = city.reachable();
    const gate = near || c ? null : city.gate();
    this.gate = gate;
    const who = !near && !gate && !c && !city.chat && !(p.guard > 0) ? city.talkable() : null;
    this.talkable = who;
    this.near = near;
    this.show(this.prompt, Boolean(c?.dead) || (!this.touch && Boolean(near || gate || who))); // 觸控版由按鈕提示
    if (near || c?.dead) this.ask(near ? (near.kind === 'scooter' ? `騎 ${spec(near).title}` : `開 ${spec(near).title}`) : '下車');
    else if (gate) this.ask(`搭${gate.st.title}`, 'E');
    else if (who) this.ask(`跟${title(who)}說話`, 'E');

    this.mapT -= dt;
    if (this.mapT <= 0) {
      this.mapT = 0.07;
      this.mini(city);
      const s = p.ground?.seg || nearestSeg(city.graph, p.x, p.y, 40)?.seg;
      const at = p.ground?.deck?.st.title || s?.name;
      if (at) this.set('street', this.street, at);
    }
    this.speech(city, scene);
  }

  ask(text, key = 'F') {
    if (this.last.ask === text + key) return;
    this.last.ask = text + key;
    this.prompt.textContent = '';
    if (!this.touch) add(this.prompt, el('kbd', '', key));
    add(this.prompt, document.createTextNode(text));
  }

  mini(city) {
    const w = this.canvas.clientWidth || 118; // 大小由樣式決定
    const h = this.canvas.clientHeight || 96;
    const r = Math.min(2, window.devicePixelRatio || 1);
    if (this.canvas.width !== Math.floor(w * r)) {
      this.canvas.width = w * r;
      this.canvas.height = h * r;
    }
    const p = city.player;
    const fast = p.car ? Math.min(1, Math.abs(p.car.v) / 18) : 0;
    this.map.draw(this.canvas.getContext('2d'), w, h, { x: p.x, y: p.y, scale: (this.touch ? 0.42 : 0.62) - fast * 0.2, turn: p.h - Math.PI / 2 }, city, { round: true });
  }

  speech(city, scene) {
    const talk = [...city.peds, ...city.traffic.list, ...city.sliding].filter((q) => q.sayT > 0 && Math.hypot(q.x - city.player.x, q.y - city.player.y) < 28).slice(0, SAYS);
    this.says.forEach((n, i) => {
      const q = talk[i];
      let at = q && scene.project(q.x, q.y, (q.z || 0) + (q.down > 0 ? 0.9 : 2));
      if (at && (at.x < 0 || at.x > scene.w)) at = null; // 說話的人不在畫面裡
      this.show(n, Boolean(at));
      if (!at) return;
      if (n.textContent !== q.say || !n.half) {
        n.textContent = q.say;
        n.half = n.offsetWidth / 2;
      }
      // 靠近邊緣時往內推，整句話都看得到
      at.x = Math.max(n.half + 6, Math.min(scene.w - n.half - 6, at.x));
      at.y = Math.max(n.offsetHeight + 6, at.y);
      n.style.transform = `translate(${at.x.toFixed(0)}px,${at.y.toFixed(0)}px) translate(-50%,-100%)`;
    });
  }
}
export { el, add };
