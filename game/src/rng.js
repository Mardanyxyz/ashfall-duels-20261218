// rng.js — deterministic seeded random number generator (mulberry32).
// Every shuffle and random effect in Ashfall Duels flows through one of these,
// so a seed plus the same moves always replays to the same game.
(function (global) {
  'use strict';

  function createRng(seed) {
    let state = (seed >>> 0) || 0x9e3779b9;
    return {
      nextFloat: function () {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      nextInt: function (maxExclusive) {
        return Math.floor(this.nextFloat() * maxExclusive);
      },
      pick: function (list) {
        return list[this.nextInt(list.length)];
      },
      shuffle: function (list) {
        for (let i = list.length - 1; i > 0; i--) {
          const j = this.nextInt(i + 1);
          const tmp = list[i];
          list[i] = list[j];
          list[j] = tmp;
        }
        return list;
      },
    };
  }

  global.AF = global.AF || {};
  global.AF.createRng = createRng;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createRng };
})(typeof window !== 'undefined' ? window : globalThis);
