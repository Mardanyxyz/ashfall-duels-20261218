// main.js — the duel controller: input (mouse and keyboard), turn flow with animated
// Warden moves, event-to-animation mapping, title/end screens, and screenshot staging.
(function () {
  'use strict';

  const AF = window.AF;
  const stage = document.getElementById('stage');
  const params = new URLSearchParams(location.search);
  const shotMode = params.get('shot');

  let state = null;
  const ui = {
    selectedHand: null, selectedAttacker: null, legalTargets: [],
    message: 'Your move, duelist.', busy: false, justPlayedUid: null, dealtUids: null,
  };

  function render() { AF.renderAll(state, ui); }
  function say(text) { ui.message = text; }
  function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, shotMode ? 0 : ms)); }

  function fitStage() {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 480);
    stage.style.transform = 'scale(' + scale + ')';
  }
  window.addEventListener('resize', fitStage);

  // ---- event animation: floaters, sparks, shake, sound ----
  function animateEvents(events) {
    for (const event of events) {
      if (event.type === 'play') AF.playSound('play');
      if (event.type === 'draw' && event.side === 'player') AF.playSound('draw');
      if (event.type === 'resonance') {
        AF.playSound('resonance');
        const card = AF.laneElement(event.side, event.lane);
        if (card) {
          const p = AF.stagePoint(stage, card);
          AF.floatText(stage, p.x, p.y - 56, 'RESONANCE +1/+1', 'resonance');
          AF.burstSparks(stage, p.x, p.y, AF.SUITS[event.suit].color);
        }
      }
      if (event.type === 'attack') {
        AF.playSound('attack');
        const card = AF.laneElement(event.side, event.lane);
        if (card) {
          card.style.setProperty('--lunge-y', event.side === 'player' ? '-38px' : '38px');
          AF.flashElement(card, 'lunging');
        }
      }
      if (event.type === 'creatureDamage') {
        AF.playSound('hit');
        const card = AF.laneElement(event.side, event.lane);
        if (card) {
          AF.flashElement(card, 'hit-flash');
          const p = AF.stagePoint(stage, card);
          AF.floatText(stage, p.x, p.y - 30, '-' + event.amount, 'damage');
        }
      }
      if (event.type === 'creatureDeath') {
        AF.playSound('death');
        const slot = document.querySelector(
          '.lane-slot[data-side="' + event.side + '"][data-lane="' + event.lane + '"]');
        if (slot) {
          const p = AF.stagePoint(stage, slot);
          AF.burstSparks(stage, p.x, p.y, '#ffb199');
        }
      }
      if (event.type === 'heroDamage') {
        AF.playSound('hit');
        AF.shakeStage(stage);
        const portrait = document.querySelector('#' + event.side + '-hero .portrait');
        if (portrait) {
          AF.flashElement(portrait, 'hit-flash');
          const p = AF.stagePoint(stage, portrait);
          AF.floatText(stage, p.x + 70, p.y, '-' + event.amount + ' ♥', 'damage');
        }
      }
      if (event.type === 'heroHeal' && event.amount > 0) {
        AF.playSound('heal');
        const portrait = document.querySelector('#' + event.side + '-hero .portrait');
        if (portrait) {
          const p = AF.stagePoint(stage, portrait);
          AF.floatText(stage, p.x + 70, p.y, '+' + event.amount + ' ♥', 'heal');
        }
      }
    }
  }

  function describePlay(side, cardId) {
    const def = AF.CARD_BY_ID[cardId];
    return (side === 'player' ? 'You play ' : 'The Warden plays ') + def.glyph + ' ' + def.name + '.';
  }

  // ---- player actions ----
  function clearSelection() {
    ui.selectedHand = null;
    ui.selectedAttacker = null;
    ui.legalTargets = [];
  }

  async function playerPlayCard(handIndex, lane) {
    const cardId = state.players.player.hand[handIndex].cardId;
    const result = AF.playCard(state, 'player', handIndex, lane);
    if (!result.ok) { say(result.problem); render(); return; }
    clearSelection();
    const creature = state.players.player.lanes[lane];
    ui.justPlayedUid = creature ? creature.uid : null;
    say(describePlay('player', cardId));
    render();
    animateEvents(result.events);
    ui.justPlayedUid = null;
    await sleep(260);
    checkGameOver();
    render();
  }

  async function playerAttack(lane, target) {
    const result = AF.attack(state, 'player', lane, target);
    if (!result.ok) { say(result.problem); render(); return; }
    clearSelection();
    say(target === 'hero' ? 'Your creature strikes the Warden!' : 'Steel meets scale in the lane!');
    render();
    animateEvents(result.events);
    await sleep(340);
    checkGameOver();
    render();
  }

  async function endPlayerTurn() {
    if (ui.busy || state.active !== 'player' || state.winner) return;
    clearSelection();
    ui.busy = true;
    const before = new Set(state.players.player.hand.map((c) => c.uid));
    AF.endTurn(state, 'player');
    say('The Warden considers the board…');
    render();
    await sleep(650);

    // Animate the Warden's planned steps one at a time. planTurn mutates state,
    // so snapshot-and-replay is avoided by planning live between renders.
    let guard = 0;
    while (!state.winner && guard++ < 24) {
      const play = AF.choosePlay(state, 'warden');
      if (play) {
        const cardId = state.players.warden.hand[play.handIndex].cardId;
        const result = AF.playCard(state, 'warden', play.handIndex, Math.max(0, play.lane));
        if (result.ok) {
          const creature = state.players.warden.lanes[Math.max(0, play.lane)];
          ui.justPlayedUid = creature ? creature.uid : null;
          say(describePlay('warden', cardId));
          render();
          animateEvents(result.events);
          ui.justPlayedUid = null;
          await sleep(620);
          continue;
        }
      }
      const swing = AF.chooseAttack(state, 'warden');
      if (swing) {
        const result = AF.attack(state, 'warden', swing.lane, swing.target);
        if (result.ok) {
          say(swing.target === 'hero' ? 'The Warden strikes you directly!' : 'The Warden trades in the lane.');
          render();
          animateEvents(result.events);
          await sleep(620);
          continue;
        }
      }
      break;
    }

    if (!state.winner) {
      AF.endTurn(state, 'warden');
      ui.dealtUids = new Set(
        state.players.player.hand.filter((c) => !before.has(c.uid)).map((c) => c.uid));
      say('Turn ' + state.turn + ' — your move, duelist.');
      AF.playSound('turn');
    }
    ui.busy = false;
    render();
    ui.dealtUids = null;
    checkGameOver();
  }

  function checkGameOver() {
    if (!state.winner) return;
    const won = state.winner === 'player';
    const screen = document.getElementById('end-screen');
    screen.classList.toggle('defeat', !won);
    document.getElementById('end-glyph').textContent = won ? '🏆' : '💀';
    document.getElementById('end-title').textContent = won ? 'VICTORY' : 'DEFEAT';
    document.getElementById('end-subtitle').textContent = won
      ? 'The ash gate stands open. The Warden bows to the ember duelist.'
      : 'The gate stays shut — this time. Shuffle up and duel again.';
    document.getElementById('end-stats').innerHTML =
      '<div class="stat-box"><b>' + state.turn + '</b><span>TURNS</span></div>' +
      '<div class="stat-box"><b>' + state.stats.played + '</b><span>CARDS PLAYED</span></div>' +
      '<div class="stat-box"><b>' + state.stats.damageDealt + '</b><span>DAMAGE DEALT</span></div>' +
      '<div class="stat-box"><b>' + Math.max(0, state.players.player.hp) + ' ♥</b><span>LIFE LEFT</span></div>';
    screen.classList.remove('hidden');
    AF.playSound(won ? 'victory' : 'defeat');
    if (won && !shotMode) {
      for (let i = 0; i < 5; i++) {
        setTimeout(() => AF.burstSparks(stage, 340 + i * 150, 150 + (i % 2) * 70,
          ['#ffd76a', '#ff5a3c', '#2ea6ff', '#3ddc74', '#b06bff'][i]), i * 160);
      }
    }
  }

  function newDuel(seed) {
    state = AF.createGame(seed);
    clearSelection();
    ui.busy = false;
    say('Your move, duelist. Play a card into a lane.');
    document.getElementById('end-screen').classList.add('hidden');
    render();
  }

  // ---- input ----
  stage.addEventListener('click', (event) => {
    if (!state || ui.busy || state.winner) return;
    const handCard = event.target.closest('.hand-card');
    if (handCard) {
      const index = Number(handCard.dataset.handIndex);
      const def = AF.CARD_BY_ID[state.players.player.hand[index].cardId];
      if (def.cost > state.players.player.energy) {
        say(def.name + ' costs ' + def.cost + ' ◆ — you have ' + state.players.player.energy + '.');
        render();
        return;
      }
      if (def.spell) { playerPlayCard(index, 0); return; }
      ui.selectedHand = ui.selectedHand === index ? null : index;
      ui.selectedAttacker = null;
      ui.legalTargets = [];
      say(ui.selectedHand === null ? 'Your move, duelist.' : 'Choose a lane for ' + def.glyph + ' ' + def.name + '.');
      render();
      return;
    }
    const slot = event.target.closest('.lane-slot');
    if (slot) {
      const side = slot.dataset.side;
      const lane = Number(slot.dataset.lane);
      if (side === 'player' && ui.selectedHand !== null && !state.players.player.lanes[lane]) {
        playerPlayCard(ui.selectedHand, lane);
        return;
      }
      if (side === 'warden' && ui.selectedAttacker !== null && ui.legalTargets.includes(lane)) {
        playerAttack(ui.selectedAttacker, lane);
        return;
      }
      if (side === 'player' && state.players.player.lanes[lane]) {
        const targets = AF.legalTargets(state, 'player', lane);
        if (targets.length) {
          ui.selectedAttacker = lane;
          ui.selectedHand = null;
          ui.legalTargets = targets;
          say('Choose a target — glowing foes, or the Warden himself.');
        } else {
          say('That creature is spent for this turn.');
          clearSelection();
        }
        render();
      }
      return;
    }
    if (event.target.closest('#warden-hero') && ui.selectedAttacker !== null &&
        ui.legalTargets.includes('hero')) {
      playerAttack(ui.selectedAttacker, 'hero');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!state || ui.busy || state.winner) return;
    if (event.key === 'Enter') { endPlayerTurn(); return; }
    if (event.key === 'Escape') { clearSelection(); say('Your move, duelist.'); render(); return; }
    const digit = Number(event.key);
    if (digit >= 1 && digit <= state.players.player.hand.length) {
      document.querySelectorAll('.hand-card')[digit - 1].click();
      return;
    }
    const laneKeys = { q: 0, w: 1, e: 2 };
    const lane = laneKeys[event.key.toLowerCase()];
    if (lane !== undefined && ui.selectedHand !== null) playerPlayCard(ui.selectedHand, lane);
  });

  document.getElementById('end-turn').addEventListener('click', endPlayerTurn);
  document.getElementById('restart-button').addEventListener('click', () => newDuel(Date.now() % 100000000));
  document.getElementById('again-button').addEventListener('click', () => newDuel(Date.now() % 100000000));
  document.getElementById('mute-button').addEventListener('click', (e) => {
    e.currentTarget.textContent = AF.toggleMute() ? '🔇' : '🔊';
  });
  document.getElementById('help-button').addEventListener('click', () =>
    document.getElementById('help-panel').classList.remove('hidden'));
  document.getElementById('help-close').addEventListener('click', () =>
    document.getElementById('help-panel').classList.add('hidden'));
  document.getElementById('play-button').addEventListener('click', () => {
    document.getElementById('title-screen').classList.add('hidden');
    AF.playSound('turn');
  });

  // ---- title fan: five showcase cards, one per suit plus the titan ----
  function buildTitleFan() {
    const fan = document.getElementById('title-fan');
    ['ember-titan', 'tide-serpent', 'ash-phoenix', 'oakheart', 'void-herald'].forEach((id, i) => {
      const def = AF.CARD_BY_ID[id];
      const card = AF.cardElement(
        { uid: 9000 + i, cardId: id, atk: def.atk, hp: def.hp, maxHp: def.hp });
      card.style.transform = 'rotate(' + (i - 2) * 7 + 'deg) translateY(' + Math.abs(i - 2) * 7 + 'px)';
      fan.appendChild(card);
    });
  }

  // ---- screenshot staging: real games played by the real AI, frozen at rich moments ----
  function stageBattle(seed) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const candidate = AF.createGame(seed + attempt);
      for (let round = 0; round < 5 && !candidate.winner; round++) {
        AF.planTurn(candidate, 'player');
        if (!candidate.winner) AF.endTurn(candidate, 'player');
        AF.planTurn(candidate, 'warden');
        if (!candidate.winner) AF.endTurn(candidate, 'warden');
      }
      const mine = candidate.players.player.lanes.filter(Boolean).length;
      const theirs = candidate.players.warden.lanes.filter(Boolean).length;
      if (!candidate.winner && mine >= 2 && theirs >= 2 &&
          candidate.players.player.hand.length >= 4) {
        state = candidate;
        return;
      }
    }
    state = AF.createGame(seed);
  }

  function stageEnding(seed, playerWins) {
    stageBattle(seed);
    if (playerWins) {
      state.players.warden.hp = 4;
      state.players.player.hp = 17;
      state.stats.played = 14;
      state.stats.damageDealt = 26;
      const lane = state.players.player.lanes.findIndex((c) => c && c.atk >= 4);
      const striker = lane >= 0 ? lane : 0;
      if (!state.players.player.lanes[striker]) {
        state.players.player.hand = state.players.player.hand.slice(0, 4);
      }
      state.players.player.lanes[striker].exhausted = false;
      state.players.player.lanes[striker].atk = Math.max(5, state.players.player.lanes[striker].atk);
      state.players.warden.lanes = state.players.warden.lanes.map((c) =>
        c && AF.CARD_BY_ID[c.cardId].keyword === 'guard' ? null : c);
      AF.attack(state, 'player', striker, 'hero');
    } else {
      state.players.player.hp = 3;
      state.players.warden.hp = 21;
      state.stats.played = 11;
      state.stats.damageDealt = 9;
      AF.endTurn(state, 'player');
      const lane = state.players.warden.lanes.findIndex(Boolean);
      state.players.warden.lanes[lane].exhausted = false;
      state.players.warden.lanes[lane].atk = Math.max(4, state.players.warden.lanes[lane].atk);
      state.players.player.lanes = state.players.player.lanes.map((c) =>
        c && AF.CARD_BY_ID[c.cardId].keyword === 'guard' ? null : c);
      AF.attack(state, 'warden', lane, 'hero');
      state.active = 'player';
    }
    clearSelection();
    say(playerWins ? 'The final blow lands!' : 'The Warden strikes the final blow…');
    render();
    checkGameOver();
  }

  // ---- boot ----
  AF.seedEmbers(document.getElementById('embers'));
  buildTitleFan();
  fitStage();
  const seed = Number(params.get('seed') || 7);
  if (shotMode === 'battle') {
    document.getElementById('title-screen').classList.add('hidden');
    stageBattle(seed);
    clearSelection();
    say('Resonance is lit — a second Ember card this turn gains +1/+1.');
    state.suitsPlayed = { ember: 1 };
    render();
  } else if (shotMode === 'win') {
    document.getElementById('title-screen').classList.add('hidden');
    stageEnding(seed, true);
  } else if (shotMode === 'lose') {
    document.getElementById('title-screen').classList.add('hidden');
    stageEnding(seed, false);
  } else {
    newDuel(seed === 7 && !params.get('seed') ? Date.now() % 100000000 : seed);
  }
})();
