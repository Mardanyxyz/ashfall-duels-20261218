# Ashfall Duels

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Play offline](https://img.shields.io/badge/play-offline%20in%20browser-orange.svg)](game/index.html)
[![make.fun bounty](https://img.shields.io/badge/make.fun-best--card--game-blueviolet.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Mardanyxyz/ashfall-duels-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Mardanyxyz/ashfall-duels-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A three-lane card duel against the Warden of the ash gate, built for the
[make.fun "Make the best card game" bounty](https://make.fun/c/best-card-game-20261218-0000).
Pure static files, no build step, no network: open `game/index.html` in a desktop
browser, or run `node serve.ts` and visit http://localhost:8080.

![Mid-duel: three lanes, a fanned hand, the Warden's telegraphed intent](screenshots/1-battle.jpg)

## How to duel

- Bring the Warden from **26 life** to 0 before he does the same to you.
- **Energy** grows by 1 each turn (max 8) and refills; cards cost the gem in their corner.
- **Three lanes** each hold one of your creatures. Click a card, then an empty lane.
- **Attack** by clicking a glowing creature, then an enemy creature or the Warden himself.
  Creatures strike back.
- **Keywords:** ⚡ Swift attacks at once · 🛡 Guard must be attacked first · 🩸 Drain heals your hero.
- **Resonance:** the second card of one suit in a turn gains **+1/+1** —
  ▲ Ember (red) · ● Tide (blue) · ✦ Thorn (green) · ◆ Storm (violet), told apart by shape and colour.
- **Intent:** the banner always telegraphs what the Warden plans next. Counter it.
- **Keys:** 1–8 pick a card · Q/W/E choose a lane · Enter ends the turn · Esc cancels.

## What's inside

| File | Job |
| --- | --- |
| `game/index.html` | The table: hero bars, intent banner, lanes, hand, overlays |
| `game/style.css` | Ember-lit table, suit-coloured card frames, animations |
| `game/src/cards.js` | The 18-card pool and four suits, as data |
| `game/src/state.js` | Rules engine: zones, turns, combat, resonance, fatigue |
| `game/src/ai.js` | The Warden: telegraphed intent, favourable trades, lethal checks |
| `game/src/render.js` | State → DOM: cards, lanes, hand fan, trackers |
| `game/src/effects.js` | Embers, damage floaters, sparks, screen shake |
| `game/src/audio.js` | Synthesized WebAudio sound effects, no audio files |
| `game/src/rng.js` | Seeded mulberry32 — same seed, same duel |
| `game/src/main.js` | Input, turn flow, title/end screens, screenshot staging |
| `tests/sim.mjs` | 300 AI-vs-AI duels: invariants, balance, determinism |
| `main.ts` | Hands the entry in: copies `game/` + `screenshots/`, writes `dossier.json` |

Run the balance simulation with `node tests/sim.mjs 300`
(first-player win rate ≈ 50%, average duel ≈ 15 turns).

## License

MIT — see [LICENSE](LICENSE).
