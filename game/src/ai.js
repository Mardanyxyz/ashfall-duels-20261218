// ai.js — the Warden: a readable opponent. It telegraphs its intent at the start of
// your turn, trades only when the trade favours it, guards its hero when behind,
// and goes for the kill the moment lethal is on the table.
(function (global) {
  'use strict';

  const AF = global.AF;

  function laneScore(state, side, lane) {
    const foe = state.players[AF.opponentOf(side)];
    const facing = foe.lanes[lane];
    if (!facing) return 1.0; // an open lane threatens the hero next turn
    return 0.4 + AF.creatureValue(facing) * 0.05;
  }

  // Pick the play with the best value per energy, preferring resonance pairs.
  function choosePlay(state, side) {
    const duelist = state.players[side];
    let best = null;
    for (let handIndex = 0; handIndex < duelist.hand.length; handIndex++) {
      const def = AF.CARD_BY_ID[duelist.hand[handIndex].cardId];
      if (def.cost > duelist.energy) continue;
      let value = def.spell ? spellValue(state, side, def) : def.atk * 1.15 + def.hp;
      if ((state.suitsPlayed[def.suit] || 0) >= 1 && !def.spell) value += 2; // resonance +1/+1
      if (def.keyword === 'guard' && duelist.hp <= 14) value += 2.5;
      if (def.onPlay === 'blast2' || def.onPlay === 'blast1') value += 1.5;
      const lanes = def.spell ? [-1] : [0, 1, 2].filter((l) => !duelist.lanes[l]);
      for (const lane of lanes) {
        const score = value + (lane >= 0 ? laneScore(state, side, lane) : 0) - def.cost * 0.35;
        if (!best || score > best.score) best = { handIndex, lane, score };
      }
    }
    return best && best.score > 0.5 ? best : null;
  }

  function spellValue(state, side, def) {
    const duelist = state.players[side];
    const foe = state.players[AF.opponentOf(side)];
    if (def.spell === 'mend6') return duelist.hp <= 16 ? 7 : 1;
    if (def.spell === 'draw2') return duelist.hand.length <= 3 ? 5 : 3;
    if (def.spell === 'wardrum') return duelist.lanes.filter(Boolean).length * 2.2;
    if (def.spell === 'skyfall') {
      return foe.lanes.filter((c) => c && c.hp <= 2).length * 3.4 +
        foe.lanes.filter(Boolean).length * 0.8;
    }
    return 2;
  }

  // Score one attack: lethal first, then favourable trades, then hero pressure.
  function attackScore(state, side, lane, target) {
    const attacker = state.players[side].lanes[lane];
    const foeSide = AF.opponentOf(side);
    const foe = state.players[foeSide];
    if (target === 'hero') {
      if (attacker.atk >= foe.hp) return 1000; // lethal
      return 2 + attacker.atk * 0.9 + (foe.hp <= 12 ? 3 : 0);
    }
    const defender = foe.lanes[target];
    const kills = attacker.atk >= defender.hp;
    const dies = defender.atk >= attacker.hp;
    let score = 0;
    if (kills && !dies) score = 6 + AF.creatureValue(defender);
    else if (kills && dies) score = 2.5 + AF.creatureValue(defender) - AF.creatureValue(attacker);
    else if (!kills && dies) score = -4;
    else score = 0.8;
    if (AF.CARD_BY_ID[defender.cardId].keyword === 'guard') score += 1.5; // open the path
    return score;
  }

  function chooseAttack(state, side) {
    let best = null;
    for (let lane = 0; lane < AF.LANES; lane++) {
      for (const target of AF.legalTargets(state, side, lane)) {
        const score = attackScore(state, side, lane, target);
        if (!best || score > best.score) best = { lane, target, score };
      }
    }
    return best && best.score > 0 ? best : null;
  }

  // One full Warden turn, as a list of steps the renderer can animate one by one.
  function planTurn(state, side) {
    const steps = [];
    let guard = 0;
    while (!state.winner && guard++ < 24) {
      const play = choosePlay(state, side);
      if (play) {
        const result = AF.playCard(state, side, play.handIndex, Math.max(0, play.lane));
        if (result.ok) { steps.push(result.events); continue; }
      }
      const swing = chooseAttack(state, side);
      if (swing) {
        const result = AF.attack(state, side, swing.lane, swing.target);
        if (result.ok) { steps.push(result.events); continue; }
      }
      break;
    }
    return steps;
  }

  // The intent banner: what the Warden is about to do, in plain words, before it does it.
  function describeIntent(state) {
    const warden = state.players.warden;
    const player = state.players.player;
    const readyAttack = warden.lanes.reduce((sum, c) => sum + (c ? c.atk : 0), 0);
    const biggest = warden.hand
      .map((inst) => AF.CARD_BY_ID[inst.cardId])
      .filter((def) => def.cost <= Math.min(AF.MAX_ENERGY, warden.maxEnergy + 1))
      .sort((a, b) => b.cost - a.cost)[0];
    if (readyAttack >= player.hp && readyAttack > 0) {
      return { icon: '☠️', text: 'The Warden smells lethal — ' + readyAttack + ' damage is ready to strike.' };
    }
    if (warden.hp <= 12) {
      return { icon: '🛡️', text: 'The Warden is cornered and will hide behind Guards.' };
    }
    if (biggest && biggest.cost >= 5) {
      return { icon: '🔮', text: 'Something large stirs in the Warden’s hand…' };
    }
    if (AF.boardPower(state, 'warden') > AF.boardPower(state, 'player') + 4) {
      return { icon: '⚔️', text: 'The Warden holds the stronger board and will press your hero.' };
    }
    if (player.lanes.some((c) => c && AF.CARD_BY_ID[c.cardId].keyword === 'guard')) {
      return { icon: '🧱', text: 'Your Guard blocks the path — the Warden must chew through it.' };
    }
    return { icon: '👁️', text: 'The Warden watches, weighing trades lane by lane.' };
  }

  const api = { choosePlay, chooseAttack, planTurn, describeIntent, attackScore };
  global.AF = global.AF || {};
  Object.assign(global.AF, api);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
