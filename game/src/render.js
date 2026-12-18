// render.js — turns game state into the table: hero bars, intent banner, three lanes
// per side, the fanned hand, and the resonance tracker. Cards are DOM, styled by suit.
(function (global) {
  'use strict';

  const AF = global.AF;
  const KEYWORD_CHIP = { swift: '⚡ SWIFT', guard: '🛡 GUARD', drain: '🩸 DRAIN' };

  function el(id) { return document.getElementById(id); }

  // One card face: cost gem, suit shape, art glyph, name, rules text, attack/life badges.
  function cardElement(inst, extraClass) {
    const def = AF.CARD_BY_ID[inst.cardId];
    const suit = AF.SUITS[def.suit];
    const card = document.createElement('div');
    card.className = 'card' + (extraClass ? ' ' + extraClass : '');
    card.dataset.uid = inst.uid;
    card.style.setProperty('--suit', suit.color);
    card.style.setProperty('--deep', suit.deep);
    card.style.setProperty('--glow', suit.glow);
    const hurt = inst.hp < inst.maxHp ? ' hurt' : '';
    card.innerHTML =
      '<div class="cost-gem"><span>' + def.cost + '</span></div>' +
      '<div class="suit-badge">' + suit.shape + '</div>' +
      '<div class="art">' + def.glyph + '</div>' +
      '<div class="card-name">' + def.name + '</div>' +
      '<div class="card-text">' + def.text + '</div>' +
      (def.keyword ? '<div class="keyword-chip">' + KEYWORD_CHIP[def.keyword] + '</div>' : '') +
      (def.spell ? '' :
        '<div class="stat-badge atk-badge">' + inst.atk + '</div>' +
        '<div class="stat-badge hp-badge' + hurt + '">' + inst.hp + '</div>');
    return card;
  }

  function renderHero(side, duelist) {
    el(side + '-hp-fill').style.width = Math.max(0, (duelist.hp / duelist.maxHp) * 100) + '%';
    el(side + '-hp-text').textContent = '♥ ' + Math.max(0, duelist.hp) + ' / ' + duelist.maxHp;
    let pips = '';
    for (let i = 0; i < AF.MAX_ENERGY; i++) {
      pips += '<span class="pip' + (i < duelist.energy ? ' full' : '') + '"></span>';
    }
    el(side + '-energy').innerHTML = pips +
      '<span class="energy-label">◆ ' + duelist.energy + '/' + duelist.maxEnergy + ' energy</span>';
  }

  function renderLanes(state, ui) {
    for (const side of ['warden', 'player']) {
      const row = el(side + '-lanes');
      row.innerHTML = '';
      for (let lane = 0; lane < AF.LANES; lane++) {
        const slot = document.createElement('div');
        slot.className = 'lane-slot';
        slot.dataset.side = side;
        slot.dataset.lane = lane;
        const creature = state.players[side].lanes[lane];
        if (creature) {
          let cls = '';
          if (creature.exhausted) cls += ' exhausted';
          if (side === 'player' && !creature.exhausted && state.active === 'player' && !ui.busy) cls += ' ready';
          if (side === 'player' && ui.selectedAttacker === lane) cls += ' selected-attacker';
          if (side === 'warden' && ui.legalTargets.includes(lane)) cls += ' targetable';
          if (ui.justPlayedUid === creature.uid) cls += ' just-played';
          slot.appendChild(cardElement(creature, cls.trim()));
        } else {
          slot.innerHTML = '<span class="lane-mark">' + ['I', 'II', 'III'][lane] + '</span>';
          if (side === 'player' && ui.selectedHand !== null && !ui.busy) slot.classList.add('playable-here');
        }
        row.appendChild(slot);
      }
    }
    el('warden-hero').querySelector('.portrait').classList.toggle(
      'targetable', ui.legalTargets.includes('hero'));
  }

  function renderHand(state, ui) {
    const hand = el('hand');
    hand.innerHTML = '';
    const duelist = state.players.player;
    duelist.hand.forEach((inst, index) => {
      const def = AF.CARD_BY_ID[inst.cardId];
      const affordable = def.cost <= duelist.energy && state.active === 'player' && !ui.busy;
      let cls = 'hand-card ' + (affordable ? 'affordable' : 'unaffordable');
      if (ui.selectedHand === index) cls += ' selected';
      if (ui.dealtUids && ui.dealtUids.has(inst.uid)) cls += ' dealt';
      const card = cardElement(inst, cls);
      card.dataset.handIndex = index;
      const tilt = (index - (duelist.hand.length - 1) / 2) * 4.5;
      card.style.transform = 'rotate(' + tilt + 'deg) translateY(' + Math.abs(tilt) * 1.1 + 'px)';
      hand.appendChild(card);
    });
    const wardenHand = el('warden-hand');
    wardenHand.innerHTML = '';
    state.players.warden.hand.forEach(() => {
      const back = document.createElement('div');
      back.className = 'card-back';
      back.textContent = '🔥';
      wardenHand.appendChild(back);
    });
  }

  function renderTrackers(state, ui) {
    el('turn-number').textContent = state.turn;
    el('message-line').textContent = ui.message;
    el('deck-counts').textContent =
      '🂠 Your deck ' + state.players.player.deck.length +
      ' · Warden deck ' + state.players.warden.deck.length;
    const parts = ['ember', 'tide', 'thorn', 'storm'].map((suit) => {
      const count = state.suitsPlayed[suit] || 0;
      const lit = count >= 1 && state.active === 'player';
      return '<span class="' + (lit ? 'lit' : '') + '">' + AF.SUITS[suit].shape + ' ' +
        AF.SUITS[suit].name + (count ? ' ×' + count : '') + '</span>';
    });
    el('resonance-tracker').innerHTML = 'Resonance: ' + parts.join(' &nbsp;');
    const intent = AF.describeIntent(state);
    el('intent-icon').textContent = intent.icon;
    el('intent-text').textContent = state.winner
      ? (state.winner === 'player' ? 'The Warden bows to you.' : 'The Warden keeps the gate.')
      : intent.text;
    el('end-turn').disabled = ui.busy || state.active !== 'player' || !!state.winner;
    el('end-turn').textContent = state.active === 'player' ? 'END TURN ⏭' : 'WARDEN…';
  }

  function renderAll(state, ui) {
    renderHero('warden', state.players.warden);
    renderHero('player', state.players.player);
    renderLanes(state, ui);
    renderHand(state, ui);
    renderTrackers(state, ui);
  }

  // Stage-relative centre of an element, for floaters and sparks.
  function stagePoint(stage, element) {
    const stageRect = stage.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    const scale = stageRect.width / 1280;
    return {
      x: (rect.left + rect.width / 2 - stageRect.left) / scale,
      y: (rect.top + rect.height / 2 - stageRect.top) / scale,
    };
  }

  function laneElement(side, lane) {
    return document.querySelector(
      '.lane-slot[data-side="' + side + '"][data-lane="' + lane + '"] .card');
  }

  global.AF = global.AF || {};
  global.AF.cardElement = cardElement;
  global.AF.renderAll = renderAll;
  global.AF.stagePoint = stagePoint;
  global.AF.laneElement = laneElement;
})(typeof window !== 'undefined' ? window : globalThis);
