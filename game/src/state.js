// state.js — the Ashfall Duels rules engine: zones, turns, combat, resonance, fatigue.
// Pure rules, no DOM: the browser renders it, the AI plans with it, the tests simulate it.
// Every mutating call returns a list of events the renderer turns into animation and log lines.
(function (global) {
  'use strict';

  const LANES = 3;
  const HERO_HP = 26;
  const MAX_ENERGY = 8;
  const OPENING_HAND = 4;

  let nextUid = 1;

  function makeInstance(cardId) {
    const def = global.AF.CARD_BY_ID[cardId];
    return {
      uid: nextUid++, cardId, atk: def.atk, hp: def.hp, maxHp: def.hp,
      exhausted: true, summonedTurn: -1,
    };
  }

  function makeDuelist(rng, isWarden) {
    const deck = rng.shuffle(global.AF.DECK_RECIPE.slice());
    const duelist = {
      hp: HERO_HP, maxHp: HERO_HP, energy: 0, maxEnergy: 0,
      deck, hand: [], lanes: [null, null, null], fatigue: 0, isWarden: !!isWarden,
    };
    for (let i = 0; i < OPENING_HAND; i++) duelist.hand.push(makeInstance(deck.pop()));
    return duelist;
  }

  function createGame(seed) {
    const rng = global.AF.createRng(seed);
    const state = {
      rng, seed, turn: 0, active: 'player', winner: null,
      players: { player: makeDuelist(rng, false), warden: makeDuelist(rng, true) },
      suitsPlayed: {}, log: [], stats: { played: 0, damageDealt: 0, creaturesLost: 0 },
    };
    startTurn(state, 'player');
    return state;
  }

  function opponentOf(side) { return side === 'player' ? 'warden' : 'player'; }

  function drawCards(state, side, count, events) {
    const duelist = state.players[side];
    for (let i = 0; i < count; i++) {
      if (duelist.deck.length === 0) {
        duelist.fatigue += 1;
        damageHero(state, side, duelist.fatigue, events, 'fatigue');
      } else if (duelist.hand.length < 8) {
        duelist.hand.push(makeInstance(duelist.deck.pop()));
        events.push({ type: 'draw', side });
      }
    }
  }

  function startTurn(state, side) {
    const duelist = state.players[side];
    state.active = side;
    state.turn += side === 'player' ? 1 : 0;
    state.suitsPlayed = {};
    duelist.maxEnergy = Math.min(MAX_ENERGY, duelist.maxEnergy + 1);
    duelist.energy = duelist.maxEnergy;
    for (const creature of duelist.lanes) if (creature) creature.exhausted = false;
    const events = [];
    if (state.turn > 1 || side === 'warden') drawCards(state, side, 1, events);
    return events;
  }

  function damageHero(state, side, amount, events, source) {
    const duelist = state.players[side];
    duelist.hp -= amount;
    events.push({ type: 'heroDamage', side, amount, source: source || 'combat' });
    if (side === 'warden') state.stats.damageDealt += amount;
    if (duelist.hp <= 0 && !state.winner) {
      state.winner = opponentOf(side);
      events.push({ type: 'gameOver', winner: state.winner });
    }
  }

  function healHero(state, side, amount, events) {
    const duelist = state.players[side];
    const healed = Math.min(amount, duelist.maxHp - duelist.hp);
    duelist.hp += healed;
    events.push({ type: 'heroHeal', side, amount: healed });
  }

  function damageCreature(state, side, lane, amount, events) {
    const creature = state.players[side].lanes[lane];
    if (!creature) return;
    creature.hp -= amount;
    events.push({ type: 'creatureDamage', side, lane, amount, uid: creature.uid });
    if (creature.hp <= 0) killCreature(state, side, lane, events);
  }

  function killCreature(state, side, lane, events) {
    const creature = state.players[side].lanes[lane];
    if (!creature) return;
    const def = global.AF.CARD_BY_ID[creature.cardId];
    state.players[side].lanes[lane] = null;
    if (side === 'player') state.stats.creaturesLost += 1;
    events.push({ type: 'creatureDeath', side, lane, cardId: creature.cardId });
    if (def.onDeath === 'rebirth') {
      const token = makeInstance('ashling');
      token.exhausted = true;
      state.players[side].lanes[lane] = token;
      events.push({ type: 'rebirth', side, lane });
    }
  }

  function weakestEnemyLane(state, side) {
    const foe = state.players[opponentOf(side)];
    let best = -1;
    for (let lane = 0; lane < LANES; lane++) {
      const c = foe.lanes[lane];
      if (c && (best === -1 || c.hp < foe.lanes[best].hp)) best = lane;
    }
    return best;
  }

  // Why a hand card can or cannot be played right now; lane matters only for creatures.
  function playProblem(state, side, handIndex, lane) {
    if (state.winner) return 'The duel is over.';
    if (state.active !== side) return 'Not your turn.';
    const duelist = state.players[side];
    const inst = duelist.hand[handIndex];
    if (!inst) return 'No such card.';
    const def = global.AF.CARD_BY_ID[inst.cardId];
    if (def.cost > duelist.energy) return 'Not enough energy.';
    if (!def.spell && duelist.lanes[lane]) return 'That lane is occupied.';
    return null;
  }

  function playCard(state, side, handIndex, lane) {
    const problem = playProblem(state, side, handIndex, lane);
    if (problem) return { ok: false, problem, events: [] };
    const duelist = state.players[side];
    const inst = duelist.hand.splice(handIndex, 1)[0];
    const def = global.AF.CARD_BY_ID[inst.cardId];
    const events = [{ type: 'play', side, cardId: inst.cardId, lane }];
    duelist.energy -= def.cost;
    if (side === 'player') state.stats.played += 1;

    // Resonance: the second card of a suit in one turn arrives stronger.
    const resonance = (state.suitsPlayed[def.suit] || 0) >= 1;
    state.suitsPlayed[def.suit] = (state.suitsPlayed[def.suit] || 0) + 1;

    if (def.spell) {
      resolveSpell(state, side, def.spell, events);
      return { ok: true, events };
    }

    inst.summonedTurn = state.turn;
    inst.exhausted = def.keyword !== 'swift';
    if (resonance) {
      inst.atk += 1; inst.hp += 1; inst.maxHp += 1;
      events.push({ type: 'resonance', side, lane, suit: def.suit });
    }
    duelist.lanes[lane] = inst;

    if (def.onPlay === 'draw') drawCards(state, side, 1, events);
    if (def.onPlay === 'mendHero3') healHero(state, side, 3, events);
    if (def.onPlay === 'blast1' || def.onPlay === 'blast2') {
      const target = weakestEnemyLane(state, side);
      if (target >= 0) damageCreature(state, opponentOf(side), target, def.onPlay === 'blast1' ? 1 : 2, events);
    }
    return { ok: true, events };
  }

  function resolveSpell(state, side, spell, events) {
    const duelist = state.players[side];
    const foeSide = opponentOf(side);
    if (spell === 'mend6') healHero(state, side, 6, events);
    if (spell === 'draw2') drawCards(state, side, 2, events);
    if (spell === 'wardrum') {
      for (const c of duelist.lanes) if (c) { c.atk += 1; c.hp += 1; c.maxHp += 1; }
      events.push({ type: 'wardrum', side });
    }
    if (spell === 'skyfall') {
      for (let lane = 0; lane < LANES; lane++) {
        if (state.players[foeSide].lanes[lane]) damageCreature(state, foeSide, lane, 2, events);
      }
    }
  }

  // Guard creatures must be attacked before anything behind them; otherwise any lane or the hero.
  function legalTargets(state, side, lane) {
    const attacker = state.players[side].lanes[lane];
    if (!attacker || attacker.exhausted || state.active !== side || state.winner) return [];
    const foe = state.players[opponentOf(side)];
    const guardLanes = [];
    const creatureLanes = [];
    for (let i = 0; i < LANES; i++) {
      const c = foe.lanes[i];
      if (!c) continue;
      creatureLanes.push(i);
      if (global.AF.CARD_BY_ID[c.cardId].keyword === 'guard') guardLanes.push(i);
    }
    if (guardLanes.length) return guardLanes;
    return creatureLanes.concat(['hero']);
  }

  function attack(state, side, lane, target) {
    if (!legalTargets(state, side, lane).includes(target)) {
      return { ok: false, problem: 'That attack is not legal.', events: [] };
    }
    const attacker = state.players[side].lanes[lane];
    const foeSide = opponentOf(side);
    const events = [{ type: 'attack', side, lane, target, cardId: attacker.cardId }];
    attacker.exhausted = true;
    const def = global.AF.CARD_BY_ID[attacker.cardId];

    if (target === 'hero') {
      damageHero(state, foeSide, attacker.atk, events);
    } else {
      const defender = state.players[foeSide].lanes[target];
      const retaliation = defender ? defender.atk : 0;
      damageCreature(state, foeSide, target, attacker.atk, events);
      if (retaliation > 0 && state.players[side].lanes[lane] === attacker) {
        damageCreature(state, side, lane, retaliation, events);
      }
    }
    if (def.keyword === 'drain' && attacker.atk > 0) healHero(state, side, attacker.atk, events);
    return { ok: true, events };
  }

  function endTurn(state, side) {
    if (state.winner || state.active !== side) return { ok: false, events: [] };
    const events = startTurn(state, opponentOf(side));
    events.unshift({ type: 'turnStart', side: state.active, turn: state.turn });
    return { ok: true, events };
  }

  // Board strength for the AI and the intent banner: stats plus keyword weight.
  function creatureValue(inst) {
    const def = global.AF.CARD_BY_ID[inst.cardId];
    let value = inst.atk * 1.15 + inst.hp;
    if (def.keyword === 'guard') value += 1.2;
    if (def.keyword === 'swift') value += 0.8;
    if (def.keyword === 'drain') value += 1.0;
    return value;
  }

  function boardPower(state, side) {
    return state.players[side].lanes.reduce((sum, c) => sum + (c ? creatureValue(c) : 0), 0);
  }

  const api = {
    LANES, HERO_HP, MAX_ENERGY, createGame, playCard, playProblem, attack,
    legalTargets, endTurn, opponentOf, creatureValue, boardPower, weakestEnemyLane,
  };
  global.AF = global.AF || {};
  Object.assign(global.AF, api);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
