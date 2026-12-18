// Tiny WebAudio synth: no audio files, every sound is generated.
// A soft pluck for playing a card, a thud for hits, a chime arpeggio for victory.

let ctx = null;
function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  play() { tone(520, 0.16, 'triangle', 0.14); tone(780, 0.2, 'triangle', 0.1, 0.06); },
  draw() { tone(880, 0.1, 'sine', 0.06, 0, 1180); },
  hit() { tone(150, 0.18, 'square', 0.1, 0, 70); },
  heroHit() { tone(110, 0.3, 'sawtooth', 0.13, 0, 55); tone(220, 0.2, 'square', 0.07, 0.02, 90); },
  spell() { tone(990, 0.28, 'sine', 0.11, 0, 330); },
  heal() { tone(660, 0.22, 'sine', 0.1); tone(990, 0.3, 'sine', 0.09, 0.1); },
  death() { tone(330, 0.35, 'triangle', 0.11, 0, 82); },
  turn() { tone(440, 0.14, 'triangle', 0.09); tone(660, 0.18, 'triangle', 0.09, 0.09); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.13, i * 0.14)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.12, i * 0.17)); },
};
