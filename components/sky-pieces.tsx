"use client";

// Decorative SVG pieces and time helpers used by the new LivingSky homepage.
// Ported from the design bundle (timmy-and-nora/project/shared.jsx + sky.jsx).

import { useEffect, useMemo, useRef, useState } from "react";

// ─── Time helpers ───────────────────────────────────────────────────────────
export type CityParts = {
  h: number;
  m: number;
  s: number;
  hour24: number;
  dayName: string;
  dateLabel: string;
  timeLabel: string;
  timeNice: string;
};

export function partsInTZ(date: Date, tz: string): CityParts {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const parts = Object.fromEntries(
    f.formatToParts(date).map((p) => [p.type, p.value])
  ) as Record<string, string>;
  const h = parseInt(parts.hour, 10);
  const m = parseInt(parts.minute, 10);
  const s = parseInt(parts.second, 10);
  return {
    h,
    m,
    s,
    hour24: h + m / 60 + s / 3600,
    dayName: parts.weekday,
    dateLabel: `${parts.weekday}, ${parts.month} ${parts.day}`,
    timeLabel: `${String(h).padStart(2, "0")}:${parts.minute}`,
    timeNice: `${((h + 11) % 12) + 1}:${parts.minute} ${h < 12 ? "am" : "pm"}`,
  };
}

export function countdown(to: Date, from: Date = new Date()) {
  let ms = Math.max(0, to.getTime() - from.getTime());
  const d = Math.floor(ms / 86_400_000);
  ms -= d * 86_400_000;
  const h = Math.floor(ms / 3_600_000);
  ms -= h * 3_600_000;
  const m = Math.floor(ms / 60_000);
  ms -= m * 60_000;
  const s = Math.floor(ms / 1000);
  return { d, h, m, s };
}

export function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / 86_400_000);
}

// ─── Moon ───────────────────────────────────────────────────────────────────
export function SkyMoon({
  size = 120,
  phase = 0.62,
  glow = true,
}: {
  size?: number;
  phase?: number;
  glow?: boolean;
}) {
  const r = size / 2;
  const k = Math.cos(phase * Math.PI * 2);
  const shadowCx = r + k * r * 0.85;
  const ellipseRx = Math.max(1, Math.abs(k) * r * 1.1);
  const uid = `${size}-${Math.round(phase * 100)}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ overflow: "visible" }}
    >
      <defs>
        <radialGradient id={`moonFace${uid}`} cx="36%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#fff8e2" />
          <stop offset="55%" stopColor="#f3dfa6" />
          <stop offset="100%" stopColor="#c79a4a" />
        </radialGradient>
        <radialGradient id={`moonHalo1${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f6e4ad" stopOpacity=".75" />
          <stop offset="40%" stopColor="#f6e4ad" stopOpacity=".25" />
          <stop offset="100%" stopColor="#f6e4ad" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`moonHalo2${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fcd99b" stopOpacity=".4" />
          <stop offset="60%" stopColor="#fcd99b" stopOpacity=".08" />
          <stop offset="100%" stopColor="#fcd99b" stopOpacity="0" />
        </radialGradient>
        <filter id={`moonBlur${uid}`}>
          <feGaussianBlur stdDeviation=".6" />
        </filter>
        <mask id={`moonMask${uid}`}>
          <rect width="100%" height="100%" fill="white" />
          <ellipse cx={shadowCx} cy={r} rx={ellipseRx} ry={r * 0.99} fill="black" />
        </mask>
      </defs>
      {glow && (
        <>
          <circle
            cx={r}
            cy={r}
            r={r * 2.8}
            fill={`url(#moonHalo2${uid})`}
            style={{
              animation: "halo-pulse 6s ease-in-out infinite",
              transformOrigin: "center",
            }}
          />
          <circle cx={r} cy={r} r={r * 1.9} fill={`url(#moonHalo1${uid})`} />
        </>
      )}
      <g mask={`url(#moonMask${uid})`}>
        <circle cx={r} cy={r} r={r * 0.96} fill={`url(#moonFace${uid})`} />
        <circle cx={r * 0.7} cy={r * 0.85} r={r * 0.07} fill="#b48f4a" opacity=".35" filter={`url(#moonBlur${uid})`} />
        <circle cx={r * 1.1} cy={r * 1.15} r={r * 0.05} fill="#b48f4a" opacity=".3" filter={`url(#moonBlur${uid})`} />
        <circle cx={r * 0.85} cy={r * 1.3} r={r * 0.04} fill="#b48f4a" opacity=".28" filter={`url(#moonBlur${uid})`} />
        <circle cx={r * 1.2} cy={r * 0.7} r={r * 0.03} fill="#b48f4a" opacity=".3" filter={`url(#moonBlur${uid})`} />
      </g>
      <circle cx={r} cy={r} r={r * 0.96} fill="none" stroke="#fff5d0" strokeOpacity=".3" strokeWidth="1" />
    </svg>
  );
}

