// Game state and rules for Cinderlantern: a three-lane duel.
// Each hero has 30 life. Every turn you gain one more ember (energy, max 8), draw a card,
// play beasts into your three lanes and cast spells at enemy lanes, then press End Turn:
// your beasts strike across their lane (the opposing beast, or the hero if the lane is open).
// A beast normally waits a turn before striking; Swift beasts strike at once.
// Reduce the Lantern Keeper to 0 life before he does the same to you.

import { buildDeck, cardById, suitBonus } from './cards.js';

export const LANES = 3;
export const HERO_LIFE = 30;
export const MAX_EMBER = 8;

/** Deterministic rng so ?seed= screenshots and tests replay exactly. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uid = 1;
export function makeBeast(cardId, owner) {
  const c = cardById(cardId);
  return {
    uid: uid++, cardId, owner, name: c.name, suit: c.suit,
    atk: c.atk, hp: c.hp, maxHp: c.hp, ability: c.ability || null,
    shieldUp: c.ability === 'shield',
    ready: c.ability === 'swift', // may strike this turn
    justPlayed: true,
  };
}

function makeSide(rng) {
  return {
    life: HERO_LIFE, ember: 0, maxEmber: 0,
    deck: buildDeck(rng), hand: [], lanes: [null, null, null],
    fatigue: 0,
  };
}

export function newGame(seed = 1) {
  uid = 1;
  const rng = mulberry32(seed);
  const state = {
    rng, turn: 0, phase: 'title', // title | play | ai | over
    you: makeSide(rng), foe: makeSide(rng),
    log: [], winner: null, lastEvents: [],
  };
  for (let i = 0; i < 4; i++) { drawCard(state, 'you'); drawCard(state, 'foe'); }
  return state;
}

export function drawCard(state, who) {
  const side = state[who];
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.life -= side.fatigue;
    log(state, `${who === 'you' ? 'You' : 'Keeper'} draw from an empty deck: ${side.fatigue} fatigue.`);
    checkEnd(state);
    return null;
  }
  const id = side.deck.pop();
  if (side.hand.length < 8) side.hand.push(id);
  return id;
}

export function log(state, text) {
  state.log.unshift(text);
  if (state.log.length > 30) state.log.pop();
}

/** Start `who`'s turn: ember grows, beasts wake, draw. */
export function beginTurn(state, who) {
  const side = state[who];
  if (who === 'you') state.turn += 1;
  side.maxEmber = Math.min(MAX_EMBER, side.maxEmber + 1);
  side.ember = side.maxEmber;
  for (const beast of side.lanes) if (beast) { beast.ready = true; beast.justPlayed = false; }
  drawCard(state, who);
}

/** Effective attack including Rally neighbours (+1 each). */
export function effectiveAtk(state, who, lane) {
  const beast = state[who].lanes[lane];
  if (!beast) return 0;
  let atk = beast.atk;
  for (const n of [lane - 1, lane + 1]) {
    const nb = state[who].lanes[n];
    if (nb && nb.ability === 'rally') atk += 1;
  }
  return atk;
}

/** Can `who` play hand[index] right now (ignoring lane choice)? */
export function canAfford(state, who, handIndex) {
  const id = state[who].hand[handIndex];
  return id !== undefined && cardById(id).cost <= state[who].ember;
}

/**
 * Play a card. Beasts need an empty own lane; damage spells need a lane (hits the beast
 * there, or the hero if empty); Healing Rain ignores the lane. Returns an event list
 * for animation, or null if the play is illegal.
 */
