"use client";

// Floating ambient music player — bottom-left pill, easy mute, expandable
// track picker. Tracks are synthesized live with Web Audio so there are no
// external assets and the player works offline. Ported from the design
// bundle (timmy-and-nora/project/music.jsx).

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";

// ─── Shared audio context (lazy) ────────────────────────────────────────────
// Browsers (Chrome, Safari, iOS) block audio until the user gestures on the
// page. We:
//   - lazily create the AudioContext on first request,
//   - install a one-shot global listener that resume()s it on any pointer or
//     key event (so even if the user never opens the music panel, the context
//     is ready the moment they pick a track),
//   - and notify subscribers when the unlock happens so a persisted track can
//     finally start playing without a second click.
let CTX: AudioContext | null = null;
let UNLOCK_INSTALLED = false;
let UNLOCKED = false;
const UNLOCK_LISTENERS = new Set<() => void>();

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!CTX) {
    const C =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!C) return null;
    CTX = new C();
  }
  return CTX;
}

// Tries to bring the AudioContext into the "running" state. Safe to call
// anywhere — the browser will reject the resume if we're not in a gesture,
// and the global unlock listener will retry later.
function tryUnlock() {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "running") {
    if (!UNLOCKED) {
      UNLOCKED = true;
      UNLOCK_LISTENERS.forEach((fn) => fn());
    }
    return;
  }
  const p = ctx.resume();
  if (p && typeof p.then === "function") {
    p.then(() => {
      if (ctx.state === "running" && !UNLOCKED) {
        UNLOCKED = true;
        UNLOCK_LISTENERS.forEach((fn) => fn());
      }
    }).catch(() => {
      /* still suspended — wait for the next gesture */
    });
  }
}

function installGlobalUnlock() {
  if (UNLOCK_INSTALLED || typeof window === "undefined") return;
  UNLOCK_INSTALLED = true;
  const handler = () => {
    tryUnlock();
  };
  window.addEventListener("pointerdown", handler, { capture: true });
  window.addEventListener("keydown", handler, { capture: true });
  window.addEventListener("touchstart", handler, { capture: true, passive: true });
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function buildNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function pluckChime(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  t = 0,
  vol = 0.14,
  decay = 3
) {
  const o = ctx.createOscillator();
  o.type = "sine";
  o.frequency.value = freq;
  const o2 = ctx.createOscillator();
  o2.type = "sine";
  o2.frequency.value = freq * 2.01;
  const g2 = ctx.createGain();
  g2.gain.value = 0.35;
  o2.connect(g2);
  const g = ctx.createGain();
  o.connect(g);
  g2.connect(g);
  const start = ctx.currentTime + t;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  g.connect(dest);
  o.start(start);
  o.stop(start + decay + 0.1);
  o2.start(start);
  o2.stop(start + decay + 0.1);
}

const PENTA: number[] = (() => {
  const out: number[] = [];
  const root = 261.63; // C4
  const ratios = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
  for (let oct = 0; oct < 4; oct++) {
    for (const r of ratios) out.push(root * r * Math.pow(2, oct - 1));
  }
  return out;
})();
function randPenta(min = 200, max = 1400): number {
  const f = PENTA.filter((x) => x >= min && x <= max);
  return f[Math.floor(Math.random() * f.length)];
}

// ─── Scenes ─────────────────────────────────────────────────────────────────
type Scene = { stop: () => void };
type SceneBuilder = (ctx: AudioContext, master: AudioNode) => Scene;

const moonlightScene: SceneBuilder = (ctx, master) => {
  const drone = ctx.createGain();
  drone.gain.value = 0.0;
  drone.connect(master);
  const filt = ctx.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.value = 700;
  filt.Q.value = 1;
  drone.connect(filt);
  filt.connect(master);
  const freqs = [110, 165, 220, 277];
  const oscs = freqs.map((f) => {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = 0.18;
    o.connect(g);
    g.connect(drone);
    o.start();
    return o;
  });
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.08;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 200;
  lfo.connect(lfoGain);
  lfoGain.connect(filt.frequency);
  lfo.start();
  drone.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 2);
  const chimes = window.setInterval(() => {
    pluckChime(ctx, master, randPenta(500, 1200), 0, 0.08, 3.5);
  }, 3200);
  return {
    stop() {
      oscs.forEach((o) => {
        try {
          o.stop();
        } catch {}
      });
      try {
        lfo.stop();
      } catch {}
      window.clearInterval(chimes);
    },
  };
};

