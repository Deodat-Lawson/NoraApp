"use client";

import { useEffect, useState } from "react";
import { config, type PersonConfig } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { useAuthor, type Author } from "@/lib/store";
import { FancyAvatar } from "./FancyAvatar";

// First-visit welcome scene. Two large avatars, hover-responsive, with their
// names, cities, and personal mottos. The whole stage is wrapped in a slow
// breathing radial glow and a deterministic field of twinkling stars.

const GATE_KEY = "uos:identity-chosen";

export function IdentityGate() {
  const [mounted, setMounted] = useState(false);
  const [chosen, setChosen] = useState(false);
  const [hover, setHover] = useState<Author | null>(null);
  const [, setAuthor] = useAuthor();
  const t = useT();

  useEffect(() => {
    setMounted(true);
    setChosen(localStorage.getItem(GATE_KEY) === "1");
  }, []);

  if (!mounted || chosen) return null;

  const pick = (a: Author) => {
    setAuthor(a);
    localStorage.setItem(GATE_KEY, "1");
    setChosen(true);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center px-4 sm:px-6 overflow-y-auto py-8"
      style={{
        background:
          "radial-gradient(ellipse at 50% 30%, rgba(244,167,185,0.12) 0%, transparent 55%), linear-gradient(to bottom, #0a0820 0%, #1B1438 50%, #3A2E6E 100%)",
      }}
    >
      {/* Layered backdrop */}
      <BackdropStars />
      <CrossfadeGlow hovered={hover} />

      <div className="relative max-w-3xl w-full text-center animate-fade-in my-auto">
        <div className="text-gold/90 text-sm mb-3 tracking-[0.4em]">
          ✦ · ✶ · ✦
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl md:text-6xl text-cream leading-tight">
          {config.projectName}
        </h1>
        <p className="mt-3 font-serif italic text-cream/75 text-base sm:text-lg">
          {config.tagline}
        </p>

        <div className="mt-8 sm:mt-14 md:mt-16">
          <div className="text-[10px] sm:text-xs uppercase tracking-[0.3em] sm:tracking-[0.4em] text-lavender/80 mb-6 sm:mb-10">
            {t("gate.who")}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-14 max-w-2xl mx-auto">
            <IdentityCard
              person={config.you}
              onHover={(h) => setHover(h ? "you" : null)}
              onPick={() => pick("you")}
            />
            <IdentityCard
              person={config.her}
              onHover={(h) => setHover(h ? "her" : null)}
              onPick={() => pick("her")}
            />
          </div>
          <p className="mt-6 sm:mt-10 text-xs text-cream/45 max-w-sm mx-auto leading-relaxed px-2">
            {t("gate.note")}
          </p>
        </div>
      </div>
    </div>
  );
}

function IdentityCard({
  person,
  onHover,
  onPick,
}: {
  person: PersonConfig;
  onHover: (hovering: boolean) => void;
  onPick: () => void;
}) {
  return (
    <button
      onClick={onPick}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      className="group relative flex flex-col items-center gap-4 sm:gap-5 p-2 transition-transform hover:-translate-y-1 active:translate-y-0"
    >
      <div className="origin-center scale-[0.72] sm:scale-90 md:scale-100">
        <FancyAvatar
          name={person.name}
          accent={person.accent}
          secondaryAccent={person.secondaryAccent}
          photoUrl={person.photoUrl || undefined}
          size={180}
        />
      </div>
      <div>
        <div className="font-serif text-cream text-2xl sm:text-3xl md:text-4xl tracking-wide">
          {person.name}
        </div>
        <div className="mt-1 text-[10px] uppercase tracking-[0.3em] sm:tracking-[0.4em] text-cream/55">
          {person.city}
        </div>
        {person.motto && (
          <div className="mt-2 sm:mt-3 font-hand text-lg sm:text-xl px-2" style={{ color: person.accent }}>
            "{person.motto}"
          </div>
        )}
      </div>
    </button>
  );
}

// Deterministic backdrop starfield — same arrangement on every visit so it
// reads as a place rather than noise.
function BackdropStars() {
  return (
    <div className="absolute inset-0 pointer-events-none">
      {Array.from({ length: 80 }).map((_, i) => {
        const x = ((i * 37) % 100) + Math.sin(i) * 5;
        const y = ((i * 53) % 100) + Math.cos(i) * 5;
        const size = 1 + ((i * 7) % 3);
        const delay = (i % 7) * 0.7;
        const duration = 3 + (i % 5);
        return (
          <span
            key={i}
            className="absolute rounded-full bg-cream animate-twinkle"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              width: size,
              height: size,
              opacity: 0.45,
              animationDelay: `${delay}s`,
              animationDuration: `${duration}s`,
              boxShadow: `0 0 ${size * 2}px rgba(255,246,236,0.5)`,
            }}
          />
        );
      })}
    </div>
  );
}

// Soft accent glow that drifts toward whichever avatar is being hovered.
function CrossfadeGlow({ hovered }: { hovered: Author | null }) {
  const left = hovered === "you";
  const right = hovered === "her";
  return (
    <>
      <div
        className="absolute pointer-events-none transition-opacity duration-700"
        style={{
          left: "10%",
          top: "50%",
          width: 460,
          height: 460,
          transform: "translateY(-50%)",
          background: `radial-gradient(circle, ${config.you.accent}33 0%, transparent 65%)`,
          opacity: left ? 0.9 : 0.4,
          filter: "blur(40px)",
        }}
        aria-hidden
      />
      <div
        className="absolute pointer-events-none transition-opacity duration-700"
        style={{
          right: "10%",
          top: "50%",
          width: 460,
          height: 460,
          transform: "translateY(-50%)",
          background: `radial-gradient(circle, ${config.her.accent}33 0%, transparent 65%)`,
          opacity: right ? 0.9 : 0.4,
          filter: "blur(40px)",
        }}
        aria-hidden
      />
    </>
  );
}
