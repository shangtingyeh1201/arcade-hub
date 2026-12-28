import { storage } from '../../core/storage.js';

let audioCtx = null;

function getCtx() {
  if (!storage.isSoundEnabled()) return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq, duration = 0.08, type = 'square', volume = 0.08, slideTo = null, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(30, freq), now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
  }

  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

function noiseBurst(duration = 0.14, volume = 0.1, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;

  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1200;

  const gain = ctx.createGain();
  const now = ctx.currentTime + delay;
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

let noiseBuf = null;

/** 跟 noiseBurst 很像，但是共用同一段雜訊，連續放很多次也不會卡 */
function hiss(duration, volume, delay = 0, cutoff = 1200) {
  const ctx = getCtx();
  if (!ctx) return;
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  const now = ctx.currentTime + delay;
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now, Math.random() * 0.2, duration);
}

export const sfx = {
  blip() {
    tone(660, 0.045, 'square', 0.06);
  },
  coin() {
    tone(988, 0.06, 'square', 0.08, null, 0);
    tone(1319, 0.16, 'square', 0.08, null, 0.06);
  },
  laser() {
    tone(880, 0.09, 'sawtooth', 0.07, 220);
  },
  jump() {
    tone(260, 0.12, 'square', 0.07, 620);
  },
  hit() {
    tone(220, 0.06, 'square', 0.08, 110);
  },
  explode() {
    noiseBurst(0.2, 0.12);
    tone(140, 0.18, 'sawtooth', 0.08, 45);
  },
  powerup() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => tone(n, 0.07, 'square', 0.07, null, i * 0.055));
  },
  hurt() {
    tone(300, 0.09, 'sawtooth', 0.09, 90);
    noiseBurst(0.1, 0.08, 0.02);
  },
  win() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    const times = [0, 0.08, 0.16, 0.24, 0.34, 0.42];
    notes.forEach((n, i) => tone(n, 0.1, 'square', 0.08, null, times[i]));
  },
  tick() {
    tone(440, 0.03, 'triangle', 0.05);
  },
  note(freq, duration = 0.15, volume = 0.04) {
    tone(freq, duration, 'triangle', volume);
  },
  drum() {
    tone(170, 0.18, 'sine', 0.26, 55);
    noiseBurst(0.05, 0.07);
  },
  gong() {
    tone(523, 0.34, 'triangle', 0.1, 498);
    tone(1244, 0.2, 'sine', 0.05, 1200);
  },
  /** 煙火爆開：低沉的一聲，後面跟著細細的劈啪聲 */
  boom(size = 1) {
    tone(118 + 30 * (1 - size), 0.26 + 0.14 * size, 'sine', 0.11 + 0.1 * size, 38);
    hiss(0.16 + 0.2 * size, 0.05 + 0.06 * size);
    for (let i = 0; i < 3; i++) tone(1500 + Math.random() * 1500, 0.025, 'square', 0.012, null, 0.16 + i * 0.05 + Math.random() * 0.04);
  },
  /** 全場歡呼：幾陣長短不同的掌聲疊在一起，再加上口哨 */
  cheer() {
    for (let i = 0; i < 6; i++) hiss(0.42 + Math.random() * 0.3, 0.05, i * 0.13);
    tone(1500, 0.16, 'sine', 0.035, 2300, 0.12);
    tone(2300, 0.2, 'sine', 0.035, 1500, 0.3);
  },
  /** 硬東西互撞的「叩」一聲：v 是力道 0～1，pitch 越大聲音越脆 */
  knock(v = 0.6, pitch = 1) {
    const f = (900 + Math.random() * 420) * pitch;
    tone(f, 0.03 + 0.035 * v, 'triangle', 0.03 + 0.1 * v, f * 0.5);
    hiss(0.03 + 0.05 * v, 0.03 + 0.09 * v, 0, 1800 + 1600 * pitch);
  },
  /** 重的東西在地上滾的隆隆聲 */
  rumble(duration = 0.3, volume = 0.05) {
    hiss(duration, volume, 0, 170);
  },
  countdown(go = false) {
    tone(go ? 880 : 440, go ? 0.16 : 0.08, 'square', 0.08);
  }
};
