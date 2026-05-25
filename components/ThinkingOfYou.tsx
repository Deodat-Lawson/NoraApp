"use client";

import { useCallback, useEffect, useState } from "react";
import { playChime } from "@/lib/sound";
import { useSettings } from "@/lib/store";

type Heart = { id: number; left: number; drift: number; size: number };

const STORAGE_KEY = "uos:last-thinking";

export function ThinkingOfYou({ partnerName }: { partnerName: string }) {
  const [hearts, setHearts] = useState<Heart[]>([]);
  const [last, setLast] = useState<number | null>(null);
  const settings = useSettings();

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) setLast(Number(raw));
  }, []);

  const send = useCallback(() => {
    // Spawn a small cluster of hearts.
    const now = Date.now();
    const next: Heart[] = Array.from({ length: 6 }, (_, i) => ({
      id: now + i,
      left: 50 + (Math.random() - 0.5) * 60,
      drift: (Math.random() - 0.5) * 60,
      size: 14 + Math.random() * 14,
    }));
    setHearts((h) => [...h, ...next]);
    setLast(now);
    localStorage.setItem(STORAGE_KEY, String(now));

    if (settings.chime) playChime("heart");

    // Clean up the hearts after their animation.
    window.setTimeout(() => {
      setHearts((h) => h.filter((x) => !next.some((n) => n.id === x.id)));
    }, 4200);
  }, [settings.chime]);

  const lastLabel =
    last == null
      ? `say hello with one tap`
      : `last sent ${formatRelative(last)}`;

  return (
    <div className="relative flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={send}
        className="group relative inline-flex items-center gap-3 rounded-full px-7 py-3 font-sans text-base font-medium text-midnight transition-all duration-300 hover:scale-[1.03] active:scale-[0.98]"
        style={{
          background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          boxShadow:
            "0 0 30px rgba(244,167,185,0.45), 0 0 80px rgba(244,167,185,0.2)",
        }}
      >
        <Heart filled className="text-midnight" size={18} />
        <span>thinking of {partnerName.toLowerCase()}</span>
      </button>
      <span className="text-xs text-cream/60">{lastLabel}</span>

      {/* Drifting hearts — outer span owns horizontal drift, inner span owns
       *  the float-up animation, so the two transforms don't overwrite each
       *  other. */}
      <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2">
        {hearts.map((h) => (
          <span
            key={h.id}
            className="absolute"
            style={{
              left: `${h.left - 50}px`,
              transform: `translateX(${h.drift}px)`,
            }}
          >
            <span className="block animate-float-up">
              <Heart filled size={h.size} className="text-rose drop-shadow-[0_0_8px_rgba(244,167,185,0.85)]" />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Heart({
  filled = false,
  size = 18,
  className = "",
}: {
  filled?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 0 : 1.8}
      className={className}
      aria-hidden
    >
      <path d="M12 21s-7.5-4.7-9.5-9.6C1.1 7.7 3.7 4 7.3 4c2 0 3.6 1.2 4.7 2.7C13.1 5.2 14.7 4 16.7 4 20.3 4 22.9 7.7 21.5 11.4 19.5 16.3 12 21 12 21z" />
    </svg>
  );
}

function formatRelative(ts: number): string {
  const diff = Date.now() - ts;
  const s = Math.floor(diff / 1000);
  if (s < 60) return "moments ago";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}
