import { clamp, formatTime, CAMERAS } from '../config.js';
import { outlineOf } from './outline.js';
import { el, add, button, text } from './dom.js';

/**
 * 比賽儀表。全部用 DOM 與 SVG：在 WebGL 上面再疊一張大畫布會讓整體幀率掉一半以上。
 * 文字有變才更新，小地圖每秒更新約 20 次。
 */
const ARC = 251.3; // 轉速弧的長度：半徑 60、240 度

export class Hud {
  constructor({ race, touch, onCamera, onRespawn, onHome, onBrake }) {
    this.race = race;
    this.touch = touch;
    const root = this.el = el('div', 'tr-hud');
    this.line = outlineOf(race.track, 100, 10);
    const { path, start, finish } = this.line;
    const flag = ([x, y]) => `<rect x="${(x - 2.6).toFixed(1)}" y="${(y - 2.6).toFixed(1)}" width="5.2" height="5.2" fill="#fff" stroke="#111" stroke-width="1.2"/>`;

    const map = el('div', 'tr-mini', null, { 'aria-hidden': 'true' });
    map.innerHTML = `<svg viewBox="0 0 100 100"><path d="${path}" class="edge"/><path d="${path}" class="lane"/>${flag(race.track.closed ? start : finish)}${race.cars.map((c) => `<circle r="${c.isPlayer ? 3.9 : 2.9}" class="${c.isPlayer ? 'me' : 'ai'}"/>`).join('')}</svg>`;
    this.dots = [...map.querySelectorAll('circle')];

    this.place = el('b', '', '6');
    this.lap = el('b');
    this.lapName = el('small', '', race.track.closed ? '圈數' : '路段');
    this.time = el('b', '', '00:00.000');
    this.fuel = el('i');
    this.bar = add(el('div', 'tr-fuel', null, { role: 'meter', 'aria-label': '氮氣' }), el('span', '', 'L'), add(el('div'), this.fuel), el('span', '', 'F'));
    this.top = add(el('div', 'tr-top'),
      add(el('div', 'rank'), el('small', '', '名次'), add(el('span'), this.place, el('i', '', `/ ${race.cars.length}`))),
      add(el('div', 'lap'), this.lapName, this.lap),
      add(el('div', 'time'), el('small', '', '時間'), this.time), this.bar);

    const dial = el('div', 'tr-dial');
    dial.innerHTML = '<svg viewBox="0 0 150 132" aria-hidden="true"><path class="rail" d="M23.04 105A60 60 0 1 1 126.96 105"/><path class="red" d="M23.04 105A60 60 0 1 1 126.96 105"/><path class="rev" d="M23.04 105A60 60 0 1 1 126.96 105"/></svg>';
    this.rev = dial.querySelector('.rev');
    this.speed = el('b', 'kmh', '0');
    this.gear = el('b', 'gear', 'N');
    add(dial, this.speed, el('small', '', 'km/h'), this.gear);
    this.camera = button('tr-tool', '', onCamera, { 'aria-label': '切換視角' });
    this.cameraName = el('span');
    add(this.camera, this.cameraName, ...(touch ? [] : [el('kbd', '', 'C')]));
    const back = add(button('tr-tool', '', onRespawn, { 'aria-label': '回到賽道' }), el('span', '', '復位'), ...(touch ? [] : [el('kbd', '', 'R')]));
    // 電腦版沒有踏板，煞車鍵要看得到；用滑鼠按住也能煞車
    if (!touch) {
      this.brake = add(el('div', 'tr-tool tr-brake', null, { role: 'button', 'aria-label': '煞車，鍵盤 S 或下鍵' }), el('span', '', '煞車'), el('kbd', '', 'S'));
      this.brake.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.brake.setPointerCapture?.(e.pointerId);
        onBrake(true);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) this.brake.addEventListener(type, () => onBrake(false));
    }
    // 怕比賽中誤觸：第一下只問，再按一次才離開
    const word = el('span', '', '主頁');
    const home = add(button('tr-tool tr-home', '', () => {
      if (home.classList.contains('sure')) return onHome();
      home.classList.add('sure');
      word.textContent = '再按離開';
      setTimeout(() => {
        home.classList.remove('sure');
        word.textContent = '主頁';
      }, 3000);
    }, { 'aria-label': '回遊戲主頁' }), word);
    this.cluster = add(el('div', 'tr-cluster'), add(el('div', 'tr-tools'), this.brake, this.camera, back, home), dial);

