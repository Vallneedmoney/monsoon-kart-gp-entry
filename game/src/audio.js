// audio.js — all sound is synthesized with WebAudio: engine hum that tracks
// speed, drift squeal, item roulette ticks, boost whoosh, spin thud, coin ding
// and a short podium jingle. No audio files, works offline, starts on first key.

let ctx = null, engine = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}

export function engineSound(speedRatio, drifting, racing) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(55 + speedRatio * 165 + (drifting ? 22 : 0), t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speedRatio * 0.03 : 0, t, 0.09);
}

function tone(freq, dur, type = 'square', vol = 0.08, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function sfx(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'count': tone(440, 0.16, 'square', 0.09); break;
    case 'go': tone(880, 0.42, 'square', 0.11); break;
    case 'pickup': tone(660, 0.09, 'square', 0.07); tone(990, 0.12, 'square', 0.07, null, 0.08); break;
    case 'coin': tone(1320, 0.14, 'sine', 0.09, 1760); break;
    case 'boost': tone(220, 0.5, 'sawtooth', 0.07, 880); break;
    case 'driftTier': tone(1180, 0.1, 'triangle', 0.06, 1560); break;
    case 'spin': tone(520, 0.55, 'sawtooth', 0.09, 90); break;
    case 'shield': tone(740, 0.25, 'sine', 0.08, 1180); break;
    case 'storm': tone(180, 0.4, 'sawtooth', 0.1, 1400); tone(90, 0.5, 'square', 0.06, 40, 0.05); break;
    case 'firefly': tone(980, 0.3, 'triangle', 0.07, 1640); break;
    case 'click': tone(720, 0.06, 'square', 0.05); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'square', 0.09, null, i * 0.16)); break;
    case 'lap': tone(784, 0.16, 'square', 0.08); tone(1046, 0.22, 'square', 0.08, null, 0.14); break;
  }
}

export function toggleMute() { muted = !muted; return muted; }
