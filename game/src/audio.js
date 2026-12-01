// Dewdrop Acres: every sound is a small WebAudio synth — no audio files, no network.
// The context starts on the first user gesture (browsers demand that); until then every
// call is a silent no-op, so headless runs and muted tabs never break.
let context = null;

function audioContext() {
  if (context) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  } catch {
    return null;
  }
  return context;
}

/** Unlock the context from a click or key: call this on the first gesture. */
export function unlockAudio() {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

/** One short oscillator note: frequency, seconds, wave shape, volume. */
function note(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const ctx = audioContext();
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    // Sound is garnish: a failure here must never stop the game.
  }
}

/** Play a named game sound. */
export function playSound(name) {
  switch (name) {
    case 'till': // a low scrape: two quick saw notes down
      note(140, 0.09, 'sawtooth', 0.06, 0, 90);
      note(110, 0.08, 'sawtooth', 0.05, 0.07, 70);
      break;
    case 'plant': // a soft pop up
      note(320, 0.08, 'sine', 0.1, 0, 520);
      break;
    case 'water': // falling droplets
      note(880, 0.07, 'sine', 0.07, 0, 620);
      note(740, 0.07, 'sine', 0.06, 0.08, 520);
      note(660, 0.09, 'sine', 0.06, 0.16, 440);
      break;
    case 'harvest': // a happy two-note pluck
      note(523, 0.1, 'triangle', 0.12);
      note(784, 0.14, 'triangle', 0.12, 0.09);
      break;
    case 'coin': // a bright chime
      note(988, 0.12, 'sine', 0.09);
      note(1319, 0.18, 'sine', 0.08, 0.07);
      break;
    case 'buy': // a till clink
      note(660, 0.08, 'square', 0.05);
      note(880, 0.1, 'square', 0.05, 0.06);
      break;
    case 'day': // the evening chime: three notes up
      note(392, 0.16, 'sine', 0.1);
      note(523, 0.16, 'sine', 0.1, 0.14);
      note(659, 0.24, 'sine', 0.1, 0.28);
      break;
    case 'rain': // soft patter
      note(1200, 0.06, 'sine', 0.04);
      note(1500, 0.06, 'sine', 0.03, 0.1);
      note(1100, 0.08, 'sine', 0.03, 0.2);
      break;
    case 'click':
      note(700, 0.05, 'sine', 0.06);
      break;
    case 'error': // a dull buzz
      note(160, 0.12, 'square', 0.05, 0, 120);
      break;
    default:
      break;
  }
}
