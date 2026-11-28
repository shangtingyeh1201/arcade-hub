import { storage } from './storage.js';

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

function playTone({ freq = 440, type = 'sine', duration = 0.08, volume = 0.12, slideTo = null }) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  }

  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration);
}

export const sound = {
  playClick() {
    playTone({ freq: 520, type: 'triangle', duration: 0.05, volume: 0.08 });
  },

  playScore() {
    playTone({ freq: 587, type: 'sine', duration: 0.09, volume: 0.12, slideTo: 880 });
  },

  playHit() {
    playTone({ freq: 320, type: 'square', duration: 0.05, volume: 0.07, slideTo: 220 });
  },

  playGameOver() {
    playTone({ freq: 340, type: 'sawtooth', duration: 0.28, volume: 0.1, slideTo: 110 });
  }
};
