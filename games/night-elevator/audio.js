import { storage } from '../../core/storage.js';

/**
 * 深夜電梯守則 — 合成環境音（低頻嗡鳴、日光燈電流聲）與恐怖音效
 */
export function createElevatorAudio() {
  let ac = null;
  let master = null;
  let drone = null;

  function ensure() {
    if (!storage.isSoundEnabled()) return false;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain();
      const limiter = ac.createDynamicsCompressor();
      master.connect(limiter);
      limiter.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return true;
  }

  function osc(type, f0, f1, dur, vol, delay = 0, attack = 0.01) {
    if (!ensure()) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, freq, type = 'lowpass', delay = 0, attack = 0.01) {
    if (!ensure()) return;
    const t = ac.currentTime + delay;
    const n = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource();
    s.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start(t);
  }

  function startDrone() {
    if (drone || !ensure()) return;
    const g = ac.createGain();
    g.gain.value = 0.05;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 240;
    const nodes = [[41, 'sawtooth'], [41.7, 'sawtooth'], [61.5, 'triangle']].map(([f, type]) => {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.connect(lp);
      o.start();
      return o;
    });
    const hum = ac.createOscillator(); // 日光燈電流聲
    const humGain = ac.createGain();
    hum.frequency.value = 120;
    humGain.gain.value = 0.14;
    hum.connect(humGain);
    humGain.connect(g);
    hum.start();
    lp.connect(g);
    g.connect(master);
    drone = { g, nodes: [...nodes, hum] };
  }

  return {
    startDrone,
    /** 同步大廳的音效開關 */
    sync() {
      const on = storage.isSoundEnabled();
      if (master) master.gain.value = on ? 1 : 0;
      if (on) startDrone();
    },
    tension(v) {
      if (drone) drone.g.gain.value = 0.05 + v * 0.07;
    },
    suspend() { ac?.suspend?.().catch(() => {}); },
    resume() { if (ac && storage.isSoundEnabled()) ac.resume().catch(() => {}); },
    destroy() {
      drone?.nodes.forEach((o) => { try { o.stop(); } catch { /* 已停止 */ } });
      drone = null;
      ac?.close?.().catch(() => {});
      ac = null;
      master = null;
    },
    click() { osc('square', 190, 120, 0.05, 0.05); },
    ding() { osc('sine', 880, 880, 0.9, 0.09); osc('sine', 698, 698, 1.1, 0.08, 0.22); },
    door() { noise(0.55, 0.09, 420, 'lowpass', 0, 0.08); osc('sawtooth', 62, 48, 0.5, 0.05); },
    heartbeat() { osc('sine', 62, 40, 0.16, 0.3); osc('sine', 55, 36, 0.18, 0.2, 0.2); },
    voice() {
      for (let i = 0; i < 5; i++) {
        const f = 140 + Math.random() * 60;
        osc('triangle', f, f * 0.86, 0.1, 0.07, i * 0.11);
      }
    },
    intercom() { noise(0.5, 0.06, 1900, 'bandpass'); osc('square', 440, 440, 0.1, 0.04); osc('square', 440, 440, 0.1, 0.04, 0.18); },
    page() { noise(0.2, 0.05, 2600, 'highpass', 0, 0.05); },
    safe() { osc('sine', 523, 523, 0.25, 0.07); osc('sine', 659, 659, 0.35, 0.07, 0.12); },
    bang() {
      [0, 0.26, 0.44].forEach((d) => { osc('sine', 110, 38, 0.2, 0.4, d); noise(0.12, 0.2, 500, 'lowpass', d); });
    },
    sorrow() { osc('sawtooth', 320, 110, 1.1, 0.06, 0, 0.1); osc('sine', 210, 80, 1.2, 0.1, 0, 0.1); },
    whisper() { noise(1.1, 0.05, 2400, 'bandpass', 0, 0.4); },
    scream(gentle) {
      if (gentle) { osc('sine', 150, 50, 1, 0.16, 0, 0.2); return; }
      noise(0.9, 0.34, 2100, 'bandpass');
      [612, 655, 871, 1190].forEach((f, i) => osc('sawtooth', f, f * 0.55, 0.95, 0.1, i * 0.012));
      osc('sine', 75, 32, 0.9, 0.42);
    },
    dawn() { [392, 494, 587, 784].forEach((f, i) => osc('sine', f, f, 1.8, 0.07, i * 0.28, 0.15)); }
  };
}
