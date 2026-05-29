"use client";

// A tiny synthesized soundscape using Web Audio. No assets — everything is
// generated on demand. Browsers require a user gesture before audio can play,
// so we lazy-init the AudioContext on the first call.
//
// Exports:
//   - playChime(kind): brief bell-like sound for a small event
//   - startAmbient(): loops the background track (needs a user gesture first)
//   - stopAmbient(): fades the track out
//   - unlockBackgroundAudio(): retry playback after a gesture
//   - isAmbientPlaying(): peek state
//
// All functions are no-ops on the server.

const BACKGROUND_TRACK = "/九万字.mp3";
const AMBIENT_TARGET_VOLUME = 0.32;

let ctx: AudioContext | null = null;
let bgAudio: HTMLAudioElement | null = null;
let wantsAmbient = false;
let fadeTimer: ReturnType<typeof setInterval> | null = null;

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

function clearFade() {
  if (fadeTimer != null) {
    clearInterval(fadeTimer);
    fadeTimer = null;
  }
}

function fadeVolume(
  audio: HTMLAudioElement,
  target: number,
  ms: number,
  onDone?: () => void
) {
  clearFade();
  const start = audio.volume;
  const delta = target - start;
  if (Math.abs(delta) < 0.001) {
    audio.volume = target;
    onDone?.();
    return;
  }
  const steps = Math.max(1, Math.round(ms / 50));
  let step = 0;
  fadeTimer = setInterval(() => {
    step++;
    audio.volume = start + (delta * step) / steps;
    if (step >= steps) {
      clearFade();
      audio.volume = target;
      onDone?.();
    }
  }, ms / steps);
}

function getBgAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!bgAudio) {
    bgAudio = new Audio(BACKGROUND_TRACK);
    bgAudio.loop = true;
    bgAudio.preload = "auto";
    bgAudio.volume = 0;
  }
  return bgAudio;
}

export function startAmbient() {
  if (typeof window === "undefined") return;
  wantsAmbient = true;
  const audio = getBgAudio();
  if (!audio) return;
  if (!audio.paused && audio.volume > 0.01) return;

  clearFade();
  audio
    .play()
    .then(() => fadeVolume(audio, AMBIENT_TARGET_VOLUME, 3000))
    .catch(() => {
      // Browsers block autoplay until the visitor taps or clicks once.
    });
}

export function stopAmbient() {
  wantsAmbient = false;
  const audio = bgAudio;
  if (!audio) return;

  fadeVolume(audio, 0, 1200, () => {
    audio.pause();
    audio.currentTime = 0;
  });
}

export function unlockBackgroundAudio() {
  if (!wantsAmbient) return;
  const audio = getBgAudio();
  if (!audio || !audio.paused) return;
  startAmbient();
}

export function isAmbientPlaying(): boolean {
  return wantsAmbient && bgAudio != null && !bgAudio.paused;
}
