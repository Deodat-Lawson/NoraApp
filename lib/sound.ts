"use client";

// A tiny synthesized soundscape using Web Audio. No assets — everything is
// generated on demand. Browsers require a user gesture before audio can play,
// so we lazy-init the AudioContext on the first call.
//
// Exports:
//   - playChime(kind): brief bell-like sound for a small event
//   - startAmbient(): launches a slow drifting pad (only call after a gesture)
//   - stopAmbient(): tears the pad down
//   - isAmbientPlaying(): peek state
//
// All functions are no-ops on the server.

let ctx: AudioContext | null = null;
let ambientNodes: { osc: OscillatorNode; gain: GainNode; lfo?: OscillatorNode; lfoGain?: GainNode }[] = [];
let ambientGain: GainNode | null = null;

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  // Some older Safari still uses webkitAudioContext.
  const Ctor: typeof AudioContext | undefined =
    (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  return ctx;
}

export type ChimeKind = "heart" | "open" | "soft" | "milestone";

// Frequencies chosen for soft, consonant intervals. Major triads + perfect fifths.
const CHIME_NOTES: Record<ChimeKind, number[]> = {
  heart: [659.25, 987.77],            // E5 + B5
  open:  [523.25, 659.25, 783.99],    // C5 + E5 + G5
  soft:  [880.0],                     // A5
  milestone: [523.25, 659.25, 783.99, 1046.5], // C major arpeggio across an octave
};

export function playChime(kind: ChimeKind = "soft", masterGain = 0.18) {
  const c = ensureCtx();
  if (!c) return;
  // If the context was suspended (no gesture yet, or user pressed pause), this
  // is a no-op until a user-gesture call resumes it.
  if (c.state === "suspended") {
    c.resume().catch(() => {});
  }

  const notes = CHIME_NOTES[kind];
  const now = c.currentTime;
  const masterFilter = c.createBiquadFilter();
  masterFilter.type = "lowpass";
  masterFilter.frequency.value = 3200;
  masterFilter.Q.value = 0.7;
  const master = c.createGain();
  master.gain.value = masterGain;
  masterFilter.connect(master).connect(c.destination);

  notes.forEach((freq, idx) => {
    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;

    const g = c.createGain();
    // Soft pluck envelope.
    const attack = 0.005;
    const decay = kind === "milestone" ? 2.6 : 1.6;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.6 / notes.length, now + attack + idx * 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay + idx * 0.08);

    osc.connect(g).connect(masterFilter);
    osc.start(now + idx * 0.08);
    osc.stop(now + attack + decay + idx * 0.08 + 0.05);
  });
}

// Slow, drifting ambient pad. Two slightly detuned sines through a low-pass
// filter with a very slow LFO on the filter cutoff. Quiet by design.
export function startAmbient() {
  const c = ensureCtx();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  if (ambientGain) return; // already playing

  ambientGain = c.createGain();
  ambientGain.gain.value = 0;
  ambientGain.gain.linearRampToValueAtTime(0.04, c.currentTime + 4);

  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 700;
  filter.Q.value = 1.5;

  // Filter LFO — a very slow drift between ~500Hz and ~1100Hz.
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.04;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 300;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();

  filter.connect(ambientGain).connect(c.destination);

  // Two voices a perfect fifth apart — calming, never demanding.
  for (const { freq, detune } of [
    { freq: 220.0, detune: -5 }, // A3
    { freq: 329.63, detune: +6 }, // E4
  ]) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc.detune.value = detune;
    const g = c.createGain();
    g.gain.value = 0.5;
    osc.connect(g).connect(filter);
    osc.start();
    ambientNodes.push({ osc, gain: g, lfo, lfoGain });
  }
}

export function stopAmbient() {
  if (!ctx || !ambientGain) return;
  const now = ctx.currentTime;
  ambientGain.gain.cancelScheduledValues(now);
  ambientGain.gain.setValueAtTime(ambientGain.gain.value, now);
  ambientGain.gain.linearRampToValueAtTime(0, now + 1.2);
  // Stop oscillators after the fade.
  const ag = ambientGain;
  const nodes = ambientNodes;
  ambientNodes = [];
  ambientGain = null;
  setTimeout(() => {
    for (const n of nodes) {
      try {
        n.osc.stop();
      } catch {}
    }
    try {
      ag.disconnect();
    } catch {}
  }, 1300);
}

export function isAmbientPlaying(): boolean {
  return ambientGain != null;
}
