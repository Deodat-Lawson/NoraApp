"use client";

import { useEffect, useRef, useState } from "react";
import { playChime } from "@/lib/sound";
import { updateSettings, useSettings, useStreak } from "@/lib/store";

// Crossable milestones. Mirrors the ranks in GrowingStar.
const MILESTONES: { at: number; name: string; line: string }[] = [
  { at: 1, name: "a tiny spark", line: "your first day. small, and bright." },
  { at: 7, name: "a glowing ember", line: "a week of showing up for each other." },
  { at: 30, name: "a young star", line: "thirty days. you have a rhythm." },
  { at: 100, name: "a steady star", line: "a hundred days. this is a habit now." },
  { at: 365, name: "a constellation", line: "a whole year. look what you've built." },
];

export function MilestoneToast() {
  const streak = useStreak();
  const settings = useSettings();
  const [visible, setVisible] = useState<{ at: number; name: string; line: string } | null>(null);
  const hideTimer = useRef<number | null>(null);

  useEffect(() => {
    if (streak.streak <= settings.milestoneShown) return;
    // Find the highest milestone we have JUST crossed but haven't celebrated yet.
    const crossed = MILESTONES
      .filter((m) => m.at <= streak.streak && m.at > settings.milestoneShown)
      .sort((a, b) => b.at - a.at)[0];
    if (!crossed) return;

    setVisible(crossed);
    updateSettings({ milestoneShown: crossed.at });
    if (settings.chime) playChime("milestone");

    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setVisible(null), 7000);

    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, [streak.streak, settings.milestoneShown, settings.chime]);

  if (!visible) return null;

  return (
    <div className="fixed top-20 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
      <div
        className="pointer-events-auto card-surface px-6 py-4 max-w-md animate-fade-in flex items-center gap-4"
        style={{
          boxShadow: "0 0 60px rgba(242,199,92,0.35), 0 0 120px rgba(244,167,185,0.2)",
          borderColor: "rgba(242,199,92,0.4)",
        }}
      >
        <div
          className="text-3xl shrink-0"
          style={{ color: "#F2C75C", filter: "drop-shadow(0 0 12px rgba(242,199,92,0.8))" }}
        >
          ✦
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] uppercase tracking-[0.4em] text-gold/90">
            {visible.at}-day milestone
          </div>
          <div className="font-serif text-cream text-lg">your star is {visible.name}.</div>
          <div className="text-cream/75 text-sm mt-0.5">{visible.line}</div>
        </div>
        <button
          onClick={() => setVisible(null)}
          className="text-cream/55 hover:text-cream"
          aria-label="dismiss"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
