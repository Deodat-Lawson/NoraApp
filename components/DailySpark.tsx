"use client";

// The daily ritual. One card, one button, one shared surprise — designed to
// make checking in feel like the small bright moment of your day.
//
// Mechanics:
//   • Tapping "I'm under the sky today" stamps your check-in for today and
//     unlocks the surprise.
//   • When BOTH have tapped, the card celebrates (gold burst + rising sparks)
//     and the sync streak advances.
//   • The "surprise" is the same content for both partners, deterministic by
//     date, so it feels like a shared little gift.

import { useEffect, useMemo, useRef, useState } from "react";
import { config } from "@/lib/config";
import { playChime } from "@/lib/sound";
import { sparkAccent, sparkForDate, sparkLabel, type Spark } from "@/lib/sparks";
import {
  markCheckin,
  recordSparkSeen,
  todayISO,
  useAuthor,
  useCheckins,
  useSettings,
  useSyncState,
  type Author,
} from "@/lib/store";

export function DailySpark() {
  const [author] = useAuthor();
  const checkins = useCheckins();
  const sync = useSyncState();
  const settings = useSettings();

  const today = todayISO();
  const todayState = checkins[today] ?? {};
  const meIn = !!todayState[author];
  const otherKey: Author = author === "you" ? "her" : "you";
  const otherIn = !!todayState[otherKey];
  const bothIn = meIn && otherIn;

  const me = author === "you" ? config.you : config.her;
  const other = author === "you" ? config.her : config.you;
  const accent = author === "you" ? "#FFD3A5" : "#F4A7B9";
  const otherAccent = author === "you" ? "#F4A7B9" : "#FFD3A5";

  // The frozen surprise (if previously revealed) takes precedence, so the
  // content shown matches what was archived. Otherwise pick today's spark.
  const spark: Spark = useMemo(() => {
    const seen = todayState.sparkSeen;
    if (seen) return { kind: seen.kind as Spark["kind"], body: seen.body };
    return sparkForDate(today);
  }, [today, todayState.sparkSeen]);

  // Celebration plays once when both-in transitions to true on THIS render.
  const wasBothInRef = useRef(bothIn);
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    if (bothIn && !wasBothInRef.current) {
      setCelebrating(true);
      if (settings.chime) playChime("milestone");
      const t = window.setTimeout(() => setCelebrating(false), 2800);
      return () => window.clearTimeout(t);
    }
    wasBothInRef.current = bothIn;
  }, [bothIn, settings.chime]);

  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    // If the surprise was previously seen today, stay revealed across reloads.
    if (todayState.sparkSeen) setRevealed(true);
    else setRevealed(false);
  }, [today, todayState.sparkSeen]);

  const checkIn = () => {
    if (meIn) return;
    markCheckin(author);
    if (settings.chime) playChime("soft");
  };

  const reveal = () => {
    if (!meIn) checkIn();
    setRevealed(true);
    recordSparkSeen(today, { kind: spark.kind, body: spark.body });
    if (settings.chime) playChime("heart");
  };

  return (
    <section
      className={`relative w-full max-w-4xl card-surface p-4 sm:p-6 md:p-8 overflow-hidden ${
        bothIn ? "animate-pulse-glow" : ""
      }`}
      style={{
        borderColor: bothIn ? "rgba(242,199,92,0.45)" : "rgba(201,184,232,0.25)",
      }}
    >
      {/* The headline */}
      <header className="flex items-start sm:items-center justify-between gap-3 sm:gap-4 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] uppercase tracking-[0.3em] sm:tracking-[0.4em] text-gold/90">
            today, under one sky
          </div>
          <h2 className="font-serif text-xl sm:text-2xl md:text-3xl text-cream mt-1">
            {bothIn
              ? "you both showed up."
              : meIn
              ? `waiting for ${other.name.toLowerCase()}.`
              : otherIn
              ? `${other.name.toLowerCase()} is here. your turn.`
              : "tap in. then tap the surprise."}
          </h2>
        </div>
        <SyncBadge syncStreak={sync.syncStreak} totalSyncs={sync.totalSyncs} />
      </header>

      {/* Two stars — one per person — light up as each checks in. */}
      <div className="mt-6 flex items-center justify-center gap-4 sm:gap-8 md:gap-12">
        <PersonStar
          name={me.name}
          lit={meIn}
          accent={accent}
          isYou
          onTap={checkIn}
        />
        <Bridge bothIn={bothIn} />
        <PersonStar
          name={other.name}
          lit={otherIn}
          accent={otherAccent}
        />
      </div>

      {/* The CTA — collapses out of the way once you've tapped in. */}
      {!meIn && (
        <div className="mt-6 flex flex-col items-center gap-2 animate-fade-in">
          <button
            onClick={checkIn}
            className="rounded-full px-6 py-3 text-base font-medium text-midnight transition hover:scale-[1.03] active:scale-[0.98]"
            style={{
              background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
              boxShadow: "0 0 30px rgba(244,167,185,0.45), 0 0 80px rgba(255,211,165,0.25)",
            }}
          >
            ✦ I'm under the sky today
          </button>
          <p className="text-xs text-cream/55">one tap. that's the whole ritual.</p>
        </div>
      )}

      {/* The shared surprise — wrapped before reveal, opens with a small flourish. */}
      <SurpriseBox
        spark={spark}
        revealed={revealed}
        onReveal={reveal}
      />

      {/* Celebration: rising sparks when both check in this session. */}
      {celebrating && <CelebrationBurst />}
    </section>
  );
}

