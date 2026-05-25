"use client";

import { type MoonPhase } from "@/lib/sky";

// A real-looking moon drawn in SVG. The illuminated portion is computed from
// the phase fraction (0 = new, 0.5 = full, 1 ≈ new again).
export function Moon({ phase, size = 160 }: { phase: MoonPhase; size?: number }) {
  const r = size / 2;
  // The terminator (light/dark boundary) is an ellipse whose horizontal radius
  // shrinks with the cosine of the phase angle. We render the dark side as a
  // mask over a fully-lit disk.
  const angle = phase.fraction * Math.PI * 2; // 0..2π
  // cos goes 1 → -1 → 1 as phase goes new → full → new
  // We want the dark side width as fraction of r:
  const k = Math.cos(angle); // 1 = full dark, -1 = full light
  const ellipseRx = Math.abs(k) * r;

  // Decide which side the dark belongs on. Waxing → dark on the LEFT.
  const darkOnLeft = phase.waxing;

  // To carve out the lit crescent, we combine a circle with an ellipse using
  // even-odd fill rule. The result is the dark region.
  // - Waxing crescent (k > 0): dark is the big side, covers most of the disk
  //   except a thin lit crescent on the right.
  // - Waxing gibbous (k < 0): dark is just a thin sliver on the left.

  // Build the path for the DARK region.
  // The full disk is one closed shape; the ellipse subtracts the overlap.
  // We use two arcs to make a "lens" or "anti-lens" shape depending on k sign.

  // Simpler approach: render the disk lit, then mask with a rect whose right
  // (or left) edge is determined by a clip path made of an ellipse.

  // Implementation: SVG mask. White = visible (lit), black = hidden (dark).
  const cx = r;
  const cy = r;

  // Build the lit-region path. The lit region is bounded by:
  //   one side of the disk circle, AND one side of the terminator ellipse.
  // For waxing: lit is on the right, dark on the left.
  // We use two arcs.
  const lightArcSweep = darkOnLeft ? 1 : 0;
  const termSweep = k >= 0 ? (darkOnLeft ? 1 : 0) : (darkOnLeft ? 0 : 1);

  const litPath = [
    `M ${cx} ${cy - r}`,
    // half-disk arc
    `A ${r} ${r} 0 0 ${lightArcSweep} ${cx} ${cy + r}`,
    // terminator ellipse arc back to top
    `A ${ellipseRx} ${r} 0 0 ${termSweep} ${cx} ${cy - r}`,
    "Z",
  ].join(" ");

  return (
    <div className="relative flex flex-col items-center" aria-label={`tonight's moon: ${phase.name}`}>
      <div
        className="relative animate-breathe"
        style={{
          width: size,
          height: size,
          filter:
            "drop-shadow(0 0 30px rgba(255,246,236,0.5)) drop-shadow(0 0 80px rgba(242,199,92,0.25))",
        }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <defs>
            <radialGradient id="moon-dark" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#231a3a" />
              <stop offset="100%" stopColor="#0d0a26" />
            </radialGradient>
            <radialGradient id="moon-light" cx="35%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#FFF6EC" />
              <stop offset="55%" stopColor="#FFE9C6" />
              <stop offset="100%" stopColor="#F2C75C" />
            </radialGradient>
            <radialGradient id="moon-halo" cx="50%" cy="50%" r="55%">
              <stop offset="60%" stopColor="rgba(255,246,236,0)" />
              <stop offset="100%" stopColor="rgba(255,246,236,0.15)" />
            </radialGradient>
            <filter id="moon-blur">
              <feGaussianBlur stdDeviation="0.6" />
            </filter>
            <clipPath id="lit-clip">
              <path d={litPath} />
            </clipPath>
          </defs>

          {/* Dark side of the disk */}
          <circle cx={cx} cy={cy} r={r - 1} fill="url(#moon-dark)" />

          {/* Lit crescent / gibbous on top of the dark side */}
          <path d={litPath} fill="url(#moon-light)" filter="url(#moon-blur)" />

          {/* Soft halo */}
          <circle cx={cx} cy={cy} r={r} fill="url(#moon-halo)" />

          {/* Subtle maria (craters) — only visible where lit */}
          <g opacity={0.18} clipPath="url(#lit-clip)">
            <circle cx={cx - r * 0.25} cy={cy - r * 0.1} r={r * 0.13} fill="#6B5B95" />
            <circle cx={cx + r * 0.15} cy={cy + r * 0.25} r={r * 0.09} fill="#6B5B95" />
            <circle cx={cx + r * 0.35} cy={cy - r * 0.3} r={r * 0.06} fill="#6B5B95" />
          </g>
        </svg>
      </div>
    </div>
  );
}
