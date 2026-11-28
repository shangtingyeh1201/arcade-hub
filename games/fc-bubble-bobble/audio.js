import { storage } from '../../core/storage.js';

/**
 * FC 8-bit Chiptune 音效與循環背景音樂合成器（純 Web Audio API）
 */
export function createChiptuneAudio() {
  let ctx = null;
  let bgmTimer = null;
  let step = 0;
  let mutedLocal = false;

  // Cheerful 8-bit looping melody (MIDI-like Hz) & triangle bass
  const MELODY = [
    523, 659, 784, 659, 880, 784, 659, 523,
    587, 698, 880, 698, 784, 659, 587, 0,
    523, 659, 784, 1047, 988, 880, 784, 659,
    587, 659, 698, 784, 659, 587, 523, 0
  ];
  const BASS = [
    131, 0, 196, 0, 131, 0, 196, 0,
    147, 0, 220, 0, 196, 0, 147, 0,
    131, 0, 196, 0, 220, 0, 196, 0,
    147, 0, 196, 0, 131, 0, 131, 0
  ];

  function ensureCtx() {
    if (mutedLocal || !storage.isSoundEnabled()) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playNote(freq, dur, type = 'square', vol = 0.05, slideTo = null, delay = 0) {
    const c = ensureCtx();
    if (!c || !freq) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  return {
    setMuted(m) {
      mutedLocal = Boolean(m);
    },
    isMuted() {
      return mutedLocal || !storage.isSoundEnabled();
    },
    startBgm(fast = false) {
      this.stopBgm();
      const tempoMs = fast ? 115 : 155;
      bgmTimer = setInterval(() => {
        if (mutedLocal || !storage.isSoundEnabled()) return;
        const m = MELODY[step % MELODY.length];
        const b = BASS[step % BASS.length];
        if (m) playNote(m, 0.11, 'square', 0.024);
        if (b) playNote(b, 0.13, 'triangle', 0.036);
        step++;
      }, tempoMs);
    },
    stopBgm() {
      if (bgmTimer !== null) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
    },
    spit() {
      playNote(520, 0.07, 'square', 0.06, 280);
    },
    jump() {
      playNote(240, 0.12, 'square', 0.06, 620);
    },
    pop(chain = 1) {
      const base = 460 + Math.min(6, chain) * 90;
      playNote(base, 0.07, 'square', 0.07, base * 1.4);
    },
    fruit() {
      playNote(784, 0.06, 'square', 0.07, null, 0);
      playNote(1047, 0.12, 'square', 0.07, null, 0.06);
    },
    powerup() {
      [523, 659, 784, 1047].forEach((n, i) => playNote(n, 0.07, 'square', 0.07, null, i * 0.055));
    },
    hurry() {
      [880, 660, 880, 660].forEach((n, i) => playNote(n, 0.09, 'sawtooth', 0.07, null, i * 0.1));
    },
    hurt() {
      playNote(320, 0.18, 'sawtooth', 0.08, 80);
    },
    clear() {
      [523, 659, 784, 1047, 784, 1047].forEach((n, i) => playNote(n, 0.1, 'square', 0.07, null, i * 0.08));
    }
  };
}
