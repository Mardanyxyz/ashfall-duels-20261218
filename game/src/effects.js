// effects.js — juice: drifting embers over the table, floating damage numbers,
// screen shake on hero hits, and a burst of sparks when a creature falls.
(function (global) {
  'use strict';

  // Seed the ember field once so screenshots are identical every run.
  function seedEmbers(container) {
    const rng = global.AF.createRng(20261218);
    for (let i = 0; i < 30; i++) {
      const ember = document.createElement('span');
      ember.className = 'ember';
      ember.style.left = (rng.nextFloat() * 100).toFixed(2) + '%';
      ember.style.animationDelay = (-rng.nextFloat() * 9).toFixed(2) + 's';
      ember.style.animationDuration = (6 + rng.nextFloat() * 6).toFixed(2) + 's';
      const size = 2 + rng.nextFloat() * 3.5;
      ember.style.width = size + 'px';
      ember.style.height = size + 'px';
      container.appendChild(ember);
    }
  }

  function floatText(stage, x, y, text, className) {
    const el = document.createElement('div');
    el.className = 'floater ' + (className || '');
    el.textContent = text;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    stage.appendChild(el);
    setTimeout(() => el.remove(), 1250);
  }

  function burstSparks(stage, x, y, color) {
    const rng = global.AF.createRng(x * 31 + y * 17);
    for (let i = 0; i < 14; i++) {
      const spark = document.createElement('span');
      spark.className = 'spark';
      spark.style.left = x + 'px';
      spark.style.top = y + 'px';
      spark.style.background = color || '#ffb199';
      const angle = rng.nextFloat() * Math.PI * 2;
      const distance = 26 + rng.nextFloat() * 54;
      spark.style.setProperty('--dx', Math.cos(angle) * distance + 'px');
      spark.style.setProperty('--dy', Math.sin(angle) * distance - 18 + 'px');
      stage.appendChild(spark);
      setTimeout(() => spark.remove(), 720);
    }
  }

  function shakeStage(stage) {
    stage.classList.remove('shake');
    void stage.offsetWidth; // restart the animation
    stage.classList.add('shake');
  }

  function flashElement(el, className) {
    if (!el) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
    setTimeout(() => el.classList.remove(className), 650);
  }

  global.AF = global.AF || {};
  global.AF.seedEmbers = seedEmbers;
  global.AF.floatText = floatText;
  global.AF.burstSparks = burstSparks;
  global.AF.shakeStage = shakeStage;
  global.AF.flashElement = flashElement;
})(typeof window !== 'undefined' ? window : globalThis);
