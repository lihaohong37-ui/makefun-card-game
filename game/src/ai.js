// The Lantern Keeper's brain: readable, counterable choices.
// He values lanes where he is losing, blocks your biggest threat, plays spells to finish
// wounded beasts, and heals only when low — so you can bait his removal and read his plan.

import { cardById, suitBonus } from './cards.js';
import { LANES, effectiveAtk } from './state.js';

/** Score a lane from the Keeper's side: positive means he is winning it. */
function laneScore(state, lane) {
  const mine = state.foe.lanes[lane];
  const yours = state.you.lanes[lane];
  let score = 0;
  if (mine) score += effectiveAtk(state, 'foe', lane) + mine.hp;
  if (yours) score -= effectiveAtk(state, 'you', lane) + yours.hp;
  return score;
}

/**
 * Choose the Keeper's next play as { handIndex, lane }, or null to stop playing.
 * Called repeatedly until it returns null, then combat resolves.
 */
export function choosePlay(state) {
  const foe = state.foe;
  let best = null;
  let bestValue = 0.5; // only play if it is worth more than holding the card

  foe.hand.forEach((id, handIndex) => {
    const card = cardById(id);
    if (card.cost > foe.ember) return;

    if (card.kind === 'beast') {
      for (let lane = 0; lane < LANES; lane++) {
        if (foe.lanes[lane]) continue;
        const yours = state.you.lanes[lane];
        let value = card.atk + card.hp - card.cost * 0.6;
        if (!yours) value += 2.2; // open lane = hero damage next turn
        else {
          // Blocking: worth more against a big attacker, and if our suit beats theirs.
          value += Math.min(4, effectiveAtk(state, 'you', lane)) * 0.7;
          value += suitBonus(card.suit, yours.suit) * 0.8;
          if (card.hp > effectiveAtk(state, 'you', lane) + suitBonus(yours.suit, card.suit)) value += 1.5; // survives
        }
        if (card.ability === 'swift') value += 1.2;
        if (card.ability === 'rally') value += (foe.lanes[lane - 1] ? 1 : 0) + (foe.lanes[lane + 1] ? 1 : 0);
        if (card.ability === 'draw') value += 1;
        value -= Math.max(0, laneScore(state, lane)) * 0.25; // don't pile into won lanes
        if (value > bestValue) { bestValue = value; best = { handIndex, lane }; }
      }
    } else if (id === 'healing-rain') {
      const value = foe.life <= 12 ? 4.5 : foe.life <= 20 ? 1.2 : 0;
      if (value > bestValue) { bestValue = value; best = { handIndex, lane: 0 }; }
    } else {
      // Damage spell: finish a beast if possible, else hit the hero when close to lethal.
      for (let lane = 0; lane < LANES; lane++) {
        const yours = state.you.lanes[lane];
        let value = 0;
        if (yours) {
          const total = card.atk + suitBonus(card.suit, yours.suit);
          if (!yours.shieldUp && total >= yours.hp) value = 3 + effectiveAtk(state, 'you', lane);
          else if (!yours.shieldUp) value = 1.1;
        } else if (state.you.life <= card.atk + 4) {
          value = 5; // push for lethal
        }
        if (value > bestValue) { bestValue = value; best = { handIndex, lane }; }
      }
    }
  });
  return best;
}
