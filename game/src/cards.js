// Card catalogue for Cinderlantern. Four suits, told apart by colour AND shape:
// Ember (flame, orange), Tide (wave, blue), Thorn (leaf, green), Star (spark, violet).
// Ember beats Thorn, Thorn beats Tide, Tide beats Ember (+2 damage); Star is wild.
// Every card is original: names, numbers and abilities were invented for this game.

export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', beats: 'thorn' },
  tide:  { name: 'Tide',  glyph: '●', beats: 'ember' },
  thorn: { name: 'Thorn', glyph: '◆', beats: 'tide' },
  star:  { name: 'Star',  glyph: '✦', beats: null },
};

export const ABILITIES = {
  shield: 'Shield: ignores the first hit',
  swift: 'Swift: strikes the turn it is played',
  thorns: 'Thorns: attackers take 2 back',
  drain: 'Drain: heals your hero for damage dealt',
  rally: 'Rally: +1 attack to neighbours',
  draw: 'Kindle: draw a card when played',
};

// kind: 'beast' fights in a lane; 'spell' is cast at a lane (or your hero) and burns away.
export const CARDS = [
  // --- Ember: fast, fragile, hits hard ---
  { id: 'cinder-imp',   name: 'Cinder Imp',    suit: 'ember', cost: 1, atk: 2, hp: 1, kind: 'beast', ability: 'swift' },
  { id: 'ash-hound',    name: 'Ash Hound',     suit: 'ember', cost: 2, atk: 3, hp: 2, kind: 'beast' },
  { id: 'pyre-dancer',  name: 'Pyre Dancer',   suit: 'ember', cost: 3, atk: 4, hp: 3, kind: 'beast', ability: 'drain' },
  { id: 'magma-brute',  name: 'Magma Brute',   suit: 'ember', cost: 5, atk: 6, hp: 5, kind: 'beast' },
  { id: 'flare-lance',  name: 'Flare Lance',   suit: 'ember', cost: 2, atk: 3, hp: 0, kind: 'spell', text: 'Deal 3 to a lane' },
  // --- Tide: sturdy, shields, card flow ---
  { id: 'mist-sprite',  name: 'Mist Sprite',   suit: 'tide', cost: 1, atk: 1, hp: 2, kind: 'beast', ability: 'draw' },
  { id: 'reef-warden',  name: 'Reef Warden',   suit: 'tide', cost: 2, atk: 2, hp: 4, kind: 'beast', ability: 'shield' },
  { id: 'tide-serpent', name: 'Tide Serpent',  suit: 'tide', cost: 4, atk: 4, hp: 5, kind: 'beast' },
  { id: 'abyss-leviathan', name: 'Abyss Leviathan', suit: 'tide', cost: 6, atk: 7, hp: 7, kind: 'beast', ability: 'shield' },
  { id: 'healing-rain', name: 'Healing Rain',  suit: 'tide', cost: 2, atk: 0, hp: 0, kind: 'spell', text: 'Heal hero 5, draw 1' },
  // --- Thorn: thorns, rally, growing walls ---
  { id: 'briar-cub',    name: 'Briar Cub',     suit: 'thorn', cost: 1, atk: 1, hp: 3, kind: 'beast', ability: 'thorns' },
  { id: 'thorn-stag',   name: 'Thorn Stag',    suit: 'thorn', cost: 3, atk: 3, hp: 4, kind: 'beast', ability: 'rally' },
  { id: 'elder-oak',    name: 'Elder Oak',     suit: 'thorn', cost: 4, atk: 2, hp: 8, kind: 'beast', ability: 'thorns' },
  { id: 'wildwood-queen', name: 'Wildwood Queen', suit: 'thorn', cost: 6, atk: 5, hp: 8, kind: 'beast', ability: 'rally' },
  { id: 'vine-snare',   name: 'Vine Snare',    suit: 'thorn', cost: 1, atk: 2, hp: 0, kind: 'spell', text: 'Deal 2 to a lane' },
  // --- Star: wild suit, swingy finishers ---
  { id: 'comet-fox',    name: 'Comet Fox',     suit: 'star', cost: 3, atk: 3, hp: 3, kind: 'beast', ability: 'swift' },
  { id: 'lantern-keeper', name: 'Lantern Keeper', suit: 'star', cost: 5, atk: 4, hp: 6, kind: 'beast', ability: 'drain' },
  { id: 'falling-star', name: 'Falling Star',  suit: 'star', cost: 4, atk: 5, hp: 0, kind: 'spell', text: 'Deal 5 to a lane' },
];

const byId = new Map(CARDS.map((c) => [c.id, c]));
export const cardById = (id) => byId.get(id);

/** A 24-card deck: two copies of most cards, one of each finisher, shuffled by rng. */
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARDS) {
    deck.push(card.id);
    if (card.cost <= 4) deck.push(card.id);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Damage bonus when attacker's suit beats defender's suit. Star never gains or grants it. */
export function suitBonus(attackerSuit, defenderSuit) {
  return SUITS[attackerSuit].beats === defenderSuit ? 2 : 0;
}
