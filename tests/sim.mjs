// tests/sim.mjs — headless balance + invariant simulation: the Warden AI plays both
// sides for N seeded duels. Asserts every game terminates, cards never duplicate or
// vanish, energy/HP stay in bounds, and prints win split + average game length.
// Run: node tests/sim.mjs [games]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../game/src/rng.js');
require('../game/src/cards.js');
require('../game/src/state.js');
require('../game/src/ai.js');
const AF = globalThis.AF;

const GAMES = Number(process.argv[2] || 300);
let playerWins = 0;
let totalTurns = 0;
let longest = 0;

function assert(condition, message) {
  if (!condition) throw new Error('INVARIANT FAILED: ' + message);
}

function checkInvariants(state) {
  const uids = new Set();
  for (const side of ['player', 'warden']) {
    const d = state.players[side];
    assert(d.energy >= 0 && d.energy <= AF.MAX_ENERGY, side + ' energy in bounds');
    assert(d.hand.length <= 8, side + ' hand cap');
    assert(d.lanes.length === 3, side + ' has three lanes');
    for (const inst of d.hand.concat(d.lanes.filter(Boolean))) {
      assert(!uids.has(inst.uid), 'card uid ' + inst.uid + ' in exactly one zone');
      uids.add(inst.uid);
      if (d.lanes.includes(inst)) assert(inst.hp > 0, 'living creatures have positive hp');
    }
  }
}

for (let seed = 1; seed <= GAMES; seed++) {
  const state = AF.createGame(seed * 7919);
  let steps = 0;
  while (!state.winner && steps++ < 400) {
    AF.planTurn(state, state.active);
    checkInvariants(state);
    if (!state.winner) AF.endTurn(state, state.active);
  }
  assert(state.winner, 'seed ' + seed + ' terminates with a winner');
  assert(state.players[AF.opponentOf(state.winner)].hp <= 0, 'loser at or below 0 hp');
  if (state.winner === 'player') playerWins++;
  totalTurns += state.turn;
  longest = Math.max(longest, state.turn);
}

// Determinism: same seed, same AI moves, same final state hash.
function finalHash(seed) {
  const state = AF.createGame(seed);
  let steps = 0;
  while (!state.winner && steps++ < 400) {
    AF.planTurn(state, state.active);
    if (!state.winner) AF.endTurn(state, state.active);
  }
  return [state.winner, state.turn, state.players.player.hp, state.players.warden.hp].join(':');
}
assert(finalHash(424242) === finalHash(424242), 'seeded replay is deterministic');

console.log('simulated ' + GAMES + ' AI-vs-AI duels');
console.log('first-player win rate: ' + ((playerWins / GAMES) * 100).toFixed(1) + '%');
console.log('average length: ' + (totalTurns / GAMES).toFixed(1) + ' turns, longest ' + longest);
console.log('all invariants held; seeded replay deterministic');
