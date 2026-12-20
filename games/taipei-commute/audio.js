import { storage } from '../../core/storage.js';

/**
 * 全部以 Web Audio API 即時合成，跟隨大廳的音效開關。
 * 引擎與雨聲是持續音，其餘是一次性音效。
 */
export class CommuteAudio {
  constructor() {
    this.on = false;
    this.check = 0;
    this.tickAt = 0;
    this.beepAt = null;
  }

  /** 必須由使用者操作觸發 */
  start() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ac) {
      this.ac = new AC();
      this.build();
    }
    this.enabled = storage.isSoundEnabled();
    this.on = true;
    this.ac.resume?.().catch(() => {});
    this.master.gain.value = this.enabled ? 0.9 : 0;
  }

  build() {
    const ac = this.ac;
    this.master = ac.createGain();
    this.master.connect(ac.destination);

    // 125cc 速克達：兩個失諧鋸齒波加低頻脈動
    this.engine = ac.createGain();
    this.engine.gain.value = 0;
    this.tone = ac.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 420;
    this.oscA = ac.createOscillator();
    this.oscB = ac.createOscillator();
    this.oscA.type = 'sawtooth';
    this.oscB.type = 'square';
    const mix = ac.createGain();
    mix.gain.value = 0.35;
    this.oscA.connect(this.tone);
    this.oscB.connect(mix).connect(this.tone);
    this.tone.connect(this.engine).connect(this.master);
    this.oscA.start();
    this.oscB.start();

    const len = ac.sampleRate * 2;
    this.noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, freq, q) => {
      const s = ac.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ac.createGain();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(this.master);
      s.start();
      return g;
    };
    this.rain = loop('highpass', 2600, 0.4);
    this.city = loop('lowpass', 260, 0.6);
    this.wind = loop('bandpass', 700, 0.7);
  }

  /** 靜掉引擎等持續音，讓結算音效播完 */
  quiet() {
    if (!this.ac) return;
    for (const g of [this.engine, this.rain, this.city, this.wind]) g.gain.setTargetAtTime(0, this.ac.currentTime, 0.15);
  }

  stop() {
    this.on = false;
    if (this.ac?.state === 'running') this.ac.suspend().catch(() => {});
  }

  destroy() {
    this.on = false;
    this.ac?.close?.().catch(() => {});
    this.ac = null;
  }

  beep(freq, dur, { type = 'sine', vol = 0.12, to = null, at = 0 } = {}) {
    if (!this.on || !this.enabled) return;
    const ac = this.ac;
    const t = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  hiss(dur, vol, freq) {
    if (!this.on || !this.enabled) return;
    const ac = this.ac;
    const s = ac.createBufferSource();
    s.buffer = this.noise;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(0, Math.random());
    s.stop(ac.currentTime + dur);
  }

  play(name) {
    switch (name) {
      case 'horn':
        this.beep(440, 0.34, { type: 'square', vol: 0.07 });
        this.beep(554, 0.34, { type: 'square', vol: 0.06 });
        break;
      case 'crash':
        this.hiss(0.35, 0.5, 1400);
        this.beep(170, 0.22, { type: 'sawtooth', vol: 0.16, to: 50 });
        break;
      case 'ticket':
        this.beep(2300, 0.09, { type: 'square', vol: 0.05 });
        this.beep(2300, 0.22, { type: 'square', vol: 0.05, at: 0.13 });
        break;
      case 'squeeze':
        this.beep(880, 0.08, { type: 'triangle', vol: 0.1 });
        this.beep(1320, 0.12, { type: 'triangle', vol: 0.1, at: 0.07 });
        break;
      case 'ok':
        this.beep(660, 0.1, { vol: 0.12 });
        this.beep(990, 0.16, { vol: 0.12, at: 0.09 });
        break;
      case 'turn':
        this.beep(780, 0.1, { vol: 0.09 });
        this.beep(780, 0.1, { vol: 0.09, at: 0.16 });
        break;
      case 'punch': // 打卡鐘
        this.beep(1568, 0.5, { vol: 0.16 });
        this.beep(1244, 0.8, { vol: 0.16, at: 0.28 });
        this.hiss(0.08, 0.35, 3000);
        break;
      case 'fail':
        this.beep(330, 0.3, { type: 'triangle', vol: 0.14 });
        this.beep(247, 0.5, { type: 'triangle', vol: 0.14, at: 0.24 });
        break;
      default:
    }
  }

  /** 每格更新持續音；light 是前方號誌狀態 */
  update(w, dt, light) {
    if (!this.on || !this.ac) return;
    this.check -= dt;
    if (this.check <= 0) {
      this.check = 0.25;
      const en = storage.isSoundEnabled();
      if (en !== this.enabled) {
        this.enabled = en;
        this.master.gain.setTargetAtTime(en ? 0.9 : 0, this.ac.currentTime, 0.03);
      }
    }
    const t = this.ac.currentTime;
    const p = w.player;
    const v = Math.max(0, p.v);
    const rpm = 46 + Math.min(v, 9) * 5.2 + Math.max(0, v - 9) * 3 + p.throttle * 26;
    const wobble = v < 0.5 ? Math.sin(w.time * 34) * 2 : 0;
    this.oscA.frequency.setTargetAtTime(rpm + wobble, t, 0.06);
    this.oscB.frequency.setTargetAtTime(rpm * 2.01, t, 0.06);
    this.tone.frequency.setTargetAtTime(300 + p.throttle * 620 + v * 26, t, 0.08);
    this.engine.gain.setTargetAtTime(0.05 + p.throttle * 0.06 + v * 0.0012, t, 0.06);
    this.rain.gain.setTargetAtTime(w.rain * 0.085, t, 0.3);
    this.city.gain.setTargetAtTime(0.09, t, 0.5);
    this.wind.gain.setTargetAtTime((v / 18) ** 2 * 0.05, t, 0.2);

    if (w.blink) {
      const n = Math.floor(w.time * 5.2);
      if (n !== this.tickAt) {
        this.tickAt = n;
        this.beep(n % 2 ? 1500 : 1150, 0.025, { type: 'square', vol: 0.035 });
      }
    }
    // 等紅燈時最後三秒倒數
    const left = light && light.color === 'r' && v < 2 ? Math.ceil(light.left) : 0;
    if (left !== this.beepAt) {
      if (left > 0 && left <= 3) this.beep(720, 0.09, { vol: 0.09 });
      else if (left === 0 && this.beepAt === 1) this.beep(1080, 0.22, { vol: 0.1 });
      this.beepAt = left;
    }
  }
}