export function playCard(state, who, handIndex, lane) {
  const side = state[who];
  const other = who === 'you' ? 'foe' : 'you';
  const id = side.hand[handIndex];
  if (id === undefined) return null;
  const card = cardById(id);
  if (card.cost > side.ember) return null;
  const events = [];

  if (card.kind === 'beast') {
    if (lane < 0 || lane >= LANES || side.lanes[lane]) return null;
    side.lanes[lane] = makeBeast(id, who);
    events.push({ type: 'play', who, lane, cardId: id });
    log(state, `${who === 'you' ? 'You play' : 'Keeper plays'} ${card.name} in lane ${lane + 1}.`);
    if (card.ability === 'draw') { drawCard(state, who); events.push({ type: 'draw', who }); }
  } else if (id === 'healing-rain') {
    side.life = Math.min(HERO_LIFE, side.life + 5);
    drawCard(state, who);
    events.push({ type: 'heal', who, amount: 5 });
    log(state, `${who === 'you' ? 'You cast' : 'Keeper casts'} Healing Rain (+5 life, draw 1).`);
  } else {
    if (lane < 0 || lane >= LANES) return null;
    events.push({ type: 'spell', who, lane, cardId: id, amount: card.atk });
    dealDamage(state, other, lane, card.atk, card.suit, events);
    log(state, `${who === 'you' ? 'You cast' : 'Keeper casts'} ${card.name} on lane ${lane + 1} for ${card.atk}.`);
  }
  side.ember -= card.cost;
  side.hand.splice(handIndex, 1);
  checkEnd(state);
  return events;
}

/** Damage to a lane: beast if present (suit bonus, shield, thorns handled by caller for combat), else hero. */
export function dealDamage(state, who, lane, amount, attackerSuit, events) {
  const side = state[who];
  const beast = side.lanes[lane];
  if (!beast) {
    side.life -= amount;
    events.push({ type: 'heroHit', who, amount });
    return amount;
  }
  const total = amount + (attackerSuit ? suitBonus(attackerSuit, beast.suit) : 0);
  if (beast.shieldUp) {
    beast.shieldUp = false;
    events.push({ type: 'shieldPop', who, lane });
    return 0;
  }
  beast.hp -= total;
  events.push({ type: 'hit', who, lane, amount: total });
  if (beast.hp <= 0) {
    side.lanes[lane] = null;
    events.push({ type: 'death', who, lane, name: beast.name });
    log(state, `${beast.name} falls in lane ${lane + 1}.`);
  }
  return total;
}

/**
 * Combat: every ready beast of `who` strikes across its lane, left to right.
 * Defenders strike back with their own attack if they survive the first blow's lane-mate?
 * No: only Thorns reflect, so blocking is about soaking, not trading — position matters.
 */
export function combat(state, who) {
  const other = who === 'you' ? 'foe' : 'you';
  const events = [];
  for (let lane = 0; lane < LANES; lane++) {
    const beast = state[who].lanes[lane];
    if (!beast || !beast.ready) continue;
    const atk = effectiveAtk(state, who, lane);
    const defender = state[other].lanes[lane];
    events.push({ type: 'attack', who, lane, amount: atk });
    const dealt = dealDamage(state, other, lane, atk, beast.suit, events);
    if (beast.ability === 'drain' && dealt > 0) {
      state[who].life = Math.min(HERO_LIFE, state[who].life + dealt);
      events.push({ type: 'heal', who, amount: dealt });
    }
    if (defender && defender.ability === 'thorns' && state[who].lanes[lane] === beast) {
      beast.hp -= 2;
      events.push({ type: 'thorns', who, lane, amount: 2 });
      if (beast.hp <= 0) {
        state[who].lanes[lane] = null;
        events.push({ type: 'death', who, lane, name: beast.name });
        log(state, `${beast.name} is torn by thorns in lane ${lane + 1}.`);
      }
    }
    beast.ready = false;
    if (checkEnd(state)) break;
  }
  return events;
}

export function checkEnd(state) {
  if (state.winner) return true;
  if (state.foe.life <= 0 && state.you.life > 0) state.winner = 'you';
  else if (state.you.life <= 0) state.winner = 'foe';
  if (state.winner) {
    state.phase = 'over';
    log(state, state.winner === 'you' ? 'The last lantern is yours. Victory!' : 'Your lantern gutters out.');
    return true;
  }
  return false;
}
