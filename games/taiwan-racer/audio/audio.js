import { storage } from '../../../core/storage.js';
import { clamp } from '../config.js';
import { EngineVoice, firingWave } from './engine.js';

/** 全部音效都由 Web Audio 即時合成，沒有任何音檔。大廳的靜音按鈕一樣有效。 */
const LEVEL = 0.8;

export class RaceAudio {
  constructor() {
    this.ac = null;
    this.lit = false; // 已經點火
    this.rivals = [];
    this.check = 0;
  }

  /** 要在玩家點擊之後呼叫，瀏覽器才允許發聲 */
  start() {
    if (this.dead) return;
    if (!this.ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      this.build();
    }
    this.ac.resume?.().catch(() => {});
    this.mute(true);
  }

  build() {
    const { ac } = this;
    const gain = (v = 0, to = null) => {
      const g = ac.createGain();
      g.gain.value = v;
      if (to) g.connect(to);
      return g;
    };
    this.master = gain(0);
    const press = ac.createDynamicsCompressor();
    press.threshold.value = -16;
    press.ratio.value = 5;
    press.attack.value = 0.004;
    press.release.value = 0.16;
    this.master.connect(press).connect(ac.destination);
    this.bus = gain(1, this.master); // 比賽中的持續音
    this.fx = gain(1, this.master); // 單發音效

    // 隧道回音：衰減的雜音當脈衝響應
    const len = Math.floor(ac.sampleRate * 1.3);
    const ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
    }
    const room = ac.createConvolver();
    room.buffer = ir;
    this.echo = gain(0);
    this.bus.connect(this.echo);
    this.fx.connect(this.echo);
    this.echo.connect(room).connect(gain(0.5, this.master));

