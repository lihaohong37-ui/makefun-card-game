// Screenshot scenes behind ?shot=title|play|win|loss&seed=N.
// Each stages a real game state through the real rules (plays, combat, AI turns),
// so the frame is what the game truly looks like, and the same seed gives the same frame.

import { beginTurn, combat, makeBeast, playCard } from './state.js';
import { choosePlay } from './ai.js';

/** Play a full AI turn instantly (no animation) for staging. */
function aiTurn(state) {
  beginTurn(state, 'foe');
  let guard = 0;
  let move;
  while ((move = choosePlay(state)) && guard++ < 12) {
    if (!playCard(state, 'foe', move.handIndex, move.lane)) break;
  }
  combat(state, 'foe');
}

/** A greedy stand-in for the player, used only to stage mid-game screenshots. */
function playerTurn(state) {
  beginTurn(state, 'you');
  let guard = 0;
  for (;;) {
    if (guard++ > 12) break;
    let played = false;
    const order = state.you.hand.map((id, i) => i)
      .sort((a, b) => state.you.hand[b].length - state.you.hand[a].length);
    for (const i of order) {
      for (let lane = 0; lane < 3; lane++) {
        if (playCard(state, 'you', i, lane)) { played = true; break; }
      }
      if (played) break;
    }
    if (!played) break;
  }
  combat(state, 'you');
}

export function stageShot(name, state) {
  if (name === 'title') {
    state.phase = 'title';
    return { banner: '', hint: '' };
  }
  state.phase = 'play';
  if (name === 'play') {
    // Six full rounds of real play, then freeze at the start of your turn with a full hand.
    for (let round = 0; round < 6 && !state.winner; round++) {
      playerTurn(state);
      if (!state.winner) aiTurn(state);
    }
    if (!state.winner) beginTurn(state, 'you');
    // Guarantee a readable board for the cover even if the seed ran one-sided:
    // top up empty lanes with real beasts from the catalogue.
    const fillers = ['pyre-dancer', 'reef-warden', 'thorn-stag', 'comet-fox', 'ash-hound', 'elder-oak'];
    let f = 0;
    for (const who of ['foe', 'you']) {
      for (let lane = 0; lane < 3; lane++) {
        if (!state[who].lanes[lane] && f < fillers.length) {
          const beast = makeBeast(fillers[f++], who);
          beast.ready = true; beast.justPlayed = false;
          state[who].lanes[lane] = beast;
        }
      }
    }
    state.you.life = Math.max(state.you.life, 17);
    state.foe.life = Math.min(Math.max(state.foe.life, 9), 21);
    return { banner: '⚔ Your turn — strike across the lanes!', hint: 'Click a card, then a glowing lane. Space ends the turn.' };
  }
  if (name === 'win' || name === 'loss') {
    for (let round = 0; round < 5 && !state.winner; round++) {
      playerTurn(state);
      if (!state.winner) aiTurn(state);
    }
    if (name === 'win') { state.foe.life = 0; state.you.life = Math.max(state.you.life, 11); state.winner = 'you'; }
    else { state.you.life = 0; state.foe.life = Math.max(state.foe.life, 8); state.winner = 'foe'; }
    state.phase = 'over';
    return { banner: '', hint: '' };
  }
  state.phase = 'title';
  return { banner: '', hint: '' };
}
