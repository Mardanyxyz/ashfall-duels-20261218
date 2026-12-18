// audio.js — tiny synthesized sound effects with WebAudio: no audio files, works offline.
// Card slides, hits, heals and the victory flourish are all shaped oscillator blips.
(function (global) {
  'use strict';

  let context = null;
  let muted = false;

  function ensureContext() {
    if (!context && typeof AudioContext !== 'undefined') context = new AudioContext();
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, start, duration, type, volume, slideTo) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const at = ctx.currentTime + start;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + duration);
    gain.gain.setValueAtTime(volume || 0.08, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  const SOUNDS = {
    play: function () { tone(520, 0, 0.12, 'triangle', 0.07, 780); },
    draw: function () { tone(340, 0, 0.08, 'sine', 0.04, 460); },
    attack: function () { tone(180, 0, 0.16, 'sawtooth', 0.06, 70); },
    hit: function () { tone(120, 0, 0.2, 'square', 0.07, 55); },
    heal: function () { tone(660, 0, 0.18, 'sine', 0.05, 990); },
    death: function () { tone(300, 0, 0.3, 'triangle', 0.06, 60); },
    resonance: function () { tone(880, 0, 0.14, 'sine', 0.06); tone(1320, 0.09, 0.2, 'sine', 0.05); },
    victory: function () { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.32, 'triangle', 0.08)); },
    defeat: function () { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.36, 'triangle', 0.07)); },
    turn: function () { tone(440, 0, 0.1, 'sine', 0.04, 560); },
  };

  function playSound(name) {
    if (SOUNDS[name]) SOUNDS[name]();
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  global.AF = global.AF || {};
  global.AF.playSound = playSound;
  global.AF.toggleMute = toggleMute;
})(typeof window !== 'undefined' ? window : globalThis);