    const size = ac.sampleRate * 2;
    this.noise = ac.createBuffer(1, size, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < size; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, freq, q) => {
      const src = ac.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = gain(0, this.bus);
      src.connect(f).connect(g);
      src.start(0, Math.random() * 1.8);
      return { f, g, src };
    };
    this.wind = loop('bandpass', 500, 0.5);
    this.road = loop('lowpass', 210, 0.4);
    this.tyre = loop('bandpass', 1250, 7);
    this.jet = loop('bandpass', 900, 0.8);
    this.rumble = loop('lowpass', 130, 1.2);
    this.scrape = loop('bandpass', 2300, 1.6);
    this.rain = loop('highpass', 3800, 0.4);
    // 輪胎尖叫的音高：兩個微微走音的三角波
    this.squeal = gain(0, this.bus);
    this.pitch = [780, 1010].map((f) => {
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.connect(this.squeal);
      o.start();
      return o;
    });
    this.wave = firingWave(ac, 8, { bright: 0.7, rough: 0.2, seed: 3 });
  }

  /** 換一場比賽：依車款重做引擎 */
  enter(race) {
    if (!this.ac) return;
    this.leave();
    const { car } = race.player.spec;
    this.engine = new EngineVoice(this.ac, this.bus, { cyl: car.cyl, redline: car.redline, turbo: car.id === 'jdm' });
    // 最近的兩台對手有自己的引擎聲與左右位置
    this.rivals = [0, 1].map(() => {
      const o = this.ac.createOscillator();
      o.setPeriodicWave(this.wave);
      const f = this.ac.createBiquadFilter();
      f.type = 'lowpass';
      const g = this.ac.createGain();
      g.gain.value = 0;
      const pan = this.ac.createStereoPanner?.() || this.ac.createGain();
      o.connect(f).connect(g).connect(pan).connect(this.bus);
      o.start();
      return { o, f, g, pan };
    });
    this.bus.gain.setTargetAtTime(1, this.ac.currentTime, 0.1);
  }

  leave() {
    this.engine?.stop();
    this.engine = null;
    for (const r of this.rivals) {
      r.o.stop();
      r.pan.disconnect();
    }
    this.rivals = [];
  }

  mute(force) {
    const on = storage.isSoundEnabled();
    if (!force && on === this.enabled) return;
    this.enabled = on;
    this.master.gain.setTargetAtTime(on ? LEVEL : 0, this.ac.currentTime, 0.03);
  }

  update(race, { tunnel = 0, inside = false, yaw = 0 } = {}, dt) {
    if (!this.ac || !this.engine || this.ac.state !== 'running') return;
    this.check -= dt;
    if (this.check <= 0) {
      this.check = 0.2;
      this.mute(false);
    }
    const t = this.ac.currentTime;
    const p = race.player;
    const v = Math.max(0, p.u);
    const run = race.phase === 'run' || race.phase === 'done';
    const live = this.lit || race.phase !== 'ready' ? 1 : 0; // 點火之後引擎才會響
    const set = (g, x, k = 0.06) => g.gain.setTargetAtTime(x, t, k);
    this.engine.update({ rpm: p.rpm, gas: p.shift > 0.03 ? 0.1 : p.gasOn, inside, power: live, dt });
    set(this.wind.g, run ? clamp(v / 95, 0, 1) ** 1.7 * (inside ? 0.12 : 0.2) : 0);
    this.wind.f.frequency.setTargetAtTime(340 + v * 9, t, 0.1);
    set(this.road.g, run ? clamp(v / 60, 0, 1) * (inside ? 0.3 : 0.16) : 0);
    const slide = run ? clamp(Math.max(p.slip - 0.13, p.spin * 0.35, p.brakeOn && p.ax < -13 && v > 14 ? 0.12 : 0) * 3.4, 0, 1) * clamp(v / 12, 0.2, 1) : 0;
    const wet = race.wet ? 0.45 : 1;
    set(this.tyre.g, slide * 0.34 * (race.wet ? 0.8 : 1), 0.035);
    set(this.squeal, slide * 0.05 * wet, 0.035);
    const cry = 0.86 + clamp(v / 60, 0, 1) * 0.2 + Math.random() * 0.03;
    this.pitch[0].frequency.setTargetAtTime(780 * cry, t, 0.05);
    this.pitch[1].frequency.setTargetAtTime(1010 * cry, t, 0.05);
    set(this.jet.g, p.boosting ? 0.3 : 0, p.boosting ? 0.03 : 0.12);
    set(this.rumble.g, p.boosting ? 0.75 : 0, 0.06);
    this.jet.f.frequency.setTargetAtTime(700 + v * 11 + (p.burst > 0 ? 500 : 0), t, 0.08);
    this.rub = Math.max(0, (this.rub || 0) - dt * 5);
    set(this.scrape.g, this.rub * 0.3 * clamp(v / 25, 0, 1), 0.03);
    set(this.rain.g, race.wet && run ? clamp(v / 50, 0, 1) * 0.045 : 0);
    set(this.echo, tunnel * 0.9, 0.15);

    const near = race.cars.filter((c) => c !== p).map((c) => ({ c, dx: c.x - p.x, dz: c.z - p.z })).sort((a, b) => a.dx ** 2 + a.dz ** 2 - b.dx ** 2 - b.dz ** 2);
    this.rivals.forEach((r, i) => {
      const { c, dx, dz } = near[i];
      const d = Math.hypot(dx, dz);
      const back = ((c.u - p.u) * (dx * Math.sin(c.heading) - dz * Math.cos(c.heading))) / Math.max(4, d);
      r.o.frequency.setTargetAtTime((c.rpm / 120) * clamp(1 - back / 340, 0.85, 1.15), t, 0.04);
      r.f.frequency.setTargetAtTime(500 + 2600 * clamp(1 - d / 60, 0, 1), t, 0.08);
      set(r.g, live * 0.2 / (1 + (d / 9) ** 1.6), 0.08);
      r.pan.pan?.setTargetAtTime(clamp((dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(5, d), -0.85, 0.85), t, 0.06);
    });
  }

  /** 收掉所有持續音 */
  quiet() {
    if (!this.ac) return;
    this.bus.gain.setTargetAtTime(0, this.ac.currentTime, 0.12);
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, to = 0, at = 0, attack = 0.004 } = {}) {
    const { ac } = this;
    const t = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.fx);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  hiss(dur, { vol = 0.3, freq = 1200, type = 'bandpass', q = 0.8, to = 0, at = 0, attack = 0.003 } = {}) {
    const { ac } = this;
    const t = ac.currentTime + at;
    const src = ac.createBufferSource();
    src.buffer = this.noise;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.fx);
    src.start(t, Math.random() * 1.2, dur + 0.05);
  }

  play(name, force = 4) {
    if (!this.ac || this.ac.state !== 'running') return;
    this.mute(false);
    const k = clamp(force / 9, 0.12, 1);
    switch (name) {
      case 'pick':
        this.hiss(0.05, { vol: 0.16, freq: 2600 });
        this.tone(330, 0.09, { type: 'triangle', vol: 0.12, to: 440 });
        break;
      case 'tab':
        this.tone(560, 0.05, { type: 'triangle', vol: 0.09 });
        break;
      case 'ignite': // 起動馬達轉幾圈，接著引擎點著
        for (let i = 0; i < 5; i++) {
          this.tone(74, 0.09, { type: 'sawtooth', vol: 0.2, to: 58, at: i * 0.1 });
          this.hiss(0.07, { vol: 0.12, freq: 500, at: i * 0.1 });
        }
        this.hiss(0.35, { vol: 0.4, freq: 260, type: 'lowpass', at: 0.5 });
        break;
      case 'count':
        this.tone(440, 0.24, { type: 'square', vol: 0.11 });
        this.tone(880, 0.16, { vol: 0.12 });
        break;
      case 'go':
        this.tone(880, 0.75, { type: 'square', vol: 0.12 });
        this.tone(1760, 0.6, { vol: 0.13 });
        break;
      case 'shift': // 換檔回火
        this.hiss(0.05, { vol: 0.42, freq: 1500, q: 0.5 });
        this.hiss(0.07, { vol: 0.3, freq: 700, q: 0.6, at: 0.055 });
        this.tone(120, 0.1, { vol: 0.32, to: 52 });
        break;
      case 'boost':
        this.hiss(0.5, { vol: 0.4, freq: 380, to: 2600, q: 1.1, attack: 0.09 });
        this.tone(64, 0.45, { vol: 0.4, to: 38 });
        break;
      case 'vent':
        this.hiss(0.22, { vol: 0.13, freq: 5200, to: 2400, q: 1.4 });
        break;
      case 'wall':
        this.rub = 1;
        this.hiss(0.18 + k * 0.2, { vol: 0.5 * k + 0.08, freq: 900, q: 0.5 });
        this.tone(105, 0.2, { vol: 0.55 * k, to: 42 });
        if (k > 0.4) this.tone(410, 0.3, { type: 'square', vol: 0.05 * k, to: 330 });
        break;
      case 'bump':
        this.hiss(0.12 + k * 0.12, { vol: 0.42 * k + 0.06, freq: 620, q: 0.6 });
        this.tone(140, 0.16, { vol: 0.5 * k, to: 60 });
        break;
      case 'lap':
        [660, 880].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.2, at: i * 0.11 }));
        break;
      case 'perfect':
        [784, 1047, 1568].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', vol: 0.17, at: i * 0.06 }));
        break;
      case 'finish': // 衝線：上行和弦加上觀眾歡呼
        [523, 659, 784, 1047].forEach((f, i) => {
          this.tone(f, 0.5, { type: 'triangle', vol: 0.2, at: i * 0.12 });
          this.tone(f / 2, 0.5, { type: 'sawtooth', vol: 0.045, at: i * 0.12 });
        });
        [523, 659, 784, 1047].forEach((f) => this.tone(f, 1.3, { type: 'triangle', vol: 0.11, at: 0.52 }));
        this.hiss(2.6, { vol: 0.17, freq: 1500, q: 0.7, attack: 0.5 });
        this.hiss(2.2, { vol: 0.1, freq: 2700, q: 0.9, attack: 0.8, at: 0.2 });
        break;
      default:
    }
  }

  /** 暫停：整個停下來，恢復時接著響 */
  stop() {
    this.ac?.suspend?.().catch(() => {});
  }

  destroy() {
    this.dead = true;
    if (!this.ac) return;
    this.leave();
    this.ac.close?.().catch(() => {});
    this.ac = null;
  }
}
