"use client";

import { useEffect, useMemo, useState } from "react";

type Star = {
  id: number;
  left: number;   // %
  top: number;    // %
  size: number;   // px
  delay: number;  // s
  duration: number; // s
  opacity: number;
};

type Shoot = {
  id: number;
  left: number;
  top: number;
};

// Deterministic random so SSR and CSR render the same dots.
function mulberry32(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6D2B79F5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function StarField({
  density = 80,
  seed = 7,
  className = "",
  fade = false,
}: {
  density?: number;
  seed?: number;
  className?: string;
  fade?: boolean; // fade out toward the bottom (where the warm light is)
}) {
  const stars: Star[] = useMemo(() => {
    const rand = mulberry32(seed);
    return Array.from({ length: density }, (_, i) => ({
      id: i,
      left: rand() * 100,
      top: rand() * 100,
      size: 1 + rand() * 2.4,
      delay: rand() * 6,
      duration: 3 + rand() * 5,
      opacity: 0.4 + rand() * 0.6,
    }));
  }, [density, seed]);

  const [shoots, setShoots] = useState<Shoot[]>([]);

  // Occasional shooting stars.
  useEffect(() => {
    let nextId = 0;
    const fire = () => {
      const id = nextId++;
      const left = Math.random() * 60;
      const top = Math.random() * 35;
      setShoots((s) => [...s, { id, left, top }]);
      // Remove after animation finishes.
      setTimeout(() => {
        setShoots((s) => s.filter((x) => x.id !== id));
      }, 2600);
    };
    const schedule = () => {
      const delay = 18000 + Math.random() * 30000;
      return window.setTimeout(() => {
        fire();
        timer = schedule();
      }, delay);
    };
    // Fire one a couple seconds in so the user sees it.
    const kick = window.setTimeout(fire, 4500);
    let timer = schedule();
    return () => {
      window.clearTimeout(kick);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      style={
        fade
          ? {
              maskImage:
                "linear-gradient(to bottom, black 0%, black 60%, transparent 95%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, black 0%, black 60%, transparent 95%)",
            }
          : undefined
      }
    >
      {stars.map((s) => (
        <span
          key={s.id}
          className="absolute rounded-full bg-cream animate-twinkle"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            opacity: s.opacity,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
            boxShadow: `0 0 ${s.size * 2}px rgba(255,246,236,${s.opacity * 0.7})`,
          }}
        />
      ))}

      {shoots.map((sh) => (
        <span
          key={sh.id}
          className="absolute animate-shoot"
          style={{
            left: `${sh.left}%`,
            top: `${sh.top}%`,
          }}
        >
          <span
            style={{
              display: "block",
              width: 120,
              height: 2,
              background:
                "linear-gradient(to right, rgba(255,246,236,0), rgba(255,246,236,0.95))",
              borderRadius: 2,
              transform: "rotate(18deg)",
              boxShadow: "0 0 8px rgba(255,246,236,0.8)",
            }}
          />
        </span>
      ))}
    </div>
  );
}
