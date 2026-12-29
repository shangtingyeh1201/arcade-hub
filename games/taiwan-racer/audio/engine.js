import { clamp } from '../config.js';

/**
 * 引擎聲：用自訂波形模擬四行程點火。基頻是兩轉一次的循環，第 cyl 個泛音就是點火頻率，
 * 所以六缸、八缸、十二缸聽起來不一樣。踩油門與收油各一組波形，依油門大小混合。
 */
export function firingWave(ac, cyl, { bright = 1, rough = 0.1, seed = 5 } = {}) {
  const n = 64;
  const re = new Float32Array(n + 1);
  const im = new Float32Array(n + 1);
  let s = seed * 7919;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 1; i <= n; i++) {
    const k = i / cyl;
    let a = (rough * (0.4 + rnd() * 0.6)) / (1 + k * 0.7);
    if (i % cyl === 0) a = 1 / k ** (1.35 - bright * 0.6);
    else if (i % (cyl / 2) === 0) a = (0.55 * bright + 0.25) / (k + 0.6);
    const p = rnd() * 6.283;
    re[i] = a * Math.cos(p);
    im[i] = a * Math.sin(p);
  }
  return ac.createPeriodicWave(re, im);
}

const driveCurve = (k) => {
  const c = new Float32Array(1025);
  for (let i = 0; i < c.length; i++) c[i] = Math.tanh(((i / 512) - 1) * k) / Math.tanh(k);
  return c;
};

export class EngineVoice {
  constructor(ac, out, { cyl, redline, turbo = false }) {
    this.ac = ac;
    this.redline = redline;
    this.turbo = turbo;
    const osc = (wave, detune) => {
      const o = ac.createOscillator();
      o.setPeriodicWave(wave);
      o.detune.value = detune;
      o.start();
      return o;
    };
    const gain = (v = 0) => {
      const g = ac.createGain();
      g.gain.value = v;
      return g;
    };
    const load = firingWave(ac, cyl, { bright: 1, rough: 0.16 });
    const coast = firingWave(ac, cyl, { bright: 0.25, rough: 0.26, seed: 11 });
    this.oscs = [osc(load, -5), osc(load, 6), osc(coast, 0)];
    this.onLoad = gain();
    this.offLoad = gain();
    this.oscs[0].connect(this.onLoad);
    this.oscs[1].connect(this.onLoad);
    this.oscs[2].connect(this.offLoad);
    this.drive = ac.createWaveShaper();
    this.drive.curve = driveCurve(2.4);
    this.onLoad.connect(this.drive);
    this.offLoad.connect(this.drive);
    this.tone = ac.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 0.8;
    this.boom = ac.createBiquadFilter();
    this.boom.type = 'peaking';
    this.boom.frequency.value = 170;
    this.boom.Q.value = 0.9;
    this.boom.gain.value = 5;
    this.out = gain();
    this.drive.connect(this.tone).connect(this.boom).connect(this.out).connect(out);
    if (turbo) {
      this.whine = ac.createOscillator();
      this.whineGain = gain();
      this.whine.connect(this.whineGain).connect(out);
      this.whine.start();
      this.spool = 0;
    }
  }

  /** inside 為車內視角：聲音較悶，低頻較多 */
  update({ rpm, gas, inside, power = 1, dt }) {
    const t = this.ac.currentTime;
    const n = clamp(rpm / this.redline, 0, 1.05);
    const f = rpm / 120;
    for (const o of this.oscs) o.frequency.setTargetAtTime(f, t, 0.018);
    this.onLoad.gain.setTargetAtTime(0.1 + gas * 0.34, t, 0.04);
    this.offLoad.gain.setTargetAtTime(0.34 - gas * 0.2, t, 0.05);
    this.tone.frequency.setTargetAtTime((420 + n * n * 3600 * (0.4 + gas * 0.6)) * (inside ? 0.62 : 1), t, 0.05);
    this.boom.gain.setTargetAtTime(inside ? 9 : 5, t, 0.1);
    this.out.gain.setTargetAtTime((0.17 + n * 0.2 + gas * 0.09) * power, t, 0.05);
    if (this.turbo) {
      this.spool += (gas * n - this.spool) * Math.min(1, dt * 2.6);
      this.whine.frequency.setTargetAtTime(2600 + this.spool * 5200, t, 0.05);
      this.whineGain.gain.setTargetAtTime(this.spool * this.spool * 0.011 * power, t, 0.08);
    }
  }

  stop() {
    for (const o of [...this.oscs, this.whine]) if (o) o.stop();
    this.out.disconnect();
    this.whineGain?.disconnect();
  }
}