// ─── Star (5-point, hand-drawn warmth) ──────────────────────────────────────
export function Star({
  size = 14,
  color = "#f3e3a8",
  glow = true,
  jitter = 0,
}: {
  size?: number;
  color?: string;
  glow?: boolean;
  jitter?: number;
}) {
  const pts: string[] = [];
  const outer = size / 2;
  const inner = size / 4.6;
  for (let i = 0; i < 10; i++) {
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const j = 1 + Math.sin(i * 7.7 + jitter) * 0.06;
    pts.push(
      `${size / 2 + Math.cos(ang) * r * j},${size / 2 + Math.sin(ang) * r * j}`
    );
  }
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: "visible" }}>
      {glow && <circle cx={size / 2} cy={size / 2} r={size * 0.9} fill={color} opacity=".18" />}
      <polygon points={pts.join(" ")} fill={color} />
    </svg>
  );
}

// ─── Sun (small warm disc, used when a city is in daytime) ─────────────────
export function Sun({ size = 80 }: { size?: number }) {
  const r = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: "visible" }}>
      <defs>
        <radialGradient id="sunFace" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff4cc" />
          <stop offset="55%" stopColor="#f4b86a" />
          <stop offset="100%" stopColor="#c97354" />
        </radialGradient>
        <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f4b86a" stopOpacity=".6" />
          <stop offset="60%" stopColor="#f4b86a" stopOpacity=".18" />
          <stop offset="100%" stopColor="#f4b86a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={r} cy={r} r={r * 1.9} fill="url(#sunGlow)" />
      <circle cx={r} cy={r} r={r * 0.78} fill="url(#sunFace)" />
    </svg>
  );
}

// ─── New York skyline ───────────────────────────────────────────────────────
export function NYCSkyline({
  width = "100%",
  height = 110,
  color = "#0a081e",
}: {
  width?: string | number;
  height?: number;
  color?: string;
}) {
  return (
    <svg width={width} height={height} viewBox="0 0 520 110" preserveAspectRatio="none">
      <path
        fill={color}
        d="M0,110 L0,72 L18,72 L18,60 L34,60 L34,80 L48,80 L48,66 L70,66 L70,52 L84,52 L84,40 L92,40 L92,52 L108,52 L108,68 L130,68 L130,46 L142,46 L142,30 L150,30 L150,18 L158,18 L158,30 L166,30 L166,46 L180,46 L180,58 L200,58 L200,40 L212,40 L212,28 L224,28 L224,44 L240,44 L240,60 L256,60 L256,48 L268,48 L268,32 L280,32 L280,12 L286,12 L286,2 L294,2 L294,12 L300,12 L300,32 L312,32 L312,52 L328,52 L328,70 L348,70 L348,54 L364,54 L364,38 L380,38 L380,58 L396,58 L396,72 L416,72 L416,56 L432,56 L432,44 L448,44 L448,62 L464,62 L464,78 L482,78 L482,68 L500,68 L500,84 L520,84 L520,110 Z"
      />
      <g fill="#f3c594" opacity=".7">
        <rect x="148" y="22" width="2" height="2" />
        <rect x="156" y="34" width="2" height="2" />
        <rect x="222" y="32" width="2" height="2" />
        <rect x="286" y="14" width="2" height="3" />
        <rect x="290" y="22" width="2" height="2" />
        <rect x="316" y="40" width="2" height="2" />
        <rect x="84" y="46" width="2" height="2" />
        <rect x="370" y="44" width="2" height="2" />
        <rect x="440" y="50" width="2" height="2" />
      </g>
    </svg>
  );
}

