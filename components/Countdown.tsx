"use client";

import { daysUntil } from "@/lib/sky";

export function Countdown({
  reunionDate,
  now,
  partnerName,
}: {
  reunionDate: string;
  now: Date;
  partnerName: string;
}) {
  const days = daysUntil(reunionDate, now);

  let line: string;
  let huge: string;
  if (days < 0) {
    line = `since you last held ${partnerName.toLowerCase()}`;
    huge = `${Math.abs(days)}`;
  } else if (days === 0) {
    line = "today";
    huge = "❤";
  } else if (days === 1) {
    line = `until you hold ${partnerName.toLowerCase()} again`;
    huge = "1";
  } else {
    line = `days until you hold ${partnerName.toLowerCase()} again`;
    huge = `${days}`;
  }

  const isWarm = days >= 0 && days <= 14;

  return (
    <div className="text-center select-none">
      <div className="text-xs uppercase tracking-[0.4em] text-lavender/80 mb-2">
        Reunion
      </div>
      <div
        className="font-serif tabular-nums leading-none"
        style={{
          fontSize: "clamp(4rem, 13vw, 11rem)",
          color: isWarm ? "#FFD3A5" : "#FFF6EC",
          textShadow: isWarm
            ? "0 0 40px rgba(255,211,165,0.6), 0 0 100px rgba(244,167,185,0.4)"
            : "0 0 30px rgba(255,246,236,0.45)",
        }}
      >
        {huge}
      </div>
      <div className="mt-3 font-serif italic text-base md:text-lg text-cream/85">
        {line}
      </div>
    </div>
  );
}