const lofiRainScene: SceneBuilder = (ctx, master) => {
  const noise = ctx.createBufferSource();
  noise.buffer = buildNoiseBuffer(ctx, 4);
  noise.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1200;
  bp.Q.value = 0.7;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 4500;
  const ng = ctx.createGain();
  ng.gain.value = 0.0;
  noise.connect(bp);
  bp.connect(lp);
  lp.connect(ng);
  ng.connect(master);
  noise.start();
  ng.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.5);

  const bass = ctx.createOscillator();
  bass.type = "sine";
  bass.frequency.value = 65;
  const bg = ctx.createGain();
  bg.gain.value = 0;
  bass.connect(bg);
  bg.connect(master);
  bass.start();
  const pulse = window.setInterval(() => {
    const now = ctx.currentTime;
    bg.gain.cancelScheduledValues(now);
    bg.gain.setValueAtTime(0, now);
    bg.gain.linearRampToValueAtTime(0.18, now + 0.05);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
  }, 2400);

  const melody = window.setInterval(() => {
    pluckChime(ctx, master, randPenta(260, 520), 0, 0.06, 2.2);
  }, 5500);

  return {
    stop() {
      try {
        noise.stop();
      } catch {}
      try {
        bass.stop();
      } catch {}
      window.clearInterval(pulse);
      window.clearInterval(melody);
    },
  };
};

const lullabyScene: SceneBuilder = (ctx, master) => {
  const pad = ctx.createGain();
  pad.gain.value = 0.0;
  pad.connect(master);
  const padOscs = [196, 261.63, 329.63].map((f) => {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = 0.12;
    o.connect(g);
    g.connect(pad);
    o.start();
    return o;
  });
  pad.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 2);
  const tune = [
    523.25, 523.25, 783.99, 783.99, 880, 880, 783.99, 698.46, 698.46, 659.25,
    659.25, 587.33, 587.33, 523.25,
  ];
  let i = 0;
  const melody = window.setInterval(() => {
    pluckChime(ctx, master, tune[i % tune.length], 0, 0.09, 2.0);
    i++;
  }, 1100);
  return {
    stop() {
      padOscs.forEach((o) => {
        try {
          o.stop();
        } catch {}
      });
      window.clearInterval(melody);
    },
  };
};

const starlightScene: SceneBuilder = (ctx, master) => {
  const verb = ctx.createGain();
  verb.gain.value = 0.25;
  verb.connect(master);
  const delay = ctx.createDelay(2);
  delay.delayTime.value = 0.43;
  const fb = ctx.createGain();
  fb.gain.value = 0.4;
  verb.connect(delay);
  delay.connect(fb);
  fb.connect(delay);
  delay.connect(master);
  const t1 = window.setInterval(() => {
    pluckChime(ctx, verb, randPenta(700, 1500), 0, 0.07, 3.5);
  }, 1800);
  const t2 = window.setInterval(() => {
    pluckChime(ctx, verb, randPenta(400, 800), 0, 0.05, 4);
  }, 2700);
  return {
    stop() {
      window.clearInterval(t1);
      window.clearInterval(t2);
    },
  };
};

type TrackId = "off" | "song" | "moonlight" | "lofi" | "lullaby" | "starlight";
type Track = {
  id: TrackId;
  label: { en: string; zh: string };
  // Either a Web Audio scene…
  build: SceneBuilder | null;
  // …or a real audio file (mp3/etc.) — used for the couple's actual song.
  audioSrc?: string;
};

// Filename has CJK characters — encode for safe use as a URL.
const SONG_SRC = encodeURI("/九万字.mp3");

