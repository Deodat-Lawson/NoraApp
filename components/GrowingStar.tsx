"use client";

import { useEffect, useState } from "react";
import { useStreak } from "@/lib/store";

const MILESTONES = [7, 30, 100, 365];

function nextMilestone(streak: number) {
  return MILESTONES.find((m) => m > streak) ?? null;
}

function rank(streak: number): { name: string; size: number; glow: string } {
  if (streak >= 365) return { name: "a constellation", size: 32, glow: "rgba(242,199,92,0.95)" };
  if (streak >= 100) return { name: "a steady star", size: 26, glow: "rgba(242,199,92,0.85)" };
  if (streak >= 30) return { name: "a young star", size: 22, glow: "rgba(255,211,165,0.85)" };
  if (streak >= 7) return { name: "a glowing ember", size: 18, glow: "rgba(244,167,185,0.8)" };
  if (streak >= 1) return { name: "a tiny spark", size: 14, glow: "rgba(201,184,232,0.75)" };
  return { name: "asleep", size: 10, glow: "rgba(107,91,149,0.6)" };
}

export function GrowingStar() {
  const streak = useStreak();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const r = rank(streak.streak);
  const next = nextMilestone(streak.streak);

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2">
      {open && (
        <div className="card-surface px-4 py-3 max-w-[260px] text-sm animate-fade-in">
          <div className="font-serif text-cream text-base">
            Your star is {r.name}.
          </div>
          <div className="mt-1 text-cream/75 text-xs leading-relaxed">
            {streak.streak > 0
              ? `${streak.streak}-day streak. ${
                  next
                    ? `${next - streak.streak} more days until the next milestone.`
                    : "every milestone is behind you now."
                }`
              : "tend it with a note, an answer, or a heart."}
          </div>
          {streak.totalDays > 0 && (
            <div className="mt-2 text-[10px] uppercase tracking-[0.3em] text-lavender/70">
              {streak.totalDays} total days tended
            </div>
          )}
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="the growing star"
        className="group relative rounded-full transition hover:scale-110"
        style={{
          width: 44,
          height: 44,
          background: "transparent",
        }}
      >
        <span
          className="absolute inset-0 m-auto rounded-full animate-breathe"
          style={{
            width: r.size,
            height: r.size,
            background: r.glow,
            boxShadow: `0 0 ${r.size * 1.5}px ${r.glow}, 0 0 ${r.size * 3}px ${r.glow}`,
            left: `calc(50% - ${r.size / 2}px)`,
            top: `calc(50% - ${r.size / 2}px)`,
          }}
        />
        {streak.streak > 0 && (
          <span className="absolute -bottom-1 -right-1 text-[10px] font-medium text-cream/80 bg-midnight/90 rounded-full px-1.5 py-0.5 border border-lavender/20">
            {streak.streak}
          </span>
        )}
      </button>
    </div>
  );
}
