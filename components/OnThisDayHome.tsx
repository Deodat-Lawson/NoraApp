"use client";

import Link from "next/link";
import { useMemo } from "react";
import { memoriesOnThisDay, useMemories } from "@/lib/store";

// A small surface that appears on the home page only when there's a memory
// from a previous year sharing today's month + day. Quiet, easy to scroll
// past — the brief calls this "an on-this-day feature that gently resurfaces
// a memory just when you had forgotten about it."

export function OnThisDayHome() {
  const memories = useMemories();
  const items = useMemo(() => memoriesOnThisDay(memories), [memories]);

  if (items.length === 0) return null;
  const first = items[0];
  const year = new Date(first.date + "T00:00:00").getFullYear();
  const yearsAgo = new Date().getFullYear() - year;

  return (
    <Link
      href="/constellation"
      className="block max-w-xl mx-auto rounded-2xl card-surface p-4 hover:scale-[1.01] transition group"
    >
      <div className="flex items-center gap-4">
        {first.photoDataUrl ? (
          <img
            src={first.photoDataUrl}
            alt=""
            className="w-14 h-14 rounded-lg object-cover shrink-0"
          />
        ) : (
          <div
            className="w-14 h-14 rounded-lg grid place-items-center shrink-0 text-cream/85 text-2xl"
            style={{
              background: "linear-gradient(135deg, #3A2E6E 0%, #6B5B95 100%)",
            }}
          >
            ✶
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[10px] uppercase tracking-[0.3em] text-gold/85">
            on this day {yearsAgo > 0 && `· ${yearsAgo} year${yearsAgo === 1 ? "" : "s"} ago`}
          </div>
          <div className="font-serif text-cream text-base truncate">
            {first.title}
          </div>
          {first.caption && (
            <div className="text-xs text-cream/65 truncate italic">
              {first.caption}
            </div>
          )}
        </div>
        <div className="text-cream/40 text-xs uppercase tracking-[0.3em] group-hover:text-cream/85 transition">
          relive →
        </div>
      </div>
      {items.length > 1 && (
        <div className="mt-2 text-[10px] text-cream/45 text-center">
          +{items.length - 1} more from past years
        </div>
      )}
    </Link>
  );
}