const TRACKS: Track[] = [
  { id: "off",       label: { en: "Silence",        zh: "静默" },     build: null },
  { id: "song",      label: { en: "九万字 · our song", zh: "九万字 · 我们的歌" }, build: null, audioSrc: SONG_SRC },
  { id: "moonlight", label: { en: "Moonlight",      zh: "月光" },     build: moonlightScene },
  { id: "lofi",      label: { en: "Lo-fi Rain",     zh: "雨夜" },     build: lofiRainScene },
  { id: "lullaby",   label: { en: "Lullaby",        zh: "摇篮曲" },   build: lullabyScene },
  { id: "starlight", label: { en: "Starlight",      zh: "星光" },     build: starlightScene },
];

// ─── React UI ───────────────────────────────────────────────────────────────
export function BackgroundMusic() {
  const lang = useLang();
  const [mounted, setMounted] = useState(false);
  // Default selection is the couple's song, so once the user does anything
  // on the page it starts in the background.
  const [trackId, setTrackId] = useState<TrackId>("song");
  const [muted, setMuted] = useState(false);
  const [vol, setVol] = useState(0.6);
  const [open, setOpen] = useState(false);

  const sceneRef = useRef<Scene | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [unlocked, setUnlocked] = useState(UNLOCKED);

  // Hydrate volume/mute on mount + install the global unlock listener.
  // We deliberately do NOT restore a persisted track — every visit should
  // start with 九万字 playing, even if the user picked a different scene last
  // time. (They can still switch tracks during the session.)
  useEffect(() => {
    setMounted(true);
    installGlobalUnlock();
    if (UNLOCKED) setUnlocked(true);
    const onUnlock = () => setUnlocked(true);
    UNLOCK_LISTENERS.add(onUnlock);
    try {
      setMuted(localStorage.getItem("uos_music_muted") === "1");
      const v = parseFloat(localStorage.getItem("uos_music_vol") || "0.6");
      if (!Number.isNaN(v)) setVol(Math.max(0, Math.min(1, v)));
    } catch {
      /* ignore */
    }
    return () => {
      UNLOCK_LISTENERS.delete(onUnlock);
    };
  }, []);

  // Build/tear down whichever player the current track needs (Web Audio scene
  // OR HTML <audio>) whenever the track changes or the context unlocks.
  useEffect(() => {
    // Stop any in-flight scene.
    if (sceneRef.current) {
      try {
        sceneRef.current.stop();
      } catch {}
      sceneRef.current = null;
    }
    if (masterRef.current) {
      try {
        masterRef.current.disconnect();
      } catch {}
      masterRef.current = null;
    }

    const track = TRACKS.find((x) => x.id === trackId);
    if (!track) return;

    // Audio-file track (the real song).
    if (track.audioSrc) {
      const el = audioRef.current;
      if (!el) return;
      el.src = track.audioSrc;
      el.loop = true;
      el.volume = vol;
      el.muted = muted;
      // Will reject until the user has gestured — that's fine, the catch is
      // silent and the next gesture (handled below) will retry.
      el.play().catch(() => {
        /* awaiting user gesture */
      });
      return () => {
        try {
          el.pause();
          el.removeAttribute("src");
          el.load();
        } catch {}
      };
    }

    // Web Audio scene track.
    if (!track.build) return;
    if (!unlocked) {
      tryUnlock();
      if (!UNLOCKED) return;
    }
    const ctx = getCtx();
    if (!ctx || ctx.state !== "running") return;
    const master = ctx.createGain();
    master.gain.value = muted ? 0 : vol;
    master.connect(ctx.destination);
    masterRef.current = master;
    sceneRef.current = track.build(ctx, master);
    return () => {
      if (sceneRef.current) {
        try {
          sceneRef.current.stop();
        } catch {}
        sceneRef.current = null;
      }
      if (masterRef.current) {
        try {
          masterRef.current.disconnect();
        } catch {}
        masterRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, unlocked]);

  // Retry play() the moment the user actually gestures — covers the case
  // where the song was the default selection but autoplay was blocked.
  useEffect(() => {
    if (!unlocked) return;
    const track = TRACKS.find((x) => x.id === trackId);
    if (!track?.audioSrc) return;
    const el = audioRef.current;
    if (el && el.paused) {
      el.play().catch(() => {
        /* still blocked, will retry on next gesture */
      });
    }
  }, [unlocked, trackId]);

  // Live volume / mute updates for both kinds of player.
  useEffect(() => {
    if (masterRef.current) {
      const ctx = getCtx();
      const t = ctx ? ctx.currentTime : 0;
      masterRef.current.gain.cancelScheduledValues(t);
      masterRef.current.gain.linearRampToValueAtTime(muted ? 0 : vol, t + 0.2);
    }
    const el = audioRef.current;
    if (el) {
      el.volume = vol;
      el.muted = muted;
    }
  }, [muted, vol]);

  // Persist mute + volume. Track selection is intentionally NOT persisted —
  // see the hydration effect above; every visit starts on 九万字.
  useEffect(() => {
    try {
      localStorage.setItem("uos_music_muted", muted ? "1" : "0");
    } catch {}
  }, [muted]);
  useEffect(() => {
    try {
      localStorage.setItem("uos_music_vol", String(vol));
    } catch {}
  }, [vol]);

  if (!mounted) return null;

  const playing = trackId !== "off" && !muted;
  const current = TRACKS.find((x) => x.id === trackId);
  const labelOf = (t: Track) => (lang === "zh" ? t.label.zh : t.label.en);
  const tt = (en: string, zh: string) => (lang === "zh" ? zh : en);

  return (
    <div
      style={{
        position: "fixed",
        left: 20,
        bottom: 20,
        zIndex: 800,
        fontFamily: "var(--display)",
        color: "#fff8e2",
      }}
    >
      {/* Hidden audio element for real-file tracks (the song). */}
      <audio ref={audioRef} preload="auto" loop aria-hidden hidden />

      {/* Expanded panel */}
      {open && (
        <div
          style={{
            position: "absolute",
            left: 0,
            bottom: 56,
            width: 240,
            background: "rgba(20, 16, 38, .82)",
            backdropFilter: "blur(14px) saturate(1.1)",
            WebkitBackdropFilter: "blur(14px) saturate(1.1)",
            border: "1px solid #f6e4ad33",
            borderRadius: 12,
            padding: "14px 14px 12px",
            boxShadow: "0 20px 50px -20px rgba(0,0,0,.7), inset 0 0 0 1px #f6e4ad11",
            color: "#f7ecd2",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 10,
            }}
          >
            <div
              style={{
                fontSize: 11,
                letterSpacing: ".22em",
                textTransform: "uppercase",
                color: "var(--gold)",
                fontWeight: 500,
              }}
            >
              {tt("Music", "音乐")}
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label={tt("Close", "关闭")}
              style={{
                appearance: "none",
                border: 0,
                background: "transparent",
                color: "#f7ecd299",
                cursor: "pointer",
                fontSize: 16,
                lineHeight: 1,
                padding: "0 2px",
              }}
            >
              ×
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {TRACKS.map((tr) => {
              const active = tr.id === trackId;
              return (
                <button
                  key={tr.id}
                  onClick={() => {
                    tryUnlock();
                    setTrackId(tr.id);
                  }}
                  style={{
                    appearance: "none",
                    border: 0,
                    cursor: "pointer",
                    background: active ? "#f6e4ad22" : "transparent",
                    color: active ? "#fff8e2" : "#f7ecd2bb",
                    padding: "9px 11px",
                    textAlign: "left",
                    fontFamily: "inherit",
                    fontStyle: "italic",
                    fontSize: 15,
                    borderRadius: 6,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    boxShadow: active ? "inset 0 0 0 1px #f6e4ad55" : "none",
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: active && playing ? "var(--gold)" : "transparent",
                      boxShadow: active && playing ? "0 0 8px var(--gold)" : "none",
                      border: active ? "none" : "1px solid #f7ecd244",
                      animation:
                        active && playing ? "halo-pulse 2s ease-in-out infinite" : "none",
                    }}
                  />
                  {labelOf(tr)}
                </button>
              );
            })}
          </div>

          {/* Volume slider */}
          <div
            style={{
              marginTop: 12,
              paddingTop: 12,
              borderTop: "1px solid #f6e4ad22",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <button
              onClick={() => {
                tryUnlock();
                setMuted((m) => !m);
              }}
              aria-label={muted ? tt("Unmute", "取消静音") : tt("Mute", "静音")}
              style={{
                appearance: "none",
                border: 0,
                background: "transparent",
                color: "#fff8e2",
                cursor: "pointer",
                padding: 2,
                display: "flex",
                alignItems: "center",
              }}
            >
              <SpeakerIcon muted={muted} />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={vol}
              onChange={(e) => {
                setVol(parseFloat(e.target.value));
                if (muted) setMuted(false);
              }}
              aria-label={tt("Volume", "音量")}
              style={{ flex: 1, accentColor: "#e8c875" }}
            />
          </div>
        </div>
      )}

      {/* Pill button */}
      <button
        onClick={() => {
          tryUnlock();
          setOpen((o) => !o);
        }}
        style={{
          appearance: "none",
          border: "1px solid #f6e4ad33",
          cursor: "pointer",
          height: 40,
          padding: "0 14px 0 12px",
          borderRadius: 999,
          background: "rgba(20, 16, 38, .72)",
          backdropFilter: "blur(10px) saturate(1.1)",
          WebkitBackdropFilter: "blur(10px) saturate(1.1)",
          color: "#fff8e2",
          fontFamily: "var(--display)",
          fontSize: 14,
          fontStyle: "italic",
          display: "flex",
          alignItems: "center",
          gap: 8,
          boxShadow: "0 10px 24px -10px rgba(0,0,0,.6)",
        }}
        aria-label={tt("Music", "音乐")}
      >
        <NoteIcon playing={playing} />
        <span style={{ letterSpacing: ".02em" }}>
          {trackId === "off"
            ? tt("Music", "音乐")
            : current
              ? labelOf(current)
              : tt("Music", "音乐")}
        </span>
        {/* Quick mute toggle */}
        <span
          role="button"
          aria-label={muted ? tt("Unmute", "取消静音") : tt("Mute", "静音")}
          onClick={(e) => {
            e.stopPropagation();
            tryUnlock();
            setMuted((m) => !m);
          }}
          style={{
            marginLeft: 4,
            padding: "3px 6px",
            borderRadius: 6,
            display: "inline-flex",
            alignItems: "center",
            color: muted ? "#c47a73" : "#fff8e2",
            background: muted ? "#c47a7322" : "transparent",
            transition: "background .15s ease",
            cursor: "pointer",
          }}
        >
          <SpeakerIcon muted={muted} small />
        </span>
      </button>
    </div>
  );
}

function NoteIcon({ playing }: { playing: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
      <path d="M6 3 L13 2 L13 10.5" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <ellipse cx="4.5" cy="11.5" rx="2.2" ry="1.7" fill="currentColor" />
      <ellipse cx="11.5" cy="11.5" rx="2.2" ry="1.7" fill="currentColor" />
      {playing && (
        <circle cx="14" cy="3" r="1.5" fill="var(--gold)">
          <animate attributeName="opacity" values="0.3;1;0.3" dur="1.6s" repeatCount="indefinite" />
        </circle>
      )}
    </svg>
  );
}

function SpeakerIcon({ muted, small }: { muted: boolean; small?: boolean }) {
  const s = small ? 14 : 18;
  return (
    <svg width={s} height={s} viewBox="0 0 18 18" aria-hidden>
      <path d="M2 7 L2 11 L5 11 L9 14 L9 4 L5 7 Z" fill="currentColor" />
      {muted ? (
        <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <line x1="12" y1="6" x2="16" y2="12" />
          <line x1="16" y1="6" x2="12" y2="12" />
        </g>
      ) : (
        <g stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" opacity=".85">
          <path d="M11.5 6 Q13 9 11.5 12" />
          <path d="M14 4.5 Q16.5 9 14 13.5" />
        </g>
      )}
    </svg>
  );
}
