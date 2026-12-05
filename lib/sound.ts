// Synthesized sound effects via the Web Audio API (no external assets).
//
// The AudioContext is created lazily and resumed on demand. Browsers block audio
// until a user gesture, so every play call routes through ensureAudio() — which
// both creates the context and resumes it if suspended. Because plays are always
// triggered from within gesture handlers (click / tap / keydown), this reliably
// unlocks audio.

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let muted = false;
// Audio failures are droppable at play time, but silent failure is
// undiagnosable from the outside — warn once per kind in the console.
const warned = { create: false, tone: false };

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

export function setMuted(value: boolean): void {
  muted = value;
}
export function getMuted(): boolean {
  return muted;
}

// WebKit recovery. Safari can end up with a context that reports 'running'
// (or the non-spec 'interrupted') yet produces no sound — after backgrounding,
// tab switches or a device interruption (WebKit bugs 276687, 263627, 276016).
// resume() alone does not fix the silent-while-running state, because the
// state never left 'running'; a full suspend→resume cycle does. Safe to call
// any time: a no-op when no context exists yet.
export function reviveAudio(): void {
  const ctx = audioCtx;
  if (!ctx || ctx.state === 'closed') return;
  ctx
    .suspend()
    .then(() => (ctx.state === 'closed' ? undefined : ctx.resume()))
    .catch(() => {});
}

// Create the context if needed and resume it whenever it is not running. Safe to
// call from any user-gesture handler (call it on EVERY gesture, not once — a
// backgrounded tab or autoplay policy can re-suspend the context). Returns the
// context, or null if Web Audio is unavailable.
export function ensureAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
    if (!AC) return null;
    try {
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.55;
      masterGain.connect(audioCtx.destination);
    } catch (err) {
      if (!warned.create) {
        warned.create = true;
        console.warn('sound: AudioContext creation failed — audio disabled', err);
      }
      audioCtx = null;
      return null;
    }
  }
  if (audioCtx.state !== 'running') {
    audioCtx.resume().catch(() => {});
    // Nudge a 1-sample silent buffer through — fully unlocks stubborn engines.
    try {
      const s = audioCtx.createBufferSource();
      s.buffer = audioCtx.createBuffer(1, 1, audioCtx.sampleRate);
      s.connect(audioCtx.destination);
      s.start(0);
    } catch {
      /* ignore */
    }
  }
  return audioCtx;
}

// A short oscillator blip, optionally sliding in pitch. Safari-safe: schedule a
// hair in the future and use a linear attack rather than an exponential ramp up.
function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  slideTo?: number | null,
  delay?: number
): void {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx || !masterGain) return;
  const t = ctx.currentTime + 0.02 + (delay || 0);
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol || 0.3, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(masterGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  } catch (err) {
    // A closed or interrupted context (iOS can suspend one mid-gesture) must
    // not throw into the caller — the blip is droppable, but say so once.
    if (!warned.tone) {
      warned.tone = true;
      console.warn('sound: tone scheduling failed', err);
    }
  }
}

export const sound = {
  place: () => tone(430, 0.07, 'triangle', 0.18, 560),
  wrong: () => tone(180, 0.16, 'sawtooth', 0.16, 110),
  erase: () => tone(300, 0.05, 'sine', 0.1, 190),
  note: () => tone(540, 0.045, 'square', 0.09),
  hint: () => {
    tone(660, 0.09, 'triangle', 0.16);
    tone(880, 0.12, 'triangle', 0.16, null, 0.09);
  },
  win: () => {
    for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, 0.2, 'triangle', 0.25, null, i * 0.12);
  },
  newgame: () => tone(400, 0.08, 'sine', 0.12, 620),
  undo: () => tone(560, 0.09, 'triangle', 0.13, 300), // downward "rewind" blip
};