// ─── Beijing skyline ────────────────────────────────────────────────────────
export function BeijingSkyline({
  width = "100%",
  height = 110,
  color = "#0a081e",
}: {
  width?: string | number;
  height?: number;
  color?: string;
}) {
  return (
    <svg width={width} height={height} viewBox="0 0 520 110" preserveAspectRatio="none">
      <path
        fill={color}
        d="M0,110 L0,76 L20,76 L20,64 L40,64 L40,50 L52,50 L52,38 L60,38 L52,30 L68,30 L60,38 L68,50 L80,50 L80,64 L100,64 L100,76 L120,76 L120,58 L138,58 L138,46 L148,46 L148,34 L156,34 L148,26 L164,26 L156,34 L164,46 L176,46 L176,58 L194,58 L194,76 L214,76 L214,62 L230,62 L230,48 L246,48 L246,34 L260,34 L260,22 L274,22 L274,8 L286,8 L286,22 L298,22 L298,34 L312,34 L312,48 L328,48 L328,62 L344,62 L344,76 L360,76 L360,60 L380,60 L380,46 L396,46 L396,30 L412,30 L412,46 L428,46 L428,60 L448,60 L448,76 L470,76 L470,66 L488,66 L488,54 L500,54 L500,68 L520,68 L520,110 Z"
      />
      <g fill="#f3c594" opacity=".7">
        <rect x="60" y="34" width="2" height="2" />
        <rect x="156" y="30" width="2" height="2" />
        <rect x="246" y="40" width="2" height="2" />
        <rect x="280" y="14" width="2" height="3" />
        <rect x="286" y="26" width="2" height="2" />
        <rect x="328" y="56" width="2" height="2" />
        <rect x="400" y="38" width="2" height="2" />
      </g>
      <g stroke="#c47a73" strokeOpacity=".5" fill="none" strokeWidth="1">
        <circle cx="280" cy="36" r="3.5" />
      </g>
    </svg>
  );
}

// ─── Wax seal ───────────────────────────────────────────────────────────────
export function WaxSeal({
  size = 56,
  color = "#8e4a4a",
  letter = "T&N",
}: {
  size?: number;
  color?: string;
  letter?: string;
}) {
  const r = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <defs>
        <radialGradient id={`wax${size}`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#e98e84" />
          <stop offset="55%" stopColor={color} />
          <stop offset="100%" stopColor="#4a1818" />
        </radialGradient>
      </defs>
      <circle cx={r} cy={r} r={r * 0.95} fill={`url(#wax${size})`} stroke="#3a1212" strokeWidth=".5" />
      <text
        x="50%"
        y="56%"
        textAnchor="middle"
        fontFamily="Cormorant Garamond, serif"
        fontStyle="italic"
        fontSize={size * 0.34}
        fill="#fde6d9"
      >
        {letter}
      </text>
    </svg>
  );
}