    this.big = el('div', 'tr-big', null, { 'aria-live': 'assertive' });
    this.toast = el('div', 'tr-toast', null, { 'aria-live': 'polite' });
    this.drift = el('div', 'tr-drift');
    this.warn = el('div', 'tr-warn');
    add(root, map, this.top, this.cluster, this.drift, this.warn, this.toast, this.big);
    this.beat = 0;
    this.slide = 0;
    this.last = race.player.place;
    this.hold = 0;
  }

  setCamera(id) {
    text(this.cameraName, `${CAMERAS.find((c) => c.id === id).title}視角`);
  }

  /** 畫面中央的大字：倒數、GO、名次 */
  shout(message, kind = '') {
    this.big.textContent = '';
    if (!message) return;
    add(this.big, el('strong', kind, message));
  }

  say(message, kind = '', time = 2) {
    this.toast.textContent = '';
    add(this.toast, el('span', kind, message));
    this.hold = time;
  }

  update(dt) {
    const { race } = this;
    const p = race.player;
    const kmh = Math.round(race.speed());
    text(this.speed, String(kmh));
    text(this.gear, race.phase === 'ready' || race.phase === 'count' ? 'N' : p.reverse ? 'R' : String(p.gear));
    this.rev.style.strokeDashoffset = (ARC * (1 - clamp(p.rpm / p.spec.redline, 0, 1))).toFixed(1);
    text(this.time, formatTime(p.finished ?? race.clock));
    this.fuel.style.transform = `scaleX(${p.nitro.toFixed(3)})`;
    if (this.lit !== p.boosting) this.bar.classList.toggle('on', this.lit = p.boosting);

    if (this.brake && this.braking !== p.brakeOn) this.brake.classList.toggle('on', this.braking = p.brakeOn);

    this.beat -= dt;
    if (this.beat <= 0) {
      this.beat = 0.05;
      race.cars.forEach((c, i) => {
        const [x, y] = this.line.place(c.x, c.z);
        this.dots[i].setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      });
      text(this.place, String(p.place));
      if (this.last !== p.place) {
        this.top.classList.remove('up', 'down');
        void this.top.offsetWidth;
        this.top.classList.add(p.place < this.last ? 'up' : 'down');
        this.last = p.place;
      }
      text(this.lap, race.track.closed ? `${Math.min(race.laps, p.lap + 1)} / ${race.laps}` : `${Math.floor(race.percent * 100)}%`);
    }

    // 甩尾集氣提示：結束後停留一下
    if (p.drifting && race.phase === 'run') {
      if (this.slide <= 0) this.from = p.driftScore;
      this.slide = 0.7;
      text(this.drift, `甩尾 +${Math.round((p.driftScore - this.from) / 6)}`);
    }
    if (this.slide > 0) this.slide -= dt;
    this.drift.classList.toggle('show', this.slide > 0 && p.driftScore - (this.from ?? 0) > 30);

    if (this.hold > 0) {
      this.hold -= dt;
      if (this.hold <= 0) this.toast.textContent = '';
    }
    this.advise(p);
  }

  /** 方向開反、卡住與急彎提醒 */
  advise(p) {
    const { race } = this;
    let show = '';
    let kind = '';
    if (race.phase === 'run') {
      if (p.wrong > 1.2) {
        show = '方向反了';
        kind = 'bad';
      } else if (race.clock > 4 && race.speed() < 8 && !p.brakeOn) {
        this.stuck = (this.stuck || 0) + 1;
        if (this.stuck > 90) show = this.touch ? '卡住了？按「復位」' : '卡住了？按 R 復位';
      } else this.stuck = 0;
      if (!show) {
        const bend = race.warning();
        if (bend) {
          show = bend.side > 0 ? '右急彎' : '左急彎';
          kind = `turn ${bend.side > 0 ? 'right' : 'left'}${bend.brake ? ' brake' : ''}`;
          if (bend.brake) show += this.touch ? '　煞車' : '　按 S 煞車';
        }
      }
    }
    if (this.warned !== show + kind) {
      this.warned = show + kind;
      this.warn.className = `tr-warn ${kind}${show ? ' show' : ''}`;
      if (show) this.warn.textContent = show;
    }
  }
}
