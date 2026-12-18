// cards.js — the Ashfall Duels card pool: four suits told apart by colour AND shape.
// Ember = red triangle, Tide = blue circle, Thorn = green leaf-star, Storm = violet diamond.
// Each card is plain data; state.js is the one interpreter that resolves its effects.
(function (global) {
  'use strict';

  const SUITS = {
    ember: { name: 'Ember', shape: '▲', color: '#ff5a3c', deep: '#7a1d0e', glow: '#ffb199' },
    tide: { name: 'Tide', shape: '●', color: '#2ea6ff', deep: '#0b3d66', glow: '#a8dcff' },
    thorn: { name: 'Thorn', shape: '✦', color: '#3ddc74', deep: '#0e4d26', glow: '#b2f2c6' },
    storm: { name: 'Storm', shape: '◆', color: '#b06bff', deep: '#3d1470', glow: '#ddc2ff' },
    neutral: { name: 'Neutral', shape: '✧', color: '#e8c15a', deep: '#5c4310', glow: '#ffe9b0' },
  };

  // keyword: swift (attacks at once) · guard (must be attacked first) · drain (heals hero)
  // onPlay: draw | blast (damage weakest enemy creature) | mendHero | rebirth (token on death)
  const CARD_POOL = [
    { id: 'cinder-imp', name: 'Cinder Imp', suit: 'ember', cost: 1, atk: 2, hp: 1, glyph: '👺', keyword: 'swift', text: 'Swift. Strikes the turn it lands.' },
    { id: 'magma-hound', name: 'Magma Hound', suit: 'ember', cost: 2, atk: 3, hp: 2, glyph: '🐺', text: 'Its bark is mostly lava.' },
    { id: 'ash-phoenix', name: 'Ash Phoenix', suit: 'ember', cost: 4, atk: 4, hp: 3, glyph: '🦅', onDeath: 'rebirth', text: 'Rebirth: rises as a 2/2 Ashling.' },
    { id: 'ember-titan', name: 'Ember Titan', suit: 'ember', cost: 6, atk: 7, hp: 6, glyph: '🌋', keyword: 'guard', text: 'Guard. A mountain that objects.' },
    { id: 'mist-sprite', name: 'Mist Sprite', suit: 'tide', cost: 1, atk: 1, hp: 2, glyph: '🧚', onPlay: 'draw', text: 'On play: draw a card.' },
    { id: 'reef-guardian', name: 'Reef Guardian', suit: 'tide', cost: 3, atk: 2, hp: 5, glyph: '🐢', keyword: 'guard', text: 'Guard. The reef remembers.' },
    { id: 'tide-serpent', name: 'Tide Serpent', suit: 'tide', cost: 5, atk: 5, hp: 5, glyph: '🐉', keyword: 'drain', text: 'Drain: its damage heals you.' },
    { id: 'bramble-cub', name: 'Bramble Cub', suit: 'thorn', cost: 1, atk: 1, hp: 3, glyph: '🦔', text: 'Small, round, mostly thorns.' },
    { id: 'thorn-archer', name: 'Thorn Archer', suit: 'thorn', cost: 2, atk: 2, hp: 2, glyph: '🏹', onPlay: 'blast1', text: 'On play: 1 damage to weakest foe.' },
    { id: 'oakheart', name: 'Ancient Oakheart', suit: 'thorn', cost: 5, atk: 4, hp: 7, glyph: '🌳', keyword: 'guard', onPlay: 'mendHero3', text: 'Guard. On play: heal your hero 3.' },
    { id: 'spark-runner', name: 'Spark Runner', suit: 'storm', cost: 2, atk: 3, hp: 1, glyph: '🦊', keyword: 'swift', text: 'Swift. Gone before the thunder.' },
    { id: 'storm-djinn', name: 'Storm Djinn', suit: 'storm', cost: 4, atk: 4, hp: 4, glyph: '🧞', onPlay: 'blast2', text: 'On play: 2 damage to weakest foe.' },
    { id: 'void-herald', name: 'Void Herald', suit: 'storm', cost: 7, atk: 8, hp: 7, glyph: '👁️', keyword: 'drain', text: 'Drain. It announces the end.' },
    { id: 'skyfall', name: 'Skyfall', suit: 'storm', cost: 4, atk: 0, hp: 0, glyph: '☄️', spell: 'skyfall', text: 'Deal 2 damage to every enemy creature.' },
    { id: 'mend', name: 'Second Dawn', suit: 'tide', cost: 2, atk: 0, hp: 0, glyph: '🌅', spell: 'mend6', text: 'Heal your hero for 6.' },
    { id: 'war-drum', name: 'War Drum', suit: 'ember', cost: 3, atk: 0, hp: 0, glyph: '🥁', spell: 'wardrum', text: 'Your creatures gain +1/+1.' },
    { id: 'second-wind', name: 'Second Wind', suit: 'thorn', cost: 2, atk: 0, hp: 0, glyph: '🍃', spell: 'draw2', text: 'Draw 2 cards.' },
    { id: 'ashling', name: 'Ashling', suit: 'ember', cost: 0, atk: 2, hp: 2, glyph: '🔥', token: true, text: 'What the phoenix left behind.' },
  ];

  const CARD_BY_ID = {};
  for (const card of CARD_POOL) CARD_BY_ID[card.id] = card;

  // A 24-card dueling deck: cheap curve, two copies of the workhorses, one titan.
  const DECK_RECIPE = [
    'cinder-imp', 'cinder-imp', 'mist-sprite', 'mist-sprite', 'bramble-cub', 'bramble-cub',
    'magma-hound', 'magma-hound', 'thorn-archer', 'thorn-archer', 'spark-runner', 'spark-runner',
    'reef-guardian', 'reef-guardian', 'ash-phoenix', 'storm-djinn', 'oakheart', 'tide-serpent',
    'ember-titan', 'void-herald', 'skyfall', 'mend', 'war-drum', 'second-wind',
  ];

  global.AF = global.AF || {};
  global.AF.SUITS = SUITS;
  global.AF.CARD_POOL = CARD_POOL;
  global.AF.CARD_BY_ID = CARD_BY_ID;
  global.AF.DECK_RECIPE = DECK_RECIPE;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SUITS, CARD_POOL, CARD_BY_ID, DECK_RECIPE };
  }
})(typeof window !== 'undefined' ? window : globalThis);