// ─── Twinkling SVG star field ───────────────────────────────────────────────
export function StarField({ count = 28, seed = 1 }: { count?: number; seed?: number }) {
  const stars = useMemo(() => {
    const arr: { x: number; y: number; size: number; delay: number; dur: number; color: string }[] = [];
    let s = seed;
    const rnd = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (let i = 0; i < count; i++) {
      arr.push({
        x: rnd() * 100,
        y: rnd() * 100,
        size: 4 + rnd() * 10,
        delay: rnd() * 4,
        dur: 3 + rnd() * 4,
        color: rnd() > 0.8 ? "#f3c594" : "#f6ecd0",
      });
    }
    return arr;
  }, [count, seed]);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }} aria-hidden>
      {stars.map((st, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${st.x}%`,
            top: `${st.y}%`,
            animation: `twinkle ${st.dur}s ease-in-out ${st.delay}s infinite`,
          }}
        >
          <Star size={st.size} color={st.color} />
        </div>
      ))}
    </div>
  );
}

// ─── Drifting fireflies — warm motes that lift up across the scene ─────────
export function Fireflies({ count = 14, seed = 33 }: { count?: number; seed?: number }) {
  const lights = useMemo(() => {
    const arr: { x: number; y: number; size: number; dur: number; delay: number; color: string }[] = [];
    let s = seed;
    const rnd = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (let i = 0; i < count; i++) {
      arr.push({
        x: rnd() * 100,
        y: 50 + rnd() * 50,
        size: 4 + rnd() * 5,
        dur: 8 + rnd() * 9,
        delay: -rnd() * 12,
        color: rnd() > 0.65 ? "#ffb98a" : "#f6e4ad",
      });
    }
    return arr;
  }, [count, seed]);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden>
      {lights.map((l, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${l.x}%`,
            top: `${l.y}%`,
            width: l.size,
            height: l.size,
            borderRadius: "50%",
            background: l.color,
            boxShadow: `0 0 ${l.size * 3}px ${l.size}px ${l.color}66, 0 0 ${l.size * 6}px ${l.size * 1.5}px ${l.color}33`,
            animation: `float-up ${l.dur}s ease-in-out ${l.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}

// ─── Falling petals — soft pink/rose drift across the page ─────────────────
export function FallingPetals({ count = 8, seed = 77 }: { count?: number; seed?: number }) {
  const petals = useMemo(() => {
    const arr: { x: number; size: number; dur: number; delay: number; hue: string; rot: number }[] = [];
    let s = seed;
    const rnd = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (let i = 0; i < count; i++) {
      arr.push({
        x: rnd() * 100,
        size: 8 + rnd() * 8,
        dur: 16 + rnd() * 14,
        delay: -rnd() * 24,
        hue: rnd() > 0.5 ? "#e9a8a0" : "#f4c2b4",
        rot: rnd() * 360,
      });
    }
    return arr;
  }, [count, seed]);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden>
      {petals.map((p, i) => (
        <svg
          key={i}
          width={p.size}
          height={p.size}
          viewBox="0 0 20 20"
          style={{
            position: "absolute",
            left: `${p.x}%`,
            top: "-5%",
            animation: `petal-fall ${p.dur}s linear ${p.delay}s infinite`,
            transform: `rotate(${p.rot}deg)`,
          }}
        >
          <path d="M10 2 C 14 6, 14 10, 10 18 C 6 10, 6 6, 10 2 Z" fill={p.hue} opacity=".7" />
        </svg>
      ))}
    </div>
  );
}

// ─── Red thread of fate ─────────────────────────────────────────────────────
export function RedThread({
  from = [10, 78],
  via = [50, 24],
  to = [90, 78],
  color = "#e6766e",
}: {
  from?: [number, number];
  via?: [number, number];
  to?: [number, number];
  color?: string;
}) {
  return (
    <svg
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="threadFate" x1="0" x2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0" />
          <stop offset="15%" stopColor={color} stopOpacity=".7" />
          <stop offset="50%" stopColor="#f5c0a0" stopOpacity="1" />
          <stop offset="85%" stopColor={color} stopOpacity=".7" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <filter id="threadGlow">
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>
      <path
        d={`M ${from[0]}% ${from[1]}% Q ${via[0]}% ${via[1]}%, ${to[0]}% ${to[1]}%`}
        fill="none"
        stroke="url(#threadFate)"
        strokeWidth="6"
        opacity=".35"
        filter="url(#threadGlow)"
      />
      <path
        d={`M ${from[0]}% ${from[1]}% Q ${via[0]}% ${via[1]}%, ${to[0]}% ${to[1]}%`}
        fill="none"
        stroke="url(#threadFate)"
        strokeWidth="1.4"
      />
    </svg>
  );
}

// ─── Decorative flourish (section divider) ─────────────────────────────────
export function Flourish({ color = "var(--gold-deep)" }: { color?: string }) {
  return (
    <svg width="72" height="14" viewBox="0 0 72 14" aria-hidden>
      <path
        d="M2 7 q10 -8 18 0 q8 8 16 0 q8 -8 16 0 q10 8 18 0"
        fill="none"
        stroke={color}
        strokeOpacity=".7"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <circle cx="36" cy="7" r="1.2" fill={color} />
    </svg>
  );
}

// ─── Lantern lights scattered along a skyline ──────────────────────────────
export function LanternLights({ side, night }: { side: "left" | "right"; night: boolean }) {
  const left = side === "left";
  const positions = left
    ? [
        { x: 14, y: 36 },
        { x: 24, y: 50 },
        { x: 36, y: 32 },
        { x: 48, y: 46 },
        { x: 62, y: 30 },
        { x: 74, y: 42 },
        { x: 84, y: 50 },
      ]
    : [
        { x: 18, y: 48 },
        { x: 30, y: 32 },
        { x: 42, y: 42 },
        { x: 54, y: 28 },
        { x: 66, y: 44 },
        { x: 78, y: 34 },
        { x: 88, y: 48 },
      ];
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {positions.map((p, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: 3,
            height: 3,
            borderRadius: "50%",
            background: night ? "#ffd9a8" : "#fff2c8",
            boxShadow: `0 0 8px 1.5px ${night ? "#ffb98aaa" : "#fff2c888"}, 0 0 16px 3px ${night ? "#ffb98a55" : "#fff2c844"}`,
            animation: `twinkle ${3 + (i % 3)}s ease-in-out ${i * 0.3}s infinite`,
          }}
        />
      ))}
    </div>
  );
}

// ─── Tick hook — rerender every `ms` milliseconds ──────────────────────────
export function useTick(ms = 1000) {
  const [, setN] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setN((n) => n + 1), ms);
    return () => window.clearInterval(id);
  }, [ms]);
}

// ─── Mounted now() — avoids hydration mismatch on the live clocks ──────────
export function useNow(ms = 1000): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    setNow(new Date());
    timer.current = window.setInterval(() => setNow(new Date()), ms);
    return () => {
      if (timer.current != null) window.clearInterval(timer.current);
    };
  }, [ms]);
  return now;
}

// ─── Per-room mini illustrations ────────────────────────────────────────────
type RoomArtKind =
  | "envelope-stack"
  | "notebook-page"
  | "constellation"
  | "chessboard"
  | "postcard"
  | "sapling-star"
  | "sealed-jar"
  | "moon-pillow";

export function RoomArt({
  kind,
  fill = "#2a1f3d",
  accent = "#8e4a4a",
  size = 88,
}: {
  kind: RoomArtKind;
  fill?: string;
  accent?: string;
  size?: number;
}) {
  const stroke = {
    fill: "none",
    stroke: fill,
    strokeWidth: 1.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (kind) {
    case "envelope-stack":
      return (
        <svg width={size} height={size} viewBox="0 0 88 88">
          <g transform="translate(8 18) rotate(-8)">
            <rect x="0" y="0" width="58" height="38" rx="1.5" {...stroke} opacity=".55" />
            <path d="M0 0 L29 22 L58 0" {...stroke} opacity=".55" />
          </g>
          <g transform="translate(14 24) rotate(4)">
            <rect x="0" y="0" width="58" height="38" rx="1.5" {...stroke} opacity=".75" />
            <path d="M0 0 L29 22 L58 0" {...stroke} opacity=".75" />
          </g>
          <g transform="translate(10 32)">
            <rect x="0" y="0" width="58" height="38" rx="1.5" {...stroke} />
            <path d="M0 0 L29 22 L58 0" {...stroke} />
            <circle cx="48" cy="34" r="6" fill={accent} stroke="none" />
            <text x="48" y="37" textAnchor="middle" fontFamily="Cormorant Garamond" fontStyle="italic" fontSize="7" fill="#fde6d9">
              T&amp;N
            </text>
          </g>
        </svg>
      );
    case "notebook-page":
      return (
        <svg width={size} height={size} viewBox="0 0 88 88">
          <g transform="translate(6 12)">
            <path d="M0 8 Q38 0 38 0 L38 60 Q19 56 0 64 Z" {...stroke} />
            <path d="M76 8 Q38 0 38 0 L38 60 Q57 56 76 64 Z" {...stroke} />
            <path d="M6 18 L32 14" {...stroke} opacity=".5" strokeWidth=".8" />
            <path d="M6 26 L32 22" {...stroke} opacity=".5" strokeWidth=".8" />
            <path d="M6 34 L32 30" {...stroke} opacity=".5" strokeWidth=".8" />
            <path d="M50 18 q0 -5 5 -5 t5 5 q0 3 -5 5 v3" stroke={accent} strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <circle cx="55" cy="32" r=".9" fill={accent} />
          </g>
        </svg>
      );
    case "constellation":
      return (
        <svg width={size} height={size} viewBox="0 0 88 88">
          <g stroke={fill} strokeWidth=".6" fill="none" opacity=".6" strokeLinecap="round">
            <path d="M14 22 L30 36 L46 24 L62 40 L74 56" />
            <path d="M30 36 L34 58 L52 66" />
            <path d="M46 24 L52 12" />
          </g>
          {[
            [14, 22, 2.2],
            [30, 36, 1.6],
            [46, 24, 2.6],
            [62, 40, 1.8],
            [74, 56, 2.0],
            [34, 58, 1.4],
            [52, 66, 2.2],
            [52, 12, 1.6],
          ].map(([x, y, r], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={r * 2.5} fill={accent} opacity=".18" />
              <circle cx={x} cy={y} r={r} fill={accent} />
            </g>
          ))}
        </svg>
      );
    case "chessboard":
      return (
        <svg width={size} height={size} viewBox="0 0 88 88">
          <g transform="translate(12 16)">
            {Array.from({ length: 16 }).map((_, i) => {
              const r = Math.floor(i / 4);
              const c = i % 4;
              const dark = (r + c) % 2 === 1;
              return (
                <rect
                  key={i}
                  x={c * 15}
                  y={r * 15}
                  width="15"
                  height="15"
                  fill={dark ? fill : "transparent"}
                  opacity={dark ? 0.8 : 0}
                  stroke={fill}
                  strokeWidth=".5"
                  strokeOpacity=".5"
                />
              );
            })}
            <g transform="translate(8 22)">
              <circle cx="0" cy="0" r="3.5" fill={accent} />
              <path d="M-3 4 L3 4 L4 9 L-4 9 Z" fill={accent} />
            </g>
            <g transform="translate(38 38)" fill={accent}>
              <path d="M-4 0 L-2 -6 L0 -2 L2 -6 L4 0 L3 5 L-3 5 Z" />
              <circle cx="-2" cy="-7" r="1" />
              <circle cx="0" cy="-3" r="1" />
              <circle cx="2" cy="-7" r="1" />
            </g>
          </g>
        </svg>
      );
    case "postcard":
      return (
        <svg width={size} height={size} viewBox="0 0 88 88">
          <g transform="translate(8 18) rotate(-3)">
            <rect x="0" y="0" width="68" height="46" rx="1.5" {...stroke} />
            <rect x="52" y="4" width="12" height="14" {...stroke} strokeDasharray="1 1" />
            <circle cx="58" cy="11" r="3" fill={accent} />
            <path d="M34 6 L34 42" {...stroke} opacity=".4" strokeWidth=".7" />
            <path d="M38 12 L62 12" {...stroke} opacity=".4" strokeWidth=".7" />
            <path d="M38 18 L62 18" {...stroke} opacity=".4" strokeWidth=".7" />
            <path d="M38 24 L58 24" {...stroke} opacity=".4" strokeWidth=".7" />
            <path d="M2 38 L32 38" stroke={accent} strokeWidth="1.5" strokeDasharray="2 1.5" opacity=".7" />
            <circle cx="58" cy="11" r="6" {...stroke} strokeWidth=".6" opacity=".4" />
          </g>
        </svg>
      );
    case "sapling-star":
      return (
        <svg width={size} height={size} viewBox="0 0 88 88">
          <path d="M44 72 Q44 56 44 44" stroke={fill} strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M44 58 Q34 56 30 50 Q38 50 44 56" fill={fill} opacity=".75" />
          <path d="M44 50 Q54 48 58 42 Q50 42 44 48" fill={fill} opacity=".75" />
          <g transform="translate(44 26)">
            <circle r="14" fill={accent} opacity=".15" />
            <circle r="9" fill={accent} opacity=".25" />
            <path d="M0 -10 L2.4 -3 L10 -3 L4 1.5 L6.5 9 L0 4.5 L-6.5 9 L-4 1.5 L-10 -3 L-2.4 -3 Z" fill={accent} />
          </g>
          <path d="M28 74 Q44 70 60 74" stroke={fill} strokeWidth=".8" fill="none" opacity=".4" />
        </svg>
      );
    case "sealed-jar":
      return (
        <svg width={size} height={size} viewBox="0 0 88 88">
          <path
            d="M30 30 L30 22 Q30 18 34 18 L54 18 Q58 18 58 22 L58 30 Q66 38 66 56 Q66 74 44 74 Q22 74 22 56 Q22 38 30 30 Z"
            {...stroke}
          />
          <path d="M30 28 L58 28" {...stroke} opacity=".5" />
          <rect x="32" y="46" width="24" height="14" {...stroke} strokeWidth=".8" opacity=".5" />
          <path d="M36 52 L52 52" {...stroke} strokeWidth=".6" opacity=".4" />
          <path d="M36 56 L48 56" {...stroke} strokeWidth=".6" opacity=".4" />
          <circle cx="44" cy="18" r="7" fill={accent} />
          <text x="44" y="21" textAnchor="middle" fontFamily="Cormorant Garamond" fontStyle="italic" fontSize="7" fill="#fde6d9">
            T&amp;N
          </text>
          <path d="M44 25 L44 30" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "moon-pillow":
      return (
        <svg width={size} height={size} viewBox="0 0 88 88">
          <g transform="translate(58 22)">
            <circle r="14" fill={accent} opacity=".15" />
            <circle r="9" fill={accent} />
            <path d="M-2 -7 A 9 9 0 0 0 -2 7 A 7 7 0 0 1 -2 -7 Z" fill={fill} opacity=".25" />
          </g>
          <circle cx="22" cy="22" r="1.2" fill={accent} />
          <circle cx="34" cy="14" r=".9" fill={accent} opacity=".7" />
          <circle cx="14" cy="34" r=".9" fill={accent} opacity=".7" />
          <path
            d="M14 60 Q14 52 22 50 Q44 46 66 50 Q74 52 74 60 Q74 70 66 72 Q44 76 22 72 Q14 70 14 60 Z"
            {...stroke}
          />
          <path d="M22 66 Q44 70 66 66" {...stroke} opacity=".4" strokeWidth=".7" />
        </svg>
      );
    default:
      return null;
  }
}
