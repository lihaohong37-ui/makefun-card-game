// DOM rendering: the table, lanes, hands, hero bars, log and overlays.
// Cards are real DOM so values stay crisp and readable at thumbnail size.

import { SUITS, ABILITIES, cardById } from './cards.js';
import { LANES, effectiveAtk } from './state.js';

const LANE_NAMES = ['West Lane', 'Lantern Lane', 'East Lane'];

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** One card face. `beast` is a live lane beast; `card` is a catalogue entry (hand). */
export function cardFace(card, beast, atkBonus = 0) {
  const suit = SUITS[card.suit];
  const node = el('div', `card ${card.suit}${card.kind === 'spell' ? ' spell' : ''}`);
  const art = el('div', 'art');
  art.dataset.glyph = suit.glyph;
  node.append(art);
  const cost = el('div', 'cost');
  cost.append(el('span', '', String(card.cost)));
  node.append(cost);
  node.append(el('div', 'name', card.name));
  node.append(el('div', 'suit', `${suit.glyph} ${suit.name}`));
  const text = card.kind === 'spell' ? card.text
    : card.ability ? ABILITIES[card.ability] : 'Strikes across its lane.';
  node.append(el('div', 'text', text));
  const stats = el('div', 'stats');
  if (card.kind === 'beast') {
    const atk = beast ? beast.atk + atkBonus : card.atk;
    const hp = beast ? beast.hp : card.hp;
    stats.append(el('div', 'atk', String(atk)));
    stats.append(el('div', `hp${beast && hp < beast.maxHp ? ' hurt' : ''}`, String(hp)));
  } else {
    stats.append(el('div', 'atk', card.atk ? String(card.atk) : '✚'));
  }
  node.append(stats);
  if (beast && beast.shieldUp) node.append(el('div', 'shieldbadge', '🛡'));
  if (beast && !beast.ready) node.classList.add('sleeping');
  if (beast && beast.ready) node.classList.add('ready');
  return node;
}

function heroBar(state, who, label) {
  const side = state[who];
  const bar = el('div', 'bar');
  bar.append(el('div', 'who', label));
  const life = el('div', 'life');
  life.append(el('span', 'heart', '♥'), el('span', '', String(Math.max(0, side.life))));
  bar.append(life);
  const ember = el('div', 'ember');
  for (let i = 0; i < side.maxEmber; i++) ember.append(el('div', `pip${i < side.ember ? ' lit' : ''}`));
  ember.append(el('span', 'label', `ember ${side.ember}/${side.maxEmber}`));
  bar.append(ember);
  if (who === 'foe') {
    const backs = el('div', 'handbacks');
    for (let i = 0; i < side.hand.length; i++) backs.append(el('div', 'cardback', '✦'));
    bar.append(backs);
  }
  bar.append(el('div', 'deckinfo', `deck ${side.deck.length} · hand ${side.hand.length}`));
  return bar;
}

function laneRow(state, who, ui, handlers) {
  const row = el('div', 'lanes');
  for (let lane = 0; lane < LANES; lane++) {
    const slot = el('div', 'slot');
    slot.dataset.who = who;
    slot.dataset.lane = String(lane);
    slot.append(el('div', 'lanename', LANE_NAMES[lane]));
    const beast = state[who].lanes[lane];
    if (beast) {
      const card = cardById(beast.cardId);
      const bonus = effectiveAtk(state, who, lane) - beast.atk;
      const face = cardFace(card, beast, bonus);
      face.dataset.uid = String(beast.uid);
      face.style.setProperty('--lunge', who === 'you' ? '-38px' : '38px');
      slot.append(face);
    }
    if (ui.targetLanes && ui.targetLanes.who === who && ui.targetLanes.lanes.includes(lane)) {
      slot.classList.add('targetable');
      slot.addEventListener('click', () => handlers.onLane(who, lane));
    }
    row.append(slot);
  }
  return row;
}

function handRow(state, ui, handlers) {
  const hand = el('div', 'hand');
  state.you.hand.forEach((id, index) => {
    const card = cardById(id);
    const face = cardFace(card, null);
    const afford = card.cost <= state.you.ember && state.phase === 'play';
    face.classList.add(afford ? 'playable' : 'unaffordable');
    if (ui.selected === index) face.classList.add('selected');
    face.title = `${card.name} — ${SUITS[card.suit].name}, cost ${card.cost}. Click, then click a glowing lane.`;
    if (afford) face.addEventListener('click', () => handlers.onHand(index));
    hand.append(face);
  });
  if (state.you.hand.length === 0) hand.append(el('div', 'hint', 'Your hand is empty — end the turn to draw.'));
  return hand;
}

