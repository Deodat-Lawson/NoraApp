"use client";

import { bandFor, bandLabel, gradientFor, isStarry, formatClock, formatDate } from "@/lib/sky";
import { StarField } from "./StarField";

type Side = "left" | "right";

export function CitySide({
  name,
  city,
  timeZone,
  hour,
  side,
  now,
}: {
  name: string;
  city: string;
  timeZone: string;
  hour: number;
  side: Side;
  now: Date;
}) {
  const band = bandFor(hour);
  const grad = gradientFor(band);
  const starry = isStarry(band);
  const isDay = !starry;

  // Star colour & glow choose based on band
  const starColour = isDay ? "#FFD3A5" : "#FFF6EC";
  const starGlow = isDay ? "0 0 22px rgba(255,211,165,0.85), 0 0 60px rgba(255,211,165,0.45)" : "0 0 22px rgba(255,246,236,0.85), 0 0 60px rgba(255,246,236,0.45)";

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Each side has its own gradient sky — calm transitions between bands. */}
      <div
        className="absolute inset-0 transition-[background] duration-[3000ms]"
        style={{
          background: `linear-gradient(to bottom, ${grad.top} 0%, ${grad.bottom} 100%)`,
        }}
      />

      {/* If it's night, twinkle some stars on this side. */}
      {starry && (
        <StarField
          density={36}
          seed={side === "left" ? 17 : 91}
          fade
          className=""
        />
      )}

      {/* If it's day, hint at a sun glow near the horizon. */}
      {isDay && (
        <div
          className="absolute left-1/2 -translate-x-1/2 rounded-full animate-breathe w-[140px] h-[140px] md:w-[220px] md:h-[220px]"
          style={{
            bottom: band === "midday" ? "55%" : band === "afternoon" || band === "golden-hour" ? "30%" : "20%",
            background:
              "radial-gradient(circle, rgba(255,231,170,0.85) 0%, rgba(255,211,165,0.4) 30%, rgba(255,211,165,0) 70%)",
            filter: "blur(2px)",
          }}
        />
      )}

      {/* The star — the person — placed deliberately within the panel. */}
      <div
        className={`absolute ${side === "left" ? "left-[28%]" : "right-[28%]"} top-[24%] flex flex-col items-center gap-3 animate-fade-in`}
      >
        <div
          className="no-select"
          style={{
            width: 18,
            height: 18,
            borderRadius: "50%",
            background: starColour,
            boxShadow: starGlow,
          }}
        />
        <div className="text-center">
          <div className="font-serif text-xl sm:text-2xl text-cream tracking-wide">{name}</div>
          <div className="text-[10px] sm:text-xs uppercase tracking-[0.2em] sm:tracking-[0.25em] text-lavender/80 mt-1">
            {city}
          </div>
        </div>
      </div>

      {/* Time + date down below */}
      <div className="absolute inset-x-0 bottom-4 sm:bottom-8 flex flex-col items-center gap-1 text-cream px-3">
        <div className="font-serif text-4xl sm:text-5xl md:text-6xl tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
          {formatClock(timeZone, now)}
        </div>
        <div className="text-xs sm:text-sm md:text-base text-cream/80">
          {formatDate(timeZone, now)}
        </div>
        <div className="text-[10px] sm:text-xs uppercase tracking-[0.25em] sm:tracking-[0.3em] text-cream/60 mt-1 sm:mt-2">
          {bandLabel(band)}
        </div>
      </div>
    </div>
  );
}
