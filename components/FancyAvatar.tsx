"use client";

import { useMemo } from "react";

// A richly composed avatar. Layers (bottom to top):
//   1. A soft radial halo behind the disk
//   2. A breathing inner glow disk
//   3. The avatar disk — either the photo, or the typeset initial on a glass-y core
//   4. A constellation of small twinkling stars orbiting the disk at different radii
//   5. A few decorative sparkles fixed to the corners
// Each layer is positioned with deterministic seeds based on the name so the
// constellation around "T" is always the same shape, and "N" looks like itself.

export function FancyAvatar({
  name,
  accent,
  secondaryAccent,
  photoUrl,
  size = 160,
  orbiting = true,
  interactive = true,
}: {
  name: string;
  accent: string;
  secondaryAccent: string;
  photoUrl?: string;
  size?: number;
  orbiting?: boolean;
  interactive?: boolean;
}) {
  const initial = name.charAt(0).toUpperCase();

  // Deterministic orbit stars — same person always gets the same arrangement.
  const orbitStars = useMemo(() => {
    const seed = hash(name);
    const rand = mulberry32(seed);
    const total = orbiting ? 9 : 0;
    return Array.from({ length: total }, (_, i) => ({
      ring: i % 3,
      // Distribute angles roughly evenly but with random jitter so it doesn't look mathematical.
      angle: (i / total) * 360 + (rand() - 0.5) * 40,
      size: 1.5 + rand() * 2.5,
      // Each star has its own twinkle rhythm.
      delay: rand() * 4,
      duration: 3 + rand() * 4,
    }));
  }, [name, orbiting]);

  // Fixed sparkles in the corners.
  const sparkles = useMemo(() => {
    return [
      { top: "-4%", right: "8%", size: 12, delay: 0 },
      { bottom: "8%", left: "-6%", size: 8, delay: 1.5 },
      { top: "60%", right: "-4%", size: 6, delay: 3 },
    ];
  }, []);

  // Ring radii expressed as a fraction of the disk size.
  const ringRadii = [0.62, 0.78, 0.94];

  return (
    <div
      className={`relative ${interactive ? "transition group" : ""}`}
      style={{ width: size, height: size }}
    >
      {/* Outer halo */}
      <span
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${accent}55 0%, transparent 65%)`,
          filter: "blur(12px)",
          transform: "scale(1.4)",
        }}
        aria-hidden
      />

      {/* Breathing inner glow */}
      <span
        className="absolute inset-0 rounded-full pointer-events-none animate-breathe"
        style={{
          background: `radial-gradient(circle at 35% 35%, ${secondaryAccent}88 0%, ${accent}33 50%, transparent 80%)`,
          filter: "blur(4px)",
          transform: "scale(1.15)",
        }}
        aria-hidden
      />

      {/* The disk itself */}
      <div
        className={`absolute inset-0 rounded-full overflow-hidden ${interactive ? "group-hover:scale-[1.04] transition" : ""}`}
        style={{
          boxShadow: `0 0 30px ${accent}77, 0 0 60px ${accent}33, inset 0 0 24px rgba(13,10,38,0.4)`,
          border: `1px solid ${accent}aa`,
        }}
      >
        {photoUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={photoUrl}
            alt={name}
            className="w-full h-full object-cover"
          />
        ) : (
          <InitialFace
            initial={initial}
            accent={accent}
            secondaryAccent={secondaryAccent}
            size={size}
          />
        )}
      </div>

      {/* Orbit stars — placed in a slightly larger outer ring than the disk. */}
      {orbiting && (
        <div className="absolute inset-0 pointer-events-none">
          {orbitStars.map((s, i) => {
            const r = (size / 2) * (1.05 + ringRadii[s.ring] * 0.35);
            const x = Math.cos((s.angle * Math.PI) / 180) * r;
            const y = Math.sin((s.angle * Math.PI) / 180) * r;
            const c = s.ring === 0 ? accent : s.ring === 1 ? secondaryAccent : "#FFF6EC";
            return (
              <span
                key={i}
                className="absolute rounded-full animate-twinkle"
                style={{
                  left: `calc(50% + ${x}px - ${s.size / 2}px)`,
                  top: `calc(50% + ${y}px - ${s.size / 2}px)`,
                  width: s.size,
                  height: s.size,
                  background: c,
                  boxShadow: `0 0 ${s.size * 2.4}px ${c}`,
                  animationDelay: `${s.delay}s`,
                  animationDuration: `${s.duration}s`,
                }}
              />
            );
          })}
        </div>
      )}

      {/* Decorative sparkles */}
      {orbiting && sparkles.map((sp, i) => (
        <span
          key={i}
          className="absolute pointer-events-none animate-twinkle"
          style={{
            ...sp,
            width: sp.size,
            height: sp.size,
            animationDelay: `${sp.delay}s`,
          }}
        >
          <Sparkle color={i === 0 ? accent : "#FFF6EC"} />
        </span>
      ))}
    </div>
  );
}

// The face shown when no photo is provided — a serif initial floating in a
// dark glass disk with a subtle vignette and a faint star sigil overlay.
function InitialFace({
  initial,
  accent,
  secondaryAccent,
  size,
}: {
  initial: string;
  accent: string;
  secondaryAccent: string;
  size: number;
}) {
  return (
    <div
      className="w-full h-full relative flex items-center justify-center select-none"
      style={{
        background: `radial-gradient(circle at 30% 25%, rgba(58,46,110,0.95) 0%, rgba(13,10,38,1) 80%)`,
      }}
    >
      {/* Star sigil behind the initial */}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full opacity-25"
        aria-hidden
      >
        <g fill={secondaryAccent}>
          {/* Tiny constellation of dots arranged so it reads like ornamentation */}
          {[
            [50, 12], [78, 28], [85, 60], [62, 84], [30, 86],
            [12, 60], [18, 28],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={1.4} />
          ))}
          {/* Soft connecting lines */}
          <path
            d="M50 12 L78 28 L85 60 L62 84 L30 86 L12 60 L18 28 Z"
            fill="none"
            stroke={accent}
            strokeWidth={0.4}
            opacity={0.5}
          />
        </g>
      </svg>

      {/* The initial itself */}
      <span
        className="relative font-serif leading-none"
        style={{
          fontSize: size * 0.5,
          background: `linear-gradient(180deg, #FFF6EC 0%, ${accent} 75%, ${secondaryAccent} 100%)`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          textShadow: `0 0 24px ${accent}66`,
          fontFeatureSettings: '"liga", "calt"',
          letterSpacing: "-0.02em",
        }}
      >
        {initial}
      </span>

      {/* Glass highlight (top-left) */}
      <span
        className="absolute pointer-events-none rounded-full"
        style={{
          top: "8%",
          left: "12%",
          width: "30%",
          height: "20%",
          background: "radial-gradient(ellipse, rgba(255,246,236,0.45) 0%, transparent 70%)",
          filter: "blur(4px)",
        }}
        aria-hidden
      />
    </div>
  );
}

// A four-pointed sparkle drawn as two overlapping diamonds.
function Sparkle({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden>
      <g
        fill={color}
        style={{ filter: `drop-shadow(0 0 4px ${color})` }}
      >
        <path d="M12 0 L13 11 L24 12 L13 13 L12 24 L11 13 L0 12 L11 11 Z" />
      </g>
    </svg>
  );
}

// ── Helpers ────────────────────────────────────────────────────────────────

function hash(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h = (h ^ s.charCodeAt(i)) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function mulberry32(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
