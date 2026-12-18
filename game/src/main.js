// Cinderlantern — a three-lane card duel against the Lantern Keeper.
// Click a card in your hand, then a glowing lane. Beasts strike across their lane
// when you end the turn; suits counter for +2 (Ember>Thorn>Tide>Ember, Star wild).
// Keys: 1-8 select a hand card, Q/W/E choose a lane, Space ends the turn, Enter starts.

import { cardById } from './cards.js';
import { newGame, beginTurn, playCard, combat, LANES } from './state.js';
import { choosePlay } from './ai.js';
import { render, animateEvents } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');

let state = newGame(seed);
let ui = { selected: null, targetLanes: null, banner: '', hint: '' };

function draw(events = []) {
  render(app, state, ui, handlers);
  if (events.length) animateEvents(app, events);
}

function targetFor(handIndex) {
  const card = cardById(state.you.hand[handIndex]);
  if (card.kind === 'beast') {
    return { who: 'you', lanes: [0, 1, 2].filter((l) => !state.you.lanes[l]) };
  }
  if (card.id === 'healing-rain') return { who: 'you', lanes: [0, 1, 2] };
  return { who: 'foe', lanes: [0, 1, 2] };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function soundFor(events) {
  for (const ev of events) {
    if (ev.type === 'play') sfx.play();
    else if (ev.type === 'spell') sfx.spell();
    else if (ev.type === 'hit' || ev.type === 'thorns') sfx.hit();
    else if (ev.type === 'heroHit') sfx.heroHit();
    else if (ev.type === 'heal') sfx.heal();
    else if (ev.type === 'death') sfx.death();
    else if (ev.type === 'draw') sfx.draw();
  }
}

async function runAiTurn() {
  state.phase = 'ai';
  ui.banner = '✦ The Keeper plays…';
  ui.hint = '';
  draw();
  await sleep(650);
  beginTurn(state, 'foe');
  draw();
  let guard = 0;
  let move;
  while ((move = choosePlay(state)) && guard++ < 12 && !state.winner) {
    const events = playCard(state, 'foe', move.handIndex, move.lane) || [];
    soundFor(events);
    draw(events);
    await sleep(720);
  }
  if (!state.winner) {
    ui.banner = '⚔ The Keeper strikes!';
    draw();
    await sleep(420);
    const events = combat(state, 'foe');
    soundFor(events);
    draw(events);
    await sleep(850);
  }
  if (state.winner) return finish();
  beginTurn(state, 'you');
  state.phase = 'play';
  ui.banner = `⚔ Your turn ${state.turn} — ember ${state.you.ember}`;
  ui.hint = 'Click a card, then a glowing lane. Space ends the turn.';
  sfx.turn();
  draw();
}

function finish() {
  state.phase = 'over';
  ui.selected = null;
  ui.targetLanes = null;
  ui.banner = '';
  if (state.winner === 'you') sfx.win(); else sfx.lose();
  draw();
}

const handlers = {
  onStart() {
    state = newGame((Math.random() * 1e9) | 0);
    state.phase = 'play';
    beginTurn(state, 'you');
    ui = {
      selected: null, targetLanes: null,
      banner: '⚔ Your turn 1 — light the lanes!',
      hint: 'Click a card, then a glowing lane. Beasts strike when you end the turn.',
    };
    sfx.turn();
    draw();
  },
  onHand(index) {
    if (state.phase !== 'play') return;
    if (ui.selected === index) {
      ui.selected = null;
      ui.targetLanes = null;
      ui.hint = 'Click a card, then a glowing lane. Space ends the turn.';
    } else {
      ui.selected = index;
      ui.targetLanes = targetFor(index);
      const card = cardById(state.you.hand[index]);
      ui.hint = card.kind === 'beast'
        ? `${card.name}: choose an empty lane on your side.`
        : card.id === 'healing-rain'
          ? 'Healing Rain: click any of your lanes to cast.'
          : `${card.name}: choose an enemy lane to strike.`;
      if (ui.targetLanes.lanes.length === 0) ui.hint = 'All your lanes are full — pick a spell or end the turn.';
    }
    draw();
  },
  onLane(who, lane) {
    if (state.phase !== 'play' || ui.selected === null) return;
    const events = playCard(state, 'you', ui.selected, lane);
    if (!events) return;
    ui.selected = null;
    ui.targetLanes = null;
    ui.hint = 'Click another card, or press Space to strike.';
    soundFor(events);
    draw(events);
    if (state.winner) finish();
  },
  async onEndTurn() {
    if (state.phase !== 'play') return;
    ui.selected = null;
    ui.targetLanes = null;
    ui.banner = '⚔ Your beasts strike!';
    draw();
    await sleep(420);
    const events = combat(state, 'you');
    soundFor(events);
    draw(events);
    await sleep(850);
    if (state.winner) return finish();
    runAiTurn();
  },
};

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (state.phase === 'title' || state.phase === 'over')) handlers.onStart();
  else if (e.key === ' ' && state.phase === 'play') { e.preventDefault(); handlers.onEndTurn(); }
  else if (/^[1-8]$/.test(e.key) && state.phase === 'play') {
    const index = Number(e.key) - 1;
    if (state.you.hand[index] && cardById(state.you.hand[index]).cost <= state.you.ember) handlers.onHand(index);
  } else if (ui.selected !== null && state.phase === 'play') {
    const lane = { q: 0, w: 1, e: 2 }[e.key.toLowerCase()];
    if (lane !== undefined && ui.targetLanes && ui.targetLanes.lanes.includes(lane)) {
      handlers.onLane(ui.targetLanes.who, lane);
    }
  }
});

if (shot) {
  const staged = stageShot(shot, state);
  ui.banner = staged.banner;
  ui.hint = staged.hint;
  draw();
} else {
  draw();
}