function overlay(state, handlers) {
  const wrap = el('div', 'overlay');
  const panel = el('div', 'panel');
  if (state.phase === 'title') {
    panel.append(el('div', 'kicker', 'A three-lane card duel'));
    panel.append(el('h1', '', 'CINDERLANTERN'));
    panel.append(el('p', '', 'The Lantern Keeper holds the last light of the valley. Play beasts into three lanes, strike across them, and burn his 30 life to zero before he snuffs yours.'));
    const suits = el('div', 'suits');
    for (const [key, suit] of Object.entries(SUITS)) {
      suits.append(el('div', `suitchip ${key}`, `${suit.glyph} ${suit.name}`));
    }
    panel.append(suits);
    panel.append(el('p', '', 'Ember ▲ beats Thorn ◆ · Thorn ◆ beats Tide ● · Tide ● beats Ember ▲ (+2 damage). Star ✦ is wild. Beasts wait a turn to strike — Swift beasts strike at once.'));
    const btn = el('button', 'big', 'Light the lanterns');
    btn.addEventListener('click', handlers.onStart);
    panel.append(btn);
    panel.append(el('div', 'keys', 'Mouse: click a card, then a glowing lane · Keys 1–8 select a card · Space ends the turn'));
  } else {
    const won = state.winner === 'you';
    panel.append(el('div', 'kicker', won ? 'Victory' : 'Defeat'));
    panel.append(el('h1', '', won ? 'THE VALLEY GLOWS' : 'THE LIGHT GOES OUT'));
    panel.append(el('h2', '', won
      ? `You beat the Lantern Keeper in ${state.turn} turns with ${Math.max(0, state.you.life)} life to spare.`
      : `The Keeper wins on turn ${state.turn}. Your lantern gutters… but embers can be relit.`));
    panel.append(el('p', '', won
      ? 'Every lane you held, every suit you countered, every ember you saved — it all burned bright.'
      : 'Tip: block his biggest beast, counter his suit for +2, and save a Falling Star for the finisher.'));
    const btn = el('button', 'big', 'Duel again');
    btn.addEventListener('click', handlers.onStart);
    panel.append(btn);
    panel.append(el('div', 'keys', 'Press Enter to duel again'));
  }
  wrap.append(panel);
  return wrap;
}

/** Full table render. ui: { selected, targetLanes, banner, hint }. */
export function render(app, state, ui, handlers) {
  app.replaceChildren();
  app.append(heroBar(state, 'foe', '✦ The Lantern Keeper'));
  app.append(laneRow(state, 'foe', ui, handlers));
  const mid = el('div', 'midline');
  mid.append(el('div', '', ''));
  const banner = el('div', '', ui.banner || '');
  banner.id = 'banner';
  mid.append(banner);
  app.append(mid);
  app.append(laneRow(state, 'you', ui, handlers));
  app.append(handRow(state, ui, handlers));
  const controls = el('div', 'controls');
  const life = el('div', 'life');
  life.append(el('span', 'heart', '♥'), el('span', '', String(Math.max(0, state.you.life))));
  controls.append(el('div', 'who', 'You'), life);
  const ember = el('div', 'ember');
  for (let i = 0; i < state.you.maxEmber; i++) ember.append(el('div', `pip${i < state.you.ember ? ' lit' : ''}`));
  ember.append(el('span', 'label', `ember ${state.you.ember}/${state.you.maxEmber} · turn ${Math.max(1, state.turn)}`));
  controls.append(ember);
  const end = el('button', 'big', state.phase === 'ai' ? 'Keeper is thinking…' : 'End turn ⚔');
  end.disabled = state.phase !== 'play';
  end.addEventListener('click', handlers.onEndTurn);
  controls.append(end);
  controls.append(el('div', 'hint', ui.hint || ''));
  app.append(controls);
  const logBox = el('div');
  logBox.id = 'log';
  for (const line of state.log.slice(0, 6)) logBox.append(el('div', '', line));
  if (state.log.length) app.append(logBox);
  if (state.phase === 'title' || state.phase === 'over') app.append(overlay(state, handlers));
  document.getElementById('status').textContent =
    `Your life ${state.you.life}, Keeper life ${state.foe.life}, turn ${state.turn}. ${ui.banner || ''}`;
}

/** Floating damage/heal numbers and hit shakes for a batch of rule events. */
export function animateEvents(app, events) {
  for (const ev of events) {
    if (ev.type === 'attack') {
      const slot = app.querySelector(`.slot[data-who="${ev.who}"][data-lane="${ev.lane}"] .card`);
      if (slot) slot.classList.add('attacking');
    }
    if (ev.type === 'hit' || ev.type === 'heroHit' || ev.type === 'heal' || ev.type === 'thorns') {
      const anchor = ev.type === 'heroHit' || ev.type === 'heal'
        ? app.querySelector(ev.who === 'foe' ? '.bar .life' : '.controls .life')
        : app.querySelector(`.slot[data-who="${ev.who}"][data-lane="${ev.lane}"]`);
      if (!anchor) continue;
      const card = anchor.querySelector('.card');
      if (card) card.classList.add('hit');
      const rect = anchor.getBoundingClientRect();
      const num = el('div', 'floatnum', `${ev.type === 'heal' ? '+' : '−'}${ev.amount}`);
      if (ev.type === 'heal') num.style.color = '#8affa8';
      num.style.left = `${rect.left + rect.width / 2 - 20}px`;
      num.style.top = `${rect.top + 10}px`;
      document.body.append(num);
      setTimeout(() => num.remove(), 1050);
    }
  }
}
