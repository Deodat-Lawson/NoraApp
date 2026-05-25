"use client";

import { prettySince, timeSince } from "@/lib/sky";

export function DaysTogether({
  anniversary,
  now,
}: {
  anniversary: string;
  now: Date;
}) {
  const since = timeSince(anniversary, now);
  const monthAnniversary = since.days === 0 && since.totalDays > 0;
  const yearAnniversary = monthAnniversary && since.months === 0;

  return (
    <div className="text-center">
      <div className="text-xs uppercase tracking-[0.4em] text-lavender/80 mb-2">
        We have been us for
      </div>
      <div className="font-serif text-2xl md:text-3xl text-cream">
        {prettySince(since)}
      </div>
      <div className="mt-2 font-hand text-2xl text-rose/90">
        {yearAnniversary
          ? "✦ happy anniversary ✦"
          : monthAnniversary
          ? "✦ a month closer ✦"
          : `${since.totalDays.toLocaleString()} days, and counting`}
      </div>
    </div>
  );
}
