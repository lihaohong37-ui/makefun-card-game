# Cinderlantern — Three-Lane Card Duel

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/lihaohong37-ui/makefun-card-game/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/lihaohong37-ui/makefun-card-game/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

An original card game for the make.fun "Make the best card game" bounty.
The Lantern Keeper holds the last light of the valley: play beasts into three lanes,
strike across them, and burn his 30 life to zero before he snuffs yours.

## How to play
- Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
  http://localhost:8080). No network, no build step.
- Each turn your ember (energy) grows by one, up to 8, and you draw a card.
- Click a card in your hand, then a glowing lane. Beasts occupy your lanes;
  damage spells strike an enemy lane (the beast there, or the hero if it is open).
- Press **End turn** (or Space): your ready beasts strike across their lane.
  Beasts normally wait a turn; **Swift** beasts strike at once.
- Suits counter for +2 damage: Ember ▲ beats Thorn ◆, Thorn ◆ beats Tide ●,
  Tide ● beats Ember ▲. Star ✦ is wild. Abilities: Shield, Swift, Thorns,
  Drain, Rally (+1 attack to neighbours), Kindle (draw).
- Keys: 1–8 select a card, Q/W/E choose a lane, Space ends the turn, Enter starts.

## Layout
- `main.ts` — hands the game in (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `vendor/makefun-game.ts` — make.fun library, copied unchanged from the kit
- `game/` — the playable game: `index.html`, `style.css`, `src/` modules
  (`cards.js` catalogue, `state.js` rules, `ai.js` the Keeper, `render.js` table,
  `audio.js` synthesized sound, `shots.js` screenshot scenes, `main.js` flow)
- `screenshots/` — four real renders staged via `?shot=play|title|win|loss&seed=7`
- `serve.ts` — local static server for play-testing

MIT licensed. All names, art (CSS-drawn) and sounds (synthesized) are original.
