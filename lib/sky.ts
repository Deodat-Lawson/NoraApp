// Real-time helpers for cities under one sky.
// Pure functions only — safe to call on the server.

// Given an IANA timezone, return the local hour (0-23, fractional) for that zone right now.
export function localHourIn(timeZone: string, now: Date = new Date()): number {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const h = get("hour");
  const m = get("minute");
  const s = get("second");
  return h + m / 60 + s / 3600;
}

// Format hh:mm in a specific timezone (24-hour for compactness).
export function formatClock(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
}

// "Sunday, 14 September"
export function formatDate(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
}

// Offset in hours of `timeZone` relative to UTC at `now`. May be fractional (e.g. India = 5.5).
export function utcOffsetHours(timeZone: string, now: Date = new Date()): number {
  // Trick: format `now` as if it were UTC in the target zone, then diff.
  const target = new Date(
    now.toLocaleString("en-US", { timeZone })
  ).getTime();
  const utc = new Date(now.toLocaleString("en-US", { timeZone: "UTC" })).getTime();
  return Math.round(((target - utc) / 3_600_000) * 10) / 10;
}

// Human-readable offset between her zone and yours: "you are 1 hour ahead of her"
export function offsetPhrase(
  youZone: string,
  herZone: string,
  youName: string,
  herName: string,
  now: Date = new Date()
): string {
  const diff = utcOffsetHours(youZone, now) - utcOffsetHours(herZone, now);
  if (diff === 0) return `${youName} and ${herName} share the same hour.`;
  const hours = Math.abs(diff);
  const word = hours === 1 ? "hour" : "hours";
  const pretty =
    Number.isInteger(hours) ? `${hours}` : `${hours.toFixed(1)}`;
  if (diff > 0) return `${youName} is ${pretty} ${word} ahead of ${herName}.`;
  return `${youName} is ${pretty} ${word} behind ${herName}.`;
}

// Categorize an hour-of-day into a sky band, for backgrounds and copy.
export type SkyBand =
  | "deep-night"
  | "pre-dawn"
  | "sunrise"
  | "morning"
  | "midday"
  | "afternoon"
  | "golden-hour"
  | "sunset"
  | "dusk"
  | "night";

export function bandFor(hour: number): SkyBand {
  if (hour < 4) return "deep-night";
  if (hour < 5.5) return "pre-dawn";
  if (hour < 7) return "sunrise";
  if (hour < 10) return "morning";
  if (hour < 14) return "midday";
  if (hour < 17) return "afternoon";
  if (hour < 18.5) return "golden-hour";
  if (hour < 19.5) return "sunset";
  if (hour < 21) return "dusk";
  return "night";
}

export function bandLabel(band: SkyBand): string {
  switch (band) {
    case "deep-night": return "deep night";
    case "pre-dawn": return "before dawn";
    case "sunrise": return "sunrise";
    case "morning": return "morning";
    case "midday": return "midday";
    case "afternoon": return "afternoon";
    case "golden-hour": return "golden hour";
    case "sunset": return "sunset";
    case "dusk": return "dusk";
    case "night": return "night";
  }
}

// Two-stop linear gradient that approximates what the sky looks like in that band.
// Returns CSS color values (top → bottom).
export function gradientFor(band: SkyBand): { top: string; bottom: string } {
  switch (band) {
    case "deep-night":   return { top: "#0a0820", bottom: "#1B1438" };
    case "pre-dawn":     return { top: "#1B1438", bottom: "#3A2E6E" };
    case "sunrise":      return { top: "#3A2E6E", bottom: "#FFD3A5" };
    case "morning":      return { top: "#6BA8D8", bottom: "#FFE4C4" };
    case "midday":       return { top: "#4A8BC2", bottom: "#A8D0EA" };
    case "afternoon":    return { top: "#5A95C8", bottom: "#FFD7B0" };
    case "golden-hour":  return { top: "#6B5B95", bottom: "#FFD3A5" };
    case "sunset":       return { top: "#3A2E6E", bottom: "#F4A7B9" };
    case "dusk":         return { top: "#1B1438", bottom: "#6B5B95" };
    case "night":        return { top: "#0d0a26", bottom: "#1B1438" };
  }
}

// Should we show twinkling stars on this side?
export function isStarry(band: SkyBand): boolean {
  return band === "deep-night" || band === "night" || band === "pre-dawn" || band === "dusk";
}

// ── Moon phase ─────────────────────────────────────────────────────────────
// Synodic month and a known new moon reference.
// Reference: 2000-01-06 18:14 UTC was a new moon.
const SYNODIC_MONTH = 29.530588853;
const REFERENCE_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14, 0);

export type MoonPhase = {
  // 0..1, where 0 = new moon, 0.5 = full moon, 1 ≈ next new moon
  fraction: number;
  // 0..1, fraction of disk illuminated
  illumination: number;
  // descriptive name
  name: string;
  // true if the moon is waxing (growing)
  waxing: boolean;
};

export function moonPhase(now: Date = new Date()): MoonPhase {
  const days = (now.getTime() - REFERENCE_NEW_MOON) / 86_400_000;
  const fraction = ((days % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH / SYNODIC_MONTH;
  // Illumination follows a smooth cosine curve.
  const illumination = (1 - Math.cos(2 * Math.PI * fraction)) / 2;
  const waxing = fraction < 0.5;

  let name: string;
  if (fraction < 0.03 || fraction > 0.97) name = "new moon";
  else if (fraction < 0.22) name = "waxing crescent";
  else if (fraction < 0.28) name = "first quarter";
  else if (fraction < 0.47) name = "waxing gibbous";
  else if (fraction < 0.53) name = "full moon";
  else if (fraction < 0.72) name = "waning gibbous";
  else if (fraction < 0.78) name = "last quarter";
  else name = "waning crescent";

  return { fraction, illumination, name, waxing };
}

// ── Geography ──────────────────────────────────────────────────────────────

// Great-circle (haversine) distance in km between two lat/lon points.
export function greatCircleKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // mean Earth radius
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ── Date math ──────────────────────────────────────────────────────────────

export function daysUntil(target: string, now: Date = new Date()): number {
  const t = new Date(target + "T00:00:00Z").getTime();
  const n = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.ceil((t - n) / 86_400_000);
}

export type SinceBreakdown = {
  years: number;
  months: number;
  days: number;
  totalDays: number;
};

export function timeSince(start: string, now: Date = new Date()): SinceBreakdown {
  const s = new Date(start + "T00:00:00Z");
  let years = now.getUTCFullYear() - s.getUTCFullYear();
  let months = now.getUTCMonth() - s.getUTCMonth();
  let days = now.getUTCDate() - s.getUTCDate();

  if (days < 0) {
    months -= 1;
    // borrow days from previous month
    const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
    days += prev.getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.floor(
    (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
      s.getTime()) /
      86_400_000
  );

  return { years, months, days, totalDays };
}

// "one year, three months and twelve days"
export function prettySince(b: SinceBreakdown): string {
  const numberWord = (n: number) => {
    const words = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve"];
    return words[n] ?? String(n);
  };
  const parts: string[] = [];
  if (b.years) parts.push(`${numberWord(b.years)} ${b.years === 1 ? "year" : "years"}`);
  if (b.months) parts.push(`${numberWord(b.months)} ${b.months === 1 ? "month" : "months"}`);
  if (b.days || (!b.years && !b.months)) parts.push(`${numberWord(b.days)} ${b.days === 1 ? "day" : "days"}`);
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts.join(" and ");
  return `${parts[0]}, ${parts[1]} and ${parts[2]}`;
}
