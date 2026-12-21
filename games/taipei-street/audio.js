import { CommuteAudio } from '../taipei-commute/audio.js';
import { storage } from '../../core/storage.js';

/** 沿用通勤機車的合成器，另外加上腳步、警笛、收銀與不同車種的引擎聲 */
export class StreetAudio extends CommuteAudio {
  constructor() {
    super();
    this.step = 0;
  }

  build() {
    super.build();
    const ac = this.ac;
    this.siren = ac.createGain();
    this.siren.gain.value = 0;
    const tone = ac.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 1500;
    this.sirenOsc = ac.createOscillator();
    this.sirenOsc.type = 'square';
    this.sirenOsc.connect(tone).connect(this.siren).connect(this.master);
    this.sirenOsc.start();
  }

  quiet() {
    super.quiet();
    this.siren?.gain.setTargetAtTime(0, this.ac.currentTime, 0.15);
  }

  play(name, force = 5) {
    switch (name) {
      case 'cash':
        this.beep(988, 0.08, { type: 'square', vol: 0.06 });
        this.beep(1319, 0.35, { type: 'square', vol: 0.06, at: 0.08 });
        break;
      case 'star':
        this.beep(620, 0.16, { type: 'sawtooth', vol: 0.07, to: 930 });
        this.beep(620, 0.2, { type: 'sawtooth', vol: 0.07, to: 930, at: 0.2 });
        break;
      case 'door':
        this.hiss(0.12, 0.35, 500);
        this.beep(110, 0.1, { vol: 0.2, to: 60 });
        break;
      case 'bump':
        this.hiss(0.16, 0.4, 420);
        this.beep(120, 0.14, { vol: 0.22, to: 55 });
        break;
      case 'crash':
        this.hiss(0.18 + force * 0.02, Math.min(0.6, 0.15 + force * 0.04), 900 + force * 90);
        this.beep(150, 0.2, { type: 'sawtooth', vol: Math.min(0.2, 0.05 + force * 0.015), to: 48 });
        if (force > 5) for (let i = 0; i < 6; i++) this.beep(2400 + Math.random() * 3200, 0.07, { type: 'triangle', vol: 0.035, at: 0.04 + Math.random() * 0.3 }); // 玻璃碎裂
        break;
      case 'smack':
        this.hiss(0.07, 0.42 + force * 0.02, 900);
        this.beep(170, 0.11, { vol: 0.24, to: 60 });
        break;
      case 'swing':
        this.hiss(0.12, 0.1, 1500);
        break;
      case 'clunk':
        this.hiss(0.05, 0.22, 1400);
        this.beep(320, 0.08, { type: 'triangle', vol: 0.1, to: 170 });
        break;
      default:
        super.play(name);
    }
  }

  update(city, dt) {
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
    const set = (param, v, k = 0.08) => param.setTargetAtTime(v, t, k);
    const p = city.player;
    const c = p.car;
    const v = c ? Math.abs(c.v) : 0;
    if (c) {
      // 四輪車轉速依檔位起伏，機車為無段變速
      const bike = c.kind === 'scooter';
      const gear = bike ? 0 : Math.min(4, Math.floor(v / 8));
      const rpm = bike ? 48 + Math.min(v, 9) * 5 + Math.max(0, v - 9) * 2.6 + c.gas * 24 : 34 + (v - gear * 8) * 5 + gear * 7 + c.gas * 12;
      set(this.oscA.frequency, rpm, 0.06);
      set(this.oscB.frequency, rpm * (bike ? 2.01 : 1.5), 0.06);
      set(this.tone.frequency, (bike ? 300 : 190) + c.gas * 480 + v * 20);
    }
    set(this.engine.gain, c ? 0.045 + c.gas * 0.05 + v * 0.001 : 0);
    set(this.rain.gain, city.rain * (c && c.kind !== 'scooter' ? 0.04 : 0.085), 0.3);
    set(this.city.gain, 0.1, 0.5);
    set(this.wind.gain, (v / 20) ** 2 * (c?.kind === 'scooter' ? 0.07 : 0.03), 0.2);

    const cop = city.police.cars.filter((q) => q.siren).map((q) => Math.hypot(q.x - p.x, q.y - p.y)).sort((a, b) => a - b)[0];
    set(this.siren.gain, cop == null ? 0 : 0.05 / (1 + (cop / 35) ** 2), 0.15);
    set(this.sirenOsc.frequency, city.time % 1.1 < 0.55 ? 720 : 960, 0.02);

    if (!c && p.v > 0.6 && p.z - (p.ground?.z || 0) < 0.05) {
      const n = Math.floor(p.bob / (p.v > 4 ? 1.35 : 0.78));
      if (n !== this.step) {
        this.step = n;
        this.hiss(0.05, p.v > 4 ? 0.11 : 0.06, 700);
      }
    }
  }
}