// ── Person star ────────────────────────────────────────────────────────────

function PersonStar({
  name,
  lit,
  accent,
  isYou,
  onTap,
}: {
  name: string;
  lit: boolean;
  accent: string;
  isYou?: boolean;
  onTap?: () => void;
}) {
  // Only the "you" star is tappable — you can check in for yourself, not for
  // your partner.
  const tappable = !!isYou && !!onTap;
  return (
    <button
      type="button"
      onClick={tappable ? onTap : undefined}
      disabled={!tappable}
      className={`group flex flex-col items-center gap-2 ${
        tappable && !lit ? "cursor-pointer" : "cursor-default"
      }`}
      aria-label={lit ? `${name} is here` : tappable ? `tap to check in as ${name}` : `${name} hasn't checked in yet`}
    >
      <div className="relative w-14 h-14 flex items-center justify-center">
        <span
          className={`block rounded-full transition-all duration-700 ${
            lit ? "animate-breathe" : ""
          }`}
          style={{
            width: lit ? 26 : 12,
            height: lit ? 26 : 12,
            background: lit ? accent : "rgba(201,184,232,0.35)",
            boxShadow: lit
              ? `0 0 28px ${accent}, 0 0 70px ${accent}80`
              : "0 0 8px rgba(201,184,232,0.25)",
          }}
        />
        {tappable && !lit && (
          <span
            className="absolute inset-0 rounded-full border border-rose/40 group-hover:border-rose/80 transition"
            aria-hidden
          />
        )}
      </div>
      <div className="text-center">
        <div
          className="font-serif text-base"
          style={{ color: lit ? "#FFF6EC" : "rgba(255,246,236,0.55)" }}
        >
          {name.toLowerCase()}
        </div>
        <div
          className="text-[9px] uppercase tracking-[0.3em]"
          style={{ color: lit ? accent : "rgba(201,184,232,0.5)" }}
        >
          {lit ? "here today" : tappable ? "tap to arrive" : "not yet"}
        </div>
      </div>
    </button>
  );
}

// The line between the two stars — solid gold once both have arrived.
function Bridge({ bothIn }: { bothIn: boolean }) {
  return (
    <div className="relative h-px w-12 sm:w-20 md:w-32" aria-hidden>
      <div
        className="absolute inset-0 transition-all duration-1000"
        style={{
          background: bothIn
            ? "linear-gradient(to right, rgba(255,211,165,0.9), rgba(242,199,92,1), rgba(244,167,185,0.9))"
            : "linear-gradient(to right, rgba(201,184,232,0.2), rgba(201,184,232,0.4), rgba(201,184,232,0.2))",
          boxShadow: bothIn ? "0 0 20px rgba(242,199,92,0.7)" : "none",
        }}
      />
      {bothIn && (
        <span
          className="absolute left-1/2 -translate-x-1/2 -top-1.5 text-gold text-sm animate-breathe"
          style={{ filter: "drop-shadow(0 0 8px rgba(242,199,92,0.9))" }}
        >
          ✦
        </span>
      )}
    </div>
  );
}

// ── Sync badge ─────────────────────────────────────────────────────────────

function SyncBadge({
  syncStreak,
  totalSyncs,
}: {
  syncStreak: number;
  totalSyncs: number;
}) {
  if (syncStreak === 0 && totalSyncs === 0) {
    return (
      <div className="text-right">
        <div className="text-[10px] uppercase tracking-[0.3em] text-cream/45">
          sync streak
        </div>
        <div className="font-serif text-cream/55 text-lg">—</div>
      </div>
    );
  }
  return (
    <div className="text-right">
      <div className="text-[10px] uppercase tracking-[0.3em] text-gold/85">
        sync streak
      </div>
      <div className="flex items-baseline gap-1 justify-end">
        <span
          className="font-serif text-3xl tabular-nums leading-none"
          style={{ color: "#F2C75C" }}
        >
          {syncStreak}
        </span>
        <span className="text-cream/65 text-xs">
          {syncStreak === 1 ? "day in a row" : "days in a row"}
        </span>
      </div>
      {totalSyncs > syncStreak && (
        <div className="text-[10px] uppercase tracking-[0.25em] text-cream/50 mt-0.5">
          {totalSyncs} total
        </div>
      )}
    </div>
  );
}

// ── Surprise box ───────────────────────────────────────────────────────────

function SurpriseBox({
  spark,
  revealed,
  onReveal,
}: {
  spark: Spark;
  revealed: boolean;
  onReveal: () => void;
}) {
  const accent = sparkAccent(spark.kind);

  return (
    <div className="mt-7">
      <div className="text-center text-[10px] uppercase tracking-[0.4em] text-lavender/70 mb-2">
        today's small surprise
      </div>

      {!revealed ? (
        <button
          type="button"
          onClick={onReveal}
          className="group w-full rounded-2xl border border-lavender/25 bg-midnight/40 p-5 flex items-center gap-4 transition hover:border-rose/40 hover:scale-[1.005]"
        >
          <div
            className="shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-xl group-hover:animate-breathe"
            style={{
              background:
                "radial-gradient(circle, rgba(242,199,92,0.4) 0%, rgba(244,167,185,0.15) 60%, transparent 100%)",
              boxShadow: "0 0 22px rgba(242,199,92,0.4)",
              color: "#F2C75C",
            }}
          >
            ✦
          </div>
          <div className="text-left min-w-0">
            <div className="font-serif text-cream text-base">
              a wrapped little something is waiting.
            </div>
            <div className="text-xs text-cream/55 mt-0.5">
              tap to unwrap — it's the same one she sees.
            </div>
          </div>
        </button>
      ) : (
        <div
          className="rounded-2xl border bg-midnight/50 p-5 animate-fade-in"
          style={{ borderColor: `${accent}55` }}
        >
          <div
            className="text-[10px] uppercase tracking-[0.4em] mb-2"
            style={{ color: accent }}
          >
            {sparkLabel(spark.kind)}
          </div>
          <p className="font-serif text-cream/95 text-lg leading-snug">
            {spark.body}
          </p>
        </div>
      )}
    </div>
  );
}

// ── Celebration (when both check in this session) ─────────────────────────

function CelebrationBurst() {
  // Deterministic-ish positions for a handful of rising sparks.
  const sparks = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: 8 + (i * 6.4) % 84,
        delay: (i % 7) * 90,
        drift: ((i * 37) % 80) - 40,
        size: 6 + ((i * 13) % 9),
        colour: i % 3 === 0 ? "#F2C75C" : i % 3 === 1 ? "#F4A7B9" : "#FFD3A5",
      })),
    []
  );
  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {sparks.map((s) => (
          <span
            key={s.id}
            className="absolute bottom-2 animate-sparkRise"
            style={{
              left: `${s.left}%`,
              ["--drift" as never]: `${s.drift}px`,
              animationDelay: `${s.delay}ms`,
            }}
          >
            <span
              className="block rounded-full"
              style={{
                width: s.size,
                height: s.size,
                background: s.colour,
                boxShadow: `0 0 ${s.size * 2}px ${s.colour}`,
              }}
            />
          </span>
        ))}
      </div>
      {/* Soft warm glow wash */}
      <div
        className="pointer-events-none absolute inset-0 z-0 animate-burst"
        style={{
          background:
            "radial-gradient(circle at center, rgba(242,199,92,0.25) 0%, rgba(244,167,185,0.12) 40%, transparent 75%)",
        }}
      />
    </>
  );
}

